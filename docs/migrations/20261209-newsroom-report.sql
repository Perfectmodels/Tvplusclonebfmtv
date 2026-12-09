create or replace function public.tvplus_newsroom_report()
returns jsonb language sql stable security invoker set search_path='' as $$
with allowed as (select public.has_permission('articles.review') as yes),
bounds as (select (now() at time zone 'Africa/Libreville')::date as today),
a as materialized (select id,title,status,author_id,source_author_name,created_at,published_at,updated_at,country_code from public.articles where source_post_id is null and (select yes from allowed)),
states as (select status::text as status,count(*) as n from a group by 1),
writers as (select p.id,p.full_name,count(a.id) as total,count(a.id) filter(where a.status='published') as published from a join public.profiles p on p.id=a.author_id group by p.id,p.full_name),
written as (select (created_at at time zone 'Africa/Libreville')::date as day_key,count(*) as n from a where (created_at at time zone 'Africa/Libreville')::date >= (select today from bounds)-29 group by 1),
published as (select (published_at at time zone 'Africa/Libreville')::date as day_key,count(*) as n from a where status='published' and (published_at at time zone 'Africa/Libreville')::date >= (select today from bounds)-29 group by 1),
days as (select d::date as day_key from generate_series((select today from bounds)-29,(select today from bounds),interval '1 day') d),
country as (select coalesce(country_code,'GA') as country_code,count(*) as n from a group by 1),
queue as (select a.id,a.title,a.status,a.updated_at,coalesce(nullif(a.source_author_name,''),p.full_name) as author_name from a left join public.profiles p on p.id=a.author_id where a.status in ('in_review','approved','scheduled') order by a.updated_at desc nulls last limit 100),
audit as (select l.id::text as id,l.action,l.created_at,p.full_name as actor_name from public.audit_logs l left join public.profiles p on p.id=l.actor_id where (select yes from allowed) and (select public.has_permission('audit.read')) and l.entity='articles' order by l.created_at desc limit 50)
select case when (select yes from allowed) then jsonb_build_object(
 'counts',coalesce((select jsonb_object_agg(status,n) from states),'{}'::jsonb),
 'total',(select count(*) from a),
 'media',(select count(*) from public.media),
 'authors',coalesce((select jsonb_agg(to_jsonb(w) order by w.total desc,w.full_name) from writers w),'[]'::jsonb),
 'dailyWritten',coalesce((select jsonb_agg(jsonb_build_object('day',d.day_key::text,'n',coalesce(w.n,0)) order by d.day_key desc) from days d left join written w using(day_key)),'[]'::jsonb),
 'dailyPublished',coalesce((select jsonb_agg(jsonb_build_object('day',d.day_key::text,'n',coalesce(p.n,0)) order by d.day_key desc) from days d left join published p using(day_key)),'[]'::jsonb),
 'countries',coalesce((select jsonb_agg(to_jsonb(c) order by c.n desc) from country c),'[]'::jsonb),
 'reviewQueue',coalesce((select jsonb_agg(to_jsonb(q) order by q.updated_at desc nulls last) from queue q),'[]'::jsonb),
 'audit',coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at desc) from audit l),'[]'::jsonb)
) else null end
$$;
revoke execute on function public.tvplus_newsroom_report() from public,anon;
grant execute on function public.tvplus_newsroom_report() to authenticated;