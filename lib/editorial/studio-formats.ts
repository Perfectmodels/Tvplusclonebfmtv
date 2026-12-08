import {z} from 'zod';
// Original templates: Perfectmodels/TvPlus-Studio- @ 5bf9b95.
export const formats=[['pastille','Pastille · À lire','Actualité journalistique factuelle.']] as const;
export const captions=[['lire','À lire','📺 𝗧𝗩+ | À 𝗹𝗶𝗿𝗲','']] as const;
export const pastilleSettingsSchema=z.object({
 highlights:z.array(z.number().int().min(0).max(299)).max(300),
 wordSizes:z.record(z.string().regex(/^\d{1,3}$/),z.number().min(60).max(150)),
 fontScale:z.number().min(50).max(150),width:z.number().min(85).max(115),
 lineHeight:z.number().min(0.9).max(1.5),tracking:z.number().min(-3).max(8),
 textX:z.number().min(40).max(200),textY:z.number().min(720).max(850),
 zoom:z.number().min(100).max(500),photoX:z.number().min(-1200).max(1200),photoY:z.number().min(-1200).max(1200),
 darkness:z.number().min(0).max(100),gradientStart:z.number().min(0).max(750),
 fit:z.enum(['cover','contain']),rotation:z.number().min(-180).max(180),
 frameWidth:z.number().min(20).max(100),frameHeight:z.number().min(20).max(100),frameX:z.number().min(0).max(100),frameY:z.number().min(0).max(100),
 photoId:z.string().uuid().nullable()
});
export type PastilleSettings=z.infer<typeof pastilleSettingsSchema>;
export const defaultPastille:PastilleSettings={highlights:[],wordSizes:{},fontScale:100,width:100,lineHeight:1.16,tracking:0,textX:65,textY:754,zoom:100,photoX:0,photoY:0,darkness:70,gradientStart:490,fit:'cover',rotation:0,frameWidth:100,frameHeight:100,frameX:50,frameY:50,photoId:null};
export const studioStateSchema=z.object({format:z.enum(['pastille','alerte','reportage','decryptage','verbatim','caalors','sondage','no']),caption:z.enum(['lire','alerte','reportage','60secondes']),socialTitle:z.string().max(300),tags:z.string().max(500),intro:z.string().max(500).optional(),pastille:pastilleSettingsSchema.optional()});
export type StudioState=z.infer<typeof studioStateSchema>;
export const defaultStudio:StudioState={format:'pastille',caption:'lire',socialTitle:'',tags:''};
export const proposalSchema=z.object({
 title:z.string().trim().min(5).max(200),socialTitle:z.string().trim().min(3).max(75).refine(s=>s.split(/\s+/).length<=12),
 excerpt:z.string().trim().min(20).max(400).refine(s=>s.split(/\s+/).length===25),
 paragraphs:z.array(z.object({heading:z.string().max(150),text:z.string().trim().min(10).max(4500)})).min(1).max(12),
 keywords:z.array(z.string().trim().min(1).max(65)).length(5),seoTitle:z.string().trim().min(5).max(200),seoDescription:z.string().trim().min(10).max(320),
 hashtags:z.array(z.string().regex(/^#?[A-Za-z0-9][A-Za-z0-9_]{1,39}$/)).max(8),issues:z.array(z.string().max(400)).max(12),pollOptions:z.array(z.string().trim().min(1).max(110)).max(4)
});
export type Proposal=z.infer<typeof proposalSchema>;
/** Plain text for Facebook; never copy HTML or tracking parameters. */
export function normalizeCaptionTags(input:string|string[]):string[]{
 const tokens=Array.isArray(input)?input:input.split(/[\s,;]+/u);
 const tags=new Map<string,string>();
 for(const raw of ['#TVPlusAfrique',...tokens]){
  const token=raw.trim().normalize('NFC').replace(/^#+/,'');
  if(!/^[\p{L}\p{N}][\p{L}\p{N}_]{1,39}$/u.test(token)||!/[\p{L}]/u.test(token))continue;
  const key=token.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr');
  if(!tags.has(key))tags.set(key,'#'+token);
 }
 return [...tags.values()].slice(0,20);
}
export function socialBold(s:string){
 return [...s].map(ch=>{const n=ch.codePointAt(0)!;return n>=65&&n<=90?String.fromCodePoint(0x1D400+n-65):n>=97&&n<=122?String.fromCodePoint(0x1D41A+n-97):n>=48&&n<=57?String.fromCodePoint(0x1D7CE+n-48):ch;}).join('');
}
export function captionText(state:StudioState,title:string,link:string,keywords:string){
 const tags=normalizeCaptionTags(state.tags||keywords);
 return [
 '📺 𝗧𝗩+ | À 𝗹𝗶𝗿𝗲',
 '🔴 '+socialBold(state.socialTitle||title||'[Titre à compléter]'),
 '📰 𝗟’𝗮𝗿𝘁𝗶𝗰𝗹𝗲 𝗰𝗼𝗺𝗽𝗹𝗲𝘁 👉 '+(link||'[Lien de l’article à ajouter]'),
 '📲 𝗦𝘂𝗶𝘃𝗲𝘇-𝗻𝗼𝘂𝘀 𝘀𝘂𝗿 𝗻𝗼𝘀 𝗿é𝘀𝗲𝗮𝘂𝘅 𝘀𝗼𝗰𝗶𝗮𝘂𝘅',
 '- WhatsApp : https://l.tvplusafrique.com/xw7b',
 '- TikTok : https://www.tiktok.com/@tv.afrique7',
 '- Instagram : https://www.instagram.com/tvplusafrique/',
 '- YouTube : https://www.youtube.com/@TVAfrique-g6f',
 tags.join(' ')
 ].join('\n');
}
export const captionProposalSchema=z.object({
 socialTitle:z.string().trim().min(3).max(75).refine(s=>s.split(/\s+/u).length<=12&&!/[:\r\n]/.test(s)),
 hashtags:z.array(z.string().trim().regex(/^#?[\p{L}\p{N}][\p{L}\p{N}_]{1,39}$/u)).min(10).max(15)
}).refine(p=>normalizeCaptionTags(p.hashtags).length>=10&&normalizeCaptionTags(p.hashtags).join(' ').length<=500,'Au moins dix hashtags distincts, 500 caractères maximum.');
