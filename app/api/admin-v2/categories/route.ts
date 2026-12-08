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
  const compact=request.nextUrl.searchParams.get('compact')==='1';
  const {actor,db}=await requireV2AnyApi(compact?['articles.read_all','articles.create','articles.edit_own','categories.manage']:['articles.read_all','categories.manage']);
  if(usesLwsCatalog())return ok(await newsroom<{items:unknown[]}>(actor,'categories.list'));
  const {data,error}=await db.from('categories').select('id,slug,name,description,position,parent_id,hue').order('position').order('name');
  if(error)throw new ApiError('Rubriques indisponibles.',503,'UNAVAILABLE');
  if(compact)return ok({items:data??[]});
  // Une seule requête PostgREST : select la colonne 'category_id' avec count:'exact'
  // retourne le décompte par catégorie (fonctionne comme un GROUP BY).
  const {data: countData, error: countError} = await db.from('articles').select('category_id', {count: 'exact'});
  if (countError) throw new ApiError('Impossible de charger les compteurs de rubriques.',503,'UNAVAILABLE');
  // Construire un map category_id -> count
  const countMap: Record<string, number> = {};
  if (countData && Array.isArray(countData)) {
    ;(countData as any[]).forEach((item: any) => {
      if (item.category_id) countMap[item.category_id] = item.count ?? 0;
    });
  }
  return ok({items:(data??[]).map((c)=>({
    ...c,
    article_count: countMap[c.id] ?? 0
  }))});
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
