# Import automatique des directs YouTube dans les Replays TV+

## Chaîne source
- Chaîne : https://www.youtube.com/@TVAfrique-g6f
- Variable : `YOUTUBE_CHANNEL_HANDLE=@TVAfrique-g6f`
- API : YouTube Data API v3. L'API résout le handle via `channels.list`, récupère la playlist `uploads` via `playlistItems.list`, puis demande les détails par lots avec `videos.list`.

## Comportement
- Seuls les directs terminés, publics et intégrables sont importés. Une vidéo encore en direct, privée, non répertoriée ou non intégrable n'est pas publiée.
- Le titre de la vidéo et la description servent à associer le replay à une émission active (nom ou slug).
- Si aucune émission ne correspond, le replay est rangé dans l'émission générique « Directs TV+ Afrique », créée automatiquement si nécessaire.
- Les replays sont insérés dans la table `episodes`, avec la date réelle de début, la durée, la miniature et le lien YouTube.
- L'index unique `(platform, external_id)` rend les exécutions répétées idempotentes. Les fiches déjà présentes ne sont pas écrasées : les corrections manuelles restent intactes.
- Le lecteur public existant /replays continue d'utiliser le lecteur YouTube intégré. Les vidéos ne sont pas téléchargées ni dupliquées sur l'hébergement.
- Le cron parcourt jusqu'à 5 pages de 50 vidéos récentes par exécution (réglable via `YOUTUBE_IMPORT_MAX_PAGES`).

## Variables serveur
Configurer dans l'environnement privé de l'application (jamais dans Git ni dans le navigateur) :
- `YOUTUBE_API_KEY` : clé API Google limitée à YouTube Data API v3.
- `YOUTUBE_CHANNEL_HANDLE=@TVAfrique-g6f`
- `YOUTUBE_IMPORT_MAX_PAGES=5`
- `YOUTUBE_DEFAULT_SHOW_SLUG=directs-tv-plus-afrique`
- `SUPABASE_URL`, `SUPABASE_SECRET_KEY` : écriture serveur dans la base utilisée par le catalogue public.
- `CRON_SECRET` : jeton aléatoire existant ou nouvellement généré, indépendant de la clé YouTube.

Ne jamais enregistrer une clé API dans un fichier versionné. La clé partagée dans le chat doit être révoquée et remplacée avant activation.

## Mise en service
1. Vérifier la migration `supabase/migrations/0013_youtube_replay_import.sql` sur une copie ou un environnement de test. Elle ajoute `is_paid` si absent et refuse de créer l'index si des doublons existent. Ne pas l'appliquer à l'aveugle en production.
2. Configurer les variables côté serveur.
3. Déployer le code de l'application.
4. Depuis `/admin-v2/replays`, utiliser « Synchroniser YouTube » pour tester manuellement avec un compte autorisé à gérer les émissions.
5. Dans cPanel > Cron Jobs, créer une tâche toutes les 15 minutes qui appelle `/api/cron/youtube-replays` avec l'en-tête `Authorization: Bearer <CRON_SECRET>`. Utiliser le domaine exact de l'application Next.js ; ne pas supposer que le domaine du panneau LWS est celui de l'application.
6. Vérifier la réponse JSON et l'apparition des replays sur `/replays`.

Exemple de commande (remplacer le domaine par l'URL réellement utilisée par l'application) :
```sh
curl --fail --silent --show-error --max-time 45 \
  -H "Authorization: Bearer VOTRE_CRON_SECRET" \
  "https://DOMAINE-DE-L-APPLICATION/api/cron/youtube-replays" >/dev/null
```

## Limites
- La première exécution traite les 250 dernières vidéos au maximum. Augmenter temporairement `YOUTUBE_IMPORT_MAX_PAGES` pour une reprise d'archives plus ancienne, en surveillant le quota API.
- Les directs privés, non répertoriés ou dont l'intégration est désactivée ne seront pas importés.
- Le déploiement, l'application de la migration, la configuration de secrets et la création du Cron LWS sont des opérations distinctes du commit GitHub.
