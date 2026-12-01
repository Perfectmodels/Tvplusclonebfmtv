import { NextRequest } from 'next/server';
import { requireV2Api, requireV2AnyApi } from '../../../../../lib/auth/v2-admin';
import { handleRoute, ok, confirmed, ApiError } from '../../../../../lib/api/response';
import { cleanArticlePayload, invalidatePublicArticle, retryArticleWrite, throwArticleWriteError } from '../../../../../lib/admin-v2/article-write';

import { newsroom, usesLwsCatalog, getReferences } from '../../../../../lib/admin-v2/lws';

export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};

export const GET=handleRoute(async (_request:NextRequest,{params}:Context)=>{
  const {actor,db}=await requireV2Api('articles.read_all');
  const {id}=await params;
  if (usesLwsCatalog()) return ok(await newsroom(actor,'get',{id}));
  const {data,error}=await db.from('articles').select(
    'id,slug,short_code,title,excerpt,category_id,cover_media_id,content_json,video_url,tags,seo_title,seo_description,status,country_code,source_country_codes,province_slug,featured,is_alert,published_at,author_id,updated_at'
  ).eq('id',id).maybeSingle();
  if(error)throw new ApiError('Lecture de l’article impossible.',503,'UNAVAILABLE');
  if(!data)throw new ApiError('Article introuvable.',404,'NOT_FOUND');
  return ok(data);
});

export const PATCH=handleRoute(async (request:NextRequest,{params}:Context)=>{
  const {actor,db}=await requireV2AnyApi(['articles.edit_own','articles.review']);
  const {id}=await params;
  const input=await request.json();
  const expected=typeof input.expected_updated_at==='string'?input.expected_updated_at:'';
  if(!expected)throw new ApiError('Version de l’article requise pour éviter les conflits.',400);
  const submit=input?.submit_for_review===true;
  const patch=cleanArticlePayload(input);
  if (usesLwsCatalog()) {
    if(submit)throw new ApiError('Soumission directe indisponible sur cet ancien catalogue.',503,'UNAVAILABLE');
    const references=await getReferences(actor,db,patch.category_id,patch.cover_media_id);
    const article=await newsroom<{slug:string}>(actor,'edit',{id,data:patch,expected,references});
    invalidatePublicArticle(article.slug);
    return confirmed(article, "Article enregistré.");
  }
  const {data:existing,error:existingError}=await db.from('articles').select('slug,updated_at,status,author_id').eq('id',id).maybeSingle();
  if(existingError)throw new ApiError('Article inaccessible.',403,'UNAUTHORIZED');
  if(!existing)throw new ApiError('Article introuvable.',404,'NOT_FOUND');
  if(existing.updated_at!==expected)throw new ApiError('L’article a changé depuis votre dernière lecture. Rechargez-le avant d’enregistrer.',409,'CONFLICT');
  if(submit&&!['draft','in_review'].includes(existing.status))throw new ApiError('Cet article ne peut plus être soumis à validation.',409,'CONFLICT');
  if(submit&&existing.author_id!==actor.id&&!actor.permissions.includes('articles.review'))throw new ApiError('Soumission non autorisée.',403,'UNAUTHORIZED');
  const {data,error}=await retryArticleWrite(()=>db.from('articles').update(submit?{...patch,status:'in_review',published_at:null}:patch).eq('id',id).eq('updated_at',expected)
    .select('id,slug,short_code,status,updated_at').maybeSingle());
  if(error)throwArticleWriteError(error,'Enregistrement refusé ou impossible.',403);
  if(!data)throw new ApiError('Conflit de modification. Actualisez cet article.',409,'CONFLICT');
  if(['published','scheduled'].includes(existing.status)||['published','scheduled'].includes(data.status)){invalidatePublicArticle(existing.slug,true);if(data.slug!==existing.slug)invalidatePublicArticle(data.slug,true);}
  return confirmed(data, submit ? 'Article transmis pour validation.' : 'Article enregistré.');
});
