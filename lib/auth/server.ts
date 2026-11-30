import 'server-only';
import {cache} from 'react';
import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {type Permission} from './permissions';
import {ApiError} from '../api/response';
export type AuthUser={id:string;email?:string;created_at?:string;user_metadata?:Record<string,unknown>};
export type AuthProfile={id:string;email:string;full_name:string|null;role:string;created_at:string;is_active?:boolean;avatar_url?:string|null;bio?:string;permissions?:string[]};
export async function createAuthClient(bounded=false){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)throw new Error('Configuration Supabase manquante.');
 const store=await cookies();
 return createServerClient(url,key,{
  ...(bounded?{global:{fetch:(input:RequestInfo|URL,init?:RequestInit)=>fetch(input,{...init,signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(4000)]):AbortSignal.timeout(4000)})}}:{}),
  cookies:{getAll:()=>store.getAll(),setAll(items){try{items.forEach(({name,value,options})=>store.set(name,value,options));}catch{/* Le middleware renouvelle les cookies pour les Server Components. */}}}});
}
function unavailable(){return new ApiError('Le service de connexion est momentanément indisponible. Réessayez sans fermer votre travail.',503,'UNAVAILABLE');}
function transient(error:{status?:number;code?:string}|null){return !!error&&(!error.status||error.status>=500||error.status===429);}
const identity=cache(async()=>{
 const db=await createAuthClient(true);
 const {data:{user},error}=await db.auth.getUser();
 if(transient(error))throw unavailable();
 if(error||!user?.email_confirmed_at||typeof user.app_metadata?.tvplus_pending_role==='string')return null;
 if(user.app_metadata?.tvplus_managed_account===true){
  const {data:claims,error:claimsError}=await db.auth.getClaims();
  if(transient(claimsError))throw unavailable();
  const metadata=claims?.claims?.app_metadata as Record<string,unknown>|undefined;
  if(claimsError||typeof user.app_metadata.tvplus_activation_id!=='string'||metadata?.tvplus_activation_id!==user.app_metadata.tvplus_activation_id)return null;
 }
 const {data:p,error:pe}=await db.from('profiles').select('id,full_name,role,is_active,created_at,avatar_url,bio').eq('id',user.id).maybeSingle();
 if(pe)throw unavailable();
 if(pe||!p||p.is_active!==true)return null;
 const {data:r,error:re}=await db.from('roles').select('permissions').eq('key',p.role).maybeSingle();
 if(re)throw unavailable();
 if(re||!r||!Array.isArray(r.permissions))return null;
 const profile:AuthProfile={...p,email:user.email??'',permissions:r.permissions.filter((x:unknown):x is string=>typeof x==='string')};
 return {user,profile};
});
export async function getUser():Promise<AuthUser|null>{return (await identity())?.user??null;}
export async function getProfile(existingUser?:AuthUser|null):Promise<AuthProfile|null>{const i=await identity();if(!i||existingUser===null||(existingUser&&existingUser.id!==i.user.id))return null;return i.profile;}
export async function requireUser(){const user=await getUser();if(!user)redirect('/connexion');return user;}
export async function requireAdmin(){const user=await requireUser(),profile=await getProfile(user);if(!profile||!['admin','super_admin'].includes(profile.role))redirect('/acces-refuse');return {user,profile};}
export async function hasPermission(permission:Permission){const p=await getProfile();return !!p?.permissions?.includes(permission);}
export async function requirePermission(permission:Permission){const {user,profile}=await requireAdmin();if(!profile.permissions?.includes(permission))redirect('/acces-refuse');return {user,profile};}
