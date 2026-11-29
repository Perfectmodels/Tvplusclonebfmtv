import type { MetadataRoute } from 'next';
import { getCategories, getPrograms } from '../lib/db/repository';
import { getSiteUrl } from '../lib/articles/site-url';
import { categoryHref } from '../lib/categories';
import { articlePath } from '../lib/articles/urls';
import { absoluteUrl, validDate, isIndexable } from '../lib/seo/public-feeds';
import { GABON_PROVINCES } from '../lib/editor/countries';
import { unstable_cache } from 'next/cache';
import {getTvplusV2PublicClient} from '../lib/db/v2-public';

export const dynamic = 'force-dynamic';
const PAGE_SIZE=1000;
const cachedArticles=unstable_cache(async()=>{
 const db=getTvplusV2PublicClient(),now=new Date().toISOString();
 const page=async(n:number,countTotal=false)=>{
  const result=await db.from('articles').select('slug,short_code,source_post_id,published_at,updated_at,country_code,province_slug,source_cover_url',countTotal?{count:'exact'}:undefined).in('status',['published','scheduled']).lte('published_at',now).order('published_at',{ascending:false}).order('id',{ascending:false}).range(n*PAGE_SIZE,(n+1)*PAGE_SIZE-1);
  if(result.error)throw Error(result.error.message);
  return result;
 };
 const first=await page(0,true),rows=[...(first.data??[])];
 const pages=Math.min(49,Math.ceil((first.count??rows.length)/PAGE_SIZE));
 for(let n=1;n<pages;n+=3){
  const batch=await Promise.all(Array.from({length:Math.min(3,pages-n)},(_,i)=>page(n+i)));
  batch.forEach(r=>rows.push(...(r.data??[])));
 }
 return rows.map(a=>({slug:a.slug,shortId:a.short_code,legacyId:a.source_post_id!=null?String(a.source_post_id):undefined,publishedAt:a.published_at??undefined,updatedAt:a.updated_at??undefined,countryCode:a.country_code,province:a.province_slug,image:a.source_cover_url??'',robots:null}));
},['seo-lightweight-sitemap-v1'],{revalidate:3600,tags:['public-articles']});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await getSiteUrl();
  // Le sitemap est généré au build : ne jamais faire échouer la compilation si
  // l'API éditoriale LWS n'est pas encore joignable. Un prochain build/regénération
  // (revalidate) reprendra le catalogue complet.
  const [{ data: categories }, { data: programs }] = await Promise.all([
    getCategories().catch(() => ({ data: [] as Awaited<ReturnType<typeof getCategories>>['data'] })),
    getPrograms().catch(() => ({ data: [] as Awaited<ReturnType<typeof getPrograms>>['data'] })),
  ]);

  const articles = await cachedArticles();

  const staticRoutes = [
    '', '/actualites', '/rubriques', '/direct', '/videos', '/replay-emissions', '/replays',
    '/podcasts', '/programme-tv', '/newsletters', '/reels', '/ligne-rouge', '/articles-video',
  ].map((route) => ({
    url: `${base}${route}`,
    changeFrequency: 'daily' as const,
    priority: route ? 0.6 : 1,
  }));

  const entries: MetadataRoute.Sitemap = [
    ...staticRoutes,
    ...categories.map((name) => ({
      url: `${base}${categoryHref(name)}`,
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
    ...programs.filter((program) => program.slug).map((program) => ({
      url: `${base}/emissions/${program.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    ...Array.from(new Set(articles.map(a=>a.countryCode).filter((code):code is string=>!!code&&/^[A-Z]{2}$/.test(code)))).map(code=>({url:base+'/pays/'+code.toLowerCase(),changeFrequency:'daily' as const})),
    ...GABON_PROVINCES.filter(p=>articles.some(a=>a.countryCode==='GA'&&a.province===p.value)).map(p=>({url:base+'/provinces/'+p.value,changeFrequency:'daily' as const})),
    ...articles.filter(article => isIndexable(article) && (!article.publishedAt || (validDate(article.publishedAt)?.getTime() ?? Infinity) <= Date.now())).map((article) => ({
      url: `${base}${articlePath(article)}`,
      lastModified: validDate(article.updatedAt ?? article.publishedAt),
      images: article.image ? [absoluteUrl(article.image, base)].filter((url): url is string => Boolean(url)) : undefined,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
  return Array.from(new Map(entries.map(entry => [entry.url, entry])).values()).slice(0, 50000);
}
