import { NextRequest } from 'next/server';
import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { ApiError, handleRoute, ok } from '../../../../../lib/api/response';
import {
  getSproutStats,
  listSproutVideos,
  sproutConfigured,
} from '../../../../../lib/sprout/api';

export const dynamic = 'force-dynamic';

export const GET = handleRoute(async (request: NextRequest) => {
  await requireV2Api('media.upload');
  if (!sproutConfigured()) {
    return ok({ configured: false, items: [], total: 0, page: 1, pageSize: 24, stats: null });
  }

  const params = request.nextUrl.searchParams;
  const page = Math.min(500, Math.max(1, Number(params.get('page')) || 1));
  const pageSize = Math.min(48, Math.max(1, Number(params.get('perPage')) || 24));
  const query = (params.get('query') || '').trim().slice(0, 120);
  const state = (params.get('state') || '').trim();

  const result = await listSproutVideos({ page, pageSize, query, state });
  let stats = null;
  if (!query && page === 1) {
    try {
      stats = await getSproutStats();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      // La liste reste utilisable même si les compteurs échouent.
      console.error('[sprout] statistiques indisponibles', error.message);
    }
  }

  return ok({ configured: true, ...result, stats });
});
