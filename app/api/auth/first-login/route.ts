import {NextRequest} from 'next/server';
import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {createAuthClient} from '../../../../lib/auth/server';
import {createAccountAdmin} from '../../../../lib/auth/account-admin';
import {ApiError,handleRoute,ok} from '../../../../lib/api/response';
import {parseJson} from '../../../../lib/api/validate';
import {rateLimit} from '../../../../lib/api/rate-limit';
export const dynamic='force-dynamic';
const schema=z.object({currentPassword:z.string().min(6).max(200),password:z.string().min(10).max(200).regex(/\d/)});
export const POST=handleRoute(async(req:NextRequest)=>{
 if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 const p=parseJson(schema,await req.json()),db=await createAuthClient(),{data:{user}}=await db.auth.getUser();
 if(!user?.email||!user.email_confirmed_at||typeof user.app_metadata?.tvplus_pending_role!=='string')throw new ApiError('Première connexion non disponible.',403,'UNAUTHORIZED');
 rateLimit(req,{prefix:'first-login',subject:user.id,limit:5,windowMs:600000});
 if(p.currentPassword===p.password)throw new ApiError('Choisissez un mot de passe différent.',400);
 const admin=createAccountAdmin();
 const {data:profile,error:profileError}=await admin.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
 if(profileError||!profile?.is_active||profile.role!=='reader')throw new ApiError('Profil indisponible.',403,'UNAUTHORIZED');
 const {data:reauth,error:authError}=await db.auth.signInWithPassword({email:user.email,password:p.currentPassword});
 if(authError||reauth.user?.id!==user.id)throw new ApiError('Mot de passe actuel incorrect.',401,'UNAUTHORIZED');
 const {data:fresh,error:freshError}=await admin.auth.admin.getUserById(user.id);
 const role=fresh.user?.app_metadata?.tvplus_pending_role;
 if(freshError||typeof role!=='string'||role==='super_admin')throw new ApiError('Activation non disponible.',403,'UNAUTHORIZED');
 const {data:validRole}=await admin.from('roles').select('key').eq('key',role).maybeSingle();
 if(!validRole)throw new ApiError('Rôle indisponible.',503,'UNAVAILABLE');
 const changed=await db.auth.updateUser({password:p.password});
 if(changed.error)throw new ApiError('Impossible de modifier le mot de passe.',400);
 // Revoke refresh sessions before granting the assigned role; user signs in again.
 const signedOut=await db.auth.signOut({scope:'global'});
 if(signedOut.error)throw new ApiError('Mot de passe modifié. Reconnectez-vous pour terminer l’activation.',503,'UNAVAILABLE');
 const {data:activated,error:activationError}=await admin.from('profiles').update({role}).eq('id',user.id).eq('is_active',true).eq('role','reader').select('id').maybeSingle();
 if(activationError||!activated)throw new ApiError('Activation indisponible. Reconnectez-vous avec votre nouveau mot de passe.',503,'UNAVAILABLE');
 const cleared=await admin.auth.admin.updateUserById(user.id,{app_metadata:{tvplus_pending_role:null,tvplus_activation_id:randomUUID()}});
 if(cleared.error){
  await admin.from('profiles').update({role:'reader'}).eq('id',user.id).eq('role',role);
  throw new ApiError('Activation incomplète. Reconnectez-vous pour réessayer.',503,'UNAVAILABLE');
 }
 await admin.from('audit_logs').insert({actor_id:user.id,action:'first_login_completed',entity:'profiles',entity_id:user.id,details:{role}});
 return ok({next:'/connexion?reset=success'});
});
