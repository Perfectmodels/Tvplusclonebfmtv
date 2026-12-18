import Link from 'next/link';
import { Play } from 'lucide-react';
import { replayPath } from '../../lib/video/replay-urls';
import type { PublicEpisode } from '../../lib/db/repository';
import type { Program } from '../../lib/extra';
import { parseVideoUrl } from '../../lib/video/providers';

const pageSize = 24;

type ReplayAlbumProps = {
  programs: Program[];
  show?: Program;
  page?: string | string[];
  path: string;
  filter?: string;
  episodes: PublicEpisode[];
  hasMore: boolean;
};

type EpisodeItem = {
  id: string;
  title: string;
  image: string;
  meta: string;
  href: string;
  playable: boolean;
  programId: string | null;
};

export default function ReplayAlbum({
  programs,
  show,
  page: requestedPage,
  path,
  filter,
  episodes,
  hasMore,
}: ReplayAlbumProps) {
  const parsedPage = Number(requestedPage);
  const page =
    typeof requestedPage === 'string' && /^[1-9]\d{0,7}$/.test(requestedPage) ? parsedPage : 1;
  const programsById = new Map(programs.map((program) => [program.id, program]));
  const itemsByShow = new Map<string, { program: Program; episodes: EpisodeItem[] }>();

  episodes.slice(0, pageSize).forEach((episode) => {
    const program = episode.programId ? programsById.get(episode.programId) : undefined;
    if (!program) return;
    if (!itemsByShow.has(program.id)) itemsByShow.set(program.id, { program, episodes: [] });
    itemsByShow.get(program.id)!.episodes.push({
      id: episode.id,
      title: episode.title,
      image: episode.thumbnail || program.image || '/logo.png',
      meta: new Date(episode.publishedAt).toLocaleDateString('fr-FR', {
        timeZone: 'Africa/Libreville',
      }),
      href: replayPath(episode),
      playable: Boolean(parseVideoUrl(episode.videoUrl)),
      programId: episode.programId,
    });
  });

  function pageHref(target: number) {
    const params = new URLSearchParams();
    if (filter) params.set('emission', filter);
    if (target > 1) params.set('page', String(target));
    return params.size ? path + '?' + params.toString() : path;
  }

  const groups = show ? [...itemsByShow.values()] : [...itemsByShow.values()].sort((a, b) =>
    a.program.name.localeCompare(b.program.name, 'fr', { sensitivity: 'base' })
  );

  if (groups.length === 0) {
    return (
      <p className="empty-state">
        {page > 1 ? 'Aucun épisode sur cette page.' : 'Aucun replay disponible pour le moment.'}
      </p>
    );
  }

  const featured = groups[0]?.episodes[0];
  const featuredProgram = featured ? groups.find((group) =>
    group.episodes.some((episode) => episode.id === featured.id)
  )?.program : undefined;

  return (
    <section className="replay-albums">
      {featured && !show && (
        <article className="replay-feature">
          {featured.image && <img className="replay-feature-backdrop" src={featured.image} alt="" />}
          <div className="replay-feature-shade" />
          <div className="replay-feature-copy">
            {featuredProgram && <span className="replay-feature-kicker">{featuredProgram.name}</span>}
            <h2>{featured.title}</h2>
            <p>{featured.meta ? `Publié le ${featured.meta}` : 'Dernier replay disponible'}</p>
            <Link href={featured.href} prefetch={false} className="replay-feature-action">
              <Play size={17} fill="currentColor" aria-hidden="true" />
              Regarder
            </Link>
          </div>
        </article>
      )}
      {groups.map(({ program, episodes }) => (
        <article key={program.id} className="replay-album">
          <div className="replay-album-head">
            <div className="replay-album-info">
              <Link
                href={program.slug ? `/replays?emission=${encodeURIComponent(program.slug)}` : '/replays'}
                prefetch={false}
                className="replay-album-title"
              >
                {program.name}
              </Link>
              <span className="replay-album-count">
                {episodes.length} épisode{episodes.length > 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <div className="replay-album-grid">
            {episodes.map((episode) => (
              <Link
                key={episode.id}
                href={episode.href}
                prefetch={false}
                className="replay-album-episode"
                aria-label={`Regarder ${episode.title}`}
              >
                <span className="replay-album-episode-thumb">
                  <img src={episode.image} alt="" loading="lazy" decoding="async" />
                  <span className="replay-album-episode-play">
                    <Play size={16} fill="#fff" aria-hidden="true" />
                    <span className="replay-album-episode-play-label">Voir le replay</span>
                  </span>
                  {episode.meta && <span className="replay-album-episode-meta">{episode.meta}</span>}
                </span>
                <strong className="replay-album-episode-title">{episode.title}</strong>
              </Link>
            ))}
          </div>
        </article>
      ))}

      {(page > 1 || hasMore) && (
        <nav className="replay-album-pagination" aria-label="Pages des replays">
          {page > 1 && (
            <Link className="replay-album-chip" href={pageHref(page - 1)}>
              Page précédente
            </Link>
          )}
          <span className="replay-album-chip is-current">Page {page}</span>
          {hasMore && (
            <Link className="replay-album-chip" href={pageHref(page + 1)}>
              Page suivante
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
