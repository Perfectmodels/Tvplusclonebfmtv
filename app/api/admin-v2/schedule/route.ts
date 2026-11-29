import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {ApiError,handleRoute,ok,created} from '../../../../lib/api/response';
import {parseJson} from '../../../../lib/api/validate';
import {revalidateTag} from 'next/cache';
export const dynamic='force-dynamic';
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schema=z.object({show_id:z.string().uuid(),weekday:z.number().int().min(1).max(7),start:time,end:time,mode:z.enum(['Direct','PAD']),host:z.string().trim().max(200)}).strict();
function checkOrigin(req:NextRequest){if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');}
function label(v:string){const [h,m]=v.split(':');return Number(h)+' h'+(m==='00'?'':' '+m);}
async function values(db:Awaited<ReturnType<typeof requireV2Api>>['db'],p:z.infer<typeof schema>){
 if(p.start===p.end)throw new ApiError('Les heures de début et de fin doivent différer.',400);
 const {data:show,error}=await db.from('shows').select('title,host_name').eq('id',p.show_id).maybeSingle();
 if(error||!show)throw new ApiError('Émission introuvable.',400);
 return {show_id:p.show_id,weekday:p.weekday,start_time:p.start,title:show.title,kind:label(p.start)+' – '+label(p.end)+' · '+p.mode+' · '+(p.host||show.host_name||'')};
}
export const GET=handleRoute(async(req:NextRequest)=>{
 const {db}=await requireV2Api('schedule.manage');
 let q=db.from('program_slots').select('id,weekday,start_time,title,kind,show_id');
 const show=req.nextUrl.searchParams.get('show');
 if(show){if(!z.string().uuid().safeParse(show).success)throw new ApiError('Émission invalide.',400);q=q.eq('show_id',show);}
 const [slots,shows]=await Promise.all([q.order('weekday').order('start_time').limit(300),db.from('shows').select('id,title,host_name').eq('is_active',true).order('position')]);
 if(slots.error||shows.error)throw new ApiError('Grille indisponible.',503,'UNAVAILABLE');
 return ok({items:slots.data??[],shows:shows.data??[]});
});
export const POST=handleRoute(async(req:NextRequest)=>{
 checkOrigin(req);const {db}=await requireV2Api('schedule.manage');const p=parseJson(schema,await req.json());const row=await values(db,p);
 const duplicate=await db.from('program_slots').select('id').eq('weekday',p.weekday).eq('start_time',p.start).limit(1);
 if(duplicate.error)throw new ApiError('Vérification du créneau indisponible.',503,'UNAVAILABLE');
 if(duplicate.data?.length)throw new ApiError('Un programme occupe déjà cette heure.',409,'CONFLICT');
 const {data,error}=await db.from('program_slots').insert(row).select('id').single();if(error)throw new ApiError('Création refusée.',400);
 revalidateTag('public-schedule');return created(data);
});
export const PATCH=handleRoute(async(req:NextRequest)=>{
 checkOrigin(req);const {db}=await requireV2Api('schedule.manage');const {id,...p}=parseJson(schema.extend({id:z.string().uuid()}),await req.json());const row=await values(db,p);
 const duplicate=await db.from('program_slots').select('id').eq('weekday',p.weekday).eq('start_time',p.start).neq('id',id).limit(1);
 if(duplicate.error)throw new ApiError('Vérification du créneau indisponible.',503,'UNAVAILABLE');
 if(duplicate.data?.length)throw new ApiError('Un programme occupe déjà cette heure.',409,'CONFLICT');
 const {data,error}=await db.from('program_slots').update(row).eq('id',id).select('id').maybeSingle();if(error||!data)throw new ApiError('Modification refusée.',400);
 revalidateTag('public-schedule');return ok(data);
});
export const DELETE=handleRoute(async(req:NextRequest)=>{
 checkOrigin(req);const {db}=await requireV2Api('schedule.manage');const {id}=parseJson(z.object({id:z.string().uuid()}).strict(),await req.json());
 const {data,error}=await db.from('program_slots').delete().eq('id',id).select('id').maybeSingle();if(error||!data)throw new ApiError('Suppression refusée.',400);revalidateTag('public-schedule');return ok({deleted:true});
});
