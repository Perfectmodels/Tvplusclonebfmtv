import 'server-only';
import {unstable_cache} from 'next/cache';
import {getTvplusV2PublicClient} from '../db/v2-public';
import {parseYoutubeReplayViewSnapshot, REPLAY_UUID, YOUTUBE_VIDEO_ID} from './youtube-view-snapshot';

/** Fetch the last official YouTube Data API snapshot, never a local click/play total.
 * API keys stay in the existing replay importer Vault; no new client secret.
 */
const fetchSnapshot = unstable_cache(async (episodeId: string) => {
  const {data,error} = await getTvplusV2PublicClient().from('replay_youtube_stats')
    .select('video_id,view_count,fetched_at')
    .eq('episode_id',episodeId).maybeSingle();
  if(error) throw new Error('Statistiques YouTube indisponibles.');
  return data;
}, ['tvplus-public-youtube-replay-stats-v1'],{revalidate:60});

export async function getYoutubeReplayViewCount(episodeId: string, expectedVideoId?: string) {
  if(!REPLAY_UUID.test(episodeId) || (expectedVideoId && !YOUTUBE_VIDEO_ID.test(expectedVideoId))) return null;
  try {
    return parseYoutubeReplayViewSnapshot(await fetchSnapshot(episodeId), expectedVideoId);
  } catch {
    // Unavailability stays unavailable: never substitute zero or local site views.
    return null;
  }
}
