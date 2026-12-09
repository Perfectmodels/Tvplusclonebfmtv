create or replace function public.tvplus_audience_history()
returns jsonb language sql stable security invoker set search_path='' as $$
with allowed as (select public.has_permission('settings.manage') or public.has_permission('articles.review') as yes),
a as materialized (select a.id,a.title,a.short_code,a.source_author_name,a.author_id,s.reads,s.last_recorded_at from public.article_read_stats s join public.articles a on a.id=s.article_id where a.status='published' and a.published_at<=now() and (select yes from allowed)),
top_articles as (select title,short_code,reads from a order by reads desc limit 20),
authors as (select coalesce(nullif(btrim(a.source_author_name),''),p.full_name,'Rédaction TV+') as name,sum(a.reads) as reads,count(*) as articles from a left join public.profiles p on p.id=a.author_id group by 1 order by reads desc limit 20)
select case when (select yes from allowed) then jsonb_build_object('reads',coalesce((select sum(reads) from a),0),'articles',(select count(*) from a),'updated',(select max(last_recorded_at) from a),'top',coalesce((select jsonb_agg(to_jsonb(t) order by t.reads desc) from top_articles t),'[]'::jsonb),'authors',coalesce((select jsonb_agg(to_jsonb(t) order by t.reads desc) from authors t),'[]'::jsonb)) else null end
$$;
revoke execute on function public.tvplus_audience_history() from public,anon;
grant execute on function public.tvplus_audience_history() to authenticated;