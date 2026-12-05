export type YouTubeShow = { id: string; slug: string; title: string };

export type YouTubeVideo = {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    publishedAt?: string;
    thumbnails?: Record<string, { url?: string } | undefined>;
  };
  contentDetails?: { duration?: string };
  liveStreamingDetails?: {
    actualStartTime?: string;
    actualEndTime?: string;
  };
  status?: {
    privacyStatus?: string;
    embeddable?: boolean;
  };
};

export type YouTubeEpisodeInsert = {
  show_id: string;
  title: string;
  description: string;
  aired_at: string;
  duration_seconds: number | null;
  platform: 'youtube';
  external_id: string;
  source_url: string;
  thumbnail_url: string;
  publish_at: string;
  status: 'published';
  is_paid: false;
};

/** Convert an ISO-8601 YouTube duration (PT1H2M3S) to seconds. */
export function parseYouTubeDuration(value?: string): number | null {
  if (!value) return null;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(value);
  if (!match || !match.slice(1).some(Boolean)) return null;
  const seconds = Number(match[1] || 0) * 3600
    + Number(match[2] || 0) * 60
    + Number(match[3] || 0);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.floor(seconds) : null;
}

/** Only public broadcasts with an actual end time are eligible for the replay catalogue. */
export function isCompletedPublicLive(video: YouTubeVideo): boolean {
  const endedAt = video.liveStreamingDetails?.actualEndTime;
  return Boolean(
    endedAt
    && Number.isFinite(Date.parse(endedAt))
    && Date.parse(endedAt) <= Date.now()
    && video.status?.privacyStatus === 'public'
    && video.status.embeddable !== false,
  );
}

export function normalizeShowText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Match a replay against the longest active show name/slug found in its title or description. */
export function matchYouTubeShow(
  video: Pick<YouTubeVideo, 'snippet'>,
  shows: YouTubeShow[],
): YouTubeShow | null {
  const haystack = normalizeShowText(
    [video.snippet?.title, video.snippet?.description].filter(Boolean).join(' '),
  );
  if (!haystack) return null;

  const matches = shows.flatMap((show) => {
    const candidates = [normalizeShowText(show.title), normalizeShowText(show.slug.replace(/-/g, ' '))]
      .filter((candidate) => candidate.length >= 4 && haystack.includes(candidate));
    const score = candidates.reduce((longest, candidate) => Math.max(longest, candidate.length), 0);
    return score ? [{ show, score }] : [];
  });
  matches.sort((a, b) => b.score - a.score || a.show.title.localeCompare(b.show.title));
  return matches[0]?.show ?? null;
}

export function toYouTubeEpisodeInsert(video: YouTubeVideo, showId: string): YouTubeEpisodeInsert | null {
  if (!isCompletedPublicLive(video) || !/^[A-Za-z0-9_-]{11}$/.test(video.id)) return null;
  const title = video.snippet?.title?.trim().slice(0, 200);
  const endedAt = video.liveStreamingDetails?.actualEndTime;
  const airedAt = video.liveStreamingDetails?.actualStartTime || video.snippet?.publishedAt;
  if (!title || !endedAt || !airedAt || !Number.isFinite(Date.parse(airedAt))) return null;

  const thumbnails = video.snippet?.thumbnails ?? {};
  const thumbnail = thumbnails.maxres?.url || thumbnails.standard?.url
    || thumbnails.high?.url || thumbnails.medium?.url || thumbnails.default?.url || '';

  return {
    show_id: showId,
    title,
    description: (video.snippet?.description || '').slice(0, 1600),
    aired_at: new Date(airedAt).toISOString(),
    duration_seconds: parseYouTubeDuration(video.contentDetails?.duration),
    platform: 'youtube',
    external_id: video.id,
    source_url: 'https://www.youtube.com/watch?v=' + video.id,
    thumbnail_url: thumbnail,
    publish_at: new Date(endedAt).toISOString(),
    status: 'published',
    is_paid: false,
  };
}
