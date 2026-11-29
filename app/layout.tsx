import type { Metadata } from 'next';
import { canonicalSiteUrl } from '../lib/articles/site-url';
import Header from '../components/Header';
import Footer from '../components/Footer';
import NotificationProvider from '../components/notifications/NotificationProvider';
import SiteFrame from '../components/SiteFrame';
import { getCategories } from '../lib/db/repository';
import { navigationCategories } from '../lib/public-navigation';
import './globals.css';
import './editorial.css';
import './replay-embeds.css';
import './home-refresh.css';
import './studio-public.css';
import './chatbot.css';
import '../components/ui/feedback.css';

export const metadata: Metadata = {
  metadataBase: new URL(canonicalSiteUrl()),
  alternates:{types:{'application/rss+xml':'/rss.xml'}},
  applicationName: 'TV+ Afrique',
  robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large' } },
  twitter: { card: 'summary_large_image' },
  openGraph: { siteName: 'TV+ Afrique', locale: 'fr_GA', type: 'website', title: 'TV+ Afrique — L’actualité du Gabon en continu', description: 'Actualité du Gabon et de l’Afrique, vidéos, replays et direct.' },
  title: 'TV+ Afrique — L’actualité du Gabon en continu',
  description:
    'Actualités, décryptages, vidéos et direct au Gabon : politique, société, économie, sport et international sur TV+ Afrique.',
};

// Keep the shell available even when the editorial database is temporarily slow.
async function loadNavigationCategories(): Promise<string[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const fallback = ['Politique','Économie','Société','Sport','Culture','International','Justice','Éducation','Santé','Environnement','Technologie','Faits divers'];
    const result = await Promise.race([
      getCategories().then(({data}) => data.length ? data : fallback).catch(() => fallback),
      new Promise<string[]>(resolve => { timer = setTimeout(() => resolve(fallback), 3500); }),
    ]);
    return navigationCategories(result);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const categories = await loadNavigationCategories();
  const candidate=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const publicKey=candidate?.startsWith('sb_publishable_')?candidate:undefined;

  return (
    <html lang="fr">
      <body>
        <NotificationProvider url={process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL} publicKey={publicKey}>
        <SiteFrame
          header={<Header categories={categories} />}
          footer={<Footer categories={categories} />}
        >
          {children}
        </SiteFrame>
        </NotificationProvider>
      </body>
    </html>
  );
}
