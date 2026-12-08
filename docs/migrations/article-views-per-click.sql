-- Apply only after explicit production approval, before deploying the new route.
-- Keep existing totals and the legacy function for rollback compatibility.
begin;
grant select (article_id, reads) on public.article_read_stats to anon, authenticated;
-- RLS is already enabled; the existing published_article_read_stats SELECT
-- policy restricts reads to published articles.
create or replace function public.record_article_view_v2(p_short_code text)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  target_id uuid;
  counted bigint;
begin
  if p_short_code is null or p_short_code !~ '^[A-Za-z0-9_-]{1,120}$' then return null; end if;
  select a.id into target_id from public.articles a
  where a.short_code=p_short_code and a.status='published'::public.article_status
    and a.published_at<=now() limit 1;
  if target_id is null then return null; end if;
  insert into public.article_read_stats as stats (article_id,reads,last_recorded_at)
  values(target_id,1,clock_timestamp())
  on conflict (article_id) do update set reads=stats.reads+1,last_recorded_at=clock_timestamp()
  returning reads into counted;
  return counted;
end;
$function$;
revoke all on function public.record_article_view_v2(text) from public, anon, authenticated;
grant execute on function public.record_article_view_v2(text) to service_role;
notify pgrst, 'reload schema';
commit;
