import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireV2Api, requireV2AnyApi } from '../../../../lib/auth/v2-admin';
import { handleRoute,ok,created,ApiError } from '../../../../lib/api/response';
import { newsroom, usesLwsCatalog } from '../../../../lib/admin-v2/lws';
import { revalidateTag } from 'next/cache';
export const dynamic='force-dynamic';
const categorySchema=z.object({
  slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(75),
  name:z.string().trim().min(2).max(85),
  description:z.string().trim().max(300).default(''),
  parent_id:z.string().uuid().nullable().default(null),
  position:z.number().int().min(0).max(32000).default(0),
  hue:z.number().int().min(0).max(359).default(216),
});
export const GET=handleRoute(async(request:NextRequest)=>{
  const lightweight=request.nextUrl.searchParams.get('brief')==='1';
  const {actor,db}=await requireV2AnyApi(lightweight?['articles.read_all','articles.create','articles.edit_own','categories.manage']:['articles.read_all']);
  if(usesLwsCatalog())return ok(await newsroom<{items:unknown[]}>(actor,'categories.list'));
  const {data,error}=await db.from('categories').select('id,slug,name,description,position,parent_id,hue').order('position').order('name');
  if(error)throw new ApiError('Rubriques indisponibles.',503,'UNAVAILABLE');
  if(lightweight)return ok({items:data??[]});
  const counts=await Promise.all((data??[]).map(c=>db.from('articles').select('id',{count:'exact',head:true}).eq('category_id',c.id)));
  return ok({items:(data??[]).map((c,i)=>({...c,article_count:counts[i]?.count??0}))});
});
export const POST=handleRoute(async(request:NextRequest)=>{
  const {actor,db}=await requireV2Api('categories.manage');
  const parsed=categorySchema.safeParse(await request.json());
  if(!parsed.success)throw new ApiError('Rubrique invalide.',400,'BAD_REQUEST',parsed.error.flatten());
  if(usesLwsCatalog()){
    const data=await newsroom(actor,'categories.create',{data:parsed.data});
    revalidateTag('public-categories');revalidateTag('public-articles');return created(data);
  }
  const {data,error}=await db.from('categories').insert(parsed.data).select('id,slug,name').single();
  if(error?.code==='23505')throw new ApiError('Ce lien de rubrique existe déjà.',409,'CONFLICT');
  if(error)throw new ApiError('Impossible de créer la rubrique.',403,'UNAUTHORIZED');
  revalidateTag('public-categories');revalidateTag('public-articles');return created(data);
});
