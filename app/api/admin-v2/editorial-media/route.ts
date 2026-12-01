import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {ApiError,handleRoute,ok} from '../../../../lib/api/response';
export const dynamic='force-dynamic';
// Compatibilité en lecture. Les écritures passent par le Studio et ses transitions.
export const GET=handleRoute(async(request:Request)=>{
  const {db}=await requireV2Api('shows.manage');
  const rawPage=Number(new URL(request.url).searchParams.get('page'));
  const page=Number.isSafeInteger(rawPage)?Math.min(2000,Math.max(1,rawPage)):1;
  const pageSize=50;
  const {data,count,error}=await db.from('editorial_media')
    .select('id,kind,title,description,category,source_url,thumbnail_url,duration_seconds,published_at,status',{count:'exact'})
    .order('updated_at',{ascending:false}).order('id').range((page-1)*pageSize,page*pageSize-1);
  if(error)throw new ApiError('Catalogue indisponible.',503,'UNAVAILABLE');
  return ok({items:data??[],total:count??0,page,pageSize});
});
export const POST=handleRoute(async()=>{await requireV2Api('shows.manage');throw new ApiError('Utilisez le Studio audiovisuel.',409,'CONFLICT');});
export const PATCH=POST;
