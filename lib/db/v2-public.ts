import 'server-only';
import { getExternalMediaUrl } from '../media-url';
import { unstable_cache } from 'next/cache';
import {cache} from 'react';
import { createClient } from '@supabase/supabase-js';
import type { Story } from '../data';
import type { PublicArticle, PublicEpisode, TopicItem } from './repository';
import { categorySlug } from '../categories';
import { relativeTime } from './format';
import { videoWatchUrl } from '../video/providers';

/**
 * Adaptateur de LECTURE pour la base existante TV+ V2.
 * Ne jamais utiliser le client publishable pour contourner les politiques RLS.
 * Le back-office du clone exige un adaptateur distinct, non activé ici.
 */
export const usesTvplusV2 = () => true;

// During an upstream outage, short-circuit requests on this warm function instance.
// Never substitute an empty successful payload: the existing cache may retain valid data.
const PUBLIC_FETCH_TIMEOUT_MS=6000;
const PUBLIC_COOLDOWN_MS=15000;
let unavailableUntil=0;
let probeInFlight=false;

function unavailableResponse(status=503){
  return new Response(JSON.stringify({code:'UPSTREAM_UNAVAILABLE',message:'Supabase indisponible (HTTP '+status+')'}),{status,headers:{'Content-Type':'application/json','Retry-After':'15','Cache-Control':'no-store'}});
}

const boundedPublicFetch:typeof fetch=async(input,init)=>{
  const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
  const read=method==='GET'||method==='HEAD';
  if(read&&(Date.now()<unavailableUntil||probeInFlight))return unavailableResponse();
  // After the cooldown, allow one read to probe recovery on this instance.
  const probe=read&&unavailableUntil!==0;
  if(probe)probeInFlight=true;
  const deadline=AbortSignal.timeout(PUBLIC_FETCH_TIMEOUT_MS);
  const callerSignal=init?.signal??(input instanceof Request?input.signal:undefined);
  const signal=callerSignal?AbortSignal.any([callerSignal,deadline]):deadline;
  try{
    const response=await fetch(input,{...init,signal});
    if(read&&[502,503,504,520,521,522,523,524].includes(response.status)){
      unavailableUntil=Date.now()+PUBLIC_COOLDOWN_MS;
    }else if(probe&&response.ok){
      unavailableUntil=0;
    }else if(probe){
      unavailableUntil=Date.now()+PUBLIC_COOLDOWN_MS;
    }
    if(response.status>=500 && /text\/html/i.test(response.headers.get('content-type')??'')){
      void response.body?.cancel().catch(()=>{});
      return unavailableResponse(response.status);
    }
    return response;
  }catch(error){
    if(!callerSignal?.aborted&&read)unavailableUntil=Date.now()+PUBLIC_COOLDOWN_MS;
    if(deadline.aborted&&!callerSignal?.aborted)throw new Error('Supabase public request timeout');
    throw error;
  }finally{
    if(probe)probeInFlight=false;
  }
};
function client() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL et SUPABASE_PUBLISHABLE_KEY sont requis.');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global:{fetch:boundedPublicFetch},
  });
}

export function getTvplusV2PublicClient() { return client(); }

type V2Category = { id: string; slug: string; name: string };
type V2Media = { id: string; imgbb_url: string | null; bucket: string; path: string; alt: string; caption: string; credit: string };
type V2Article = {
  id: string; slug: string; short_code: string; title: string; excerpt: string; category_id: string; source_cover_url?:string|null;source_author_name?:string|null;
  cover_media_id: string | null; content_html?: string; content_json?: unknown;
  video_url?:string|null;
  status: string; featured: boolean; is_alert: boolean; is_video_article: boolean;
  tags: string[]; seo_title: string | null; seo_description: string | null;
  published_at: string | null; updated_at: string; created_at: string;
  country_code: string; source_country_codes?:string[]; province_slug: string | null; author_id: string;
};
const SELECT_ARTICLE_LIST = 'id,slug,short_code,title,excerpt,category_id,cover_media_id,source_cover_url,status,featured,is_alert,is_video_article,tags,seo_title,seo_description,country_code,source_country_codes,province_slug,published_at,updated_at,created_at';
const SELECT_ARTICLE_DETAIL = 'id,slug,short_code,title,excerpt,category_id,cover_media_id,source_cover_url,source_author_name,content_html,content_json,status,featured,is_alert,is_video_article,tags,seo_title,seo_description,published_at,updated_at,created_at,country_code,source_country_codes,province_slug,author_id,video_url';

function imageUrl(media: V2Media | undefined) {
  if (!media) return '';
  const externalUrl = getExternalMediaUrl(media);
  if (externalUrl) return externalUrl;
  if (!media.bucket || !media.path) return '';
  return client().storage.from(media.bucket).getPublicUrl(media.path).data.publicUrl;
}

const categoryIndex=cache(unstable_cache(async()=>{const {data,error}=await client().from('categories').select('id,slug,name').order('position');if(error)throw Error(error.message);return (data??[]) as V2Category[];},['public-category-index-v2'],{revalidate:86400,tags:['public-categories']}));
async function lookups(mediaIds: (string | null)[]) {
  const db = client();
  const unique = Array.from(new Set(mediaIds.filter((id): id is string => Boolean(id))));
  const [categories, media] = await Promise.all([
    categoryIndex(),
    unique.length
      ? db.from('media').select('id,imgbb_url,bucket,path,alt,caption,credit').in('id', unique)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (media.error) throw new Error(media.error.message);
  return {
    categories: new Map(categories.map((c) => [c.id, c])),
    media: new Map(((media.data ?? []) as V2Media[]).map((m) => [m.id, m])),
  };
}

function mapStory(a: V2Article, index: Awaited<ReturnType<typeof lookups>>): Story {
  const category = index.categories.get(a.category_id);
  const media = a.cover_media_id ? index.media.get(a.cover_media_id) : undefined;
  const words = a.content_html ? a.content_html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length : 0;
  return {
    slug: a.slug,
    shortId: a.short_code,
    category: category?.name ?? 'Actualité',
    title: a.title,
    summary: a.excerpt,
    image: imageUrl(media) || a.source_cover_url || '',
    time: relativeTime(a.published_at ?? a.created_at),
    publishedAt: a.published_at ?? undefined,
    updatedAt: a.updated_at,
    featured: a.featured,
    kind: a.is_alert ? 'alert' : a.is_video_article ? 'video' : undefined,
    wordCount: words,
    readingTime: words ? Math.max(1, Math.ceil(words / 220)) : undefined,
    tags: a.tags || [],seoTitle:a.seo_title,seoDescription:a.seo_description,
    countryCode:a.country_code||'GA',countryCodes:Array.from(new Set([a.country_code||'GA',...(a.source_country_codes??[])])),province:a.province_slug,
  };
}

function mapFull(a: V2Article, index: Awaited<ReturnType<typeof lookups>>): PublicArticle {
  const basic = mapStory(a, index);
  const media = a.cover_media_id ? index.media.get(a.cover_media_id) : undefined;
  return {
    ...basic,
    articleId: a.id,
    videoUrl:a.video_url??null,
    chapter: a.excerpt,
    contentHtml: a.content_html ?? null,
    seoTitle: a.seo_title,
    seoDescription: a.seo_description,
    tags: a.tags ?? [],
    keywords: a.tags ?? [],
    countryCode: a.country_code ?? 'GA',
    province: a.province_slug,
    coverAlt: media?.alt,
    coverCredit: media?.credit,
    coverCaption: media?.caption,
    author: a.source_author_name || 'La rédaction TV+',
  };
}

type ArticleFilters = {categoryId?:string;country?:string;province?:string;excludeSlugs:string[];videoOnly:boolean;search?:string};
function articleQuery(filters:ArticleFilters, countOnly=false) {
  let q=client().from('articles').select(SELECT_ARTICLE_LIST,countOnly?{count:'exact',head:true}:undefined)
    .eq('status','published').lte('published_at',new Date().toISOString());
  if(filters.country&&/^[A-Z]{2}$/.test(filters.country)) q=q.or('country_code.eq.'+filters.country+',source_country_codes.cs.{'+filters.country+'}');
  if(filters.province)q=q.eq('province_slug',filters.province);
  for(const slug of filters.excludeSlugs)q=q.neq('slug',slug);
  if(filters.videoOnly)q=q.eq('is_video_article',true);
  if(filters.categoryId)q=q.eq('category_id',filters.categoryId);
  if(filters.search?.trim()){
    const safe=filters.search.trim().slice(0,120).replace(/[(),%_]/g,' ');
    q=q.or(`title.ilike.%${safe}%,excerpt.ilike.%${safe}%`);
  }
  return q;
}

// The same filtered total is shared by every page; never cache a failed count as zero.
const cachedArticleCount=unstable_cache(async(filters:ArticleFilters)=>{
  const {count,error}=await articleQuery(filters,true);
  if(error)throw new Error(error.message);
  if(count===null)throw new Error('Décompte des articles indisponible.');
  return count;
},['public-article-count-v1'],{revalidate:120,tags:['public-articles']});

const cachedListV2Articles = unstable_cache(async ({
  category, country, province, excludeSlugs = [], videoOnly = false, search, page = 1, pageSize = 12, includeTotal = true,
}: {category?: string; country?: string; province?: string; excludeSlugs?: string[]; videoOnly?: boolean; search?: string; page?: number; pageSize?: number; includeTotal?: boolean} = {}) => {
  let categoryId:string|undefined;
  if (category) {
    const slug=categorySlug(category);
    const categories=await categoryIndex();
    const cat=categories.find(c=>c.slug===slug)??categories.find(c=>categorySlug(c.name)===slug);
    if (!cat) return { items: [] as Story[], total: 0, page, pageSize, source: 'supabase' as const };
    categoryId=cat.id;
  }
  const filters:ArticleFilters={categoryId,country,province,excludeSlugs,videoOnly,search};
  const start = (page - 1) * pageSize;
  const [{data,error},count]=await Promise.all([
    articleQuery(filters).order('published_at', { ascending: false }).order('id',{ascending:false}).range(start, start + pageSize - 1),
    includeTotal?cachedArticleCount(filters):Promise.resolve(null),
  ]);
  if (error) throw new Error(error.message);
  const articles = (data ?? []) as V2Article[];
  const index = await lookups(articles.map((a) => a.cover_media_id));
  return { items: articles.map((a) => mapStory(a, index)), total: count ?? articles.length, page, pageSize, source: 'supabase' as const };
}, ['v2-public-article-list-v5'], { revalidate: 120, tags: ['public-articles'] });
// During outages, do not immediately repeat failed database reads. Let the cache
// preserve its previous successful value; never cache an empty error response.
export const listV2Articles=cache((options:Parameters<typeof cachedListV2Articles>[0]={})=>cachedListV2Articles(options));

// Cache léger de visibilité et de version. Les anciens corps d'article ne sont
// pas rechargés lors de chaque consultation ou publication d'une autre actualité.
type PublicVersion={id:string;updated_at:string;published_at:string};
async function readPublicVersion(kind:'slug'|'code',key:string):Promise<PublicVersion|null>{
 const db=client();
 const query=()=>db.from('articles').select('id,updated_at,published_at').eq('status','published').lte('published_at',new Date().toISOString());
 // Historical IDs and generated short codes are distinct namespaces.
 const legacy=key.match(/^(?:article-)?([0-9]{1,15})$/i);
 const bySlug=()=>query().eq('slug',key).maybeSingle();
 const byLegacy=()=>query().eq('source_post_id',legacy![1]).maybeSingle();
 const result=kind==='slug'?await bySlug():legacy?await byLegacy():/^[A-Za-z0-9_-]{8}$/.test(key)?await query().eq('short_code',key).maybeSingle():await bySlug();
 if(result.error)throw Error(result.error.message);
 if(result.data)return result.data as PublicVersion;
 if(kind==='slug'&&legacy){const fallback=await byLegacy();if(fallback.error)throw Error(fallback.error.message);return fallback.data as PublicVersion|null;}
 if(kind==='code'&&legacy&&key.length===8){const fallback=await query().eq('short_code',key).maybeSingle();if(fallback.error)throw Error(fallback.error.message);return fallback.data as PublicVersion|null;}
 return null;
}
const publicVersion=unstable_cache(readPublicVersion,['public-article-visibility-v5'],{revalidate:120,tags:['public-article-visibility']});
async function publicDetail(kind:'slug'|'code',key:string){
 const empty={item:null as PublicArticle|null,source:'supabase' as const};
 let v=await publicVersion(kind,key);
 // Do not turn a cached negative lookup into a persistent 404 after publication.
 if(!v)v=await readPublicVersion(kind,key);
 if(!v)return empty;
 const load=async(version:PublicVersion)=>{
  const {data,error}=await client().from('articles').select(SELECT_ARTICLE_DETAIL).eq('id',version.id).eq('updated_at',version.updated_at).eq('status','published').lte('published_at',new Date().toISOString()).maybeSingle();
  if(error)throw Error(error.message);if(!data)return empty;
  const article=data as V2Article;const index=await lookups([article.cover_media_id]);
  return {item:mapFull(article,index),source:'supabase' as const};
 };
 const version=v;
 const old=Date.parse(version.published_at)<Date.now()-7*86400000;
 const result=await unstable_cache(()=>load(version),['public-article-content-v6',version.id,version.updated_at],{revalidate:old?604800:3600,tags:['public-article-details']})();
 if(result.item)return result;
 // A concurrent edit may have changed updated_at between the two queries.
 // Retry against the current published version; never expose inactive/archived articles.
 const fresh=await readPublicVersion(kind,key);
 return fresh?load(fresh):empty;
}
export const getV2ArticleBySlug=cache((slug:string)=>publicDetail('slug',slug));
export const getV2ArticleByShortCode=cache((code:string)=>/^[A-Za-z0-9_-]{1,120}$/.test(code)?publicDetail('code',code):Promise.resolve({item:null as PublicArticle|null,source:'supabase' as const}));

export const getV2Categories = unstable_cache(async () => {
  const data=await categoryIndex();
  return {data:data.map(c=>c.name),source:'supabase' as const};
}, ['v2-public-categories'], { revalidate: 86400, tags: ['public-categories'] });

export async function getV2FilActu(limit = 20) {
  const { items } = await listV2Articles({ pageSize: limit });
  return { data: items.map((a) => ({
    time: a.time, category: a.category, title: a.title, summary: a.summary,
    slug: a.slug, image: a.image, shortId: a.shortId, publishedAt:a.publishedAt,
  })), source: 'supabase' as const };
}

export const getV2Topics = unstable_cache(async (): Promise<{data: TopicItem[]; source: 'supabase'}> => {
  const { data, error } = await client().from('articles')
    .select('slug,short_code,title,featured,is_alert').eq('status', 'published').lte('published_at',new Date().toISOString())
    .or('featured.eq.true,is_alert.eq.true').order('published_at', { ascending: false }).limit(5);
  if (error) throw new Error(error.message);
  return { data: (data ?? []).map((a) => ({
    label: a.title.length > 58 ? a.title.slice(0, 55).trimEnd() + '…' : a.title,
    link: '/a/' + a.short_code,
  })), source: 'supabase' };
}, ['v2-header-topics'], { revalidate: 120, tags: ['public-articles'] });

const officialShowCovers = new Set([
  'mid-info-de-la-semaine',
  'cent-vingt-minutes-d-infos',
  'parlons-en',
  'restez-avec-l-actu-du-soir',
  'info-du-week',
  'empreinte',
  'conference-de-rentree-2026-2027',
]);

export const getV2Programs = unstable_cache(async () => {
  const { data, error } = await client().from('shows')
    .select('id,slug,title,description,tagline,schedule_label,host_name,category_id,cover_media_id,intro_video_url')
    .eq('is_active', true).order('position');
  if (error) throw new Error(error.message);
  const index = await lookups((data ?? []).map((p) => p.cover_media_id));
  return {
    data: (data ?? []).map((p) => ({
      id: p.id, slug: p.slug, name: p.title, host: p.host_name||'',
      slot: p.schedule_label, category: index.categories.get(p.category_id)?.name ?? 'Émission',
      image: imageUrl(index.media.get(p.cover_media_id)) || (officialShowCovers.has(p.slug) ? '/emissions/covers/' + p.slug + '.webp' : ''), description: p.description || p.tagline,introVideoUrl:p.intro_video_url??null,
    })),
    source: 'supabase' as const,
  };
}, ['v2-public-programs-with-covers'], { revalidate: 300, tags: ['public-programs'] });

function playUrl(platform: string | null, externalId: string | null) {
  if (!externalId || !platform) return '';
  if (platform === 'youtube') return 'https://www.youtube.com/watch?v=' + encodeURIComponent(externalId);
  if (platform === 'dailymotion') return 'https://www.dailymotion.com/video/' + encodeURIComponent(externalId);
  return '';
}

export const getV2Episodes = unstable_cache(async (limit = 24, showId?: string, offset = 0): Promise<{data: PublicEpisode[];source:'supabase'}> => {
  let query = client().from('episodes')
    .select('id,show_id,title,description,platform,external_id,source_url,thumbnail_url,duration_seconds,aired_at,created_at')
    .eq('status', 'published').eq('is_paid', false);
  if (showId) query = query.eq('show_id', showId);
  const { data, error } = await query.order('aired_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false }).range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);
  return { data: (data ?? []).map((e) => ({
    id: e.id, programId: e.show_id, title: e.title, description: e.description ?? '',
    videoUrl: videoWatchUrl(e.platform, e.external_id, e.source_url), thumbnail: e.thumbnail_url || (e.platform==='youtube' && /^[a-zA-Z0-9_-]{11}$/.test(e.external_id||'') ? 'https://i.ytimg.com/vi/'+e.external_id+'/hqdefault.jpg' : ''),
    duration: e.duration_seconds != null ? Math.ceil(e.duration_seconds / 60) + ' min' : '',
    publishedAt: e.aired_at ?? e.created_at,
  })), source: 'supabase' };
}, ['v2-public-episodes'], { revalidate: 120, tags: ['public-episodes'] });

const DEFAULT_SCHEDULE = [
  { weekday: undefined, time: '06:00', title: 'Le réveil TV+', category: 'magazine', live: false },
  { weekday: undefined, time: '12:00', title: 'Le journal de la mi-journée', category: 'information', live: false },
  { weekday: undefined, time: '17:00', title: 'L’actualité en continu', category: 'information', live: false },
  { weekday: undefined, time: '20:00', title: 'Le grand rendez-vous', category: 'magazine', live: false },
  { weekday: undefined, time: '22:00', title: 'Débat et analyses', category: 'debat', live: false },
];

export const getV2Schedule = unstable_cache(async () => {
  const { data, error } = await client().from('program_slots')
    .select('weekday,start_time,title,kind').order('weekday').order('start_time').limit(300);
  if (error) throw new Error(error.message);
  const rows = (data ?? []).map((p) => ({
    weekday: p.weekday==null?undefined:Number(p.weekday), time: String(p.start_time).slice(0, 5), title: p.title,
    category: p.kind, live: false,
  }));
  return { data: rows.length ? rows : DEFAULT_SCHEDULE, source: 'supabase' as const };
}, ['v2-public-schedule'], { revalidate: 600, tags: ['public-schedule'] });

export async function searchV2(query: string) {
  const { items } = await listV2Articles({ search: query, pageSize: 40 });
  return { items: items.map((s) => ({
    title: s.title, category: s.category, description: s.summary,
    href: s.shortId ? '/a/' + s.shortId : '/article/' + s.slug, type: 'Article',
  })), source: 'supabase' as const };
}

/** Requête d'agrégat en cache : une seule ligne par article. */
export const getV2ArticleReadCount = unstable_cache(async (articleId:string):Promise<number> => {
  if(!/^[0-9a-f-]{36}$/i.test(articleId))return 0;
  const {data,error}=await client().from('article_read_stats').select('reads').eq('article_id',articleId).maybeSingle();
  if(error)throw new Error(error.message);
  return Math.max(0,Number(data?.reads)||0);
},['tvplus-v2-read-count'],{revalidate:120});

export const getV2EpisodeById = unstable_cache(async (id:string):Promise<PublicEpisode|null> => {
 const {data:e,error}=await client().from('episodes').select('id,show_id,title,description,platform,external_id,source_url,thumbnail_url,duration_seconds,aired_at,created_at').eq('status','published').eq('is_paid',false).eq('id',id).maybeSingle();
 if(error) throw new Error(error.message);
 if(!e)return null;
 return {id:e.id,programId:e.show_id,title:e.title,description:e.description??'',videoUrl:videoWatchUrl(e.platform,e.external_id,e.source_url),thumbnail:e.thumbnail_url||(e.platform==='youtube'&&/^[a-zA-Z0-9_-]{11}$/.test(e.external_id||'')?'https://i.ytimg.com/vi/'+e.external_id+'/hqdefault.jpg':''),duration:e.duration_seconds!=null?Math.ceil(e.duration_seconds/60)+' min':'',publishedAt:e.aired_at??e.created_at};
},['seo-public-episode-detail'],{revalidate:120,tags:['public-episodes']});
