import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {ApiError} from '../api/response';

export function createAccountAdmin(){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY?.trim()||process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
 if(!url||!key)throw new ApiError('Administration des comptes indisponible.',503,'UNAVAILABLE');
 return createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
}
export function canAssignRole(actorRole:string,role:string){
 return role!=='super_admin'&&(role!=='admin'||actorRole==='super_admin');
}
