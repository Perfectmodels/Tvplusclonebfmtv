import 'server-only';
import type { V2Actor } from '../auth/v2-admin';
import type { createAuthClient } from '../auth/server';
import { ApiError } from '../api/response';

import { usesLwsCatalog } from '../db/lws-public';
export { usesLwsCatalog };

async function lwsFetch<T>(operation: string, data: Record<string, unknown> = {}): Promise<T> {
  const buildPhase = process.env.NEXT_PHASE === 'phase-production-build';
  const endpoint = process.env.LWS_EDITORIAL_API_URL;
  if (!endpoint) {
    if (buildPhase) return { error: 'API LWS non configurée' } as T;
    throw new Error('LWS_EDITORIAL_API_URL manquante.');
  }
  const url = new URL(endpoint);
  const localHosts = new Set(['tvplusafrique.com', 'www.tvplusafrique.com', 'localhost', '127.0.0.1']);
  const secure = url.protocol === 'https:' || localHosts.has(url.hostname);
  if (!secure || url.username || url.password) throw new Error('API LWS HTTPS requise.');

  const serviceKey = process.env.LWS_EDITORIAL_SERVICE_KEY;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (serviceKey) headers['Authorization'] = `Bearer ${serviceKey}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ operation, data }),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (buildPhase) return { error: 'LWS unreachable' } as T;
    throw error;
  }
  if (!response.ok) {
    if (buildPhase) return { error: 'LWS error' } as T;
    await response.body?.cancel().catch(()=>{});
    console.warn('[legacy-editorial] upstream unavailable',{operation,status:response.status});
    throw new ApiError('Ce module dépend encore de l’ancien service éditorial, momentanément indisponible.',503,'UNAVAILABLE');
  }
  return await response.json() as T;
}

export async function newsroom<T>(actor: Pick<V2Actor, 'id' | 'permissions'>, operation: string, params: Record<string, unknown> = {}): Promise<T> {
  // On ajoute l'ID de l'acteur pour l'audit côté LWS
  return lwsFetch<T>(operation, { ...params, actor_id: actor.id });
}

type LwsCategoryRef = { id: string; slug: string; name: string; description: string; position: number; parent_id: string | null };
type LwsMediaRef = {
  id: string; media_url: string; original_path: string; alt_text: string; caption: string;
  credit: string; mime_type: string; width_px: number | null; height_px: number | null;
};

export async function getReferences(
  actor: Pick<V2Actor, 'id' | 'permissions'>,
  db: Awaited<ReturnType<typeof createAuthClient>>,
  categoryId: string | null | undefined,
  mediaId?: string | null,
) {
  if (!categoryId && !mediaId) return { category: null, media: null };
  const result = await newsroom<{ categories: LwsCategoryRef[]; media: LwsMediaRef[] }>(actor, 'lookups', {
    ids: { categories: categoryId ? [categoryId] : [], media: mediaId ? [mediaId] : [] },
  });
  const category = result.categories.find((item) => item.id === categoryId) ?? null;
  const m = result.media.find((item) => item.id === mediaId) ?? null;
  return {
    category,
    media: m ? {
      id: m.id, original_path: m.original_path, media_url: m.media_url || m.original_path,
      alt_text: m.alt_text, caption: m.caption, credit: m.credit,
      mime_type: m.mime_type, width_px: m.width_px, height_px: m.height_px,
    } : null,
  };
}