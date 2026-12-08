import {NextRequest} from 'next/server';
import {z} from 'zod';
import {ApiError,handleRoute,ok} from '../../../../../../lib/api/response';
import {requireV2AnyApi} from '../../../../../../lib/auth/v2-admin';
import {getSproutVideo} from '../../../../../../lib/video/sproutvideo';
import {sproutPermissions,sproutVideoKinds,sproutSelectable} from '../../../../../../lib/video/sproutvideo-types';
export const dynamic='force-dynamic';
export const runtime='nodejs';
type Context={params:Promise<{id:string}>};
const input=z.object({kind:z.enum(sproutVideoKinds).optional(),expectedState:z.enum(['deployed','failed'])});
function sameOrigin(request:NextRequest){const origin=request.headers.get('origin');return (!origin||origin===request.nextUrl.origin)&&request.headers.get('sec-fetch-site')!=='cross-site';}
export const POST=handleRoute(async(request:NextRequest,{params}:Context)=>{
 if(!sameOrigin(request))throw new ApiError('Requête refusée.',403,'UNAUTHORIZED');
 const {id}=await params;
 if(!/^[a-f0-9]{6,64}$/i.test(id))throw new ApiError('Identifiant de vidéo invalide.',400,'BAD_REQUEST');
 const parsed=input.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)throw new ApiError('État de traitement invalide.',400,'BAD_REQUEST');
 await requireV2AnyApi(sproutPermissions(parsed.data.kind));
 const video=await getSproutVideo(id);
 if(parsed.data.expectedState==='failed'){
  if(video.state!=='failed')throw new ApiError('Le traitement de cette vidéo n’a pas signalé d’échec.',409,'CONFLICT');
  throw new ApiError('SproutVideo n’a pas pu traiter « '+video.title+' ». Vérifiez le format puis réessayez.',422,'BAD_REQUEST');
 }
 if(video.state!=='deployed')throw new ApiError('La vidéo n’est pas encore prête. Le traitement se poursuit.',409,'CONFLICT');
 const selectable=sproutSelectable(video);
 return ok({id:video.id,title:video.title,state:video.state,selectable,warning:selectable?'':'La vidéo est prête, mais ses paramètres SproutVideo empêchent son intégration publique. Vérifiez les autorisations de lecture et les embeds signés.'});
});
