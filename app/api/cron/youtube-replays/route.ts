import { NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { ApiError, handleRoute, ok } from '../../../../lib/api/response';
import { syncYouTubeReplays } from '../../../../lib/youtube/replay-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const expected = Buffer.from(secret);
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export const GET = handleRoute(async (request: NextRequest) => {
  if (!process.env.CRON_SECRET) throw new ApiError('Configuration du cron manquante.', 503, 'CONFIG_MISSING');
  if (!isAuthorized(request)) throw new ApiError('Accès non autorisé.', 401, 'UNAUTHORIZED');
  try {
    const result = await syncYouTubeReplays();
    if (result.imported > 0) revalidateTag('public-episodes');
    if (result.defaultShowCreated) revalidateTag('public-programs');
    return ok({ success: true, ...result });
  } catch (error) {
    console.error('[youtube-replays] Synchronisation échouée:', error instanceof Error ? error.message : 'unknown error');
    throw new ApiError('Synchronisation YouTube indisponible. Vérifiez la configuration, les quotas et la migration des replays.', 503, 'UNAVAILABLE');
  }
});

export const POST = GET;
