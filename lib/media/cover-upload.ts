'use client';
import {createClient} from '@supabase/supabase-js';

const MAX_INPUT=15*1024*1024;
const MAX_OUTPUT=1024*1024;
const TARGET=300*1024;
async function encode(canvas:HTMLCanvasElement,quality:number){
 return new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality));
}
export async function prepareCover(file:File):Promise<File>{
 if(!file.type.startsWith('image/')||!file.size||file.size>MAX_INPUT)throw Error('Choisissez une image de 15 Mo maximum.');
 const url=URL.createObjectURL(file);
 try{
   const image=new Image();image.src=url;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Compression indisponible.');
   const scale=Math.max(1200/image.naturalWidth,630/image.naturalHeight);
   const w=1200/scale,h=630/scale;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,630);
   ctx.drawImage(image,(image.naturalWidth-w)/2,(image.naturalHeight-h)/2,w,h,0,0,1200,630);
   let best:Blob|null=null;
   for(const q of [.88,.78,.68,.58,.45]){
     const blob=await encode(canvas,q);
     if(blob?.type==='image/webp'&&blob.size<=MAX_OUTPUT){best=blob;if(blob.size<=TARGET)break;}
   }
   if(!best)throw Error('Impossible de compresser la photo au format WebP.');
   return new File([best],'cover.webp',{type:'image/webp'});
 }finally{URL.revokeObjectURL(url);}
}
async function request<T>(body:Record<string,unknown>):Promise<T>{
 const res=await fetch('/api/admin-v2/media',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const json=await res.json().catch(()=>null);
 if(!res.ok||!json?.success)throw Error(json?.error?.message??'Service de téléversement indisponible.');
 return json.data as T;
}
type Grant={path:string;signedToken:string;url:string;publishableKey:string};
export async function uploadCover<T>(file:File,alt:string,sourceId?:string,alreadyCropped=false):Promise<T>{
 const image=alreadyCropped&&file.type==='image/webp'&&file.size>0&&file.size<=MAX_OUTPUT?file:await prepareCover(file);
 const grant=await request<Grant>({action:'prepare',mime:image.type,size:image.size});
 if(!grant.url||!grant.publishableKey||!grant.signedToken)throw Error('Configuration du stockage incomplète.');
 const db=createClient(grant.url,grant.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const {error}=await db.storage.from('media').uploadToSignedUrl(grant.path,grant.signedToken,image,{contentType:'image/webp',cacheControl:'31536000',upsert:false});
 if(error)throw Error('Transfert de l’image impossible. Vérifiez votre connexion.');
 const completion={action:'complete',path:grant.path,alt,source_media_id:sourceId};
 // Retrying only completion is safe: the same storage path is unique in the database.
 try{return await request<T>(completion);}catch{await new Promise(r=>setTimeout(r,350));return request<T>(completion);}
}
