import { requireV2Api } from '../../../../lib/auth/v2-admin';
import { handleRoute, ok, ApiError } from '../../../../lib/api/response';
export const dynamic = 'force-dynamic';
export const GET = handleRoute(async () => {
 const {db}=await requireV2Api('articles.review');
 const {data,error}=await db.rpc('tvplus_newsroom_report');
 if(error||!data)throw new ApiError('Rapports rédactionnels momentanément indisponibles.',503,'UNAVAILABLE');
 return ok(data);
});
