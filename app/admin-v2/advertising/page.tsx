'use client';

import {placementLabels,mobileAsset,adAsset,imageUrlAllowed,targetUrlAllowed} from '../../../lib/ads/placements';
import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, ExternalLink, ImageIcon, Megaphone, Save, Upload, Monitor, Smartphone } from 'lucide-react';
type Slot={banner:number;slot:number;advertiser:string;image_url:string;mobile_image_url:string;target_url:string;alt:string;active:boolean;starts_at:string|null;ends_at:string|null;updated_at:string};
type Media={id:string;url:string;alt:string};
const labels=placementLabels;
const local=(iso:string|null)=>iso?new Date(iso).toLocaleString('sv-SE',{timeZone:'Africa/Libreville'}).replace(' ','T').slice(0,16):'';
const utc=(v:string)=>v?new Date(v+':00+01:00').toISOString():null;
function state(x:Slot){if(!x.active)return 'Désactivée';const now=Date.now();if(x.starts_at&&Date.parse(x.starts_at)>now)return 'Programmée';if(x.ends_at&&Date.parse(x.ends_at)<=now)return 'Terminée';return 'En diffusion'}
export default function AdvertisingV2(){
 const [items,setItems]=useState<Slot[]>([]),[banner,setBanner]=useState(1),[media,setMedia]=useState<Media[]>([]);
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[saving,setSaving]=useState<string|null>(null),[loading,setLoading]=useState(true);
 const [uploading,setUploading]=useState<string|null>(null),[mediaOpen,setMediaOpen]=useState<string|null>(null),[mediaPage,setMediaPage]=useState(0),[mediaTotal,setMediaTotal]=useState(0),[mediaBusy,setMediaBusy]=useState(false);
 const load=useCallback(async()=>{
  const a=await fetch('/api/admin-v2/ads',{cache:'no-store'});const j=await a.json();
  if(!a.ok)throw Error(j.error?.message||'Publicités indisponibles');setItems(j.data.items||[]);
 },[]);
 async function loadMedia(page=1){if(mediaBusy)return;setMediaBusy(true);try{const r=await fetch('/api/admin-v2/media?pageSize=18&page='+page,{cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error?.message||'Médiathèque indisponible');setMedia(old=>page===1?j.data.items:[...old,...j.data.items]);setMediaPage(page);setMediaTotal(j.data.total??0);}catch(e){setError(e instanceof Error?e.message:'Médiathèque indisponible');}finally{setMediaBusy(false);}}
 async function upload(x:Slot,key:'image_url'|'mobile_image_url',file:File){if(uploading||saving)return;if(!file.size||file.size>3*1024*1024){setError('Choisissez une image de 3 Mo maximum.');return;}setUploading(x.banner+'-'+x.slot+'-'+key);setError('');try{const body=new FormData();body.set('file',file);body.set('purpose','advertising');body.set('alt',x.alt||x.advertiser);const r=await fetch('/api/admin-v2/media',{method:'POST',body});const j=await r.json();if(!r.ok||typeof j.data?.url!=='string')throw Error(j.error?.message||'Téléversement impossible.');edit(x,key,j.data.url);setMessage('Visuel prêt. Enregistrez cet emplacement pour le diffuser.');}catch(e){setError(e instanceof Error?e.message:'Téléversement impossible.');}finally{setUploading(null);}}

 useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false))},[load]);
 const edit=(x:Slot,key:keyof Slot,value:string|boolean|number|null)=>{setItems(rows=>rows.map(r=>r.banner===x.banner&&r.slot===x.slot?{...r,[key]:value}:r));setMessage('')};
 async function save(x:Slot){
  const id=x.banner+'-'+x.slot;setSaving(id);setError('');setMessage('');
  try{const r=await fetch('/api/admin-v2/ads',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...x,expected_updated_at:x.updated_at})});
   const j=await r.json();if(!r.ok)throw Error(j.error?.message||'Enregistrement impossible');
   setItems(rows=>rows.map(row=>row.banner===x.banner&&row.slot===x.slot?j.data:row));setMessage('Bandeau '+x.banner+', emplacement '+x.slot+' : annonce enregistrée.');
  }catch(e){setError(e instanceof Error?e.message:'Erreur réseau')}finally{setSaving(null)}
 }
 const active=items.filter(x=>state(x)==='En diffusion').length,planned=items.filter(x=>state(x)==='Programmée').length;
 return <div className="v2-regie">
  <header className="v2-head"><div><p className="v2-newsroom-eyebrow">MONÉTISATION · CAMPAGNES</p><h1 className="v2-title">Régie publicitaire</h1>
   <p className="v2-lede">5 bandeaux distincts · 25 campagnes maximum · visuels adaptés à chaque écran, dates et liens.</p></div>
  </header>
  <div className="v2-regie-summary">
   <div className="v2-card"><Megaphone size={21}/><p>Emplacements</p><strong>{items.length}</strong></div>
   <div className="v2-card"><ImageIcon size={21}/><p>Annonces diffusées</p><strong>{active}</strong></div>
   <div className="v2-card"><CalendarClock size={21}/><p>Campagnes futures</p><strong>{planned}</strong></div>
  </div>
  {error&&<p className="v2-error" role="alert">{error}</p>}{message&&<p className="v2-success" role="status">{message}</p>}
  <div className="v2-toolbar" role="group" aria-label="Choisir un bandeau">{labels.map((label,i)=><button key={i} type="button" aria-pressed={banner===i+1}
    className={'admin-btn '+(banner===i+1?'admin-btn-primary':'admin-btn-ghost')} onClick={()=>{setBanner(i+1);setMessage('')}}>Bandeau {i+1}</button>)}</div>
  <div className="v2-card"><h2 className="v2-panel-title">Bandeau {banner} · {labels[banner-1]}</h2>
   <p className="v2-note">Chaque bandeau apparaît une seule fois. Importez un visuel large et, si possible, sa version mobile. Les annonces inactives, expirées ou sans image ne sont pas affichées.</p></div>
  {loading?<p>Chargement des campagnes…</p>:<div className="v2-regie-ads">
   {items.filter(x=>x.banner===banner).map(x => <section key={x.slot} className="v2-card">
    <div className="v2-regie-section-head"><h3>Emplacement {x.slot}/5</h3><span>{state(x)}</span></div>
    <div className="v2-ad-previews"><div><span><Monitor size={15}/> Ordinateur · 1200 × 200 conseillé</span><div className="v2-regie-ad-preview ad-desktop">{x.image_url&&imageUrlAllowed(adAsset(x.image_url))?<img src={adAsset(x.image_url)} alt={x.alt||'Visuel publicitaire'}/>:<div><ImageIcon size={22}/> Aucun visuel</div>}</div></div><div><span><Smartphone size={15}/> Mobile · 720 × 300 conseillé</span><div className="v2-regie-ad-preview ad-mobile">{(mobileAsset(x.image_url,x.mobile_image_url)||x.image_url)&&imageUrlAllowed(mobileAsset(x.image_url,x.mobile_image_url)||x.image_url)?<img src={mobileAsset(x.image_url,x.mobile_image_url)||adAsset(x.image_url)} alt={x.alt||'Visuel mobile'}/>:<div><ImageIcon size={22}/> Aucun visuel</div>}</div></div></div>
    <div className="v2-regie-times">
     <label className="v2-field"><span>Annonceur</span><input value={x.advertiser} maxLength={120} onChange={e=>edit(x,'advertiser',e.target.value)}/></label>
     <label className="v2-field"><span>URL du visuel</span><input value={x.image_url} maxLength={700} placeholder="https://..." onChange={e=>edit(x,'image_url',e.target.value)}/></label>
    </div>
    {(['image_url','mobile_image_url'] as const).map(key=><div className="v2-ad-media-actions" key={key}>
     {key==='mobile_image_url'&&<label className="v2-field"><span>URL du visuel mobile (facultatif)</span><input value={x.mobile_image_url||''} maxLength={700} onChange={e=>edit(x,key,e.target.value)}/></label>}
     <div className="v2-actions"><label className="admin-btn admin-btn-ghost v2-ad-upload"><Upload size={16}/>{uploading===x.banner+'-'+x.slot+'-'+key?'Téléversement…':key==='image_url'?'Importer le visuel desktop':'Importer le visuel mobile'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!uploading||!!saving} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(x,key,file);e.target.value='';}}/></label>
     <button type="button" className="admin-btn admin-btn-ghost" onClick={()=>{const id=x.banner+'-'+x.slot+'-'+key;setMediaOpen(v=>v===id?null:id);if(!mediaPage)void loadMedia();}}>Médiathèque</button></div>
     {mediaOpen===x.banner+'-'+x.slot+'-'+key&&<div className="v2-ad-media-picker"><div>{media.filter(m=>m.url).map(m=><button type="button" key={m.id} onClick={()=>{edit(x,key,m.url);setMediaOpen(null);}}><img src={m.url} alt={m.alt||'Visuel de la médiathèque'} loading="lazy"/></button>)}</div>{mediaBusy&&<small>Chargement…</small>}{!mediaBusy&&mediaPage*18<mediaTotal&&<button type="button" onClick={()=>void loadMedia(mediaPage+1)}>Voir plus</button>}</div>}
    </div>)}
    <div className="v2-regie-times">
     <label className="v2-field"><span>Destination de la campagne (HTTPS)</span><input type="url" value={x.target_url} maxLength={700} placeholder="https://..." onChange={e=>edit(x,'target_url',e.target.value)}/></label>
     <label className="v2-field"><span>Texte alternatif *</span><input value={x.alt} maxLength={300} onChange={e=>edit(x,'alt',e.target.value)}/></label>
    </div>
    <div className="v2-regie-times">
     <label className="v2-field"><span>Début de campagne · Libreville</span><input type="datetime-local" value={local(x.starts_at)} onChange={e=>edit(x,'starts_at',utc(e.target.value))}/></label>
     <label className="v2-field"><span>Fin de campagne · Libreville</span><input type="datetime-local" value={local(x.ends_at)} onChange={e=>edit(x,'ends_at',utc(e.target.value))}/></label>
    </div>
    <label className="v2-regie-check"><input type="checkbox" checked={x.active} onChange={e=>edit(x,'active',e.target.checked)}/> Activer la campagne</label>
    <div className="v2-actions"><button type="button" disabled={saving!==null||uploading!==null} className="admin-btn admin-btn-primary" onClick={()=>void save(x)}><Save size={16}/>{saving===x.banner+'-'+x.slot?'Enregistrement…':'Enregistrer l’emplacement'}</button>
     {x.target_url&&targetUrlAllowed(x.target_url)&&<a href={x.target_url} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn-ghost">Tester le lien <ExternalLink size={14}/></a>}</div>
   </section>)}
  </div>}
 </div>;
}
