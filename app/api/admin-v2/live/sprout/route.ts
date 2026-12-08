import {NextResponse} from 'next/server';
import {requireV2Api} from '../../../../../lib/auth/v2-admin';
import {handleRoute,ApiError} from '../../../../../lib/api/response';
import {resolveLivePlayback} from '../../../../../lib/video/live-platforms';
export const dynamic='force-dynamic';
export const GET=handleRoute(async()=>{
 await requireV2Api('schedule.manage');
 const key=process.env.SPROUTVIDEO_API_KEY?.trim();
 if(!key)throw new ApiError('Clé API SproutVideo absente.',503,'UNAVAILABLE');
 let response:Response;
 try{response=await fetch('https://api.sproutvideo.com/v1/live_streams?per_page=25&order_by=updated_at&order_dir=desc',{headers:{'SproutVideo-Api-Key':key,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});}catch{throw new ApiError('SproutVideo Live indisponible.',503,'UNAVAILABLE');}
 if(!response.ok)throw new ApiError('SproutVideo Live refuse la requête. Vérifiez la clé et les droits de votre offre.',503,'UNAVAILABLE');
 const body=await response.json().catch(()=>null);
 if(!Array.isArray(body?.live_streams))throw new ApiError('Réponse SproutVideo Live invalide.',502,'UNAVAILABLE');
 const items=body.live_streams.slice(0,25).flatMap((v:Record<string,unknown>)=>{
  if(!v||typeof v.id!=='string'||typeof v.embed_code!=='string'||typeof v.state!=='string'||!['idle','active','recording','connected','disconnected'].includes(v.state.toLowerCase()))return [];
  // Only explicit unsigned public/embeddable settings; never expose stream_key/password.
  if(v.requires_signed_embeds===true||v.password||v.require_email===true||![0,2,'0','2'].includes(v.privacy as number|string))return [];
  const url=resolveLivePlayback('sproutvideo',v.embed_code).embedUrl;if(!url)return [];
  return [{id:v.id,title:typeof v.title==='string'?v.title.slice(0,200):'Direct SproutVideo',state:v.state,embedUrl:url,archive:v.archive_live_stream===true}];
 });
 return NextResponse.json({success:true,data:{items}},{headers:{'Cache-Control':'private,no-store'}});
});
