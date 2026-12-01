create table public.homepage_editorial_settings (
  id smallint primary key check (id = 1),
  block_order text[] not null check (
    cardinality(block_order) = 5
    and block_order @> array['reels','replays','ligne-rouge','reportages','podcasts']
  ),
  hidden_blocks text[] not null default '{}' check (
    cardinality(hidden_blocks) <= 5
    and hidden_blocks <@ array['reels','replays','ligne-rouge','reportages','podcasts']
  )
);
alter table public.homepage_editorial_settings enable row level security;
revoke all on public.homepage_editorial_settings from public, anon, authenticated;
grant select on public.homepage_editorial_settings to anon, authenticated;
grant insert, update on public.homepage_editorial_settings to authenticated;
create policy homepage_layout_read on public.homepage_editorial_settings
  for select to anon, authenticated using (true);
create policy homepage_layout_insert on public.homepage_editorial_settings
  for insert to authenticated with check ((select public.has_permission('settings.manage')));
create policy homepage_layout_update on public.homepage_editorial_settings
  for update to authenticated using ((select public.has_permission('settings.manage')))
  with check ((select public.has_permission('settings.manage')));
