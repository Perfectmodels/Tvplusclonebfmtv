import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {handleRoute,ok,ApiError} from '../../../../lib/api/response';
import {parseJson} from '../../../../lib/api/validate';
export const dynamic='force-dynamic';
const schema=z.object({key:z.string().regex(/^[a-z_]{2,50}$/),label:z.string().trim().min(2).max(120),permissions:z.array(z.string().regex(/^[a-z_]+\.[a-z_]+$/)).max(60)});
export const GET=handleRoute(async()=>{
 const {db}=await requireV2Api('roles.manage');
 const {data,error}=await db.from('roles').select('key,label,description,permissions').order('position');
 if(error)throw new ApiError('Rôles indisponibles.',503,'UNAVAILABLE');
 return ok({items:data??[]});
});
export const PATCH=handleRoute(async(req:NextRequest)=>{
 if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 const {actor,db}=await requireV2Api('roles.manage');
 if(actor.role!=='super_admin')throw new ApiError('Seul un super administrateur peut modifier les permissions.',403,'UNAUTHORIZED');
 const p=parseJson(schema,await req.json());
 if(['super_admin','reader'].includes(p.key))throw new ApiError('Ce rôle système est protégé.',400);
 const {data:master,error:masterError}=await db.from('roles').select('permissions').eq('key','super_admin').single();
 if(masterError||!master)throw new ApiError('Permissions indisponibles.',503,'UNAVAILABLE');
 const known=new Set(master.permissions as string[]);
 if(p.permissions.some(v=>!known.has(v)))throw new ApiError('Permission inconnue.',400);
 const {data,error}=await db.from('roles').update({label:p.label,permissions:[...new Set(p.permissions)]}).eq('key',p.key).select('key,label,permissions').maybeSingle();
 if(error||!data)throw new ApiError('Modification impossible.',400);
 return ok(data);
});