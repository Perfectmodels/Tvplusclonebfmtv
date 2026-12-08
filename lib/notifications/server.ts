import 'server-only';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import {getUser,getProfile} from '../auth/server';
export type AdminNoticeKind='success'|'error'|'warning'|'info';
export type AdminNoticeInput={requestId:string;kind:AdminNoticeKind;title:string;message:string;action:string;resource:string;href:string};
let singleton:SupabaseClient|null=null;
function client(){
 const url=process.env.SUPABASE_URL?.trim();
 const key=process.env.SUPABASE_SECRET_KEY?.trim()||process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
 if(!url||!key)throw new Error('Configuration du service de notifications indisponible.');
 if(!singleton)singleton=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
 return singleton;
}
export function adminNotificationsClient(){return client();}
/** Persist only server-confirmed outcomes. The secret key never leaves this module. */
export async function recordAdminNotification(input:AdminNoticeInput){
 try{
  const user=await getUser();if(!user)return;
  const profile=await getProfile(user);if(!profile?.permissions?.length)return;
  const {error}=await client().from('admin_action_notifications').insert({
   user_id:user.id,request_id:input.requestId,kind:input.kind,title:input.title.slice(0,120),
   message:input.message.slice(0,600),action:input.action.slice(0,80),resource:input.resource.slice(0,80),href:input.href.slice(0,240),
  });
  if(error)throw error;
 }catch(error){
  console.warn('[admin-notification] persistence failed',{requestId:input.requestId,type:error instanceof Error?error.name:'unknown'});
 }
}
