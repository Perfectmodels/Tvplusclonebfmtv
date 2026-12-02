# TV Plus — portail d'actualité Next.js

Portail d'information en continu inspiré des grands sites de télévision d'information (mise en page, navigation, fil actu, directs, alertes). Les actualités gabonaises affichées proviennent de flux RSS publics ; deux titres par rubrique sont stockés en base. Ce projet n'est pas affilié à BFMTV.

## Installation

```bash
npm install
npm run dev
```

Ouvrir http://localhost:3000.

## Pages publiques

- Accueil, recherche, fil info (`/news-24-7`), rubriques et articles
- Direct, vidéos, replay des émissions, podcasts, programme TV, canaux TV
- Newsletters, témoins, pratique, plan du site, à propos
- Mentions légales, CGU, données personnelles, contact, page 404

## Administration

Espace `/admin` réservé aux comptes `admin` (rôles dans `profiles`) : tableau de bord avec statistiques réelles, CRUD articles/rubriques/émissions, médiathèque Supabase Storage, gestion des utilisateurs et paramètres (tendances, flux RSS). Toutes les opérations passent par des Route Handlers protégés (`/api/admin/*`) avec validation Zod, permissions serveur et journalisation dans `audit_logs`.

Pour promouvoir un utilisateur : `node --env-file=.env scripts/promote-admin.mjs <email>`.

La vidéothèque SproutVideo est accessible dans `/admin-v2/videos`. Elle permet de téléverser, renommer et supprimer les vidéos directement depuis le tableau de bord, avec un envoi du fichier au navigateur vers SproutVideo. Voir `docs/sproutvideo-videotheque.md`.

## URL courtes

Chaque article possède un `short_id` de 7 caractères généré côté serveur. L'URL publique définitive est `/a/{shortId}` (ex. `/a/k8P3m2`). Les anciennes URL `/article/{slug}` redirigent en 308. Le shortId est stable après modification du titre et utilisé pour canonical, Open Graph, sitemap et partages. Backfill : `node --env-file=.env scripts/backfill-short-ids.mjs`.

## News 24/7

Un bandeau de fil d’actu alimenté par plusieurs flux RSS est affiché sur toutes les pages. Les sources sont stockées en interne dans `rss_sources` et ne sont jamais affichées ni renvoyées par l’API publique (`/api/news-24-7`).

- Rafraîchissement manuel : `POST /api/cron/refresh-rss` avec l’en-tête `Authorization: Bearer <SUPABASE_SECRET_KEY>`
- Ajout/suppression de flux : `/api/admin/rss-sources` (même autorisation)
- Schéma : `supabase/migrations/0002_news_24_7.sql`, sources par défaut : `supabase/seed-news.sql`

## Composants

`components/` contient les briques réutilisables : en-tête, pied de page, cartes d'article, barre d'alerte, fil d'Ariane, titres de section, lecteur direct, newsletter, badges, pagination, partage et états vides.

## Suite de développement

Remplacer `lib/data.ts` et `lib/extra.ts` par une API ou un CMS, connecter le lecteur vidéo HLS, ajouter authentification et administration, SEO avancé et cache.

## Application iOS avec Capacitor

TV+ Afrique ouvre le site Next.js dans une WebView iOS. Le serveur Next.js continue
de servir les pages, les API et l’authentification. Le projet Xcode se trouve dans `ios/App`
et utilise Swift Package Manager.

Sur Mac, avec Xcode et un simulateur iOS installés, lancez le serveur dans un premier terminal.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Dans un second terminal, synchronisez et ouvrez le projet.

```sh
npm run ios:sync:local
npm run ios:open
```

Dans Xcode, sélectionnez le schéma **App**, choisissez un simulateur d’iPhone,
puis cliquez sur **Run**. Laissez le serveur local actif pendant le test.

Pour tester sur un iPhone physique avec le serveur du Mac, connectez les deux
appareils au même réseau. Lancez Next.js sur l’adresse IP privée du Mac,
par exemple avec `npm run dev -- --hostname 192.168.1.116`, puis synchronisez
le projet avec `CAPACITOR_SITE_URL=http://192.168.1.116:3000 npm run ios:sync`.
Remplacez cette adresse par celle de votre Mac. Sélectionnez ensuite votre
équipe de signature et l’iPhone physique dans Xcode, puis cliquez sur **Run**.

Vous pouvez aussi synchroniser avec un hébergement HTTPS accessible depuis l’iPhone.

```sh
CAPACITOR_SITE_URL=https://votre-domaine.example npm run ios:sync
npm run ios:open
```

Sans variable, `npm run ios:sync` utilise `https://tvplusv2.vercel.app`.
Relancez la synchronisation après tout changement d’adresse. L’identifiant iOS
est `com.tvplusafrique.app`.

Cette configuration utilise `server.url`, que Capacitor destine au développement.
Une version distribuée doit tenir compte des exigences de fonctionnalité de l’App Store.
