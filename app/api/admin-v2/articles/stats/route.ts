import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { handleRoute, ok, ApiError } from '../../../../../lib/api/response';
import { newsroom, usesLwsCatalog } from '../../../../../lib/admin-v2/lws';
export const dynamic = 'force-dynamic';
export const GET = handleRoute(async (request:Request) => {
  const {actor,db} = await requireV2Api('articles.read_all');
  if (usesLwsCatalog()) return ok(await newsroom(actor,'stats'));
  const p=new URL(request.url).searchParams,scope=p.get('scope')??'all',author=p.get('author')??'',original=(p.get('original')??'').trim().slice(0,200);
  const states=['published','draft','in_review','approved','scheduled','inactive','archived'];
  // HEAD returns only counts, not thousands of article rows. Keep concurrency bounded.
  const counts:Record<string,number>={};
  for(let i=0;i<states.length;i+=3){
    const batch=states.slice(i,i+3);
    const results=await Promise.all(batch.map(status=>{let q=db.from('articles').select('id',{head:true,count:'exact'}).eq('status',status);if(scope==='mine')q=q.eq('author_id',actor.id).is('source_post_id',null);else if(scope==='team')q=q.is('source_post_id',null);else if(scope==='archive'){q=q.not('source_post_id','is',null);if(original)q=q.eq('source_author_name',original);}if(scope!=='mine'&&/^[\\da-f-]{36}$/i.test(author))q=q.eq('author_id',author);return q;}));
    if(results.some(r=>r.error))throw new ApiError('Impossible de charger les indicateurs.',503,'UNAVAILABLE');
    batch.forEach((status,j)=>counts[status]=results[j].count??0);
  }
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  // Récupérer les 7 articles les plus récents
  const {data: recent} = await db.from('articles').select('id,title,slug,status,updated_at').order('updated_at', {ascending: false, nullsFirst: false}).limit(7);
  return ok({total, counts, recent: recent ?? []});
});
