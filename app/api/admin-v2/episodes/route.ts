import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireV2Api } from '../../../../lib/auth/v2-admin';
import { ApiError, handleRoute,ok,created } from '../../../../lib/api/response';
import { parseVideoUrl } from '../../../../lib/video/providers';
import {getSproutVideo} from '../../../../lib/video/sproutvideo';
import {sproutSelectable} from '../../../../lib/video/sproutvideo-types';
import { revalidatePath,revalidateTag } from 'next/cache';
import { newsroom, usesLwsCatalog } from '../../../../lib/admin-v2/lws';
export const dynamic='force-dynamic';
const payload=z.object({
  show_id:z.string().uuid(),title:z.string().trim().min(3).max(200),
  description:z.string().trim().max(1600).default(''),
  aired_at:z.string().datetime({offset:true}),
  duration_seconds:z.number().int().nonnegative().nullable().optional(),
  source_url:z.string().trim().max(1300).default(''),
  thumbnail_url:z.string().trim().max(1300).default('')
    .refine(v=>!v||/^https:\/\/[^\s]+$/i.test(v),'Couverture HTTPS uniquement'),
  publish_at:z.string().datetime({offset:true}).nullable().optional(),
  status:z.enum(['draft','published']).default('draft'),
});
async function clean(input:unknown,previous?:{source_url:string|null;status:string}){
  const p=payload.safeParse(input);
  if(!p.success)throw new ApiError('Champs du replay invalides.',400,'BAD_REQUEST',p.error.flatten());
  const v=p.data;let parsed=parseVideoUrl(v.source_url);
  const unchangedLegacy=!!previous&&previous.status==='published'&&previous.source_url===v.source_url&&parsed?.platform==='youtube';
  if(v.source_url&&parsed?.platform!=='sproutvideo'&&!unchangedLegacy)throw new ApiError('Les nouveaux replays doivent provenir de SproutVideo. Choisissez ou téléversez une vidéo dans la vidéothèque.',400);
  if(parsed?.platform==='sproutvideo'){
   const video=await getSproutVideo(parsed.externalId.split('/')[0]);
   if(!sproutSelectable(video)||!parseVideoUrl(video.sourceUrl))throw new ApiError('Vidéo non prête ou non intégrable. Attendez la fin du traitement SproutVideo.',400);
   v.source_url=video.sourceUrl;v.duration_seconds=video.durationSeconds;v.thumbnail_url=v.thumbnail_url||video.thumbnailUrl;
   parsed=parseVideoUrl(v.source_url);
  }
  if(v.source_url&&!parsed)throw new ApiError('Lien SproutVideo invalide. Sélectionnez une vidéo prête dans la vidéothèque.',400);
  if((v.status==='published'||v.publish_at)&&!parsed)throw new ApiError('Un lien vidéo valide est requis pour publier ou programmer.',400);
  if(v.publish_at&&Date.parse(v.publish_at)<Date.now()+60_000&&v.status==='draft')
    throw new ApiError('Programmez au moins une minute dans le futur.',400);
  return {...v,is_paid:false,price_xaf:0,platform:parsed?.platform==='sproutvideo'?null:parsed?.platform??null,external_id:parsed?.platform==='sproutvideo'?null:parsed?.externalId??null,
    status:v.publish_at&&Date.parse(v.publish_at)>Date.now()?'draft':v.status};
}
const select='id,short_code,is_paid,show_id,title,description,aired_at,duration_seconds,platform,external_id,source_url,thumbnail_url,publish_at,status,updated_at';
export const GET=handleRoute(async()=>{
 const {actor,db}=await requireV2Api('shows.manage');
 if(usesLwsCatalog())return ok(await newsroom(actor,'episodes.list'));
 const {data,error}=await db.from('episodes').select(select).order('aired_at',{ascending:false}).limit(1000);
 if(error)throw new ApiError('Replays indisponibles.',503,'UNAVAILABLE');
 return ok({items:data??[]});
});
export const POST=handleRoute(async(request:NextRequest)=>{
 const {actor,db}=await requireV2Api('shows.manage');
 const values=await clean(await request.json());
 if(usesLwsCatalog()){const data=await newsroom(actor,'episodes.create',{data:values});revalidateTag('public-episodes');return created(data);}
 const {data,error}=await db.from('episodes').insert(values).select('id,short_code,title').single();
 if(error)throw new ApiError('Création du replay refusée.',403,'UNAUTHORIZED');
 revalidateTag('public-episodes');revalidatePath('/replays');revalidatePath('/videos');return created(data);
});
export const PATCH=handleRoute(async(request:NextRequest)=>{
 const {actor,db}=await requireV2Api('shows.manage');
 const input=await request.json();
 const id=z.string().uuid().safeParse(input?.id);
 if(!id.success)throw new ApiError('Identifiant du replay invalide.',400);
 if(usesLwsCatalog())throw new ApiError('La modification des replays nécessite le catalogue Supabase.',503,'UNAVAILABLE');
 const {data:previous,error:readError}=await db.from('episodes').select('source_url,status').eq('id',id.data).maybeSingle();
 if(readError||!previous)throw new ApiError('Replay introuvable ou accès refusé.',404,'NOT_FOUND');
 const {is_paid,price_xaf,...values}=await clean(input,previous);
 const {data,error}=await db.from('episodes').update(values).eq('id',id.data).select('id,short_code,title').maybeSingle();
 if(error||!data)throw new ApiError('Modification du replay refusée.',403,'UNAUTHORIZED');
 revalidateTag('public-episodes');revalidatePath('/r/'+data.short_code);revalidatePath('/replays/'+id.data);revalidatePath('/replays');revalidatePath('/videos');return ok(data);
});

export const DELETE=handleRoute(async(request:NextRequest)=>{
 const {actor,db}=await requireV2Api('shows.manage');
 const p=z.object({id:z.string().uuid()}).safeParse(await request.json());
 if(!p.success)throw new ApiError('Identifiant invalide.',400);
 if(usesLwsCatalog()){const data=await newsroom(actor,'episodes.delete',{id:p.data.id});revalidateTag('public-episodes');return ok(data);}
 const {data,error}=await db.from('episodes').delete().eq('id',p.data.id).select('short_code').maybeSingle();
 if(error)throw new ApiError('Suppression du replay refusée.',403,'UNAUTHORIZED');
 revalidateTag('public-episodes');if(data?.short_code)revalidatePath('/r/'+data.short_code);revalidatePath('/replays/'+p.data.id);revalidatePath('/replays');revalidatePath('/videos');return ok({deleted:true});
});
