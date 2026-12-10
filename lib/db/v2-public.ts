import {cache} from 'react';
import {unstable_cache} from 'next/cache';
import { getExternalMediaUrl } from '../media-url';
import { createClient } from '@supabase/supabase-js';
import type { Story } from '../data';
import type { PublicArticle, PublicEpisode, TopicItem } from './repository';
import { categorySlug } from '../categories';
import { relativeTime } from './format';
import { videoWatchUrl } from '../video/providers';

export const usesTvplusV2 = () => true;

const PUBLIC_FETCH_TIMEOUT_MS=6000;
const PUBLIC_COOLDOWN_MS=15000;
let unavailableUntil=0;

function unavailableResponse(status=503){
  return new Response(JSON.stringify({code:'UPSTREAM_UNAVAILABLE',message:'Supabase indisponible (HTTP '+status+')'}),{status,headers:{'Content-Type':'application/json','Retry-After':'15','Cache-Control':'no-store'}});
}

const boundedPublicFetch:typeof fetch=async(input,init)=>{
  const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
  const read=method==='GET'||method==='HEAD';
  if(read&&Date.now()<unavailableUntil)return unavailableResponse();
  const deadline=AbortSignal.timeout(PUBLIC_FETCH_TIMEOUT_MS);
  const callerSignal=init?.signal??(input instanceof Request?input.signal:undefined);
  const signal=callerSignal?AbortSignal.any([callerSignal,deadline]):deadline;
  try{
    const response=await fetch(input,{...init,signal});
    if(read&&[502,503,504,520,521,522,523,524].includes(response.status)){
      unavailableUntil=Date.now()+PUBLIC_COOLDOWN_MS;
    }
    if(response.status>=500 && /text\/html/i.test(response.headers.get('content-type')??'')){
      void response.body?.cancel().catch(()=>{});
      return unavailableResponse(response.status);
    }
    return response;
  }catch(error){
    if(read)unavailableUntil=Date.now()+PUBLIC_COOLDOWN_MS;
    if(deadline.aborted&&!callerSignal?.aborted)throw new Error('Supabase public request timeout');
    throw error;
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

const categoryIndex=cache(unstable_cache(async ():Promise<V2Category[]>=>{
  const {data,error}=await client().from('categories').select('id,slug,name').order('position');
  if(error)throw Error(error.message);
  return (data??[]) as V2Category[];
},['v2-category-index-v3'],{revalidate:600,tags:['public-categories']}));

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

async function fetchV2Articles({
  category, country, province, excludeSlugs = [], videoOnly = false, search, page = 1, pageSize = 12, countTotal = true,
}: {category?: string; country?: string; province?: string; excludeSlugs?: string[]; videoOnly?: boolean; search?: string; page?: number; pageSize?: number; countTotal?: boolean} = {}) {
  const db = client();
  let q = db.from('articles').select(SELECT_ARTICLE_LIST, countTotal ? { count: 'exact' } : {}).eq('status', 'published').lte('published_at',new Date().toISOString());
  if(country&&/^[A-Z]{2}$/.test(country)) q=q.or('country_code.eq.'+country+',source_country_codes.cs.{'+country+'}');
  if(province) q=q.eq('province_slug',province);
  for(const slug of excludeSlugs)q=q.neq('slug',slug);
  if(videoOnly)q=q.eq('is_video_article',true);
  if (category) {
    const cats=await categoryIndex();
    const cat=cats.find(c=>c.slug===categorySlug(category));
    if (!cat) return { items: [] as Story[], total: 0, page, pageSize, source: 'supabase' as const };
    q = q.eq('category_id', cat.id);
  }
  if (search?.trim()) {
    const safe = search.trim().slice(0, 120).replace(/[(),%_]/g, ' ');
    q = q.or(`title.ilike.%${safe}%,excerpt.ilike.%${safe}%`);
  }
  const start = (page - 1) * pageSize;
  const { data, count, error } = await q.order('published_at', { ascending: false }).order('id',{ascending:false}).range(start, start + pageSize - 1);
  if (error) throw new Error(error.message);
  const articles = (data ?? []) as V2Article[];
  const index = await lookups(articles.map((a) => a.cover_media_id));
  return { items: articles.map((a) => mapStory(a, index)), total: count ?? articles.length, page, pageSize, source: 'supabase' as const };
}

type ArticleOptions=NonNullable<Parameters<typeof fetchV2Articles>[0]>;
const cachedArticleList=unstable_cache(fetchV2Articles,['v2-public-article-list-v4'],{revalidate:180,tags:['public-articles','public-categories','public-article-visibility']});
export async function listV2Articles(options:ArticleOptions={}){
 const integer=(value:number|undefined,fallback:number,max:number)=>Number.isFinite(value)?Math.max(1,Math.min(max,Math.floor(value!))):fallback;
 const normalized:ArticleOptions={page:integer(options.page,1,10000),pageSize:integer(options.pageSize,12,120),countTotal:options.countTotal!==false,category:options.category?categorySlug(options.category).slice(0,80):undefined,country:options.country&&/^[A-Za-z]{2}$/.test(options.country)?options.country.toUpperCase():undefined,province:options.province?.slice(0,100),videoOnly:!!options.videoOnly,excludeSlugs:[...new Set(options.excludeSlugs??[])].filter(s=>/^[a-zA-Z0-9_-]{1,120}$/.test(s)).slice(0,2).sort(),search:options.search?.trim().slice(0,120)};
 // Avoid unbounded cache cardinality for arbitrary searches and exclusions.
 const categoryKnown=!normalized.category||(await categoryIndex()).some(c=>c.slug===normalized.category);
 const cacheable=categoryKnown&&!normalized.search&&!normalized.excludeSlugs?.length&&!normalized.province&&normalized.page!<=100;
 const result=cacheable?await cachedArticleList(normalized):await fetchV2Articles(normalized);
 return {...result,items:result.items.map(s=>({...s,time:relativeTime(s.publishedAt??s.updatedAt??null)}))};
}
async function readPublicVersion(kind:'slug'|'code',key:string):Promise<{id:string;updated_at:string;published_at:string}|null>{
  const db=client();
  const query=()=>db.from('articles').select('id,updated_at,published_at').eq('status','published').lte('published_at',new Date().toISOString());
  const legacy=key.match(/^(?:article-)?([0-9]{1,15})$/i);
  const bySlug=()=>query().eq('slug',key).maybeSingle();
  const byLegacy=()=>query().eq('source_post_id',legacy![1]).maybeSingle();
  const result=kind==='slug'?await bySlug():legacy?await byLegacy():/^[A-Za-z0-9_-]{8}$/.test(key)?await query().eq('short_code',key).maybeSingle():await bySlug();
  if(result.error)throw Error(result.error.message);
  if(result.data)return result.data as {id:string;updated_at:string;published_at:string};
  if(kind==='slug'&&legacy){const fallback=await byLegacy();if(fallback.error)throw Error(fallback.error.message);return fallback.data as {id:string;updated_at:string;published_at:string}|null;}
  if(kind==='code'&&legacy&&key.length===8){const fallback=await query().eq('short_code',key).maybeSingle();if(fallback.error)throw Error(fallback.error.message);return fallback.data as {id:string;updated_at:string;published_at:string}|null;}
  return null;
}

const cachedPublicDetail=unstable_cache(async(kind:'slug'|'code',key:string)=>{
  const empty={item:null as PublicArticle|null,source:'supabase' as const};
  const v=await readPublicVersion(kind,key);
  if(!v)return empty;
  const load=async(version:{id:string;updated_at:string;published_at:string})=>{
   const {data,error}=await client().from('articles').select(SELECT_ARTICLE_DETAIL).eq('id',version.id).eq('updated_at',version.updated_at).eq('status','published').lte('published_at',new Date().toISOString()).maybeSingle();
   if(error)throw Error(error.message);if(!data)return empty;
   const article=data as V2Article;const index=await lookups([article.cover_media_id]);
   return {item:mapFull(article,index),source:'supabase' as const};
  };
  return await load(v);
},['v2-public-article-detail-v1'],{revalidate:120,tags:['public-article-visibility','public-categories']});
const publicDetail=cache(cachedPublicDetail);

export async function getV2ArticleBySlug(slug:string){return publicDetail('slug',slug);}
export async function getV2ArticleByShortCode(code:string){return /^[A-Za-z0-9_-]{1,120}$/.test(code)?publicDetail('code',code):Promise.resolve({item:null as PublicArticle|null,source:'supabase' as const});}

export async function getV2Categories() {
  const data=await categoryIndex();
  return {data:data.map(c=>c.name),source:'supabase' as const};
}

export async function getV2FilActu(limit = 20) {
  const { items } = await listV2Articles({ pageSize: limit });
  return { data: items.map((a) => ({
    time: a.time, category: a.category, title: a.title, summary: a.summary,
    slug: a.slug, image: a.image, shortId: a.shortId, publishedAt:a.publishedAt,
  })), source: 'supabase' as const };
}

export async function getV2Topics(): Promise<{data: TopicItem[]; source: 'supabase'}> {
  const { data, error } = await client().from('articles')
    .select('slug,short_code,title,featured,is_alert').eq('status', 'published').lte('published_at',new Date().toISOString())
    .or('featured.eq.true,is_alert.eq.true').order('published_at', { ascending: false }).limit(5);
  if (error) throw new Error(error.message);
  return { data: (data ?? []).map((a) => ({
    label: a.title.length > 58 ? a.title.slice(0, 55).trimEnd() + '…' : a.title,
    link: '/a/' + a.short_code,
  })), source: 'supabase' };
}

// Original TV+ cover assets, verified byte-for-byte against the supplied library files.
const officialProgramCovers: Readonly<Record<string,string>> = {
  "mid-info-de-la-semaine": "/1651799a-b188-4f45-9b89-319331f14a38.webp",
  "parlons-en": "/f4296792-81a3-4eb6-976c-ae6a8a6bb7f7.webp",
  "cent-vingt-minutes-d-infos": "/f417a131-0b05-435a-bb28-0a20242b0591.webp",
  "restez-avec-l-actu-du-soir": "/a13534d8-db20-4eba-b67f-0a2e12623f0c.webp",
  "info-du-week": "/e3543b2a-24d1-47a4-9c3f-91003370c7bf.webp",
  "empreinte": "/2f15c128-b14d-4980-ba98-c021446ab424.webp",
  "conference-de-rentree-2026-2027": "/show-covers/conference-de-rentree-2026-2027.webp"
};

export const getV2Programs=unstable_cache(async()=>{
  const { data, error } = await client().from('shows')
    .select('id,slug,title,description,tagline,schedule_label,host_name,category_id,cover_media_id,intro_video_url')
    .eq('is_active', true).order('position');
  if (error) throw new Error(error.message);
  const index = await lookups((data ?? []).map((p) => p.cover_media_id));
  return {
    data: (data ?? []).map((p) => ({
      id: p.id, slug: p.slug, name: p.title, host: p.host_name||'',
      slot: p.schedule_label, category: index.categories.get(p.category_id)?.name ?? 'Émission',
      image: imageUrl(index.media.get(p.cover_media_id)) || officialProgramCovers[p.slug] || '', description: p.description || p.tagline,introVideoUrl:p.intro_video_url??null,
    })),
    source: 'supabase' as const,
  };},['v2-programs-v3'],{revalidate:300,tags:['public-programs','public-categories']});

function playUrl(platform: string | null, externalId: string | null) {
  if (!externalId || !platform) return '';
  if (platform === 'youtube') return 'https://www.youtube.com/watch?v=' + encodeURIComponent(externalId);
  if (platform === 'dailymotion') return 'https://www.dailymotion.com/video/' + encodeURIComponent(externalId);
  return '';
}

export const getV2Episodes=unstable_cache(async(limit=24,showId?:string,offset=0):Promise<{data:PublicEpisode[];source:'supabase'}>=>{
  let query = client().from('episodes')
    .select('id,short_code,show_id,title,description,platform,external_id,source_url,thumbnail_url,duration_seconds,aired_at,created_at')
    .eq('status', 'published').eq('is_paid', false);
  if (showId) query = query.eq('show_id', showId);
  const { data, error } = await query.order('aired_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false }).range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);
  return { data: (data ?? []).map((e) => ({
    id: e.id, shortCode:e.short_code, programId: e.show_id, title: e.title, description: e.description ?? '',
    videoUrl: videoWatchUrl(e.platform, e.external_id, e.source_url), thumbnail: e.thumbnail_url || (e.platform==='youtube' && /^[a-zA-Z0-9_-]{11}$/.test(e.external_id||'') ? 'https://i.ytimg.com/vi/'+e.external_id+'/hqdefault.jpg' : ''),
    duration: e.duration_seconds != null ? Math.ceil(e.duration_seconds / 60) + ' min' : '',
    publishedAt: e.aired_at ?? e.created_at,
  })), source: 'supabase' };},['v2-episodes-v4-short-links'],{revalidate:120,tags:['public-episodes']});

export async function getV2Schedule() {
  const { data, error } = await client().from('program_slots')
    .select('weekday,start_time,title,kind').order('weekday').order('start_time').limit(300);
  if (error) throw new Error(error.message);
  const rows = (data ?? []).map((p) => ({
    weekday: p.weekday==null?undefined:Number(p.weekday), time: String(p.start_time).slice(0, 5), title: p.title,
    category: p.kind, live: false,
  }));
  return { data: rows.length ? rows : [
    { weekday: undefined, time: '06:00', title: 'Le réveil TV+', category: 'magazine', live: false },
    { weekday: undefined, time: '12:00', title: 'Le journal de la mi-journée', category: 'information', live: false },
    { weekday: undefined, time: '17:00', title: 'L’actualité en continu', category: 'information', live: false },
    { weekday: undefined, time: '20:00', title: 'Le grand rendez-vous', category: 'magazine', live: false },
    { weekday: undefined, time: '22:00', title: 'Débat et analyses', category: 'debat', live: false },
  ], source: 'supabase' as const };
}

export async function searchV2(query: string) {
  const { items } = await listV2Articles({ search: query, pageSize: 40, countTotal:false });
  return { items: items.map((s) => ({
    title: s.title, category: s.category, description: s.summary,
    href: s.shortId ? '/a/' + s.shortId : '/article/' + s.slug, type: 'Article',
  })), source: 'supabase' as const };
}

export async function getV2ArticleReadCount(articleId:string):Promise<number> {
  if(!/^[0-9a-f-]{36}$/i.test(articleId))return 0;
  const {data,error}=await client().from('article_read_stats').select('reads').eq('article_id',articleId).maybeSingle();
  if(error)throw new Error(error.message);
  return Math.max(0,Number(data?.reads)||0);
}

async function getV2Episode(field:'id'|'short_code',value:string):Promise<PublicEpisode|null> {
  const {data:e,error}=await client().from('episodes').select('id,short_code,show_id,title,description,platform,external_id,source_url,thumbnail_url,duration_seconds,aired_at,created_at').eq('status','published').eq('is_paid',false).eq(field,value).maybeSingle();
  if(error) throw new Error(error.message);
  if(!e)return null;
  return {id:e.id,shortCode:e.short_code,programId:e.show_id,title:e.title,description:e.description??'',videoUrl:videoWatchUrl(e.platform,e.external_id,e.source_url),thumbnail:e.thumbnail_url||(e.platform==='youtube'&&/^[a-zA-Z0-9_-]{11}$/.test(e.external_id||'')?'https://i.ytimg.com/vi/'+e.external_id+'/hqdefault.jpg':''),duration:e.duration_seconds!=null?Math.ceil(e.duration_seconds/60)+' min':'',publishedAt:e.aired_at??e.created_at};
}

export const getV2EpisodeById=(id:string)=>getV2Episode('id',id);
export const getV2EpisodeByShortCode=(code:string)=>getV2Episode('short_code',code);
