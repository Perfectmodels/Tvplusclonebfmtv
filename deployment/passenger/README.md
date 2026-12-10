# Déploiement de TV+ Afrique sur Passenger

Compiler le commit validé sur Linux x86_64 avec Node 22. Utiliser une copie propre du dépôt et un répertoire de sortie privé. Injecter au build les valeurs de production NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Pour les lectures publiques pendant le build, injecter SUPABASE_URL et SUPABASE_PUBLISHABLE_KEY.

    npm ci --include=dev --include=optional --legacy-peer-deps
    TVPLUS_LWS_BUILD=1 npm run build
    bash scripts/package-lws.sh /chemin/prive/release.tar.gz

Transférer l’archive sur LWS par SFTP, hors de public_html. Comparer le SHA-256 aux deux extrémités avant extraction. Créer un nouveau répertoire releases par version. Le fichier .next/BUILD_ID identifie le build effectivement installé. Le dossier .next/cache doit être accessible en écriture par l’utilisateur Passenger. La persistance est propre à chaque version, y compris lors d’un retour à la version précédente.

Dans une racine Passenger dédiée, installer deployment/passenger/server.js comme server.js. Installer le fichier privé shared/runtime.env avec le mode 0600 et les variables contrôlées auprès de leurs fournisseurs. Créer une application Node 22 en mode Production sur un hôte de recette protégé. Le document root Apache et la racine contenant les secrets doivent être distincts. Appliquer la restriction d’accès au niveau du vhost, y compris sur les fichiers statiques, et X-Robots-Tag en recette.

    bash scripts/activate-lws.sh "$APP_ROOT" "$RELEASE_ID"

Contrôler depuis HTTPS les pages publiques, les routes privées, une image optimisée et un asset /_next/static. Vérifier les callbacks, la connexion et les écritures de recette avant toute bascule. Les routes /api-v3/index.php, /tvplus-media/index.php et /admin/img/uploads/posts/ doivent aboutir à leur origine Apache/PHP. Tester les URL signées, les uploads et les hôtes autorisés avant de modifier leur routage.

Pour restaurer la version précédente de la même application sous verrou de déploiement, relever et vérifier la cible de previous, puis lui appliquer le même script d’activation. Après une bascule DNS, restaurer chez Cloudflare les valeurs et le mode proxy sauvegardés pour l’apex et www. Vérifier l’identifiant de déploiement Vercel puis tester les deux noms depuis l’extérieur.

Le projet Supabase possède déjà des tâches planifiées pour la publication, les replays et la veille. Vérifier cron.job et les dernières exécutions avant d’ajouter une tâche. L’ancienne route refresh-rss renvoie 410. Valider l’ordonnancement et le secret spécifique de la réconciliation SingPay avant son activation. Garder les secrets et les réponses d’API hors des journaux.
