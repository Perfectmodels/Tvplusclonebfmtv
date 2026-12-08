import 'server-only';
import sourceCatalog from '../../data/rss-sources.json';
import {normalizeWatchText,wordCount,type WatchItem} from '../editorial/veille-types';
// No browser-supplied URL, no arbitrary Google News redirect, no credentials, no proxy.
const allowedHosts=new Set(sourceCatalog.filter(s=>s.active).flatMap(s=>{try{const h=new URL(s.url).hostname;if(h==='news.google.com'||h==='feeds.bbci.co.uk')return [];return [h,h.startsWith('www.')?h.slice(4):'www.'+h];}catch{return [];}}));
const MAX_BYTES=1_000_000;
function safeText(value:string){return value.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();}
function matchesHeadline(headline:string,title:string){const a=new Set(normalizeWatchText(title).split(' ').filter(w=>w.length>2));const b=new Set(normalizeWatchText(headline).split(' ').filter(w=>w.length>2));return a.size>=2&&[...a].filter(w=>b.has(w)).length/a.size>=.65;}
export function extractStructuredArticle(html:string,title:string):string{
 let checked=0;
 for(const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  if(++checked>25)break;
  let data:unknown;try{data=JSON.parse(m[1]);}catch{continue;}
  const queue:unknown[]=[data];let nodes=0;
  while(queue.length&&++nodes<=150){
   const node=queue.shift();if(Array.isArray(node)){queue.push(...node.slice(0,50));continue;}if(!node||typeof node!=='object')continue;
   const obj=node as Record<string,unknown>,kind=Array.isArray(obj['@type'])?obj['@type']:[obj['@type']];
   if(kind.some(k=>typeof k==='string'&&/^(NewsArticle|Article|ReportageNewsArticle|AnalysisNewsArticle)$/i.test(k))&&typeof obj.headline==='string'&&matchesHeadline(obj.headline,title)&&typeof obj.articleBody==='string'){
    if(obj.isAccessibleForFree===false||obj.isAccessibleForFree==='false')continue;
    const body=safeText(obj.articleBody).slice(0,18000);
    if(wordCount(body)>=70)return body;
   }
   if(obj['@graph'])queue.push(obj['@graph']);if(obj.mainEntity)queue.push(obj.mainEntity);
  }
 }
 return '';
}
export async function readWatchArticle(item:WatchItem):Promise<string>{
 if(item.aggregator)return '';
 let url:URL;try{url=new URL(item.href);}catch{return '';}
 if(url.protocol!=='https:'||url.username||url.password||url.port||!allowedHosts.has(url.hostname)||url.pathname==='/'||url.pathname.length<5)return '';
 try{
  const res=await fetch(url,{headers:{Accept:'text/html','User-Agent':'TVPlusAfrique/1.0 (editorial reader)'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500)});
  if(!res.ok||!res.headers.get('content-type')?.includes('text/html')||!res.body||Number(res.headers.get('content-length'))>MAX_BYTES)return '';
  const reader=res.body.getReader();const decoder=new TextDecoder();let html='',bytes=0;
  try{while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>MAX_BYTES){await reader.cancel();return '';}html+=decoder.decode(chunk.value,{stream:true});}html+=decoder.decode();}finally{reader.releaseLock();}
  return extractStructuredArticle(html,item.title);
 }catch{return '';}
}
