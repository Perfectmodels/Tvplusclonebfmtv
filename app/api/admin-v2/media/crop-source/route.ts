import {NextRequest} from 'next/server';
import sharp from 'sharp';
import {requireV2AnyApi} from '../../../../../lib/auth/v2-admin';
import {handleRoute,ApiError} from '../../../../../lib/api/response';
import {getExternalMediaUrl,isPublicBlobHost} from '../../../../../lib/media-url';
import {LWS_MEDIA_BUCKET,lwsMediaUrl} from '../../../../../lib/media/lws-storage';
import {rateLimit} from '../../../../../lib/api/rate-limit';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const MAX_BYTES=12*1024*1024;
export const GET=handleRoute(async(req:NextRequest)=>{
 const {db,actor}=await requireV2AnyApi(['articles.edit_own','articles.review','articles.create']);
 rateLimit(req,{prefix:'cover-crop-source',subject:actor.id,limit:40,windowMs:600000});
 const id=req.nextUrl.searchParams.get('id')??'';
 if(!/^[0-9a-f-]{36}$/i.test(id))throw new ApiError('Média invalide.',400);
 const {data,error}=await db.from('media').select('id,bucket,path,imgbb_url').eq('id',id).maybeSingle();
 if(error||!data)throw new ApiError('Média introuvable.',404,'NOT_FOUND');
 let url:URL;try{url=new URL(getExternalMediaUrl(data)||db.storage.from(data.bucket).getPublicUrl(data.path).data.publicUrl)}catch{throw new ApiError('Adresse du média invalide.',400)}
 const storageHost=new URL(process.env.SUPABASE_URL??'https://invalid.invalid').hostname;
 const mysqlUrl=data.bucket===LWS_MEDIA_BUCKET?lwsMediaUrl(data.path):null;
 if(url.protocol!=='https:'||url.username||url.password||url.port||!(mysqlUrl?.href===url.href||isPublicBlobHost(url.hostname)||url.hostname==='i.ibb.co'||(url.hostname===storageHost&&url.pathname.startsWith('/storage/v1/object/public/'))))throw new ApiError('Ce média externe ne peut pas être recadré directement. Importez la photo originale.',400);
 try{
  const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!response.ok||!response.body||Number(response.headers.get('content-length')??0)>MAX_BYTES)throw Error('Image inaccessible');
  const chunks:Uint8Array[]=[];let size=0;const reader=response.body.getReader();
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('Image trop grande');}chunks.push(value);}}finally{reader.releaseLock();}
  return await createPreview(Buffer.concat(chunks));
 }catch{throw new ApiError('Image inaccessible ou trop volumineuse. Importez la photo originale.',400)}
});
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

async function createPreview(input: Buffer): Promise<Response> {
 const image = sharp(input, {limitInputPixels:35_000_000, animated:false, failOn:'error'});
 const {format} = await image.metadata();
 if (!format || !['jpeg', 'png', 'webp', 'avif', 'heif', 'gif', 'tiff'].includes(format)) {
  throw new Error('Unsupported image format');
 }
 const bytes = await image.rotate()
  .resize({width:2048, height:2048, fit:'inside', withoutEnlargement:true})
  .flatten({background:'#ffffff'}).jpeg({quality:85}).toBuffer();
 return new Response(new Uint8Array(bytes), {headers:{
  'Content-Type':'image/jpeg', 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
 }});
}

export const POST = handleRoute(async (req: NextRequest) => {
 const {actor} = await requireV2AnyApi(['articles.edit_own','articles.review','articles.create']);
 rateLimit(req, {prefix:'cover-crop-source', subject:actor.id, limit:40, windowMs:600000});
 const form = await req.formData().catch(() => null);
 const file = form?.get('file');
 if (!(file instanceof File) || !file.size) throw new ApiError('Fichier image manquant.',400);
 if (file.size > MAX_UPLOAD_BYTES) throw new ApiError('La conversion accepte des fichiers de 4 Mo maximum.',413);

 try {
  return await createPreview(Buffer.from(await file.arrayBuffer()));
 } catch {
  throw new ApiError('Ce fichier est illisible ou utilise un format incompatible. Exportez la photo en JPEG, PNG ou WebP puis réessayez.',400);
 }
});
