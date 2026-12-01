create table public.whatsapp_consents (
  phone text not null check (phone ~ '^[1-9][0-9]{7,14}$'),
  purpose text not null check (purpose in ('test','alert','newsletter','premium')),
  granted boolean not null,
  proof text not null check (length(proof)<=250),
  actor_id uuid not null,
  updated_at timestamptz not null default now(),
  primary key(phone,purpose)
);
create table public.whatsapp_optouts (phone text primary key);
create table public.whatsapp_requests (id uuid primary key, created_at timestamptz not null default now());
create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.whatsapp_requests(id),
  phone text not null, purpose text not null, template text not null,
  state text not null default 'reserved',
  provider_status text not null default '', actor_id uuid not null,
  created_at timestamptz not null default now(),
  unique (request_id,phone)
);
create table public.whatsapp_inbound (
  id text primary key, phone text not null, body text not null,
  received_at timestamptz not null default now()
);

alter table public.whatsapp_consents enable row level security;
alter table public.whatsapp_optouts enable row level security;
alter table public.whatsapp_requests enable row level security;
alter table public.whatsapp_messages enable row level security;
alter table public.whatsapp_inbound enable row level security;
revoke all on public.whatsapp_consents, public.whatsapp_optouts, public.whatsapp_requests,
  public.whatsapp_messages, public.whatsapp_inbound from public, anon, authenticated;
grant select, insert, update on public.whatsapp_consents, public.whatsapp_optouts, public.whatsapp_requests,
  public.whatsapp_messages, public.whatsapp_inbound to service_role;

create function public.tvplus_whatsapp(actor text, operation text, payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  phone_number text := payload->>'phone';
  topic text := payload->>'purpose';
  request_id uuid;
  message_id uuid;
  recipients text[];
  delivery jsonb;
  reserved jsonb := '[]'::jsonb;
  fresh boolean;
begin
  if operation in ('whatsapp.inbound','whatsapp.report') then
    if actor is distinct from 'public' then raise insufficient_privilege; end if;
  elsif not exists (
    select 1 from public.profiles p join public.roles r on r.key=p.role
    where p.id::text=actor and p.is_active and 'settings.manage'=any(r.permissions)
  ) then
    raise insufficient_privilege;
  end if;

  case operation
    when 'whatsapp.overview' then
      return jsonb_build_object(
        'contacts',coalesce((select jsonb_agg(c order by c.updated_at desc) from (
          select c.phone,c.purpose,c.granted,c.updated_at,
            exists(select 1 from public.whatsapp_optouts o where o.phone=c.phone) as opted_out
          from public.whatsapp_consents c order by c.updated_at desc limit 300
        ) c),'[]'::jsonb),
        'messages',coalesce((select jsonb_agg(m order by m.created_at desc) from (
          select id,phone,purpose,template,state,provider_status,created_at
          from public.whatsapp_messages order by created_at desc limit 100
        ) m),'[]'::jsonb),
        'inbound',coalesce((select jsonb_agg(i order by i.received_at desc) from (
          select phone,body,received_at from public.whatsapp_inbound order by received_at desc limit 50
        ) i),'[]'::jsonb),
        'stats',coalesce((select jsonb_agg(s) from (
          select state,count(*) as count from public.whatsapp_messages group by state
        ) s),'[]'::jsonb));
    when 'whatsapp.consent','whatsapp.revoke' then
      perform pg_advisory_xact_lock(hashtextextended('tvplus-whatsapp:'||phone_number,0));
      if operation='whatsapp.consent' and (
        coalesce(payload->'confirmed','false'::jsonb)<>'true'::jsonb
        or coalesce(length(trim(payload->>'proof')),0)<10
        or exists(select 1 from public.whatsapp_optouts where phone=phone_number)
      ) then raise sqlstate 'P0001' using message='Consentement indisponible'; end if;
      insert into public.whatsapp_consents(phone,purpose,granted,proof,actor_id)
      values(phone_number,topic,operation='whatsapp.consent',
        case when operation='whatsapp.consent' then trim(payload->>'proof') else 'Retrait administratif' end,actor::uuid)
      on conflict(phone,purpose) do update set granted=excluded.granted,proof=excluded.proof,
        actor_id=excluded.actor_id,updated_at=now();
    when 'whatsapp.reserve' then
      request_id := (payload->>'requestId')::uuid;
      select array_agg(distinct phone order by phone) into recipients from jsonb_array_elements_text(payload->'phones') t(phone);
      if coalesce(cardinality(recipients),0) not between 1 and 5 or (topic='test' and cardinality(recipients)<>1)
        or coalesce(payload->>'template','') !~ '^[a-z0-9_]{1,100}$' then
        raise sqlstate '22023';
      end if;
      insert into public.whatsapp_requests(id) values(request_id) on conflict do nothing;
      if not found then return '{"duplicate":true,"rows":[]}'::jsonb; end if;
      foreach phone_number in array recipients loop
        perform pg_advisory_xact_lock(hashtextextended('tvplus-whatsapp:'||phone_number,0));
        if exists(select 1 from public.whatsapp_optouts where phone=phone_number) or not exists(
          select 1 from public.whatsapp_consents where phone=phone_number and purpose=topic and granted
        ) then raise sqlstate 'P0001' using message='Consentement indisponible'; end if;
        insert into public.whatsapp_messages(request_id,phone,purpose,template,actor_id)
        values(request_id,phone_number,topic,payload->>'template',actor::uuid) returning id into message_id;
        reserved:=reserved||jsonb_build_object('id',message_id,'phone',phone_number);
      end loop;
      return jsonb_build_object('duplicate',false,'rows',reserved);
    when 'whatsapp.outcome' then
      for delivery in select value from jsonb_array_elements(payload->'outcomes') limit 5 loop
        if delivery->>'state' in ('accepted','failed','unknown') then
          update public.whatsapp_messages set state=delivery->>'state',
            provider_status=left(coalesce(delivery->>'providerStatus',''),100)
          where id=(delivery->>'id')::uuid and actor_id=actor::uuid and state='reserved';
        end if;
      end loop;
    when 'whatsapp.report' then
      if payload->>'id' ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
        and payload->>'state' in ('accepted','delivered','read','failed') then
        update public.whatsapp_messages set state=payload->>'state',
          provider_status=left(coalesce(payload->>'providerStatus',''),100)
        where id=(payload->>'id')::uuid and
          (state in ('reserved','unknown','accepted') or (state='delivered' and payload->>'state'='read'));
      end if;
    when 'whatsapp.inbound' then
      if coalesce(phone_number,'') !~ '^[1-9][0-9]{7,14}$' or coalesce(length(payload->>'id'),0) not between 1 and 150 then
        raise sqlstate '22023';
      end if;
      perform pg_advisory_xact_lock(hashtextextended('tvplus-whatsapp:'||phone_number,0));
      insert into public.whatsapp_inbound(id,phone,body)
      values(payload->>'id',phone_number,left(coalesce(payload->>'text',''),1000)) on conflict do nothing;
      fresh:=found;
      if payload->'stop'='true'::jsonb then
        insert into public.whatsapp_optouts(phone) values(phone_number) on conflict do nothing;
        update public.whatsapp_consents set granted=false,updated_at=now() where phone=phone_number;
      end if;
      return jsonb_build_object('fresh',fresh,'allowed',not exists(
        select 1 from public.whatsapp_optouts where phone=phone_number
      ));
    else raise sqlstate '22023';
  end case;
  return '{"saved":true}'::jsonb;
end;
$$;
revoke all on function public.tvplus_whatsapp(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.tvplus_whatsapp(text,text,jsonb) to service_role;
