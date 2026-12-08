# Notifications d’actions TV+ Afrique
- Les mutations sous /api/admin-v2 sont journalisées dans public.admin_action_notifications après réponse effective de la route.
- Les messages, le type, la destination et l'identifiant de diagnostic sont calculés côté serveur.
- Les écritures et lectures utilisent SUPABASE_SECRET_KEY (repli serveur SUPABASE_SERVICE_ROLE_KEY); aucune clé privilégiée n'est exposée au navigateur.
- La table est sous RLS, possède une policy de refus explicite pour anon et authenticated, et n'accorde aucun privilège à ces rôles. Les routes de lecture/marquage vérifient la session TV+ et filtrent systématiquement sur user_id.
- Le tableau de bord interroge son API de notifications toutes les 5 secondes uniquement lorsque l'onglet est visible. L'historique affiche les 30 dernières entrées et le nombre de non-lues.
- Les confirmations de suppression et d’archivage sont des dialogues accessibles personnalisés. Les états finaux SproutVideo sont revalidés côté serveur avant notification; le retour OAuth Restream est également journalisé côté serveur. Elles précèdent l'appel serveur; seul le serveur exécute et confirme la suppression.
- Les indicateurs Enregistrement, Téléversement et les barres de progression restent des états de travail UI, pas des succès annoncés prématurément.
- La migration est présente dans supabase/migrations/20261208_admin_action_notifications.sql.
