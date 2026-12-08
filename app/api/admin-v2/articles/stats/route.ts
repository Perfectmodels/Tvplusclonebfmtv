import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { handleRoute, ok, ApiError } from '../../../../../lib/api/response';
import { newsroom, usesLwsCatalog } from '../../../../../lib/admin-v2/lws';
export const dynamic = 'force-dynamic';
export const GET = handleRoute(async () => {
  const {actor,db} = await requireV2Api('articles.read_all');
  if (usesLwsCatalog()) return ok(await newsroom(actor,'stats'));
  const states=['published','draft','in_review','approved','scheduled','inactive','archived'];
  // HEAD returns only counts, not thousands of article rows. Keep concurrency bounded.
  const counts:Record<string,number>={};
  for(let i=0;i<states.length;i+=3){
    const batch=states.slice(i,i+3);
    const results=await Promise.all(batch.map(status=>db.from('articles').select('id',{head:true,count:'exact'}).eq('status',status)));
    if(results.some(r=>r.error))throw new ApiError('Impossible de charger les indicateurs.',503,'UNAVAILABLE');
    batch.forEach((status,j)=>counts[status]=results[j].count??0);
  }
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  // Récupérer les 7 articles les plus récents
  const {data: recent} = await db.from('articles').select('id,title,slug,status,updated_at').order('updated_at', {ascending: false, nullsFirst: false}).limit(7);
  return ok({total, counts, recent: recent ?? []});
});
