-- One persistent per-browser like, with only a SHA-256 hash stored server-side.
begin;
create table if not exists public.replay_likes (
 episode_id uuid not null references public.episodes(id) on delete cascade,
 voter_hash text not null check (voter_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 primary key (episode_id, voter_hash)
);
alter table public.replay_likes enable row level security;
revoke all on table public.replay_likes from public, anon, authenticated;
grant select, insert, delete on table public.replay_likes to service_role;
commit;
