import { z } from 'zod';
import {studioStateSchema} from '../editorial/studio-formats';
import { ApiError } from '../api/response';
import { renderTiptapHtml } from '../editor/render';
import { parseVideoUrl, videoEmbedUrl } from '../video/providers';
import { revalidatePath, revalidateTag } from 'next/cache';
import { COUNTRY_CODES, COUNTRIES, GABON_PROVINCES } from '../editor/countries';

export const articlePayload = z.object({
  title: z.string().trim().min(5, 'Le titre doit comporter au moins 5 caractères.').max(200, 'Le titre est limité à 200 caractères.'),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120),
  excerpt: z.string().trim().min(1, 'Le chapeau est requis.').max(400, 'Le chapeau est limité à 400 caractères.'),
  category_id: z.string().uuid(),
  cover_media_id: z.string().uuid().nullable().optional(),
  content_json: z.unknown(),
  video_url: z.string().trim().max(1300).default(''),
  tags: z.array(z.string().trim().min(1).max(65)).max(20).default([]),
  seo_title: z.string().trim().max(200).nullable().optional(),
  seo_description: z.string().trim().max(320).nullable().optional(),
  country_codes: z.array(z.string().refine(code=>COUNTRY_CODES.includes(code))).min(1).max(COUNTRY_CODES.length).optional(),
  country_code: z.string().refine(code => COUNTRY_CODES.includes(code), 'Code pays inconnu.').default('GA'),
  province_slug: z.string().trim().max(100).nullable().optional()
    .refine(slug => !slug || GABON_PROVINCES.some(p => p.value === slug), 'Province du Gabon inconnue.'),
  featured: z.boolean().default(false),
  is_alert: z.boolean().default(false),
});

export function cleanArticlePayload(input: unknown) {
  const parsed = articlePayload.safeParse(input);
  if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message ?? 'Champs article invalides.', 400, 'BAD_REQUEST', parsed.error.flatten());
  const article = parsed.data;
  if (!article.content_json || typeof article.content_json !== 'object' ||
      (article.content_json as {type?:string}).type !== 'doc' ||
      JSON.stringify(article.content_json).length > 120_000) {
    throw new ApiError('Le contenu Tiptap est invalide ou trop volumineux.', 400);
  }
  const { video_url, country_codes, ...fields } = article;
  const selected=Array.from(new Set(country_codes??[article.country_code]));
  const doc = { ...(article.content_json as Record<string, unknown>) };
  delete doc.tvplusVideoUrl;
  if(doc.tvplusStudio!==undefined){const parsedStudio=studioStateSchema.safeParse(doc.tvplusStudio);if(!parsedStudio.success)throw new ApiError('Format Studio invalide.',400);doc.tvplusStudio=parsedStudio.data;}
  const video = video_url ? parseVideoUrl(video_url) : null;
  if (video_url && (!video || !['youtube','facebook'].includes(video.platform))) throw new ApiError('Collez un lien vidéo public YouTube ou Facebook valide.', 400);
  if (video) doc.tvplusVideoUrl = video.url;
  const escape = (v:string) => v.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const embed = video ? videoEmbedUrl(video.platform,video.externalId,video.url) : '';
  const player = video && embed ? `<div class="article-video"><iframe src="${escape(embed)}" title="Reportage vidéo" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe></div><p><a href="${escape(video.url)}" target="_blank" rel="noopener noreferrer">Voir la vidéo sur ${video.platform === 'youtube' ? 'YouTube' : 'Facebook'}</a></p>` : '';
  const html = player + renderTiptapHtml(doc);
  return {
    ...fields,
    country_code:selected[0],
    ...(country_codes?{source_country_codes:selected,source_country_labels:selected.map(code=>COUNTRIES.find(c=>c.code===code)?.name??code)}:{}),
    content_json: doc,
    video_url:video?.url??null,
    is_video_article: Boolean(video || /class="article-video"/.test(html)),
    province_slug: selected.includes('GA') ? article.province_slug ?? null : null,
    content_html: html,
    cover_media_id: article.cover_media_id ?? null,
  };
}

// Retry only database errors that explicitly abort the transaction. Never
// repeat an ambiguous network failure or overwrite a newer article version.
const retryableWriteCodes=new Set(['40001','40P01','55P03']);
export async function retryArticleWrite<T extends {error:{code?:string}|null}>(run:()=>PromiseLike<T>):Promise<T>{
 const first=await run();
 if(!first.error||!retryableWriteCodes.has(first.error.code??''))return first;
 await new Promise(resolve=>setTimeout(resolve,80+Math.floor(Math.random()*170)));
 return await run();
}
export function throwArticleWriteError(error:{code?:string;message?:string},fallback:string,status=400):never{
 if(retryableWriteCodes.has(error.code??'')||error.code==='57014'||error.code==='53300'||error.code==='PGRST003')throw new ApiError('La base est momentanément occupée. Votre texte reste dans l’éditeur : réessayez.',503,'UNAVAILABLE');
 if(error.code==='23505')throw new ApiError('Ce lien est déjà utilisé. Choisissez un autre lien ou vérifiez votre article.',409,'CONFLICT');
 if(error.code==='23514'){
  const message=error.message??'';
  if(message.includes('articles_excerpt_check'))throw new ApiError('Le chapeau dépasse 400 caractères. Raccourcissez-le avant d’enregistrer.',400);
  if(message.includes('articles_title_check'))throw new ApiError('Le titre doit contenir au maximum 200 caractères.',400);
  if(message.includes('articles_seo_description_check'))throw new ApiError('La description SEO est trop longue.',400);
  throw new ApiError('Un champ ne respecte pas les contraintes de l’article. Vérifiez les informations saisies.',400);
 }
 if(error.code==='23503')throw new ApiError('La rubrique, la province ou le média sélectionné n’existe plus. Vérifiez les références de l’article.',400);
 if(error.code==='42501')throw new ApiError('Cette modification n’est pas autorisée.',403,'UNAUTHORIZED');
 throw new ApiError(fallback,status,status===403?'UNAUTHORIZED':'BAD_REQUEST');
}
export function invalidatePublicArticle(slug?: string,existingPublic=false) {
 // A committed write must not be reported as failed because cache refresh failed.
 // Sitemaps and RSS have their own time-based refresh; no full catalogue rebuild
 // on each publication.
 try{
  revalidateTag('public-articles');
  if(existingPublic)revalidateTag('public-article-visibility');
  revalidatePath('/');
  if(slug)revalidatePath('/article/'+slug);
 }catch(error){console.warn('[article-write] post-commit cache invalidation failed',error instanceof Error?error.message:'unknown');}
}
