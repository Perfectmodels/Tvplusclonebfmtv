import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requireV2Api} from '../../../../../lib/auth/v2-admin';
import {createAccountAdmin,canAssignRole} from '../../../../../lib/auth/account-admin';
import {handleRoute,ok,ApiError} from '../../../../../lib/api/response';
import {parseJson} from '../../../../../lib/api/validate';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
const schema=z.object({role:z.string().regex(/^[a-z_]{2,50}$/).optional(),full_name:z.string().trim().min(2).max(120).optional(),is_active:z.boolean().optional(),avatar_url:z.string().url().max(1300).nullable().optional()}).strict();
export const PATCH=handleRoute(async(req:NextRequest,{params}:Context)=>{
 if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 const {actor,db}=await requireV2Api('users.manage'),{id}=await params;
 if(!z.string().uuid().safeParse(id).success||id===actor.id)throw new ApiError('Modification de ce compte interdite.',400);
 const p=parseJson(schema,await req.json());
 const {data:target,error}=await db.from('profiles').select('id,role,is_active').eq('id',id).maybeSingle();
 if(error||!target)throw new ApiError('Compte indisponible.',404,'NOT_FOUND');
 if(target.role==='super_admin'||(target.role==='admin'&&actor.role!=='super_admin')||(p.role&&!canAssignRole(actor.role,p.role)))throw new ApiError('Modification interdite.',403,'UNAUTHORIZED');
 const admin=createAccountAdmin(),auth=await admin.auth.admin.getUserById(id);
 if(auth.error||!auth.data.user)throw new ApiError('Compte Auth indisponible.',503,'UNAVAILABLE');
 const pending=auth.data.user.app_metadata?.tvplus_pending_role;
 if(pending==='admin'&&actor.role!=='super_admin')throw new ApiError('Modification interdite.',403,'UNAUTHORIZED');
 if(p.role&&typeof pending==='string')throw new ApiError('Le compte doit terminer sa première connexion avant un changement de rôle.',409,'CONFLICT');
 if(p.role){const {data:role}=await db.from('roles').select('key').eq('key',p.role).maybeSingle();if(!role)throw new ApiError('Rôle inconnu.',400);}
 const {data:updated,error:updateError}=await db.from('profiles').update(p).eq('id',id).select('id,full_name,role,is_active').maybeSingle();
 if(updateError||!updated)throw new ApiError('Mise à jour impossible.',503,'UNAVAILABLE');
 return ok(updated);
});
