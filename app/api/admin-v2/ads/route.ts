import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {handleRoute,ok,ApiError} from '../../../../lib/api/response';
import {revalidateTag,revalidatePath} from 'next/cache';
import {adAsset,imageUrlAllowed,targetUrlAllowed} from '../../../../lib/ads/placements';
export const dynamic='force-dynamic';
const columns='banner,slot,advertiser,image_url,mobile_image_url,target_url,alt,active,starts_at,ends_at,updated_at';
const image=z.string().trim().max(700).refine(imageUrlAllowed,'Utilisez un visuel HTTPS ou local.');
const schema=z.object({
 banner:z.number().int().min(1).max(5),slot:z.number().int().min(1).max(5),
 advertiser:z.string().trim().max(120).default(''),image_url:image,mobile_image_url:image.default(''),
 target_url:z.string().trim().max(700).refine(targetUrlAllowed,'Lien HTTPS uniquement.'),alt:z.string().trim().max(300),active:z.boolean(),
 starts_at:z.string().datetime({offset:true}).nullable().default(null),ends_at:z.string().datetime({offset:true}).nullable().default(null),
 expected_updated_at:z.string().datetime({offset:true})
}).refine(x=>!x.active||Boolean(x.image_url&&x.alt),'Une annonce active exige un visuel et un texte alternatif.').refine(x=>!x.starts_at||!x.ends_at||Date.parse(x.ends_at)>Date.parse(x.starts_at),'La fin doit être après le début.');
function normalize<T extends {image_url:string;mobile_image_url:string}>(item:T):T{return {...item,image_url:adAsset(item.image_url),mobile_image_url:adAsset(item.mobile_image_url||'')};}
export const GET=handleRoute(async()=>{
 const {db}=await requireV2Api('settings.manage');
 const {data,error}=await db.from('homepage_ad_slots').select(columns).order('banner').order('slot').limit(25);
 if(error)throw new ApiError('Régie publicitaire indisponible.',503,'UNAVAILABLE');
 return ok({items:(data??[]).map(normalize)});
});
export const PATCH=handleRoute(async(req:NextRequest)=>{
 const {db}=await requireV2Api('settings.manage');
 const origin=req.headers.get('origin');if(origin&&origin!==req.nextUrl.origin||req.headers.get('sec-fetch-site')==='cross-site')throw new ApiError('Requête refusée.',403,'UNAUTHORIZED');
 const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)throw new ApiError(p.error.issues[0]?.message||'Données publicitaires invalides.',400,'BAD_REQUEST');
 const {banner,slot,expected_updated_at,...values}=p.data;
 const {data,error}=await db.from('homepage_ad_slots').update({...values,updated_at:new Date().toISOString()}).eq('banner',banner).eq('slot',slot).eq('updated_at',expected_updated_at).select(columns).maybeSingle();
 if(error)throw new ApiError('Enregistrement publicitaire impossible. Vérifiez les autorisations.',503,'UNAVAILABLE');
 if(!data)throw new ApiError('Cet emplacement a été modifié ailleurs. Actualisez avant de réessayer.',409,'CONFLICT');
 revalidateTag('homepage-ads');revalidatePath('/');
 return ok(normalize(data));
});
