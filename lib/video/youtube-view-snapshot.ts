/** Parse a snapshot from the public, read-only provider cache. */
export type YoutubeReplayViewSnapshot = {
  videoId: string;
  views: number;
  updatedAt: string;
  stale: boolean;
};
export const YOUTUBE_VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;
export const REPLAY_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseYoutubeReplayViewSnapshot(
  row: unknown,
  expectedVideoId?: string,
  now = Date.now(),
): YoutubeReplayViewSnapshot | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as Record<string, unknown>;
  const videoId = record.video_id;
  if (typeof videoId !== 'string' || !YOUTUBE_VIDEO_ID.test(videoId) ||
      (expectedVideoId && videoId !== expectedVideoId)) return null;
  const raw = record.view_count;
  if (!(typeof raw === 'number' || (typeof raw === 'string' && /^\d+$/.test(raw)))) return null;
  const views = Number(raw);
  if (!Number.isSafeInteger(views) || views < 0) return null;
  if (typeof record.fetched_at !== 'string') return null;
  const fetchedAt = Date.parse(record.fetched_at);
  // Never treat a corrupt or old value as a current count.
  if (!Number.isFinite(fetchedAt) || fetchedAt > now + 60_000 || now - fetchedAt > 24*60*60_000) return null;
  return {videoId, views, updatedAt: new Date(fetchedAt).toISOString(), stale: now - fetchedAt > 10*60_000};
}
