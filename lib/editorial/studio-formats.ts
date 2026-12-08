import {z} from 'zod';
// Original templates: Perfectmodels/TvPlus-Studio- @ 5bf9b95.
export const formats=[
 ['pastille','Pastille · À lire','Actualité journalistique factuelle.'],
 ['alerte','Alerte info','Information majeure vérifiée, brève et factuelle.'],
 ['reportage','Reportage','Restituer le terrain et les attributions disponibles.'],
 ['decryptage','Décryptage','Expliquer les enjeux et distinguer faits et analyses.'],
 ['verbatim','Ligne Rouge · Verbatim','Préserver les citations exactes et leur attribution.'],
 ['caalors','Ça alors !','Angle insolite, sans sensationnalisme.'],
 ['sondage','Le Sondage TV+','Question neutre et quatre réponses équilibrées, aucun résultat inventé.'],
 ['no','Sans pastille','Article classique.'],
] as const;
export const captions=[
 ['lire','À lire','📺 𝗧𝗩+ | À 𝗹𝗶𝗿𝗲',''],
 ['alerte','Alerte info','🚨 𝗧𝗩+ | 𝗔𝗟𝗘𝗥𝗧𝗘 𝗜𝗡𝗙𝗢','#AlerteInfo'],
 ['reportage','Reportage','📺 𝗧𝗩+ | 𝗥𝗘𝗣𝗢𝗥𝗧𝗔𝗚𝗘','#Reportage'],
 ['60secondes','En 60 secondes','📺 𝗧𝗩+ | 𝗘𝗡 𝟲𝟬 𝗦𝗘𝗖𝗢𝗡𝗗𝗘𝗦','#60Secondes'],
] as const;
export const studioStateSchema=z.object({format:z.enum(['pastille','alerte','reportage','decryptage','verbatim','caalors','sondage','no']),caption:z.enum(['lire','alerte','reportage','60secondes']),socialTitle:z.string().max(300),tags:z.string().max(500)});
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
export function captionText(state:StudioState,title:string,link:string,keywords:string){
 const f=captions.find(x=>x[0]===state.caption)!;
 const bold=(s:string)=>[...s].map(ch=>{const n=ch.codePointAt(0)!;return n>=65&&n<=90?String.fromCodePoint(0x1D400+n-65):n>=97&&n<=122?String.fromCodePoint(0x1D41A+n-97):n>=48&&n<=57?String.fromCodePoint(0x1D7CE+n-48):ch;}).join('');
 const tags=[...new Map(['#TVPlusAfrique',f[3],...(state.tags||keywords).split(/[\s,;]+/).map(x=>x.startsWith('#')?x:'#'+x)].filter(x=>/^#[A-Za-z0-9][A-Za-z0-9_]{1,39}$/.test(x)&&/[A-Za-z]/.test(x)).map(x=>[x.toLowerCase(),x])).values()];
 return [f[2],'🔴 '+bold(state.socialTitle||title||'[Titre à compléter]'),...(state.caption==='lire'?['📰 𝗟’𝗮𝗿𝘁𝗶𝗰𝗹𝗲 𝗰𝗼𝗺𝗽𝗹𝗲𝘁 👉 '+(link||'[Lien de l’article à ajouter]')]:[]),'📲 𝗦𝘂𝗶𝘃𝗲𝘇-𝗻𝗼𝘂𝘀 𝘀𝘂𝗿 𝗪𝗵𝗮𝘁𝘀𝗔𝗽𝗽 https://l.tvplusafrique.com/xw7b',tags.join(' ')].join('\n');
}
