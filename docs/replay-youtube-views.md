# Compteur replay YouTube (30/12/2026)

- La base des replays TV+ utilise le projet Supabase déjà existant. La migration du cache officiel a été appliquée et 30 vidéos ont été synchronisées. Les articles MySQL ne sont pas concernés.
- Le job PostgreSQL lit le service YouTube Data API existant, avec la clé déjà stockée dans Vault, par lots. Les données mises en cache sont des statistiques publiques de vidéos YouTube réellement publiées. Les impressions/lectures de site et les J'aime locaux restent des statistiques distinctes. Aucun chiffre local n'est substitué au compteur YouTube.
- Cache 5 minutes (jusqu'à 250 vidéos par passage, priorité aux moins récemment actualisées). En cas d'erreur, dernière valeur réelle signalée après 10 minutes, aucune valeur après 24 heures. YouTube reste responsable de valider les vues, y compris les intégrations; il peut prendre du temps à les comptabiliser.
- Le fichier de migration documente le SQL déjà appliqué. Ne pas le réappliquer aveuglément sur la même base. Les migrations du dépôt et de la base doivent être réconciliées via la procédure Supabase appropriée.

## Déploiement cPanel (à réaliser sur la version réelle en place)

La version publique observée le 30 décembre affiche déjà une nouvelle métrique locale « vues · lectures » absente de la branche GitHub. Ne pas écraser le code cPanel ou remigrer les articles : porter uniquement les nouveaux fichiers `lib/video/youtube-view-snapshot.ts`, `lib/video/youtube-view-counts.ts`, `app/api/replays/youtube-views/route.ts` et éventuellement `components/video/ReplayYoutubeViews.tsx`; adapter le composant réellement déployé. Pour un épisode YouTube, utiliser le résultat `getYoutubeReplayViewCount(episode.id, source.externalId)` côté serveur et masquer la ligne publique de compteurs locaux; conserver la métrique locale uniquement pour les autres sources ou en administration. Ne pas présenter deux compteurs publics concurrents. Pour un compteur existant côté client, utiliser l'API `/api/replays/youtube-views?episodeId=<uuid>`, et, s'il y a un nombre de vues validé, l'afficher; sinon afficher « Vues YouTube indisponibles ».

Conserver les compteurs locaux en administration et l'incrémentation de l'analytique interne si elle existe; ne jamais l'ajouter aux statistiques YouTube. Faire une sauvegarde du code actuel, compiler, puis vérifier /r/00000242 et les quatre replays du 29 décembre sur le domaine principal. Comparer les compteurs publics à la ligne dans le cache en tenant compte de leur dernière actualisation. Tester une vidéo non-YouTube et s'assurer que le compteur local ne change pas.

Tests unitaires : `node --experimental-strip-types --test tests/youtube-view-snapshot.test.mjs`
