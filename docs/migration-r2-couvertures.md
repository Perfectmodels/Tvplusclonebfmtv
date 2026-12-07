# Migration des couvertures vers R2

Cette étape ne migre ni le catalogue SQL ni les vidéos. Les URL actuelles restent intactes. Aucun secret ne doit être enregistré dans Git.

1. Créer le bucket privé `tvplusafrique-media-preview` dans R2. Générer de nouveaux identifiants S3 limités à ce bucket (lecture/écriture). Révoquer les anciens identifiants partagés.
2. Sur un environnement Node.js connecté, installer les dépendances du dépôt (`npm ci`). Fournir par variables d'environnement BLOB_READ_WRITE_TOKEN (source), CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY. Ne pas saisir ces valeurs en ligne de commande ni dans le dépôt.
3. Inventaire en lecture seule : `node scripts/migrate-r2-covers.mjs`.
4. Copier : `node scripts/migrate-r2-covers.mjs --apply`. Le script copie uniquement les couvertures WebP de 1 Mo maximum sous article-covers/, interdit l'écrasement, compare SHA-256 source/copie et ne supprime rien. Vérifier le bilan; traiter séparément les éléments ignorés.
5. Déployer le Worker de lecture depuis `deploy/cloudflare/media` avec `npx wrangler deploy` (authentification Cloudflare Workers distincte). Il ne sert que les couvertures WebP et n'autorise aucune écriture HTTP publique.
6. Tester les URL workers.dev avec les clés copiées. Ne modifier aucune référence MySQL/PostgreSQL ni aucun DNS avant rapprochement exhaustif, sauvegarde et validation. Les nouveaux uploads restent sur le stockage existant jusqu'à l'intégration et aux tests de leur chemin d'écriture R2.

Le script n'a pas été testé avec les services réels; vérifier les permissions et le comportement des écritures conditionnelles R2 en préproduction avant usage. L'adaptateur Next.js et les routes natives sharp nécessitent encore une validation séparée.
