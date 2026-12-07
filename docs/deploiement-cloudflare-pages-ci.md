# Déploiement automatique du projet Pages existant

Le workflow .github/workflows/cloudflare-pages.yml cible le projet tvplus-afrique du compte Cloudflare existant. Il ne crée ni projet, ni domaine, ni bucket. Il n'utilise pas la branche expérimentale Workers.

1. Révoquer les anciens jetons partagés et créer un jeton limité au compte avec Cloudflare Pages: Edit. Dans GitHub > Settings > Secrets and variables > Actions > Secrets, créer CLOUDFLARE_API_TOKEN. Ne pas le committer.
2. Lancer le workflow Cloudflare Pages - TV+ Afrique depuis Actions > Run workflow > main > preview. Le déploiement cible la branche Pages ci-preview, jamais main.
3. Contrôler le build, les paramètres et secrets runtime de Pages, le catalogue LWS, les articles, l'administration, les images et les uploads. L'adaptateur next-on-pages existant est ancien et sa compatibilité doit être vérifiée; en cas d'échec, ne pas forcer la publication.
4. Seulement après validation, créer la variable Actions CF_PAGES_AUTO_DEPLOY=true. Les prochains pushes main déclencheront la publication sur le projet existant; une exécution manuelle production est également possible.
5. La compilation utilise .vercel/output/static, et vérifie la présence du Worker avant l'envoi. Elle ne déploie jamais le dossier .next brut. Wrangler est exécuté hors du répertoire du dépôt pour ne pas imposer la configuration wrangler.toml inadaptée sur les paramètres du projet existant.
6. Si une intégration Git native est déjà active sur Pages, éviter un double déploiement en désactivant l'automatisation Git native après validation de cette méthode, ou en laissant CF_PAGES_AUTO_DEPLOY désactivé.

Le workflow n'a pas besoin de modifier les DNS ni de recopier les secrets runtime. Si des variables sont nécessaires au build, les configurer explicitement sans exposer les clés privées en NEXT_PUBLIC_*. Ne pas confondre le jeton Pages avec les identifiants S3 R2.
