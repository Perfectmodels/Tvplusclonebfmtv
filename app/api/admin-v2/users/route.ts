import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {handleRoute,ok,ApiError} from '../../../../lib/api/response';
export const dynamic='force-dynamic';
export const GET=handleRoute(async(request:Request)=>{
 const {actor,db}=await requireV2Api('users.manage');
 if(new URL(request.url).searchParams.get('roles')==='1'){
  const {data,error}=await db.from('roles').select('key,label,permissions').order('position');
  if(error)throw new ApiError('Rôles indisponibles.',503,'UNAVAILABLE');
  return ok({items:(data??[]).filter(r=>r.key!=='super_admin'&&(actor.role==='super_admin'||r.key!=='admin'))});
 }
 const {data,error}=await db.rpc('tvplus_admin_account_directory');
 if(error)throw new ApiError('Annuaire des comptes indisponible.',503,'UNAVAILABLE');
 return ok({items:data??[],total:data?.length??0});
});