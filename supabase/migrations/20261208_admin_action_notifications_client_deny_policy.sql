-- Défense en profondeur : même si des privilèges Data API étaient ajoutés plus tard,
-- les clients anon et authenticated ne peuvent lire ni écrire les notifications.
create policy admin_action_notifications_deny_direct_client_access
on public.admin_action_notifications
for all
to anon, authenticated
using (false)
with check (false);
