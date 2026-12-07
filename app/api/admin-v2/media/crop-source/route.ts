import {NextRequest} from 'next/server';
import sharp from 'sharp';
import {requireV2AnyApi} from '../../../../../lib/auth/v2-admin';
import {handleRoute,ApiError} from '../../../../../lib/api/response';
import {getExternalMediaUrl,isPublicBlobHost} from '../../../../../lib/media-url';
import {rateLimit} from '../../../../../lib/api/rate-limit';
export const runtime='nodejs';
export const dynamic='force-dynamic';

type MysqlMedia = {
  id:string; bucket:string; path:string; imgbb_url:string|null;
  url:string; mime_type:string;
};

const MAX_BYTES=5*1024*1024;

export const GET=handleRoute(async(req:NextRequest)=>{
  const {db}=await requireV2AnyApi(['articles.edit_own','articles.review','articles.create']);
  rateLimit(req,{prefix:'cover-crop-source',limit:40,windowMs:600000});
  const id=req.nextUrl.searchParams.get('id')??'';
  if(!/^[0-9a-f-]{36}$/i.test(id))throw new ApiError('Média invalide.',400);

  const {data,error}=await db.from('media').select('id,bucket,path,imgbb_url,mime_type').eq('id',id).maybeSingle();
  if(error)throw new ApiError('Médiathèque indisponible.',503,'UNAVAILABLE');
  if(!data)throw new ApiError('Média introuvable.',404,'NOT_FOUND');

  // Data URI stocké directement dans MySQL : on renvoie le binaire directement.
  const mediaUrl = getExternalMediaUrl(data) || db.storage.from(data.bucket).getPublicUrl(data.path).data.publicUrl;
  if(mediaUrl.startsWith('data:image/')){
    const comma = mediaUrl.indexOf(',');
    if(comma === -1) throw new ApiError('Données du média invalides.',400);
    const buf = Buffer.from(mediaUrl.slice(comma+1),'base64');
    try{
      const out = await sharp(buf,{limitInputPixels:35_000_000,animated:false,failOn:'error'})
        .rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true})
        .webp({quality:80}).toBuffer();
      return new Response(new Uint8Array(out),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
    }catch{throw new ApiError('Image illisible.',400);}
  }

  // URL externe : on valide le domaine avant de la récupérer.
  let url:URL;
  try{url=new URL(mediaUrl);}catch{throw new ApiError('Adresse du média invalide.',400);}
  const storageHost=new URL(process.env.SUPABASE_URL??'https://invalid.invalid').hostname;
  if(url.protocol!=='https:'||url.username||url.password||url.port||
    !(isPublicBlobHost(url.hostname)||url.hostname==='i.ibb.co'||(url.hostname===storageHost&&url.pathname.startsWith('/storage/v1/object/public/'))))
    throw new ApiError('Ce média externe ne peut pas être recadré directement. Importez la photo originale.',400);

  try{
    const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!response.ok||!response.body||Number(response.headers.get('content-length')??0)>MAX_BYTES)throw Error('Image inaccessible');
    const chunks:Uint8Array[]=[];let size=0;const reader=response.body.getReader();
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('Image trop grande');}chunks.push(value);}}finally{reader.releaseLock();}
    const bytes=await sharp(Buffer.concat(chunks),{limitInputPixels:35_000_000,animated:false,failOn:'error'}).rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer();
    return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch{throw new ApiError('Image inaccessible ou trop volumineuse. Importez la photo originale.',400);}
});
