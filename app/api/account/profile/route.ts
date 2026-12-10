import {NextRequest} from 'next/server';
import {z} from 'zod';
import sharp from 'sharp';
import {createAuthClient,getProfile} from '../../../../lib/auth/server';
import {handleRoute,ok,ApiError} from '../../../../lib/api/response';
import {rateLimit} from '../../../../lib/api/rate-limit';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const schema=z.object({full_name:z.string().trim().min(2).max(120),bio:z.string().trim().max(500)});
export const PATCH=handleRoute(async(req:NextRequest)=>{
 if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 const profile=await getProfile();
 if(!profile)throw new ApiError('Reconnectez-vous.',401,'UNAUTHORIZED');
 rateLimit(req,{prefix:'self-profile',identity:profile.id,limit:20,windowMs:600000});
 const length=Number(req.headers.get('content-length')??0);
 if(length>3_400_000)throw new ApiError('Image trop volumineuse (3 Mo maximum).',413);
 const form=await req.formData().catch(()=>null);
 if(!form)throw new ApiError('Formulaire invalide.',400);
 const parsed=schema.safeParse({full_name:form.get('full_name'),bio:form.get('bio')});
 if(!parsed.success)throw new ApiError('Vérifiez le nom et la présentation.',400);
 const db=await createAuthClient();
 const patch:{full_name:string;bio:string;avatar_url?:string|null}={...parsed.data};
 const photo=form.get('photo');
 if(photo instanceof File&&photo.size){
  if(photo.size>3_000_000||!['image/jpeg','image/png','image/webp'].includes(photo.type))throw new ApiError('Choisissez une image JPEG, PNG ou WebP de 3 Mo maximum.',400);
  let bytes:Buffer;try{bytes=await sharp(Buffer.from(await photo.arrayBuffer()),{limitInputPixels:20_000_000}).rotate().resize(512,512,{fit:'cover'}).webp({quality:85}).toBuffer();}catch{throw new ApiError('Image illisible.',400);}
  const path=profile.id+'/avatar.webp';
  const {error}=await db.storage.from('avatars').upload(path,bytes,{contentType:'image/webp',upsert:true,cacheControl:'60'});
  if(error)throw new ApiError('Impossible d’enregistrer la photo.',503,'UNAVAILABLE');
  patch.avatar_url=db.storage.from('avatars').getPublicUrl(path).data.publicUrl+'?v='+Date.now();
 }
 const {data,error}=await db.from('profiles').update(patch).eq('id',profile.id).select('id,full_name,bio,avatar_url').single();
 if(error||!data)throw new ApiError('Impossible de mettre à jour le profil.',503,'UNAVAILABLE');
 return ok(data);
});