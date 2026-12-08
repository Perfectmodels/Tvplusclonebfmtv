import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { getExternalMediaUrl } from '../../../../lib/media-url';
import { requireV2Api, requireV2AnyApi } from '../../../../lib/auth/v2-admin';
import { ApiError, handleRoute, ok, created } from '../../../../lib/api/response';
import { rateLimit } from '../../../../lib/api/rate-limit';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const columns='id,bucket,path,imgbb_url,alt,caption,credit,mime_type,size_bytes,width,height,created_at';
type MediaRow={id:string;bucket:string;path:string;imgbb_url:string|null;alt:string;caption:string;credit:string;mime_type:string;size_bytes:number;width:number|null;height:number|null;created_at:string};
type Db=Awaited<ReturnType<typeof requireV2Api>>['db'];
function asPublic(db:Db,item:MediaRow){
 return {...item,url:getExternalMediaUrl(item)||db.storage.from(item.bucket).getPublicUrl(item.path).data.publicUrl};
}
function validId(value:string){return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);}
function positive(value:string|null,fallback:number,max:number){const n=Number(value);return Number.isFinite(n)&&n>=1?Math.min(max,Math.floor(n)):fallback;}
export const GET=handleRoute(async(request:NextRequest)=>{
 const {db}=await requireV2AnyApi(['articles.read_all','articles.create','articles.edit_own','media.upload','media.manage']);
 const params=request.nextUrl.searchParams;
 const page=positive(params.get('page'),1,1000),size=positive(params.get('pageSize'),18,60);
 const id=params.get('id');
 if(id&&!validId(id))throw new ApiError('Média invalide.',400);
 let query=db.from('media').select(columns,{count:'exact'});
 if(id)query=query.eq('id',id);
 const start=id?0:(page-1)*size;
 const {data,count,error}=await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(start,start+(id?1:size)-1);
 if(error)throw new ApiError('Médiathèque momentanément indisponible.',503,'UNAVAILABLE');
 return ok({items:(data??[]).map(item=>asPublic(db,item as MediaRow)),total:count??0,page:id?1:page,pageSize:id?1:size});
});

// No credential is returned to the browser or logged. This pre-existing RPC
// is restricted to service_role; the editor must pass media.upload first.
async function uploadToImgBB(bytes:Buffer,filename:string):Promise<string|null>{
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY;
 if(!url||!key)return null;
 let apiKey:string;
 try{
  const server=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await server.rpc('tvplus_legacy_imgbb_key').abortSignal(AbortSignal.timeout(5000));
  if(error||typeof data!=='string'||!data.trim())return null;
  apiKey=data.trim();
 }catch{return null;}
 const endpoint=new URL('https://api.imgbb.com/1/upload');
 endpoint.searchParams.set('key',apiKey);
 const form=new FormData();
 form.append('image',new Blob([new Uint8Array(bytes)],{type:'image/webp'}),filename);
 form.append('name',filename.replace(/\.webp$/,''));
 let result:Response;
 try{result=await fetch(endpoint,{method:'POST',body:form,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});}
 catch{throw new ApiError('Le service ImgBB ne répond pas. Vérifiez la connexion puis réessayez.',503,'UNAVAILABLE');}
 // A definite rejection allows the existing Storage bucket to be used.
 if(result.status>=400&&result.status<500)return null;
 if(!result.ok)throw new ApiError('Hébergement ImgBB momentanément indisponible.',503,'UNAVAILABLE');
 const body=await result.json().catch(()=>null);
 const image=body?.data?.url;
 if(body?.success!==true||typeof image!=='string'||!/^https:\/\/i\.ibb\.co\/[A-Za-z0-9/_+.%-]+$/.test(image))
  throw new ApiError('Réponse du service ImgBB invalide.',503,'UNAVAILABLE');
 return image;
}

export const POST=handleRoute(async(request:NextRequest)=>{
 const {actor,db}=await requireV2Api('media.upload');
 rateLimit(request,{prefix:'editorial-image-upload',limit:20,windowMs:60000});
 const form=await request.formData();
 const file=form.get('file');
 let alt=String(form.get('alt')??'').trim().slice(0,240);
 let credit='',caption='';
 const sourceId=String(form.get('source_media_id')??'');
 if(sourceId){
  if(!validId(sourceId))throw new ApiError('Média source invalide.',400);
  const {data:source,error}=await db.from('media').select('id,alt,caption,credit').eq('id',sourceId).maybeSingle();
  if(error||!source)throw new ApiError('Média source introuvable.',400);
  alt=source.alt||alt;credit=source.credit||'';caption=source.caption||'';
 }
  if(!(file instanceof File))throw new ApiError('Fichier manquant.',400);
  const advertising=form.get('purpose')==='advertising';
 if(advertising&&!actor.permissions.includes('settings.manage'))throw new ApiError('Permission régie publicitaire requise.',403,'UNAUTHORIZED');
 const MAX_BYTES = 1024 * 1024;
 const MAX_INPUT_BYTES=advertising?3*1024*1024:MAX_BYTES;
  const allowed = new Set([
    'image/jpeg', 'image/png', 'image/webp', 'image/avif',
    'image/gif', 'image/tiff', 'image/heic', 'image/heif', 'image/bmp',
  ]);
  if (!allowed.has(file.type)) throw new ApiError(
    'Format non pris en charge. Utilisez JPEG, PNG, WebP, AVIF, GIF, TIFF, HEIC ou BMP.', 400,
  );
  if (!file.size || file.size > MAX_INPUT_BYTES) throw new ApiError(
    advertising?'Le visuel doit peser au maximum 3 Mo.':'La photo doit peser au maximum 1 Mo.', 400,
  );
  let processed: Buffer | null = null;
 let dimensions={width:1200,height:630};
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const src = sharp(bytes, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' });
    const metadata = await src.metadata();
    if (!metadata.format || !['jpeg','png','webp','avif','gif','tiff','heif','bmp'].includes(metadata.format))
      throw new Error('Invalid image');
    for (const quality of [82, 70, 58, 45]) {
      const output = await sharp(bytes, { limitInputPixels: 35_000_000, animated: false, failOn: 'error' })
        .rotate().resize(advertising?{width:1600,height:1600,fit:'inside',withoutEnlargement:true}:{width:1200,height:630,fit:'cover',position:'attention'})
        .webp({quality,effort:4}).toBuffer();
      if (output.length <= MAX_BYTES) { processed = output; break; }
    }
  } catch { throw new ApiError('Image illisible ou format non compatible.',400); }
  if (!processed) throw new ApiError('Image trop volumineuse après optimisation (1 Mo maximum).',400);
 if(advertising){const meta=await sharp(processed).metadata();dimensions={width:meta.width??1200,height:meta.height??630};}


 const filename=randomUUID()+'.webp';
 const path=(advertising?'advertising/':'article-covers/')+actor.id+'/'+filename;
 // Store bytes once: ImgBB first, Supabase Storage only if no key or definite rejection.
 const externalUrl=await uploadToImgBB(processed,filename);
 const bucket=externalUrl?'imgbb':'media';
 if(!externalUrl){
  const {error}=await db.storage.from('media').upload(path,processed,{contentType:'image/webp',cacheControl:'31536000',upsert:false});
  if(error)throw new ApiError('Stockage de secours indisponible. Vérifiez les droits et les quotas.',503,'UNAVAILABLE');
 }
 try{
  const {data,error}=await db.from('media').insert({bucket,path,imgbb_url:externalUrl,alt,caption,credit,mime_type:'image/webp',size_bytes:processed.length,width:dimensions.width,height:dimensions.height,uploaded_by:actor.id}).select(columns).single();
  if(error||!data)throw new ApiError('Image envoyée mais fiche média non enregistrée. Vérifiez vos droits.',503,'UNAVAILABLE');
  return created(asPublic(db,data as MediaRow));
 }catch(err){
  if(!externalUrl){try{await db.storage.from('media').remove([path]);}catch{/* best effort */}}
  // ImgBB has no documented API delete endpoint; do not expose its deletion URL.
  throw err;
 }
});
