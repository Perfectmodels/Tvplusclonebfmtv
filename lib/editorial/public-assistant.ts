export type BriefStory={title:string;href:string;summary:string;category:string;publishedAt:string|null;slug:string;countryCode?:string};
export type AssistantResult={answer:string;links:{title:string;href:string;slug?:string}[];suggestions:string[];mode:'brief'|'navigation'|'ai'|'limited'};
export function normalizeAssistant(s:string){return s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function safeAssistantLink(href:string){return /^\/(?:a\/[A-Za-z0-9_-]{1,120}|article\/[A-Za-z0-9_-]{1,120}|direct|replays|replay-emissions|programme-tv|actualites|videos|reels|podcasts|contacts|recherche)$/.test(href);}
export function selectBrief<T extends {title:string;publishedAt?:string|null;countryCode?:string}>(items:T[],now=Date.now()){
 const recent=items.filter(s=>{const date=Date.parse(s.publishedAt||'');return Number.isFinite(date)&&date<=now&&date>=now-48*3600000;});
 const sorted=[...recent].sort((a,b)=>Number(b.countryCode==='GA')-Number(a.countryCode==='GA')||Date.parse(b.publishedAt||'')-Date.parse(a.publishedAt||''));
 const seen=new Set<string>();return sorted.filter(s=>{const k=normalizeAssistant(s.title);if(seen.has(k))return false;seen.add(k);return true;}).slice(0,4);
}
export const starters=['Que faut-il retenir de l’actualité ?','Explique-moi les dernières infos du Gabon','Que regarder sur TV+ ?'];

/** Plain, readable chat typography; model Markdown markers are presentation only. */
export function cleanAssistantText(text:string){
 return text.replace(/(?:\*\*|__)([^\n]+?)(?:\*\*|__)/g,'$1')
  .replace(/(^|\n)\s*#{1,6}\s+/g,'$1')
  .replace(/(^|\n)\s*[*+\-]\s+/g,'$1• ')
  .replace(/[✦✧✨★☆🌟]/gu,'')
  .replace(/(?<!\w)\*([^*\n]+)\*(?!\w)/g,'$1')
  .replace(/\n{3,}/g,'\n\n').trim();
}
