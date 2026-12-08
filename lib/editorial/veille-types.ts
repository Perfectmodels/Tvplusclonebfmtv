import {z} from 'zod';
export const watchRegions=['gabon','afrique'] as const;
export type WatchRegion=typeof watchRegions[number];
export type WatchItem={id:string;title:string;source:string;href:string;summary:string;publishedAt:string|null;region:WatchRegion;aggregator?:boolean};
export const wordCount=(s:string)=>s.trim().split(/\s+/u).filter(Boolean).length;
export const normalizeWatchText=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function hasWatchFacts(item:WatchItem){
 const title=normalizeWatchText(item.title),summary=normalizeWatchText(item.summary);
 return !item.aggregator&&summary!==title&&wordCount(summary)>=25&&summary.length>=140;
}
const distinct=(items:string[])=>new Set(items.map(normalizeWatchText)).size===items.length;
const plain=z.string().trim().refine(s=>!/<\/?[a-z][^>]*>|^#{1,6}\s|\*\*/im.test(s),'Texte brut attendu');
export const remixSchema=z.object({
 title:z.string().trim().min(5).max(200).refine(s=>!s.includes(':')&&!/[\r\n]/.test(s)),
 socialTitle:z.string().trim().min(3).max(75).refine(s=>wordCount(s)<=12&&!/[:\r\n]/.test(s)),
 excerpt:z.string().trim().min(20).max(400).refine(s=>wordCount(s)===25,'Chapeau de 25 mots exactement'),
 paragraphs:z.array(z.object({heading:z.string().trim().max(150),text:z.string().trim().min(20).max(1800).refine(s=>!/<\/?[a-z][^>]*>|^#{1,6}\s|\*\*/im.test(s))})).min(1).max(8).refine(rows=>distinct(rows.map(r=>r.text)),'Paragraphes distincts'),
 keywords:z.array(z.string().trim().min(2).max(65)).length(5).refine(distinct,'Mots-clés distincts'),
 issues:z.array(z.string().trim().min(5).max(300)).max(8),
});
export const watchDraftSchema=remixSchema.extend({
 region:z.enum(watchRegions),source:z.string().min(1).max(180),href:z.url({protocol:/^https?$/}).max(2400),
 evidence:z.enum(['article','rss','notes','combined']),desk:z.string().min(1).max(60),
});
export type WatchDraft=z.infer<typeof watchDraftSchema>;
export const watchDraftKey='tvplus:veille:brouillon';
