import {NextRequest} from 'next/server';
import {z} from 'zod';
import {getUser} from '../../../../lib/auth/server';
import {livePayments as newsroom} from '../../../../lib/payments/db';
import {ApiError,handleRoute,ok} from '../../../../lib/api/response';
import {rateLimit} from '../../../../lib/api/rate-limit';
import {reconcileOrder} from '../../../../lib/payments/reconcile';
import {type PaymentOrder} from '../../../../lib/payments/singpay';
export const dynamic='force-dynamic';
export const maxDuration=60;
async function actor(){const user=await getUser();if(!user)throw new ApiError('Connectez-vous pour accéder à vos paiements.',401,'UNAUTHORIZED');return {id:user.id,permissions:[]};}
const schema=z.discriminatedUnion('action',[
 z.object({action:z.literal('checkout'),plan:z.string().regex(/^[a-z0-9-]{1,50}$/),amount:z.number().int().positive(),durationMinutes:z.number().int().positive(),confirmed:z.literal(true)}),
 z.object({action:z.literal('verify'),reference:z.string().uuid()})
]);
function publicOrder(o:PaymentOrder){return {reference:o.reference,plan:o.plan_name,amount:Number(o.amount),state:o.state,mode:o.mode,expiresAt:o.entitlement_ends_at||null};}
export const GET=handleRoute(async()=>{const a=await actor();const data=await newsroom<{orders:PaymentOrder[]}>(a,'payments.mine');return ok({orders:data.orders.map(publicOrder)});});
export const POST=handleRoute(async(req:NextRequest)=>{
 const a=await actor();
 if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 rateLimit(req,{prefix:'premium-payments',limit:12,windowMs:60000});
 const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)throw new ApiError('Demande invalide.',400);
 const v=p.data;
 if(v.action==='checkout')throw new ApiError('Le direct est désormais gratuit. Aucun nouveau paiement ne peut être créé.',409,'CONFLICT');
 const {order}=await newsroom<{order:PaymentOrder}>(a,'payments.get',{data:{reference:v.reference}});
 if(order.state==='paid')return ok(publicOrder(order));
 return ok(publicOrder(await reconcileOrder(order)));
});
