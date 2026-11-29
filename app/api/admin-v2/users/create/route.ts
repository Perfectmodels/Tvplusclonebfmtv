import {NextRequest} from 'next/server';
import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import {requireV2Api} from '../../../../../lib/auth/v2-admin';
import {createAccountAdmin,canAssignRole} from '../../../../../lib/auth/account-admin';
import {ApiError,created,handleRoute} from '../../../../../lib/api/response';
import {parseJson,emailSchema} from '../../../../../lib/api/validate';
import {rateLimit} from '../../../../../lib/api/rate-limit';

export const dynamic='force-dynamic';
const schema=z.object({email:emailSchema,fullName:z.string().trim().min(2).max(120),role:z.string().regex(/^[a-z_]{2,50}$/).default('reader')});
export const POST=handleRoute(async(req:NextRequest)=>{
 if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 const {actor,db}=await requireV2Api('users.manage');
 rateLimit(req,{prefix:'admin-create-account',subject:actor.id,limit:20,windowMs:600000});
 const p=parseJson(schema,await req.json()),email=p.email.trim().toLowerCase();
 if(!canAssignRole(actor.role,p.role))throw new ApiError('Attribution de ce rôle interdite.',403,'UNAUTHORIZED');
 const {data:role,error:roleError}=await db.from('roles').select('key').eq('key',p.role).maybeSingle();
 if(roleError)throw new ApiError('Vérification des rôles indisponible.',503,'UNAVAILABLE');
 if(!role)throw new ApiError('Rôle inconnu.',400);
 const admin=createAccountAdmin();
 const temporaryPassword=randomBytes(24).toString('base64url')+'!7aA';
 // The auth trigger creates a reader profile. Staff rights are granted only after setup.
 const {data,error}=await admin.auth.admin.createUser({email,password:temporaryPassword,email_confirm:true,user_metadata:{full_name:p.fullName},app_metadata:{tvplus_managed_account:true,tvplus_pending_role:p.role}});
 if(error||!data.user)throw new ApiError(error?.code==='email_exists'||error?.code==='user_already_exists'?'Cette adresse est déjà utilisée.':'Création du compte impossible.',error?.code==='email_exists'||error?.code==='user_already_exists'?409:503,error?.code==='email_exists'||error?.code==='user_already_exists'?'CONFLICT':'UNAVAILABLE');
 const id=data.user.id;
 const {data:profile,error:profileError}=await admin.from('profiles').select('id,role,is_active').eq('id',id).maybeSingle();
 if(profileError||!profile||profile.role!=='reader'||!profile.is_active){
  await admin.auth.admin.deleteUser(id).catch(()=>{});
  throw new ApiError('Le profil Supabase n’a pas pu être initialisé.',503,'UNAVAILABLE');
 }
 await admin.from('audit_logs').insert({actor_id:actor.id,action:'account_created',entity:'profiles',entity_id:id,details:{requested_role:p.role,setup_pending:true}});
 return created({id,email,full_name:p.fullName,role:p.role,temporaryPassword});
});
