export type AdminLink={href:string;label:string;permissions:string[]};
export type AdminWorkspace={id:string;label:string;description:string;links:AdminLink[]};
const l=(href:string,label:string,...permissions:string[]):AdminLink=>({href:'/admin'+href,label,permissions});
const studio=['shows.manage','studio.reel_manage','studio.podcast_manage','studio.reportage_manage'];
export const workspaces:AdminWorkspace[]=[
 {id:'pilotage',label:'Pilotage',description:'Vue générale, suivi éditorial et rapports.',links:[l('','Vue générale','articles.read_all'),l('/controle','Contrôle et rapports','articles.review')]},
 {id:'redaction',label:'Rédaction',description:'Produire, suivre et valider les actualités.',links:[l('/articles','Articles','articles.read_all'),l('/veille','Veille éditoriale','articles.read_all')]},
 {id:'studio',label:'Studio audiovisuel',description:'Productions numériques et calendrier.',links:[l('/studio','Vue du studio',...studio),l('/studio/reels','Reels','shows.manage','studio.reel_manage'),l('/studio/reportages','Reportages','shows.manage','studio.reportage_manage'),l('/studio/podcasts','Podcasts','shows.manage','studio.podcast_manage'),l('/studio/calendar','Calendrier',...studio)]},
 {id:'antenne',label:'Antenne et émissions',description:'Émissions, épisodes, horaires et diffusion.',links:[l('/shows','Émissions','shows.manage'),l('/replays','Replays','shows.manage'),l('/programme','Grille des programmes','schedule.manage'),l('/live','Régie du direct','schedule.manage')]},
 {id:'site',label:'Gestion du site',description:'Structure, visibilité et accueil.',links:[l('/homepage','Accueil','settings.manage'),l('/categories','Rubriques','categories.manage'),l('/seo','SEO et visibilité','articles.read_all')]},
 {id:'media',label:'Médiathèque',description:'Visuels et vidéos sources.',links:[l('/media','Images et médias','media.upload'),l('/videos','Vidéothèque SproutVideo',...studio)]},
 {id:'communication',label:'Communication',description:'Contacts et diffusion WhatsApp.',links:[l('/whatsapp','Centre WhatsApp','settings.manage')]},
 {id:'monetisation',label:'Monétisation',description:'Publicités et offres Premium.',links:[l('/advertising','Publicités','settings.manage'),l('/premium','Abonnements Premium','settings.manage')]},
 {id:'administration',label:'Administration',description:'Comptes et permissions.',links:[l('/utilisateurs','Utilisateurs et rôles','users.manage','roles.manage')]}
];
export function visibleWorkspaces(permissions:string[]){return workspaces.map(g=>({...g,links:g.links.filter(l=>l.permissions.some(p=>permissions.includes(p)))})).filter(g=>g.links.length);}
export function adminLinkActive(path:string,href:string){return path===href||(href!=='/admin'&&path.startsWith(href+'/'));}
export function activeAdminLink(path:string,groups:AdminWorkspace[]){return groups.flatMap(g=>g.links).filter(l=>adminLinkActive(path,l.href)).sort((a,b)=>b.href.length-a.href.length)[0];}
export function canEnterAdmin(permissions:string[]){return visibleWorkspaces(permissions).length>0;}
