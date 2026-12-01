import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {ApiError} from '../api/response';

export async function whatsappDb<T>(actor:{id:string},operation:string,params:{data?:unknown}={}):Promise<T>{
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw new ApiError('Configuration privée WhatsApp manquante.',503,'UNAVAILABLE');
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await db.rpc('tvplus_whatsapp',{actor:actor.id,operation,payload:params.data??{}});
  if(error?.code==='42501')throw new ApiError('Accès refusé.',403,'UNAUTHORIZED');
  if(error?.code==='P0001')throw new ApiError('Consentement requis ou contact désinscrit.',409,'CONFLICT');
  if(error)throw new ApiError('Service WhatsApp indisponible.',503,'UNAVAILABLE');
  return data as T;
}
