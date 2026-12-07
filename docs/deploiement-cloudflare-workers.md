# Préparation Cloudflare Workers — TV+ Afrique

Branche de préparation uniquement. Aucun changement de DNS, aucun déploiement de production. La branche principale et le point d'entrée Passenger app.js sont conservés.

## Architecture actuelle vérifiée
- Next.js 15.5.29 (package-lock), App Router et API serveur.
- Catalogue éditorial MySQL via API HTTPS LWS. Ne pas réactiver les anciens modules Supabase désactivés ni migrer les données.
- Les médias V2 utilisent actuellement Vercel Blob avec BLOB_READ_WRITE_TOKEN et enregistrent leur catalogue via LWS.

## Configuration Cloudflare de préproduction
- Worker: tvplusafrique-preview, sans domaine personnalisé; URL workers.dev après déploiement.
- Node.js de build : 22 LTS (ou version LTS compatible avec Wrangler).
- Build: npm ci puis npm run cf:build. Dans Workers Builds, si npm ci est exécuté automatiquement, la commande de build est seulement npm run cf:build.
- Deploy: npm run cf:deploy, seulement après validation des blocages ci-dessous.
- npm run cf:preview lance la prévisualisation locale Workers.
- npm run cf:dry-run vérifie le bundle sans publication.
- L'installation de l'adaptateur est isolée et sans modification du package-lock existant; versions directes épinglées, dépendances transitives non verrouillées pour cette étape. Après validation, installer les dépendances normalement et committer le nouveau lockfile pour rendre le build reproductible.
- OpenNext peut générer son fichier open-next.config.ts au premier build; ne pas activer de cache R2 ni de binding payant avant validation. Les stratégies ISR et invalidation doivent être testées explicitement.

## Variables (jamais dans Git)
Configurer LWS_EDITORIAL_API_URL, LWS_EDITORIAL_SERVICE_KEY et les autres variables réellement utilisées par les fonctionnalités (voir .env.example et la configuration de production). BLOB_READ_WRITE_TOKEN est nécessaire tant que le stockage média reste sur Vercel Blob.
Les valeurs NEXT_PUBLIC_* nécessaires au navigateur doivent être disponibles au build. Les secrets serveur doivent être configurés dans Workers > Variables and Secrets; si nécessaires lors du build, également dans les secrets de build. Ne jamais exposer une clé privée en NEXT_PUBLIC_*.

## Blocages avant publication
1. Les routes app/api/admin/media/route.ts, app/api/admin/media/crop/route.ts et app/api/admin-v2/media/route.ts importent sharp (extension native Node). Remplacer les traitements par un service d'image HTTPS authentifié sur LWS ou une implémentation Cloudflare Images validée, sans supprimer les contrôles de format, taille, pixels ni le recadrage. Rechercher également les autres imports natifs. Ne pas simuler le succès d'un upload.
2. L'API LWS doit disposer d'une URL HTTPS indépendante du domaine public avant toute bascule DNS (éviter une boucle de requêtes vers le Worker). Vérifier /api/health et le catalogue de test. Préserver MySQL et les médias existants.
3. Vérifier les variables réelles de l'authentification, les cookies, les origines de retour, le direct, les paiements désactivés en préproduction, les webhooks et les cron. Les tâches planifiées nécessitent un plan de déclenchement distinct et ne doivent pas s'exécuter en double.
4. Vérifier Next Image: prévoir un binding Images ou un chargeur approprié selon l'offre; tester l'affichage des images historiques et les limites CPU, RAM, taille du bundle.
5. Tester sans écritures en production: accueil, catégories, articles, recherche, direct/replays, accès admin, compteur de lectures (données de test), upload/crop sur un catalogue de test. Ne pas exposer des sessions ou données administratives dans les caches.
6. Avant mise en production: build et dry-run réussis, tests Workers réels réussis, sauvegarde DNS, MX/SPF/DKIM/DMARC conservés. Aucun changement de domaine tant que la préproduction n'est pas validée.

Références: https://opennext.js.org/cloudflare/get-started et https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/
