import 'server-only';
import { createClient } from '@supabase/supabase-js';
import {
  isCompletedPublicLive,
  matchYouTubeShow,
  toYouTubeEpisodeInsert,
  type YouTubeShow,
  type YouTubeVideo,
} from './replay-sync-core';

const API_ROOT = 'https://youtube.googleapis.com/youtube/v3';
const REQUEST_TIMEOUT_MS = 12_000;
const MAX_PAGE_SIZE = 50;

type ApiEnvelope<T> = { items?: T[]; nextPageToken?: string };
type YouTubeChannel = {
  snippet?: { title?: string };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
};
type YouTubePlaylistItem = { snippet?: { resourceId?: { videoId?: string } } };

function getYouTubeApiKey(): string {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key || key.trim().length < 20) throw new Error('YOUTUBE_API_KEY is missing or invalid.');
  return key.trim();
}

function getAdminDatabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required for replay imports.');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function youtubeGet<T>(resource: string, params: Record<string, string>): Promise<ApiEnvelope<T>> {
  const url = new URL(API_ROOT + '/' + resource);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set('key', getYouTubeApiKey());

  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { Accept: 'application/json' },
  });
  const body = await response.json().catch(() => ({})) as {
    items?: T[];
    nextPageToken?: string;
    error?: { message?: string; errors?: { reason?: string }[] };
  };
  if (!response.ok) {
    const reason = body.error?.errors?.[0]?.reason || 'youtube_api_error';
    throw new Error('YouTube API request failed (' + response.status + ', ' + reason + ').');
  }
  return body;
}

async function getChannelUploads(handle: string): Promise<{ playlistId: string; title: string }> {
  const result = await youtubeGet<YouTubeChannel>('channels', {
    part: 'snippet,contentDetails',
    forHandle: handle,
    maxResults: '1',
  });
  const channel = result.items?.[0];
  const playlistId = channel?.contentDetails?.relatedPlaylists?.uploads;
  if (!playlistId) throw new Error('The configured YouTube channel handle could not be resolved.');
  return { playlistId, title: channel?.snippet?.title || handle };
}

async function listRecentUploadIds(playlistId: string, maxPages: number): Promise<{ ids: string[]; pages: number; hasMore: boolean }> {
  const ids: string[] = [];
  let pageToken = '';
  let pages = 0;
  let hasMore = false;

  while (pages < maxPages) {
    const params: Record<string, string> = {
      part: 'snippet',
      playlistId,
      maxResults: String(MAX_PAGE_SIZE),
    };
    if (pageToken) params.pageToken = pageToken;
    const result = await youtubeGet<YouTubePlaylistItem>('playlistItems', params);
    for (const item of result.items ?? []) {
      const id = item.snippet?.resourceId?.videoId;
      if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) ids.push(id);
    }
    pages += 1;
    pageToken = result.nextPageToken || '';
    if (!pageToken) break;
    hasMore = true;
  }

  return { ids: [...new Set(ids)], pages, hasMore };
}

async function getVideoDetails(ids: string[]): Promise<YouTubeVideo[]> {
  const videos: YouTubeVideo[] = [];
  for (let start = 0; start < ids.length; start += MAX_PAGE_SIZE) {
    const batch = ids.slice(start, start + MAX_PAGE_SIZE);
    const result = await youtubeGet<YouTubeVideo>('videos', {
      part: 'snippet,contentDetails,liveStreamingDetails,status',
      id: batch.join(','),
      maxResults: String(batch.length),
    });
    videos.push(...(result.items ?? []));
  }
  return videos;
}

async function getActiveShows(db: ReturnType<typeof getAdminDatabase>): Promise<YouTubeShow[]> {
  const { data, error } = await db.from('shows')
    .select('id,slug,title')
    .eq('is_active', true)
    .order('position', { ascending: true })
    .limit(200);
  if (error) throw new Error('Could not load active TV+ shows.');
  return (data ?? []) as YouTubeShow[];
}

async function ensureDefaultShow(db: ReturnType<typeof getAdminDatabase>): Promise<{ show: YouTubeShow; created: boolean }> {
  const slug = (process.env.YOUTUBE_DEFAULT_SHOW_SLUG || 'directs-tv-plus-afrique')
    .toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100)
    || 'directs-tv-plus-afrique';
  const title = 'Directs TV+ Afrique';
  const { data: existing, error: lookupError } = await db.from('shows')
    .select('id,slug,title,is_active')
    .eq('slug', slug)
    .maybeSingle();
  if (lookupError) throw new Error('Could not check the default replay show.');
  if (existing) {
    if (!existing.is_active) {
      const { error } = await db.from('shows').update({ is_active: true }).eq('id', existing.id);
      if (error) throw new Error('Could not activate the default replay show.');
    }
    return { show: { id: existing.id, slug: existing.slug, title: existing.title }, created: false };
  }

  const { data, error } = await db.from('shows').insert({
    slug,
    title,
    tagline: 'Les directs de la chaîne à retrouver à la demande',
    description: 'Retrouvez les rediffusions des directs publiés sur la chaîne officielle YouTube de TV+ Afrique.',
    schedule_label: 'À la demande',
    host_name: 'La rédaction TV+',
    frequency: 'En continu',
    is_active: true,
    position: 999,
  }).select('id,slug,title').single();
  if (error || !data) throw new Error('Could not create the default replay show.');
  return { show: data as YouTubeShow, created: true };
}

export type YouTubeReplaySyncResult = {
  channel: string;
  uploadsRead: number;
  pagesRead: number;
  hasMoreUploads: boolean;
  completedLivesFound: number;
  imported: number;
  alreadyPresent: number;
  defaultShowCreated: boolean;
  unmatched: number;
};

export async function syncYouTubeReplays(): Promise<YouTubeReplaySyncResult> {
  const handle = (process.env.YOUTUBE_CHANNEL_HANDLE || '@TVAfrique-g6f').trim();
  if (!/^@?[A-Za-z0-9._-]{3,100}$/.test(handle)) throw new Error('YOUTUBE_CHANNEL_HANDLE is invalid.');
  const maxPages = Math.max(1, Math.min(10, Number.parseInt(process.env.YOUTUBE_IMPORT_MAX_PAGES || '5', 10) || 5));
  const db = getAdminDatabase();
  const channel = await getChannelUploads(handle.startsWith('@') ? handle : '@' + handle);
  const uploads = await listRecentUploadIds(channel.playlistId, maxPages);
  if (!uploads.ids.length) {
    return {
      channel: channel.title, uploadsRead: 0, pagesRead: uploads.pages,
      hasMoreUploads: uploads.hasMore, completedLivesFound: 0, imported: 0,
      alreadyPresent: 0, defaultShowCreated: false, unmatched: 0,
    };
  }

  const videos = await getVideoDetails(uploads.ids);
  const completed = videos.filter(isCompletedPublicLive);
  if (!completed.length) {
    return {
      channel: channel.title, uploadsRead: uploads.ids.length, pagesRead: uploads.pages,
      hasMoreUploads: uploads.hasMore, completedLivesFound: 0, imported: 0,
      alreadyPresent: 0, defaultShowCreated: false, unmatched: 0,
    };
  }

  const shows = await getActiveShows(db);
  const matched = completed.map((video) => ({ video, show: matchYouTubeShow(video, shows) }));
  const unmatched = matched.filter((entry) => !entry.show).length;
  let defaultShowCreated = false;
  let defaultShow: YouTubeShow | null = null;
  if (unmatched) {
    const fallback = await ensureDefaultShow(db);
    defaultShow = fallback.show;
    defaultShowCreated = fallback.created;
  }

  const rows = matched.flatMap(({ video, show }) => {
    const target = show || defaultShow;
    if (!target) return [];
    const row = toYouTubeEpisodeInsert(video, target.id);
    return row ? [row] : [];
  });

  if (!rows.length) {
    return {
      channel: channel.title, uploadsRead: uploads.ids.length, pagesRead: uploads.pages,
      hasMoreUploads: uploads.hasMore, completedLivesFound: completed.length, imported: 0,
      alreadyPresent: 0, defaultShowCreated, unmatched,
    };
  }

  const { data, error } = await db.from('episodes')
    .upsert(rows, { onConflict: 'platform,external_id', ignoreDuplicates: true })
    .select('external_id');
  if (error) throw new Error('Could not save YouTube replays. Apply the additive episodes idempotency migration first.');
  const imported = data?.length ?? 0;
  return {
    channel: channel.title,
    uploadsRead: uploads.ids.length,
    pagesRead: uploads.pages,
    hasMoreUploads: uploads.hasMore,
    completedLivesFound: completed.length,
    imported,
    alreadyPresent: Math.max(0, rows.length - imported),
    defaultShowCreated,
    unmatched,
  };
}
