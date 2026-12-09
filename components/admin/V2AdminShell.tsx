'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Newspaper, Images, ListTree, Tv, PlayCircle, MonitorPlay,
  RectangleHorizontal, MessageCircle, Menu, X, LogOut, ExternalLink, Plus, ChevronRight, Rss, ShieldCheck, Shield, Film, Mic, Video, Wallet, Settings, CalendarDays, Clapperboard, UserRound, Bell, BarChart3,
} from 'lucide-react';
import TvPlusLogo from '../TvPlusLogo';
import {NotificationBell} from './ToastProvider';

const GROUPS=[
  { label:'Espace personnel', links:[{href:'/admin-v2/profil',label:'Mon profil',icon:UserRound,permission:''}] },
  { label:'Pilotage', links:[
    {href:'/admin-v2',label:'Vue générale',icon:LayoutDashboard,permission:''},
    {href:'/admin-v2/audience',label:'Audience & statistiques',icon:BarChart3,permission:'settings.manage',alternatePermission:'articles.review'},
    {href:'/admin-v2/controle',label:'Contrôle & rapports',icon:ShieldCheck,permission:'articles.review'},
    {href:'/admin-v2/utilisateurs',label:'Utilisateurs et rôles',icon:Shield,permission:'users.manage', alternatePermission:'roles.manage'},
  ] },
  { label:'Rédaction', links:[
    {href:'/admin-v2/articles',label:'Mon espace rédaction',icon:Newspaper,permission:'articles.read_all'},
    {href:'/admin-v2/veille',label:'Veille éditoriale',icon:Rss,permission:'articles.read_all'},
    {href:'/admin-v2/media',label:'Médiathèque',icon:Images,permission:'media.upload'},
    {href:'/admin-v2/categories',label:'Rubriques',icon:ListTree,permission:'categories.manage'},
  ] },
  { label:'Studio audiovisuel', links:[
    {href:'/admin-v2/studio/reels',label:'Reels',icon:Film,permission:'shows.manage',alternatePermission:'studio.reel_manage'},
    {href:'/admin-v2/studio/podcasts',label:'Podcasts',icon:Mic,permission:'shows.manage',alternatePermission:'studio.podcast_manage'},
    {href:'/admin-v2/studio/reportages',label:'Reportages',icon:Video,permission:'shows.manage',alternatePermission:'studio.reportage_manage'},
    {href:'/admin-v2/videos',label:'Vidéothèque',icon:Clapperboard,permission:'shows.manage',alternatePermission:'studio.reel_manage'},
    {href:'/admin-v2/studio/calendar',label:'Programmation médias',icon:CalendarDays,permission:'shows.manage',alternatePermission:'studio.calendar_read'},
  ] },
  { label:'Communication', links:[{href:'/admin-v2/whatsapp',label:'Centre WhatsApp',icon:MessageCircle,permission:'settings.manage'},{href:'/admin-v2/seo',label:'SEO & Visibilité',icon:Newspaper,permission:'articles.read_all'}] },
  { label:'Antenne & Diffusion', links:[
    {href:'/admin-v2/shows',label:'Émissions',icon:Tv,permission:'shows.manage'},
    {href:'/admin-v2/replays',label:'Replays',icon:PlayCircle,permission:'shows.manage'},
    {href:'/admin-v2/live',label:'Direct',icon:MonitorPlay,permission:'schedule.manage'},
  ] },
  { label:'Monétisation', links:[
    {href:'/admin-v2/premium',label:'Abonnements Premium',icon:Wallet,permission:'settings.manage'},
    {href:'/admin-v2/advertising',label:'Régie publicitaire',icon:RectangleHorizontal,permission:'settings.manage'},
  ] },
  { label:'Administration', links:[{href:'/admin-v2/homepage',label:'Organisation accueil',icon:Settings,permission:'settings.manage'}] },
];
const ROLES:Record<string,string>={
  super_admin:'Super administrateur',admin:'Administrateur',
  chef_web:'Chef du web',redacteur_en_chef:'Rédacteur en chef',journaliste:'Journaliste',lecteur:'Lecteur',
  editor_in_chief:'Rédacteur en chef',journalist:'Journaliste',writer:'Rédacteur',
  video_editor:'Monteur',community_manager:'Responsable numérique',
};
function currentPage(pathname:string) {
  if(pathname==='/admin-v2')return 'Vue générale';
  if(pathname==='/admin-v2/articles/new')return 'Nouvel article';
  if(pathname.includes('/articles/') && pathname.endsWith('/edit'))return 'Modifier un article';
  for(const group of GROUPS){
    for(const item of group.links){
      if(pathname===item.href || (item.href!=='/admin-v2' && pathname.startsWith(item.href+'/')))
        return item.label;
    }
  }
  return 'Administration';
}

export default function V2AdminShell({children,role,email,permissions,profile}:{
  children:React.ReactNode;role:string;email:string;permissions:string[];profile:{full_name:string|null;avatar_url?:string|null;bio?:string|null};
}) {
  const [open,setOpen]=useState(false);
  const pathname=usePathname();
  const [signingOut,setSigningOut]=useState(false);
  const [logoutError,setLogoutError]=useState('');
  const logout=async()=>{
    if(signingOut)return;
    setSigningOut(true);setLogoutError('');
    try{const response=await fetch('/api/auth/logout',{method:'POST',cache:'no-store',credentials:'same-origin'});const body=await response.json();if(!response.ok||!body?.data?.signedOut)throw Error(body?.error?.message??'Déconnexion impossible.');window.location.replace('/connexion');}
    catch(e){setLogoutError(e instanceof Error?e.message:'Déconnexion impossible. Réessayez.');setSigningOut(false);}
  };
  const roleLabel=ROLES[role]??'Collaborateur';
  const missing=[!profile.full_name?.trim()?'nom':null,!profile.avatar_url?'photo de profil':null,!profile.bio?.trim()?'présentation':null].filter(Boolean);
  const completed=Math.round((3-missing.length)/3*100);
  const [dismissed,setDismissed]=useState(false);
  const avatar=(size:number)=><span aria-hidden="true" style={{width:size,height:size,borderRadius:'50%',background:'#e8eff8',color:'#164d89',display:'grid',placeItems:'center',overflow:'hidden',flexShrink:0,fontSize:Math.round(size/3)}}>{profile.avatar_url?<img src={profile.avatar_url} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:(profile.full_name||email||'U').slice(0,2).toUpperCase()}</span>;
  return <div className="v2-shell v2-newsroom-shell">
    {open&&<button type="button" className="v2-backdrop"
      aria-label="Fermer la navigation" onClick={()=>setOpen(false)}/>}
    <aside className={'v2-sidebar'+(open?' is-open':'')}>
      <div className="v2-sidebar-head">
        <Link href="/" aria-label="TV+ Afrique"><TvPlusLogo/></Link>
        <button type="button" onClick={()=>setOpen(false)}
          aria-label="Fermer le menu" className="v2-mobile-close"><X size={20}/></button>
      </div>
      <p className="v2-sidebar-eyebrow">STUDIO & ADMINISTRATION</p>
      <nav aria-label="Navigation du tableau de bord" className="v2-navigation">
        {GROUPS.map(group=>{
          const studioPermissions=['studio.reel_manage','studio.podcast_manage','studio.reportage_manage'];
          const links=group.links.filter(link=>!link.permission||permissions.includes(link.permission) ||
            (link.alternatePermission && permissions.includes(link.alternatePermission)) ||
            (['/admin-v2/studio/calendar','/admin-v2/videos'].includes(link.href)&&studioPermissions.some(p=>permissions.includes(p))));
          return links.length?<div className="v2-nav-group" key={group.label}>
            <span className="v2-nav-section-label">{group.label}</span>
            {links.map(link=>{
              const Icon=link.icon;
              const active=pathname===link.href || (link.href!=='/admin-v2'&&pathname.startsWith(link.href+'/'));
              return <Link key={link.href} href={link.href} onClick={()=>setOpen(false)}
                aria-current={active?'page':undefined} className={'v2-nav-item'+(active?' is-active':'')}>
                <Icon size={19} strokeWidth={1.9}/><span>{link.label}</span>
                {active&&<ChevronRight className="v2-nav-current" size={15} aria-hidden="true"/>}
              </Link>;
            })}
          </div>:null;
        })}
      </nav>
      <div className="v2-sidebar-bottom">
        <Link href="/" className="v2-nav-item" onClick={()=>setOpen(false)}>
          <ExternalLink size={17}/> Voir le site public</Link>
        <button type="button" className="v2-sidebar-logout" onClick={logout} disabled={signingOut}><LogOut size={18}/><span>{signingOut?'Déconnexion…':'Se déconnecter'}</span></button>
        {logoutError&&<p role="alert" className="v2-sidebar-logout-error">{logoutError}</p>}
      </div>
    </aside>
    <div className="v2-main">
      <header className="v2-topbar">
        <div className="v2-topbar-main">
          <button type="button" className="v2-menu-button" onClick={()=>setOpen(true)}
            aria-label="Ouvrir la navigation"><Menu/></button>
          <div><span className="v2-topbar-eyebrow">Rédaction TV+ Afrique</span>
            <span className="v2-topbar-title">{currentPage(pathname)}</span></div>
        </div>
        <div className="v2-user">
          <NotificationBell />
          {permissions.includes('articles.create') && pathname!=='/admin-v2/articles/new' &&
            <Link href="/admin-v2/articles/new" className="v2-topbar-new-article">
              <Plus size={16}/> <span>Rédiger</span></Link>}
          <Link href="/admin-v2/profil" title="Mon profil" aria-label="Mon profil" style={{display:'flex',alignItems:'center',gap:8}}>{avatar(34)}<span className="v2-topbar-role">{profile.full_name||roleLabel}</span></Link>
        </div>
      </header>
      <main className="v2-content" id="admin-contenu">{pathname!=='/admin-v2/profil'&&missing.length>0&&!dismissed&&<section aria-label="Message personnel" style={{display:'flex',gap:12,alignItems:'flex-start',flexWrap:'wrap',margin:'0 0 16px',padding:16,border:'1px solid #cbdcf3',background:'#f0f6ff',color:'#183b65',borderRadius:12}}><Bell size={20} aria-hidden="true"/><div style={{flex:'1 1 220px',minWidth:0}}><strong>Complétez votre profil</strong><p style={{margin:'5px 0',fontSize:13}}>Ajoutez votre {missing.join(', ')} pour personnaliser votre espace.</p><span style={{fontSize:12}}>Profil complété à {completed} %</span><div style={{height:5,background:'#d6e3f5',marginTop:7,maxWidth:240,borderRadius:8}}><div style={{height:5,width:completed+'%',background:'#155eaf',borderRadius:8}}/></div></div><Link href="/admin-v2/profil" className="admin-btn admin-btn-primary">Compléter mon profil</Link><button type="button" aria-label="Masquer ce message" onClick={()=>setDismissed(true)} style={{background:'transparent',border:0,color:'inherit'}}><X size={18}/></button></section>}{children}</main>
    </div>
  </div>;
}
