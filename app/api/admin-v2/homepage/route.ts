import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {defaultHomeOrder,readHomeConfig} from '../../../../lib/editorial/home-config';
import {handleRoute,ok,ApiError} from '../../../../lib/api/response';
import {revalidateTag,revalidatePath} from 'next/cache';
const block=z.enum(defaultHomeOrder);
const schema=z.object({order:z.array(block).length(5).refine(x=>new Set(x).size===5),hidden:z.array(block).max(5)});
export const GET=handleRoute(async()=>{
  await requireV2Api('settings.manage');
  try{return ok(await readHomeConfig(true));}
  catch{throw new ApiError('Organisation de l’accueil indisponible.',503,'UNAVAILABLE');}
});

export const PATCH=handleRoute(async(request:NextRequest)=>{
  const {db}=await requireV2Api('settings.manage');
  const result=schema.safeParse(await request.json().catch(()=>null));
  if(!result.success)throw new ApiError('Ordre invalide.',400);
  const {order,hidden}=result.data;
  const {error}=await db.from('homepage_editorial_settings').upsert({
    id:1,block_order:order,hidden_blocks:[...new Set(hidden)],
  });
  if(error)throw new ApiError('Impossible d’enregistrer l’organisation de l’accueil.',503,'UNAVAILABLE');
  revalidateTag('home-editorial-settings');
  revalidatePath('/');
  return ok({order,hidden:[...new Set(hidden)]});
});
