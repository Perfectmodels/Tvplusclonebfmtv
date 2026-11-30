import {requireV2Api} from '../../../../../lib/auth/v2-admin';
import {handleRoute,ok,ApiError} from '../../../../../lib/api/response';
export const dynamic='force-dynamic';
export const GET=handleRoute(async()=>{
 const {db}=await requireV2Api('articles.read_all');
 const {data,error}=await db.rpc('tvplus_author_directory_stats');
 if(error||!data)throw new ApiError('Statistiques des rédacteurs indisponibles.',503,'UNAVAILABLE');
 return ok(data);
});