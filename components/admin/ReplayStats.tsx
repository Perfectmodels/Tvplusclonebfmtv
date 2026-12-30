'use client';
import {useEffect,useState} from 'react';
import {Eye,ThumbsUp,Users,Share2,Play,Monitor,RefreshCw} from 'lucide-react';
type Stats={youtubeViews?:{views:number,updatedAt:string,stale:boolean}|null;platform:string|null;provider:{plays:number;uniquePlays:number;impressions:number;playRate:number|null}|null;likes:number|null;site:{pageViews:number;visitors:number;shareActions:number}|null};
const fmt=(value:number|null|undefined)=>value==null?'—':value.toLocaleString('fr-FR');
export default function ReplayStats({episodeId}:{episodeId:string}){
 const [stats,setStats]=useState<Stats|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[version,setVersion]=useState(0);
 useEffect(()=>{
  const c=new AbortController();setLoading(true);setStats(null);setError('');
  fetch('/api/admin-v2/replays/stats?id='+encodeURIComponent(episodeId),{cache:'no-store',signal:c.signal})
   .then(async res=>{const json=await res.json();if(!res.ok)throw Error('Statistiques indisponibles.');if(!c.signal.aborted)setStats(json.data);})
   .catch(()=>{if(!c.signal.aborted)setError('Statistiques indisponibles.');})
   .finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();
 },[episodeId,version]);
 const metric=(Icon:typeof Eye,label:string,value:number|null|undefined)=><span style={{display:'inline-flex',alignItems:'center',gap:4,whiteSpace:'nowrap'}}><Icon size={14} aria-hidden="true"/><strong style={{fontSize:'inherit'}}>{fmt(value)}</strong> {label}</span>;
 return <div aria-label="Statistiques du replay" style={{marginTop:10,paddingTop:8,borderTop:'1px solid #dbe3ed'}}>
  <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginBottom:5}}><strong style={{fontSize:12}}>Audience du replay</strong><button type="button" className="admin-btn admin-btn-ghost" style={{padding:4,minHeight:0}} aria-label="Actualiser les statistiques" disabled={loading} onClick={()=>setVersion(v=>v+1)}><RefreshCw size={13}/></button></div>
  {loading?<small role="status">Chargement des statistiques…</small>:error?<small role="status">{error}</small>:stats&&<>
   <div style={{display:'flex',flexWrap:'wrap',gap:'6px 14px',fontSize:12}}>{stats.platform==='youtube'?metric(Eye,stats.youtubeViews?.stale?'vues YouTube (dernière donnée connue)':'vues YouTube',stats.youtubeViews?.views):<>{metric(Play,'lectures vidéo',stats.provider?.plays)}{metric(Users,'spectateurs uniques',stats.provider?.uniquePlays)}{metric(Monitor,'impressions vidéo',stats.provider?.impressions)}</>}{metric(ThumbsUp,'J’aime',stats.likes)}</div>
   {stats.provider?.playRate!=null&&<small>Taux de lecture : {stats.provider.playRate.toLocaleString('fr-FR')} %</small>}
   <div style={{display:'flex',flexWrap:'wrap',gap:'6px 14px',fontSize:12,marginTop:7}}>{metric(Eye,'pages vues',stats.site?.pageViews)}{metric(Users,'visiteurs actifs',stats.site?.visitors)}{metric(Share2,'actions de partage',stats.site?.shareActions)}</div>
   <small style={{display:'block',marginTop:6}}>Lecture vidéo : {stats.platform==='youtube'?'YouTube Data API, cumul officiel':stats.platform==='sproutvideo'?'SproutVideo, cumul historique':'non disponible pour cette source'} · J’aime : site TV+ · pages et partages : GA4, 30 derniers jours, avec consentement (collecte par replay à compter de l’activation). « — » : donnée indisponible.</small>
  </>}
 </div>;
}
