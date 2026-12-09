grant update (starts_at, ends_at) on public.homepage_ad_slots to authenticated;
create or replace function public.tvplus_newsroom_productivity()
returns jsonb language sql stable security invoker set search_path = '' as $$
with bounds as (select (now() at time zone 'Africa/Libreville')::date as today),
allowed as (select public.has_permission('articles.read_all') as yes),
a as materialized (select author_id,source_post_id,source_author_name,status,created_at from public.articles where (select yes from allowed)),
native as (
 select author_id,count(*) total,count(*) filter(where status='published') published,
 count(*) filter(where status='draft') drafts,
 count(*) filter(where status='in_review') reviewing,
 count(*) filter(where (created_at at time zone 'Africa/Libreville')::date=(select today from bounds)) day_count,
 count(*) filter(where (created_at at time zone 'Africa/Libreville')::date between date_trunc('week',(select today from bounds)::timestamp)::date and (select today from bounds)) week_count,
 count(*) filter(where (created_at at time zone 'Africa/Libreville')::date between date_trunc('month',(select today from bounds)::timestamp)::date and (select today from bounds)) month_count
 from a where source_post_id is null group by author_id
), historic as (
 select author_id,lower(btrim(source_author_name)) source_name,count(*) n from a where source_post_id is not null group by 1,2
), archives as (
 select coalesce(nullif(btrim(source_author_name),''),'Auteur non renseigné') name,count(*) n from a where source_post_id is not null and not exists(select 1 from public.profiles p where lower(btrim(p.full_name))=lower(btrim(a.source_author_name))) group by 1
), writers as (
 select p.id,p.full_name,p.avatar_url photo_url,p.role::text role,
 coalesce(n.total,0) total,coalesce(n.published,0) published,coalesce(n.drafts,0) drafts,coalesce(n.reviewing,0) reviewing,
 coalesce(n.day_count,0) day_count,coalesce(n.week_count,0) week_count,coalesce(n.month_count,0) month_count,
 coalesce((select sum(h.n) from historic h where h.author_id=p.id and h.source_name=lower(btrim(p.full_name))),0) historical
 from public.profiles p left join native n on n.author_id=p.id
 where p.id=(select auth.uid()) or n.total>0 or p.role::text in ('writer','journalist','editor_in_chief','admin','super_admin') or exists(select 1 from historic h where h.author_id=p.id and h.source_name=lower(btrim(p.full_name)))
), days as (
 select d::date::text as day,count(a.author_id) n from generate_series((select today from bounds)-6,(select today from bounds),interval '1 day') d
 left join a on a.author_id=(select auth.uid()) and a.source_post_id is null and (a.created_at at time zone 'Africa/Libreville')::date=d::date group by 1
)
select case when (select yes from allowed) then jsonb_build_object(
 'mine',(select to_jsonb(w) from writers w where w.id=(select auth.uid())),
 'authors',coalesce((select jsonb_agg(to_jsonb(w) order by w.week_count desc,w.full_name) from writers w),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from days d),'[]'::jsonb),
 'archives',coalesce((select jsonb_agg(to_jsonb(x) order by x.n desc,x.name) from archives x),'[]'::jsonb)
) else null end
$$;
revoke execute on function public.tvplus_newsroom_productivity() from public, anon;
grant execute on function public.tvplus_newsroom_productivity() to authenticated;