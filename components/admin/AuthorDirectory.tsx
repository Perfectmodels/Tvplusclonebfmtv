'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Archive, Search, Users, ArrowUpRight } from 'lucide-react';
import PaginatedList from './PaginatedList';

type Writer = {id:string;full_name:string|null;photo_url:string|null;role:string;total:number;published:number;drafts:number;reviewing:number;day_count:number;week_count:number;month_count:number;historical:number};
type ArchiveAuthor={name:string;n:number};
type Data={authors:Writer[];archives:ArchiveAuthor[]};
const n=(value:number)=>Number(value).toLocaleString('fr-FR');
const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
export default function AuthorDirectory({actorId,canOpenProfiles}:{actorId:string;canOpenProfiles:boolean}){
 const [data,setData]=useState<Data|null>(null),[message,setMessage]=useState(''),[loading,setLoading]=useState(true),[query,setQuery]=useState(''),[period,setPeriod]=useState<'day_count'|'week_count'|'month_count'|'total'>('week_count'),[version,setVersion]=useState(0);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setMessage('');
 fetch('/api/admin-v2/stats/authors',{cache:'no-store',signal:controller.signal}).then(async r=>{const body=await r.json();if(!r.ok||!body.data)throw Error(body.error?.message??'Statistiques indisponibles.');if(!controller.signal.aborted)setData(body.data);}).catch(e=>{if(!controller.signal.aborted)setMessage(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[version]);
 const writers=data?.authors??[],archives=data?.archives??[];
 const visible=writers.filter(a=>normalize(a.full_name??'').includes(normalize(query))).sort((a,b)=>b[period]-a[period]||(a.full_name??'').localeCompare(b.full_name??'','fr'));
 const matchingArchives=archives.filter(a=>normalize(a.name).includes(normalize(query)));
 const sum=(key:keyof Pick<Writer,'day_count'|'week_count'|'month_count'|'total'>)=>writers.reduce((s,a)=>s+Number(a[key]??0),0);
 return <div className="nr-directory">
 <section className="nr-personal"><div className="nr-personal-heading"><div><p className="nr-kicker">PILOTAGE ÉDITORIAL · LIBREVILLE</p><h2>La rédaction en chiffres</h2><p>Production réelle sur le nouveau site. Les imports sont présentés séparément.</p></div><Users size={30}/></div>
 <div className="nr-metrics">{[{label:'Aujourd’hui',value:sum('day_count')},{label:'Cette semaine',value:sum('week_count')},{label:'Ce mois',value:sum('month_count')},{label:'Total rédigé',value:sum('total')}].map(m=><div key={m.label} className="nr-metric"><span>{m.label}</span><strong>{data?n(m.value):'—'}</strong><small>Articles</small></div>)}</div></section>
 {message&&<div className="v2-error" role="alert">{message} <button type="button" className="admin-btn admin-btn-ghost" onClick={()=>setVersion(v=>v+1)}>Réessayer</button></div>}
 <section className="v2-dashboard-panel nr-author-panel"><header><div><h2>Équipe rédactionnelle</h2><p>Créations, articles publiés et historique signé.</p></div><span className="nr-archive-chip">{data?writers.length:'—'} comptes</span></header>
 <div className="nr-filter-row"><label className="v2-newsroom-search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un rédacteur…" aria-label="Rechercher un rédacteur"/></label><label className="v2-field"><span>Trier par activité</span><select value={period} onChange={e=>setPeriod(e.target.value as typeof period)}><option value="day_count">Aujourd’hui</option><option value="week_count">Cette semaine</option><option value="month_count">Ce mois</option><option value="total">Total rédigé</option></select></label></div>
 {loading?<p role="status">Chargement des rédacteurs…</p>:!visible.length?<p>Aucun rédacteur correspondant.</p>:<PaginatedList key={query+period} items={visible} pageSize={12}>{rows=><div className="nr-author-grid">{rows.map(a=><article className="nr-author-card" key={a.id}><div className="nr-author-identity"><div className="nr-avatar">{a.photo_url?<img src={a.photo_url} alt=""/>:initials(a.full_name??'TV+') }</div><div><h3>{a.full_name??'Sans nom'}</h3><small>{a.id===actorId?'Votre compte':a.role==='editor_in_chief'?'Rédaction en chef':a.role==='super_admin'||a.role==='admin'?'Administration':'Rédacteur'}</small></div></div>
 <div className="nr-author-metrics">{[{label:'Jour',v:a.day_count},{label:'Semaine',v:a.week_count},{label:'Mois',v:a.month_count}].map(x=><div key={x.label}><strong>{n(x.v)}</strong><span>{x.label}</span></div>)}</div>
 <div className="nr-author-details"><span>{n(a.total)} rédigés</span><span>{n(a.published)} publiés</span><span>{n(a.drafts)} brouillons</span></div>
 <p className="nr-history-caption"><Archive size={15}/> {n(a.historical)} archives signées · hors productivité</p>{a.historical>0&&a.full_name&&<Link className="admin-btn admin-btn-ghost" href={'/admin-v2/articles?scope=archive&original='+encodeURIComponent(a.full_name)}>Consulter ses archives</Link>}
 <div className="v2-actions"><Link href={'/admin-v2/articles?scope=team&auteur='+encodeURIComponent(a.id)} className="admin-btn admin-btn-ghost">Articles <ArrowUpRight size={14}/></Link>{(canOpenProfiles||a.id===actorId)&&<Link href={'/admin-v2/articles/redacteurs/'+encodeURIComponent(a.id)} className="admin-btn admin-btn-ghost">Profil</Link>}</div></article>)}</div>}</PaginatedList>}
 </section>
 <section className="v2-dashboard-panel nr-author-panel"><header><div><h2><Archive size={20}/> Signatures historiques sous gestion collective</h2><p>Les archives sans compte identifié sont gérées par la rédaction, mais restent signées par leur auteur d’origine. Elles ne contribuent à aucun compteur individuel.</p></div><strong>{data?n(archives.reduce((s,a)=>s+Number(a.n),0)):'—'}</strong></header>
 {loading?<p>Chargement des archives…</p>:matchingArchives.length?<div className="nr-archive-list">{matchingArchives.map(a=><Link key={a.name} href={'/admin-v2/articles?scope=archive&original='+encodeURIComponent(a.name)}><span>{a.name}</span><strong>{n(a.n)} articles</strong><ArrowUpRight size={16}/></Link>)}</div>:<p>Aucune signature historique non rattachée dans cette recherche.</p>}
 <Link className="admin-btn admin-btn-ghost" href="/admin-v2/articles?scope=archive">Consulter toutes les archives</Link></section>
 </div>;
}
