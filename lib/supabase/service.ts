import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {ApiError} from '../api/response';
export function createServiceClient(){
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw new ApiError('Configuration privée Supabase manquante.',503,'UNAVAILABLE');
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
