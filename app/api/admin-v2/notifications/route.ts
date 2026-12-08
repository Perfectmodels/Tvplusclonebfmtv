import {NextRequest} from 'next/server';
import {z} from 'zod';
import {getV2Actor} from '../../../../lib/auth/v2-admin';
import {ApiError,handleRoute,ok} from '../../../../lib/api/response';
import {adminNotificationsClient} from '../../../../lib/notifications/server';
export const dynamic='force-dynamic';
const allowed=['articles.read_all','settings.manage','shows.manage','schedule.manage','users.manage','roles.manage','studio.reel_manage','studio.podcast_manage','studio.reportage_manage'];
async function actor(){
 const value=await getV2Actor();
 if(!value)throw new ApiError('Authentification requise.',401,'UNAUTHORIZED');
 if(!allowed.some(permission=>value.permissions.includes(permission)))throw new ApiError('Permission insuffisante.',403,'UNAUTHORIZED');
 return value;
}
export const GET=handleRoute(async()=>{
 const user=await actor(),db=adminNotificationsClient();
 const [itemsResult,unreadResult]=await Promise.all([
  db.from('admin_action_notifications').select('id,kind,title,message,action,resource,href,created_at,read_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30),
  db.from('admin_action_notifications').select('id',{count:'exact',head:true}).eq('user_id',user.id).is('read_at',null),
 ]);
 if(itemsResult.error||unreadResult.error)throw new ApiError('Le centre de notifications est momentanément indisponible.',503,'UNAVAILABLE');
 return ok({items:itemsResult.data??[],unread:unreadResult.count??0});
});
const updateInput=z.object({all:z.boolean().optional(),ids:z.array(z.string().uuid()).max(30).optional()})
 .refine(value=>value.all===true||Boolean(value.ids?.length),{message:'Sélectionnez les notifications à marquer comme lues.'});
export const PATCH=handleRoute(async(request:NextRequest)=>{
 const user=await actor(),parsed=updateInput.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)throw new ApiError('Demande de mise à jour invalide.',400);
 let query=adminNotificationsClient().from('admin_action_notifications').update({read_at:new Date().toISOString()}).eq('user_id',user.id).is('read_at',null);
 if(parsed.data.all!==true)query=query.in('id',parsed.data.ids??[]);
 const {data,error}=await query.select('id');
 if(error)throw new ApiError('Impossible de mettre à jour les notifications.',503,'UNAVAILABLE');
 return ok({updated:data?.length??0});
});
