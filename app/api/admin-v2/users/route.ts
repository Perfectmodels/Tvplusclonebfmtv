import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {createAccountAdmin} from '../../../../lib/auth/account-admin';
import {handleRoute,ok,ApiError} from '../../../../lib/api/response';
export const dynamic='force-dynamic';
export const GET=handleRoute(async(request:Request)=>{
 const {db,actor}=await requireV2Api('users.manage');
 if(new URL(request.url).searchParams.get('roles')==='1'){
  const {data,error}=await db.from('roles').select('key,label,permissions').order('key');
  if(error)throw new ApiError('Rôles indisponibles.',503,'UNAVAILABLE');
  return ok({items:(data??[]).filter(r=>r.key!=='super_admin'&&(actor.role==='super_admin'||r.key!=='admin'))});
 }
 const {data:profiles,error}=await db.from('profiles').select('id,full_name,role,is_active,created_at').order('created_at',{ascending:false}).limit(1000);
 if(error)throw new ApiError('Profils indisponibles.',503,'UNAVAILABLE');
 const admin=createAccountAdmin();
 const accounts=new Map<string,{email:string;confirmed:boolean;last_sign_in_at:string|null;pending_role:string|null}>();
 for(let page=1;page<=20;page++){
  const result=await admin.auth.admin.listUsers({page,perPage:1000});
  if(result.error)throw new ApiError('Comptes Auth indisponibles.',503,'UNAVAILABLE');
  for(const u of result.data.users)accounts.set(u.id,{email:u.email??'',confirmed:Boolean(u.email_confirmed_at),last_sign_in_at:u.last_sign_in_at??null,pending_role:typeof u.app_metadata?.tvplus_pending_role==='string'?u.app_metadata.tvplus_pending_role:null});
  if(result.data.users.length<1000||profiles?.every(p=>accounts.has(p.id)))break;
 }
 const items=(profiles??[]).map(p=>({...p,...(accounts.get(p.id)??{email:'',confirmed:false,last_sign_in_at:null,pending_role:null})}));
 return ok({items,total:items.length});
});
