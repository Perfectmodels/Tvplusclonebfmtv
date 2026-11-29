import Breadcrumb from '../../components/Breadcrumb';
import { AvPageHeader } from '../../components/AvCatalog';
import VideoFeed, { type FeedItem } from '../../components/video/VideoFeed';
import { listCatalog } from '../../lib/media/catalog';
import ProgramGrid from '../../components/video/ProgramGrid';
import { getPrograms } from '../../lib/db/repository';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Espace vidéo — TV+ Afrique', alternates: { canonical: '/videos' } };

export default async function VideosPage() {
  const [reels, reports, programs, podcasts] = await Promise.all([
    listCatalog('reel', 24, 1).catch(() => ({ items: [] })),
    listCatalog('reportage', 24, 1).catch(() => ({ items: [] })),
    getPrograms().catch(() => ({ data: [] })),
    listCatalog('podcast', 12, 1).catch(() => ({ items: [] })),
  ]);

  const feed: FeedItem[] = [
    ...reels.items.map(item => ({
      id: item.id,
      title: item.title,
      source: item.source_url,
      cover: item.thumbnail_url,
      kind: 'reel' as const,
      category: 'TV+ Reels',
      href: '/media/' + item.id,
    })),
    ...reports.items.map(item => ({
      id: item.id,
      title: item.title,
      source: item.source_url,
      cover: item.thumbnail_url,
      kind: 'reportage' as const,
      category: item.category || 'Reportage',
      href: '/media/' + item.id,
    })),
    ...podcasts.items.map(item => ({
      id: item.id,
      title: item.title,
      source: item.source_url,
      cover: item.thumbnail_url,
      kind: 'podcast' as const,
      category: item.category || 'Podcast',
      href: '/media/' + item.id,
    })),
  ].filter(item => Boolean(item.source));

  return (
    <main className="shell listing-page av-public">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Espace vidéo' }]} />
      <AvPageHeader current="/videos" title="Espace vidéo" description="Retrouvez les émissions, les reels, les reportages et les podcasts de TV+ Afrique." />
      <section className="editorial-section" aria-label="Émissions et replays"><div className="section-head has-rule"><h2>Les émissions</h2></div><ProgramGrid programs={programs.data}/></section>
      <VideoFeed items={feed} />
    </main>
  );
}
