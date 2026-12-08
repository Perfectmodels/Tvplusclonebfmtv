import {AvPageHeader} from '../../components/AvCatalog';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumb from '../../components/Breadcrumb';
import ReplayCatalog from '../../components/video/ReplayCatalog';
import { getPrograms } from '../../lib/db/repository';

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

  return (
    <main className="shell listing-page av-public">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Replays' }]} />
      <AvPageHeader current="/replays" title={show ? `Replays · ${show.name}` : "Replays"} description={show ? `Retrouvez tous les épisodes de ${show.name}.` : "Retrouvez les émissions de TV+ Afrique à la demande."} />
      
      {/* Banner des émissions - filtre visuel par cover */}
      {programs.length > 0 && (
        <nav className="replay-shows-banner" aria-label="Filtrer par émission">
          <Link
            href="/replays"
            className={`replay-show-cover${!show ? ' is-active' : ''}`}
            aria-current={!show ? 'true' : 'false'}
            title="Toutes les émissions"
          >
            <span className="replay-show-cover-image">
              <img src="/logo.png" alt="" loading="lazy" decoding="async" />
            </span>
            <span className="replay-show-cover-label">Toutes</span>
          </Link>
          {programs.filter((p) => p.slug).map((program) => (
            <Link
              key={program.id}
              prefetch={false}
              href={`/replays?emission=${encodeURIComponent(program.slug!)}`}
              className={`replay-show-cover${show?.slug === program.slug ? ' is-active' : ''}`}
              aria-current={show?.slug === program.slug ? 'true' : 'false'}
              title={program.name}
            >
              <span className="replay-show-cover-image">
                {program.image ? <img src={program.image} alt="" loading="lazy" decoding="async" /> : <span className="tvplus-program-placeholder">{program.name}</span>}
              </span>
              <span className="replay-show-cover-label">{program.name}</span>
            </Link>
          ))}
        </nav>
      )}

      <div className="replay-controls">
        {programs.length > 0 && (
          <form action="/replays" className="replay-filter">
            <label htmlFor="replay-show">Émission</label>
            <select id="replay-show" name="emission" className="filter-chip" defaultValue={show?.slug ?? ''}>
              <option value="">Toutes</option>
              {programs.filter((program) => program.slug).map((program) => (
                <option key={program.id} value={program.slug}>{program.name}</option>
              ))}
            </select>
            <button type="submit" className="filter-chip">Filtrer</button>
          </form>
        )}
        <Link href="/replay-emissions" className="direct-cta">Voir toutes les émissions</Link>
      </div>
      <ReplayCatalog programs={programs} show={show} page={page} path="/replays" filter={show?.slug} />
    </main>
  );
}
