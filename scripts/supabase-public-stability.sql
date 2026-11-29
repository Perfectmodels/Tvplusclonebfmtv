-- Applied and verified on the TV+ Supabase project.
begin;
set local lock_timeout='3s';
create index if not exists articles_visible_order_idx on public.articles (published_at desc,id desc) where status in ('published','scheduled');
create index if not exists articles_visible_category_order_idx on public.articles (category_id,published_at desc,id desc) where status in ('published','scheduled');
create index if not exists articles_visible_country_order_idx on public.articles (country_code,published_at desc,id desc) where status in ('published','scheduled');
alter policy roles_update on public.roles using ((select public.current_app_role())='super_admin'::public.app_role and key not in ('super_admin','reader')) with check ((select public.current_app_role())='super_admin'::public.app_role and key not in ('super_admin','reader'));
commit;
