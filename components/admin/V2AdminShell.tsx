'use client';

import { useEffect,useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Newspaper, Images, ListTree, Tv, PlayCircle, MonitorPlay,
  RectangleHorizontal, MessageCircle, Menu, X, LogOut, ExternalLink, Plus, ChevronRight, Rss, ShieldCheck, Shield, Film, Mic, Video, Wallet, Settings, CalendarDays, Clapperboard,
} from 'lucide-react';
import {NotificationBell,useNotifications} from '../notifications/NotificationProvider';
import TvPlusLogo from '../TvPlusLogo';
import {visibleWorkspaces,activeAdminLink} from '../../lib/admin-v2/workspaces';
import {ChevronDown,Globe} from 'lucide-react';

const ICONS={pilotage:LayoutDashboard,redaction:Newspaper,studio:Clapperboard,antenne:Tv,site:Globe,media:Images,communication:MessageCircle,monetisation:Wallet,administration:Settings} as const;
const ROLES:Record<string,string>={
  super_admin:'Super administrateur',admin:'Administrateur',
  chef_web:'Chef du web',redacteur_en_chef:'Rédacteur en chef',journaliste:'Journaliste',lecteur:'Lecteur',
  editor_in_chief:'Rédacteur en chef',journalist:'Journaliste',
  video_editor:'Monteur',community_manager:'Responsable numérique',
};
export default function V2AdminShell({children,role,email,permissions}:{
  children:React.ReactNode;role:string;email:string;permissions:string[];
}) {
  const [open,setOpen]=useState(false);
  const notifications=useNotifications();
  const pathname=usePathname().replace(/^\/admin-v2(?=\/|$)/,'/admin');
  const router=useRouter();
  const groups=visibleWorkspaces(permissions);
  const activeLink=activeAdminLink(pathname,groups);
  const activeGroup=groups.find(g=>g.links.some(l=>l.href===activeLink?.href));
  const [expanded,setExpanded]=useState<string|null>(activeGroup?.id??null);
  useEffect(()=>{setExpanded(activeGroup?.id??null);setOpen(false);},[activeGroup?.id,pathname]);
  const logout=async()=>{
    try {const response=await fetch('/api/auth/logout',{method:'POST',cache:'no-store'});if(!response.ok)throw Error('Impossible de fermer votre session.');}catch(e){notifications.error(e instanceof Error?e.message:'Déconnexion impossible.');return;}
    router.replace('/connexion');router.refresh();
  };
  const roleLabel=ROLES[role]??'Collaborateur';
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
        {groups.map(group=>{
          const Icon=ICONS[group.id as keyof typeof ICONS]||Settings;
          const active=activeGroup?.id===group.id,show=expanded===group.id;
          return <div className="v2-workspace-group" key={group.id}>
            <button type="button" className={'v2-workspace-toggle'+(active?' is-active':'')} aria-expanded={show} aria-controls={'work-'+group.id} onClick={()=>setExpanded(show?null:group.id)}><Icon size={19}/><span>{group.label}</span><ChevronDown size={15} className={show?'is-expanded':''}/></button>
            {show&&<div className="v2-workspace-sublinks" id={'work-'+group.id}>{group.links.map(link=><Link key={link.href} href={link.href} prefetch={false} onClick={()=>setOpen(false)} aria-current={activeLink?.href===link.href?'page':undefined} className={'v2-nav-item'+(activeLink?.href===link.href?' is-active':'')}>{link.label}</Link>)}</div>}
          </div>;
        })}
      </nav>
      <div className="v2-sidebar-bottom">
        <div className="v2-sidebar-person"><span className="v2-sidebar-avatar" aria-hidden="true">{email.slice(0,2).toUpperCase()}</span>
          <span><strong>{roleLabel}</strong><small>{email}</small></span></div>
        <Link href="/" className="v2-nav-item" onClick={()=>setOpen(false)}>
          <ExternalLink size={17}/> Voir le site public</Link>
      </div>
    </aside>
    <div className="v2-main">
      <header className="v2-topbar"><NotificationBell/>
        <div className="v2-topbar-main">
          <button type="button" className="v2-menu-button" onClick={()=>setOpen(true)}
            aria-label="Ouvrir la navigation"><Menu/></button>
          <div><span className="v2-topbar-eyebrow">Rédaction TV+ Afrique</span>
            <span className="v2-topbar-title">{activeLink?.label??'Administration'}</span></div>
        </div>
        <div className="v2-user">
          {permissions.includes('articles.create') && pathname!=='/admin/articles/new' &&
            <Link href="/admin/articles/new" className="v2-topbar-new-article">
              <Plus size={16}/> <span>Rédiger</span></Link>}
          <span className="v2-topbar-role" title={email}>{roleLabel}</span>
          <button type="button" className="v2-topbar-signout" onClick={logout}
            aria-label="Se déconnecter" title="Se déconnecter"><LogOut size={17}/></button>
        </div>
      </header>
      <main className="v2-content" id="admin-contenu">
        {activeGroup&&<div className="v2-workspace-context"><div><strong>{activeGroup.label}</strong><small>{activeGroup.description}</small></div>{activeGroup.links.length>1&&<nav aria-label={'Modules '+activeGroup.label} className="v2-workspace-tabs">{activeGroup.links.map(l=><Link key={l.href} href={l.href} prefetch={false} aria-current={activeLink?.href===l.href?'page':undefined}>{l.label}</Link>)}</nav>}</div>}
        {children}</main>
    </div>
  </div>;
}
