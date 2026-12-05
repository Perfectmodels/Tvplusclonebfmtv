insert into public.shows (slug, title, position)
select 'conference-de-rentree-2026-2027', 'Conférence de rentrée 2026–2027', coalesce(max(position),0)+1 from public.shows
on conflict (slug) do nothing;
