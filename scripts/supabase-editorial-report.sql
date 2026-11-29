CREATE OR REPLACE FUNCTION public.tvplus_editorial_report()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with a as materialized (
 select id, title, status, author_id, source_author_name, country_code, created_at, published_at, updated_at
 from public.articles where (select public.has_permission('articles.review'))
), named as (
 select a.*,coalesce(nullif(btrim(a.source_author_name),''),p.full_name,'Rédaction TV+') as author_name
 from a left join public.profiles p on p.id=a.author_id
), stat as (select status::text as status,count(*) as n from a group by status),
writers as (
 select author_name as full_name,count(*) as total,count(*) filter(where status='published' or (status='scheduled' and published_at<=now())) as published
 from named group by author_name order by total desc
), daily as (
 select d::date::text as day,
 (select count(*) from a where (created_at at time zone 'Africa/Libreville')::date=d::date) as written,
 (select count(*) from a where status in ('published','scheduled') and published_at<=now() and (published_at at time zone 'Africa/Libreville')::date=d::date) as published
 from generate_series((now() at time zone 'Africa/Libreville')::date-29,(now() at time zone 'Africa/Libreville')::date,interval '1 day') d
), country as (select coalesce(country_code,'GA') as country_code,count(*) as n from a group by 1 order by n desc),
queue as (select id,title,status,updated_at,author_name from named where status in ('in_review','approved','scheduled') order by updated_at desc limit 100),
activity as (select l.id,l.action,l.created_at,p.full_name as actor_email from public.audit_logs l left join public.profiles p on p.id=l.actor_id where (select public.has_permission('audit.read')) order by l.created_at desc limit 100)
select case when (select public.has_permission('articles.review')) then jsonb_build_object(
 'counts',coalesce((select jsonb_object_agg(status,n) from stat),'{}'::jsonb),
 'total',(select count(*) from a),'media',(select count(*) from public.media),
 'authors',coalesce((select jsonb_agg(to_jsonb(w)) from writers w),'[]'::jsonb),
 'dailyWritten',coalesce((select jsonb_agg(jsonb_build_object('day',day,'n',written) order by day) from daily),'[]'::jsonb),
 'dailyPublished',coalesce((select jsonb_agg(jsonb_build_object('day',day,'n',published) order by day) from daily),'[]'::jsonb),
 'countries',coalesce((select jsonb_agg(to_jsonb(c)) from country c),'[]'::jsonb),
 'reviewQueue',coalesce((select jsonb_agg(to_jsonb(q)) from queue q),'[]'::jsonb),
 'audit',coalesce((select jsonb_agg(to_jsonb(ac)) from activity ac),'[]'::jsonb)
 ) else null end;
$function$

revoke all on function public.tvplus_editorial_report() from public,anon;
grant execute on function public.tvplus_editorial_report() to authenticated;
