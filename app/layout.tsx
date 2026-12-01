import type { Metadata } from 'next';
import {canonicalSiteUrl} from '../lib/articles/site-url';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SiteFrame from '../components/SiteFrame';
import { getCategories } from '../lib/db/repository';
import { navigationCategories } from '../lib/public-navigation';
import './globals.css';
import './editorial.css';
import './replay-embeds.css';
import './home-refresh.css';
import './studio-public.css';
import './chatbot.css';

export const metadata: Metadata = {
  metadataBase: new URL(canonicalSiteUrl()),
  alternates:{types:{'application/rss+xml':'/rss.xml'}},
  applicationName: 'TV+ Afrique',
  icons:{icon:[{url:'/identite/logo-tvplus.png',type:'image/png',sizes:'192x192'}],apple:[{url:'/identite/logo-tvplus.png',sizes:'192x192'}]},
  openGraph: { siteName: 'TV+ Afrique', locale: 'fr_GA', type: 'website',url:canonicalSiteUrl(),images:[{url:'/identite/apercu-tvplus.jpg',width:1200,height:630,alt:'TV+ Afrique — L’actualité du Gabon et de l’Afrique'}] },
  twitter:{card:'summary_large_image',images:['/identite/apercu-tvplus.jpg']},
  title: 'TV+ Afrique — L’actualité du Gabon en continu',
  description:
    'Actualités, décryptages, vidéos et direct au Gabon : politique, société, économie, sport et international sur TV+ Afrique.',
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { data } = await getCategories().catch(() => ({ data: [] as string[] }));
  const categories = navigationCategories(data);

  return (
    <html lang="fr">
      <body>
        <SiteFrame
          header={<Header categories={categories} />}
          footer={<Footer categories={categories} />}
        >
          {children}
        </SiteFrame>
      </body>
    </html>
  );
}
