import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumb from '../../components/Breadcrumb';
import ReplayAlbum from '../../components/video/ReplayAlbum';
import { getEpisodes, getPrograms } from '../../lib/db/repository';

export const revalidate = 60;

export default async function ReplaysPage({
  searchParams,
}: {
  searchParams: Promise<{ emission?: string | string[]; page?: string | string[] }>;
}) {
  const [{ emission, page }, { data: programs }] = await Promise.all([
    searchParams,
    getPrograms().catch((error: unknown) => {
      console.error('Chargement des émissions de replay', error);
      return { data: [] };
    }),
  ]);
  const show = programs.find((program) => program.slug === emission);
  if (typeof emission === 'string' && emission && !show) notFound();
  const parsedPage = typeof page === 'string' && /^[1-9]\d{0,7}$/.test(page) ? Number(page) : 1;
  const episodesResult = await getEpisodes(25, show?.id, (parsedPage - 1) * 24).catch((error: unknown) => {
    console.error('Chargement des replays', error);
    return null;
  });

  return (
    <main className="shell listing-page av-public">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Replays' }]} />
      <header className="replays-page-header">
        <h1>{show ? show.name : 'Replays'}</h1>
        <p>{show ? `Tous les épisodes disponibles de ${show.name}.` : 'Retrouvez les émissions de TV+ Afrique à la demande.'}</p>
      </header>

      {programs.length > 0 && (
        <nav className="replay-show-filter" aria-label="Émissions">
          <Link
            href="/replays"
            className="replay-show-chip"
            aria-current={!show ? 'page' : undefined}
          >
            Tout
          </Link>
          {programs.filter((p) => p.slug).map((program) => (
            <Link
              key={program.id}
              href={`/replays?emission=${encodeURIComponent(program.slug!)}`}
              className="replay-show-chip"
              aria-current={show?.slug === program.slug ? 'page' : undefined}
              title={program.name}
            >
              {program.name}
            </Link>
          ))}
        </nav>
      )}

      <ReplayAlbum
        programs={programs}
        episodes={episodesResult?.error ? [] : episodesResult?.data ?? []}
        hasMore={Boolean(episodesResult?.data && episodesResult.data.length > 24)}
        show={show}
        page={page}
        path="/replays"
        filter={show?.slug}
      />
    </main>
  );
}
