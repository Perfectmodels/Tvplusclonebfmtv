import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { getExternalMediaUrl } from '../../../../lib/media-url';
import { requireV2Api } from '../../../../lib/auth/v2-admin';
import { ApiError, handleRoute, ok, created } from '../../../../lib/api/response';
import { rateLimit } from '../../../../lib/api/rate-limit';
export const dynamic='force-dynamic';
export const runtime='nodejs';

type Db=Awaited<ReturnType<typeof requireV2Api>>['db'];
type MediaRow={id:string;bucket:string;path:string;imgbb_url:string|null;alt:string;caption:string;credit:string;mime_type:string;size_bytes:number;width:number|null;height:number|null;created_at:string;uploaded_by:string|null};
const columns='id,bucket,path,imgbb_url,alt,caption,credit,mime_type,size_bytes,width,height,created_at,uploaded_by';
const MAX_BYTES=1024*1024;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const bucket='media';
// Do not expose an accidentally misconfigured privileged credential.
function browserKey():string{
 const key=process.env.SUPABASE_PUBLISHABLE_KEY??'';
 if(key.startsWith('sb_publishable_'))return key;
 try{const claims=JSON.parse(Buffer.from(key.split('.')[1]??'','base64url').toString('utf8'));if(claims.role==='anon')return key;}catch{}
 throw new ApiError('Clé publique de stockage non configurée.',503,'UNAVAILABLE');
}
function asPublic(db:Db,row:MediaRow){
 return {...row,url:getExternalMediaUrl(row)||db.storage.from(row.bucket).getPublicUrl(row.path).data.publicUrl};
}
function unavailable(message:string):never {throw new ApiError(message,503,'UNAVAILABLE');}
async function register(db:Db,actorId:string,path:string,size:number,alt:string,sourceId:string){
 const {data:existing,error:lookupError}=await db.from('media').select(columns).eq('bucket',bucket).eq('path',path).maybeSingle();
 if(lookupError)unavailable('Médiathèque indisponible. Réessayez.');
 if(existing){
   if(existing.uploaded_by!==actorId)throw new ApiError('Média inaccessible.',403,'UNAUTHORIZED');
   return asPublic(db,existing as MediaRow);
 }
 let credit='',caption='';
 if(sourceId){
   if(!uuid.test(sourceId))throw new ApiError('Média source invalide.',400);
   const {data,error}=await db.from('media').select('alt,credit,caption').eq('id',sourceId).maybeSingle();
   if(error)unavailable('Média source indisponible.');
   if(!data)throw new ApiError('Média source introuvable.',404,'NOT_FOUND');
   alt=data.alt||alt;credit=data.credit||'';caption=data.caption||'';
 }
 const {data,error}=await db.from('media').insert({bucket,path,alt,caption,credit,mime_type:'image/webp',size_bytes:size,width:1200,height:630,uploaded_by:actorId}).select(columns).single();
 if(error){
   // A repeated completion or concurrent request must not create a second row.
   if(error.code==='23505'){
     const {data:row}=await db.from('media').select(columns).eq('bucket',bucket).eq('path',path).eq('uploaded_by',actorId).maybeSingle();
     if(row)return asPublic(db,row as MediaRow);
   }
   unavailable('Image transférée, mais fiche non enregistrée. Réessayez la finalisation.');
 }
 return asPublic(db,data as MediaRow);
}
export const GET=handleRoute(async(request:NextRequest)=>{
 const {db}=await requireV2Api('articles.read_all');
 const p=request.nextUrl.searchParams;
 const page=Math.min(500,Math.max(1,Math.floor(Number(p.get('page'))||1)));
 const size=Math.min(60,Math.max(1,Math.floor(Number(p.get('pageSize'))||32)));
 const id=p.get('id');
 if(id&&!uuid.test(id))throw new ApiError('Média invalide.',400);
 let query=db.from('media').select(columns,{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false});
 if(id)query=query.eq('id',id);
 const {data,count,error}=await query.range((page-1)*size,page*size-1);
 if(error)unavailable('Médiathèque indisponible.');
 return ok({items:(data??[]).map(row=>asPublic(db,row as MediaRow)),total:count??0,page,pageSize:size});
});
export const POST=handleRoute(async(request:NextRequest)=>{
 const {actor,db}=await requireV2Api('media.upload');
 rateLimit(request,{prefix:'media-upload',limit:80,windowMs:600000});
 if(request.headers.get('content-type')?.includes('application/json')){
   const input=await request.json();
   if(input?.action==='prepare'){
     if(input.mime!=='image/webp'||!Number.isInteger(input.size)||input.size<1||input.size>MAX_BYTES)
       throw new ApiError('Image WebP de 1 Mo maximum requise.',400);
     const publishableKey=browserKey();
     const path='article-covers/'+actor.id+'/'+randomUUID()+'.webp';
     const {data,error}=await db.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});
     if(error||!data)unavailable('Stockage indisponible. Vérifiez les droits média.');
     // Signed credentials are intentionally sent only to the authenticated uploader.
     return NextResponse.json({success:true,data:{path,signedToken:data.token,url:process.env.SUPABASE_URL,publishableKey}},{headers:{'Cache-Control':'private, no-store'}});
   }
   if(input?.action==='complete'){
     const path=typeof input.path==='string'?input.path:'';
     const folder='article-covers/'+actor.id;
     const filename=path.startsWith(folder+'/')?path.slice(folder.length+1):'';
     if(!filename.endsWith('.webp')||!uuid.test(filename.slice(0,-5)))throw new ApiError('Chemin de média invalide.',400);
     const {data,error}=await db.storage.from(bucket).list(folder,{search:filename,limit:10});
     const file=data?.find(item=>item.name===filename);
     const size=Number(file?.metadata?.size);
     if(error||!file||!Number.isInteger(size)||size<1||size>MAX_BYTES||file.metadata?.mimetype!=='image/webp')
       throw new ApiError('Image absente ou invalide dans le stockage.',400);
     const alt=String(input.alt??'').trim().slice(0,240);
     return created(await register(db,actor.id,path,size,alt,String(input.source_media_id??'')));
   }
   throw new ApiError('Action de téléversement invalide.',400);
 }
 // Compatibility path for older clients: bounded payload, no Base64 or LWS.
 const length=Number(request.headers.get('content-length')??0);
 if(length>MAX_BYTES+65536)throw new ApiError('Compressez la photo avant l’envoi.',413);
 const form=await request.formData();
 const file=form.get('file');
 if(!(file instanceof File)||!file.size||file.size>MAX_BYTES||!file.type.startsWith('image/'))throw new ApiError('Image de 1 Mo maximum requise.',400);
 let processed:Buffer|undefined;
 try{
   const bytes=Buffer.from(await file.arrayBuffer());
   for(const quality of [82,70,58,45]){
     const output=await sharp(bytes,{limitInputPixels:35_000_000,animated:false,failOn:'error'}).rotate().resize(1200,630,{fit:'cover',position:'attention'}).webp({quality,effort:3}).toBuffer();
     if(output.length<=MAX_BYTES){processed=output;break;}
   }
 }catch{throw new ApiError('Image illisible.',400);}
 if(!processed)throw new ApiError('Image trop volumineuse après optimisation.',400);
 const path='article-covers/'+actor.id+'/'+randomUUID()+'.webp';
 const {error}=await db.storage.from(bucket).upload(path,processed,{contentType:'image/webp',cacheControl:'31536000',upsert:false});
 if(error)unavailable('Envoi vers le stockage impossible.');
 return created(await register(db,actor.id,path,processed.length,String(form.get('alt')??'').trim().slice(0,240),String(form.get('source_media_id')??'')));
});
