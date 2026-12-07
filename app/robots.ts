import type { MetadataRoute } from 'next';
import { getSiteUrl } from '../lib/articles/site-url';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await getSiteUrl();
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin', '/admin-v2', '/api/', '/compte', '/connexion', '/inscription',
        '/.git/', '/.env', '/.htaccess', '/.npmrc', '/package.json', '/package-lock.json',
        '/yarn.lock', '/pnpm-lock.yaml', '/tsconfig.json', '/next.config.ts', '/next.config.js',
        '/.github/', '/.vscode/', '/.idea/', '/node_modules/', '/.next/',
      ],
    },
    sitemap: [`${base}/sitemap.xml`, `${base}/sitemap-news.xml`, `${base}/sitemap-videos.xml`],
  };
}
