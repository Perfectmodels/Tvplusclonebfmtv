-- Notifications d'actions produites par les API TV+ Afrique.
-- Aucune écriture directe depuis le navigateur : seul le rôle serveur service_role accède à cette table.
create table if not exists public.admin_action_notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 kind text not null check (kind in ('success','error','warning','info')),
 title text not null check (char_length(title) between 1 and 120),
 message text not null check (char_length(message) between 1 and 600),
 action text not null check (char_length(action) between 1 and 80),
 resource text not null check (char_length(resource) between 1 and 80),
 href text not null default '',
 created_at timestamptz not null default now(),
 read_at timestamptz,
 constraint admin_action_notifications_user_request_unique unique (user_id, request_id)
);
create index if not exists admin_action_notifications_user_created_idx on public.admin_action_notifications (user_id, created_at desc);
create index if not exists admin_action_notifications_user_unread_idx on public.admin_action_notifications (user_id, created_at desc) where read_at is null;
alter table public.admin_action_notifications enable row level security;
revoke all on table public.admin_action_notifications from public, anon, authenticated;
grant select, insert, update, delete on table public.admin_action_notifications to service_role;
comment on table public.admin_action_notifications is 'Notifications d’actions générées exclusivement côté serveur pour les comptes TV+ authentifiés.';
