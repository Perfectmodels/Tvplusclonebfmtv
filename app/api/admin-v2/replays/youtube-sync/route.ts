import { revalidateTag } from 'next/cache';
import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { ApiError, handleRoute, ok } from '../../../../../lib/api/response';
import { syncYouTubeReplays } from '../../../../../lib/youtube/replay-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handleRoute(async () => {
  await requireV2Api('shows.manage');
  try {
    const result = await syncYouTubeReplays();
    if (result.imported > 0) revalidateTag('public-episodes');
    if (result.defaultShowCreated) revalidateTag('public-programs');
    return ok({ success: true, ...result });
  } catch (error) {
    console.error('[youtube-replays] Synchronisation manuelle échouée:', error instanceof Error ? error.message : 'unknown error');
    throw new ApiError('Import YouTube impossible. Vérifiez la configuration, les quotas et la migration des replays.', 503, 'UNAVAILABLE');
  }
});
