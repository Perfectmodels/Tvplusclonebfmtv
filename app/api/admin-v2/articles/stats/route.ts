import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { handleRoute, ok, ApiError } from '../../../../../lib/api/response';
import { newsroom, usesLwsCatalog } from '../../../../../lib/admin-v2/lws';
export const dynamic = 'force-dynamic';
export const GET = handleRoute(async () => {
  const {actor,db} = await requireV2Api('articles.read_all');
  if (usesLwsCatalog()) return ok(await newsroom(actor,'stats'));
  // Une seule requête PostgREST : select la colonne 'status' avec count:'exact'
  // retourne le décompte par statut (fonctionne comme un GROUP BY).
  const {data, error} = await db.from('articles').select('status', {count: 'exact'});
  if (error) throw new ApiError('Impossible de charger les indicateurs.',503,'UNAVAILABLE');
  // data est un tableau {status, count} - construire l'object de counts
  const counts: Record<string, number> = {};
  const states = ['published','draft','in_review','approved','scheduled','inactive','archived'];
  states.forEach(s => { counts[s] = 0; });
  if (data && Array.isArray(data)) {
    ;(data as any[]).forEach((item: any) => {
      if (item.status && counts.hasOwnProperty(item.status)) counts[item.status] = item.count ?? 0;
    });
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  // Récupérer les 7 articles les plus récents
  const {data: recent} = await db.from('articles').select('id,title,slug,status,updated_at').order('updated_at', {ascending: false, nullsFirst: false}).limit(7);
  return ok({total, counts, recent: recent ?? []});
});
