'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import PaginatedList from '../../../components/admin/PaginatedList';
import { reportCsvCell } from '../../../lib/admin-v2/control-report';
import { ShieldCheck, ClipboardCheck, CalendarClock, ScrollText, Download, RefreshCw, AlertTriangle, BarChart3 } from 'lucide-react';

type Control = {
  days:number; start:string; end:string; counts:Record<string,number>; total:number; media:number;
  visible:number; writtenTotal:number; publishedTotal:number; queueTotal:number; overdue:number; delayed:number;
  authors:{key:string;full_name:string; total:number; published:number}[];
  dailyWritten:{day:string;n:number}[]; dailyPublished:{day:string;n:number}[];
  countries:{country_code:string;n:number}[]; categories:{id:string;name:string;n:number}[];
  reviewQueue:{id:string;title:string;status:string;updated_at:string|null;published_at:string|null;author_name:string}[];
  auditAllowed:boolean; auditTotal:number;
  audit:{id:string;action:string;entity_id:string|null;created_at:string|null;actor_name:string}[];
};
const labels:Record<string,string>={published:'Publié',draft:'Brouillon',in_review:'En validation',approved:'Validé',scheduled:'Programmé',inactive:'Hors ligne',archived:'Archivé'};
const actions:Record<string,string>={insert:'Création',update:'Modification',delete:'Suppression'};
const fmt=new Intl.NumberFormat('fr-FR');
const dateFmt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Libreville',dateStyle:'short',timeStyle:'short'});
const dayFmt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Libreville',dateStyle:'medium'});
const regionNames=new Intl.DisplayNames(['fr'],{type:'region'});
const dateText=(v:string|null)=>v&&Number.isFinite(Date.parse(v))?dateFmt.format(new Date(v)):'—';
const dayText=(v:string)=>dayFmt.format(new Date(v+'T12:00:00+01:00'));
function countryName(code:string){try{return regionNames.of(code)||code;}catch{return code;}}
function downloadReport(data:Control){
  const published=new Map(data.dailyPublished.map(d=>[d.day,d.n]));
  const rows:unknown[][]=[
    ['TV+ Afrique — Rapport éditorial',data.days+' jours'],
    ['Début',dateText(data.start),'Fin',dateText(data.end)],[],
    ['Indicateurs globaux','Nombre'],['Total articles',data.total],['Visibles sur le site',data.visible],['Médias',data.media],
    ...Object.entries(data.counts).map(([status,n])=>[labels[status]??status,n]),
    ['En validation depuis plus de 48 h',data.delayed],['Programmations échues',data.overdue],[],
    ['Production sur la période','Nombre'],['Créations',data.writtenTotal],['Articles actuellement publiés, datés de la période',data.publishedTotal],[],
    ['Date','Créés','Publiés'],...data.dailyWritten.map(d=>[d.day,d.n,published.get(d.day)??0]),[],
    ['Rédacteur','Créés','Publiés'],...data.authors.map(a=>[a.full_name,a.total,a.published]),[],
    ['Pays','Articles créés'],...data.countries.map(c=>[countryName(c.country_code),c.n]),[],
    ['Rubrique','Articles créés'],...data.categories.map(c=>[c.name,c.n]),[],
    ['File de validation globale (100 premiers au maximum)','Rédacteur','Statut','Dernière modification','Date de publication'],...data.reviewQueue.map(q=>[q.title,q.author_name,labels[q.status]??q.status,dateText(q.updated_at),dateText(q.published_at)]),
  ];
  if(data.auditAllowed)rows.push([],['Journal (100 dernières actions au maximum)','Acteur','Date'],...data.audit.map(a=>[actions[a.action.toLowerCase()]??a.action,a.actor_name,dateText(a.created_at)]));
  const blob=new Blob(['\uFEFF'+rows.map(row=>row.map(reportCsvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');
  a.href=url;a.download='TVPlus-rapport-editorial-'+data.days+'j-'+data.end.slice(0,10)+'.csv';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function ControlePage(){
  const [data,setData]=useState<Control|null>(null);
  const [days,setDays]=useState(30);
  const [refresh,setRefresh]=useState(0);
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState('');
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('');
  const [page,setPage]=useState(1);
  const [queueData,setQueueData]=useState<{items:Control['reviewQueue'];total:number;page:number;pageSize:number}|null>(null);
  const [queueLoading,setQueueLoading]=useState(true);
  const [queueError,setQueueError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setMessage('');
    fetch('/api/admin-v2/controle?days='+days,{cache:'no-store',signal:controller.signal})
      .then(async response=>{
        const body=await response.json();
        if(!response.ok)throw new Error(body?.error?.message??'Impossible de charger le rapport.');
        if(!controller.signal.aborted)setData(body.data);
      }).catch(error=>{if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Erreur de connexion.');})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[days,refresh]);
  const publishedByDay=new Map(data?.dailyPublished.map(d=>[d.day,d.n])??[]);
  useEffect(()=>{
    const controller=new AbortController();
    setQueueLoading(true);setQueueError('');
    const timer=window.setTimeout(async()=>{
      try{
        const params=new URLSearchParams({page:String(page),status,q:search});
        const response=await fetch('/api/admin-v2/controle/file?'+params,{cache:'no-store',signal:controller.signal});
        const body=await response.json();
        if(!response.ok)throw new Error(body?.error?.message??'File indisponible.');
        if(!controller.signal.aborted){
          const maxPage=Math.max(1,Math.ceil(body.data.total/body.data.pageSize));
          if(page>maxPage)setPage(maxPage);
          else setQueueData(body.data);
        }
      }catch(error){if(!controller.signal.aborted)setQueueError(error instanceof Error?error.message:'Erreur de connexion.');}
      finally{if(!controller.signal.aborted)setQueueLoading(false);}
    },search?250:0);
    return()=>{controller.abort();window.clearTimeout(timer);};
  },[page,status,search,refresh]);
  const queue=queueData?.items??[];
  const queuePages=Math.max(1,Math.ceil((queueData?.total??0)/(queueData?.pageSize??15)));
  const ready=!!data&&!loading&&!message&&data.days===days;
  return <div className="v2-newsroom-page">
    <header className="v2-newsroom-page-header">
      <div><p className="v2-newsroom-eyebrow">TV+ AFRIQUE · CONTRÔLE ÉDITORIAL</p><h1>Contrôle & rapports</h1><p>Suivi de la production, des validations et de la traçabilité éditoriale.</p></div>
      <ShieldCheck size={28}/>
    </header>
    <section className="v2-dashboard-panel" aria-label="Paramètres du rapport">
      <div style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'center'}}>
        <label htmlFor="report-period">Période du rapport</label>
        <select id="report-period" value={days} onChange={e=>setDays(Number(e.target.value))}>
          <option value={7}>7 derniers jours</option><option value={30}>30 derniers jours</option><option value={90}>90 derniers jours</option>
        </select>
        <button className="v2-newsroom-secondary" type="button" disabled={loading} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={16}/> Actualiser</button>
        <button className="v2-newsroom-primary" type="button" disabled={!ready} onClick={()=>{if(data)downloadReport(data);}}><Download size={16}/> Export CSV</button>
      </div>
      {ready&&data&&<p>Du {dateText(data.start)} au {dateText(data.end)} · Heure de Libreville</p>}
    </section>
    {loading&&<p role="status">Chargement des données du rapport…</p>}
    {message&&<section className="v2-dashboard-panel" role="alert"><p className="form-error">{message}</p><button type="button" className="v2-newsroom-secondary" onClick={()=>setRefresh(v=>v+1)}>Réessayer</button></section>}
    {ready&&data&&<>
      <section aria-label="Indicateurs globaux" className="v2-dashboard-kpis">
        {[
          ['Articles enregistrés',data.total,''],['Articles en ligne',data.visible,'published'],
          ['À valider',data.counts.in_review??0,'in_review'],['Validés',data.counts.approved??0,'approved'],
          ['Programmés',data.counts.scheduled??0,'scheduled'],['Brouillons',data.counts.draft??0,'draft'],
          ['Hors ligne',data.counts.inactive??0,'inactive'],['Archivés',data.counts.archived??0,'archived'],
          ['Médias',data.media,''],
        ].map(([label,value,state])=><div key={String(label)} className="v2-dashboard-kpi">
          <span className="v2-dashboard-kpi-head">{label}</span><strong>{fmt.format(Number(value))}</strong>
          {state&&<Link href={'/admin-v2/articles?status='+state}>Voir les articles</Link>}
        </div>)}
      </section>
      <section className="v2-dashboard-panel">
        <header><div><h2>Points de vigilance</h2><p>Indicateurs globaux, indépendants de la période sélectionnée.</p></div><AlertTriangle size={21}/></header>
        <p><strong>{data.delayed}</strong> article(s) en validation, sans modification depuis plus de 48 h.</p>
        <p><strong>{data.overdue}</strong> article(s) encore programmés dont la date est dépassée.</p>
        <Link href="/admin-v2/articles?status=in_review">Traiter les validations</Link>
      </section>
      <div className="v2-dashboard-figures">
        <section className="v2-dashboard-panel">
          <header><div><h2>Production sur la période</h2><p>Créations et articles actuellement publiés dont la date de publication est dans la période.</p></div><CalendarClock size={21}/></header>
          <p><strong>{fmt.format(data.writtenTotal)}</strong> créés · <strong>{fmt.format(data.publishedTotal)}</strong> publiés</p>
          <PaginatedList key={'days-'+days} items={[...data.dailyWritten].reverse()}>{rows=><table className="v2-table"><thead><tr><th>Date</th><th>Créés</th><th>Publiés</th></tr></thead><tbody>
            {rows.map(day=><tr key={day.day}><td data-label="Date">{dayText(day.day)}</td><td data-label="Créés">{day.n}</td><td data-label="Publiés">{publishedByDay.get(day.day)??0}</td></tr>)}
          </tbody></table>}</PaginatedList>
        </section>
        <section className="v2-dashboard-panel">
          <header><div><h2>Production par rédacteur</h2><p>Créations et publications sur la période.</p></div><BarChart3 size={21}/></header>
          {data.authors.length?<PaginatedList key={'authors-'+days} items={data.authors}>{rows=><table className="v2-table"><thead><tr><th>Rédacteur</th><th>Créés</th><th>Publiés</th></tr></thead><tbody>
            {rows.map(a=><tr key={a.key}><td data-label="Rédacteur">{a.full_name}</td><td data-label="Créés">{a.total}</td><td data-label="Publiés">{a.published}</td></tr>)}
          </tbody></table>}</PaginatedList>:<p>Aucune production sur cette période.</p>}
        </section>
      </div>
      <div className="v2-dashboard-figures">
        <section className="v2-dashboard-panel"><header><div><h2>Articles créés par pays</h2><p>Un article peut être compté dans plusieurs pays.</p></div></header>
          {data.countries.length?<PaginatedList items={data.countries}>{rows=><table className="v2-table"><thead><tr><th>Pays</th><th>Articles</th></tr></thead><tbody>{rows.map(c=><tr key={c.country_code}><td data-label="Pays">{countryName(c.country_code)}</td><td data-label="Articles">{c.n}</td></tr>)}</tbody></table>}</PaginatedList>:<p>Aucun pays renseigné sur cette période.</p>}
        </section>
        <section className="v2-dashboard-panel"><header><div><h2>Articles créés par rubrique</h2></div></header>
          {data.categories.length?<PaginatedList items={data.categories}>{rows=><table className="v2-table"><thead><tr><th>Rubrique</th><th>Articles</th></tr></thead><tbody>{rows.map(c=><tr key={c.id}><td data-label="Rubrique">{c.name}</td><td data-label="Articles">{c.n}</td></tr>)}</tbody></table>}</PaginatedList>:<p>Aucun article sur cette période.</p>}
        </section>
      </div>
      <section className="v2-dashboard-panel">
        <header><div><h2>File de validation</h2><p>{queueData?.total??data.queueTotal} article(s) correspondant(s) · les plus anciens modifiés en premier.</p></div><ClipboardCheck size={21}/></header>
        <div style={{display:'flex',flexWrap:'wrap',gap:12,marginBottom:12}}>
          <input aria-label="Rechercher dans toute la file" placeholder="Titre ou rédacteur" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/>
          <select aria-label="Filtrer par statut" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">Tous les statuts</option><option value="in_review">En validation</option><option value="approved">Validés</option><option value="scheduled">Programmés</option></select>
        </div>
        {queueLoading?<p role="status">Chargement de la file…</p>:queueError?<div role="alert"><p className="form-error">{queueError}</p><button className="v2-newsroom-secondary" type="button" onClick={()=>setRefresh(v=>v+1)}>Réessayer</button></div>:queue.length?<><table className="v2-table"><thead><tr><th>Article</th><th>Rédacteur</th><th>Statut</th><th>Modifié</th><th>Publication prévue</th></tr></thead><tbody>
          {queue.map(item=><tr key={item.id}><td data-label="Article"><Link href={'/admin-v2/articles/'+item.id+'/edit'}>{item.title}</Link></td><td data-label="Rédacteur">{item.author_name}</td><td data-label="Statut">{labels[item.status]??item.status}</td><td data-label="Modifié">{dateText(item.updated_at)}</td><td data-label="Publication prévue">{item.status==='scheduled'?dateText(item.published_at):'—'}</td></tr>)}
        </tbody></table><nav className="v2-local-pagination" aria-label="Pagination de la file"><button type="button" className="admin-btn admin-btn-ghost" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Précédent</button><span>Page {page} / {queuePages}</span><button type="button" className="admin-btn admin-btn-ghost" disabled={page>=queuePages} onClick={()=>setPage(p=>p+1)}>Suivant</button></nav></>:<p>Aucun article correspondant dans la file.</p>}
        <Link href={'/admin-v2/articles'+(status?'?status='+status:'')}>Accéder à la liste complète des articles</Link>
      </section>
      {data.auditAllowed&&<section className="v2-dashboard-panel">
        <header><div><h2>Journal d’activité</h2><p>{data.auditTotal} action(s) sur la période · {data.audit.length} dernières affichées.</p></div><ScrollText size={21}/></header>
        {data.audit.length?<PaginatedList items={data.audit}>{rows=><table className="v2-table"><thead><tr><th>Action</th><th>Acteur</th><th>Date</th></tr></thead><tbody>
          {rows.map(a=><tr key={a.id}><td data-label="Action">{actions[a.action.toLowerCase()]??a.action}</td><td data-label="Acteur">{a.actor_name}</td><td data-label="Date">{dateText(a.created_at)}</td></tr>)}
        </tbody></table>}</PaginatedList>:<p>Aucune action enregistrée sur cette période.</p>}
      </section>}
    </>}
  </div>;
}
