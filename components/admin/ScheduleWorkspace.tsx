'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {useNotifications} from '../notifications/NotificationProvider';
type Slot={id:string;weekday:number|null;start_time:string;title:string;kind:string;show_id:string|null};
type Show={id:string;title:string;host_name:string|null};
type Form={show_id:string;weekday:number;start:string;end:string;mode:'Direct'|'PAD';host:string};
const days=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
function empty(id=''):Form{return {show_id:id,weekday:1,start:'12:00',end:'13:00',mode:'Direct',host:''};}
function endOf(kind:string){const m=kind.match(/–\s*(\d{1,2})\s*h\s*(\d{2})?/);return m?m[1].padStart(2,'0')+':'+(m[2]||'00'):'';}
export default function ScheduleWorkspace({fixedShow}:{fixedShow?:string}={}){
 const [items,setItems]=useState<Slot[]>([]),[shows,setShows]=useState<Show[]>([]),[form,setForm]=useState<Form>(empty(fixedShow)),[editing,setEditing]=useState<string|null>(null),[day,setDay]=useState(0),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const notifications=useNotifications();
 const load=useCallback(async()=>{const r=await fetch('/api/admin-v2/schedule'+(fixedShow?'?show='+encodeURIComponent(fixedShow):''),{cache:'no-store'}),j=await r.json();if(!r.ok)throw Error(j.error?.message||'Grille indisponible.');setItems(j.data.items);setShows(j.data.shows);},[fixedShow]);
 useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[load]);
 const field=<K extends keyof Form>(key:K,value:Form[K])=>setForm(f=>({...f,[key]:value}));
 function edit(s:Slot){setEditing(s.id);setForm({show_id:s.show_id||fixedShow||'',weekday:s.weekday||1,start:s.start_time.slice(0,5),end:endOf(s.kind),mode:s.kind.includes('· Direct ·')?'Direct':'PAD',host:s.kind.split(' · ')[2]||''});}
 function reset(){setEditing(null);setForm(empty(fixedShow));}
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{const r=await fetch('/api/admin-v2/schedule',{method:editing?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(editing?{...form,id:editing}:form)}),j=await r.json();if(!r.ok)throw Error(j.error?.message||'Enregistrement impossible.');reset();await load();notifications.info('Créneau enregistré.');}catch(e){setError(e instanceof Error?e.message:'Erreur');}finally{setBusy(false);}}
 async function remove(s:Slot){if(!await notifications.confirm('Retirer ce créneau de la grille TV ?'))return;setBusy(true);setError('');try{const r=await fetch('/api/admin-v2/schedule',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:s.id})}),j=await r.json();if(!r.ok)throw Error(j.error?.message||'Suppression impossible.');if(editing===s.id)reset();await load();notifications.info('Créneau retiré.');}catch(e){setError(e instanceof Error?e.message:'Erreur');}finally{setBusy(false);}}
 return <div className={fixedShow?'v2-workspace-embedded':'v2-regie'}>
 {!fixedShow&&<header className="v2-head"><div><h1 className="v2-title">Grille des programmes</h1><p className="v2-lede">Horaires d’antenne, direct et PAD · heure de Libreville.</p></div><Link className="admin-btn admin-btn-ghost" href="/programme-tv" target="_blank">Grille publique</Link></header>}
 {error&&<p role="alert" className="v2-error">{error}</p>}
 <div className={fixedShow?'v2-workspace-embedded':'v2-edit-grid'}>
 <section className="v2-card"><h2>Créneaux enregistrés</h2><label className="v2-field"><span>Jour</span><select value={day} onChange={e=>setDay(Number(e.target.value))}><option value={0}>Tous les jours</option>{days.map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select></label>
 {loading?<p>Chargement…</p>:items.filter(s=>!day||s.weekday===day).length?items.filter(s=>!day||s.weekday===day).map(s=><div className="v2-regie-channel" key={s.id}><div><strong>{days[(s.weekday??1)-1]} · {s.title}</strong><small>{s.kind||s.start_time}</small></div><div className="v2-actions"><button type="button" className="admin-btn admin-btn-ghost" disabled={busy} onClick={()=>edit(s)}>Modifier</button><button type="button" className="admin-btn admin-btn-ghost" disabled={busy} onClick={()=>void remove(s)}>Retirer</button></div></div>):<p>Aucun créneau.</p>}</section>
 <section className="v2-card"><h2>{editing?'Modifier le créneau':'Ajouter un créneau'}</h2><form onSubmit={save}>
 <label className="v2-field"><span>Émission</span><select required disabled={!!fixedShow} value={form.show_id} onChange={e=>{const id=e.target.value;setForm(f=>({...f,show_id:id,host:shows.find(s=>s.id===id)?.host_name||''}));}}><option value="">Choisir</option>{shows.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
 <label className="v2-field"><span>Jour</span><select value={form.weekday} onChange={e=>field('weekday',Number(e.target.value))}>{days.map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select></label>
 <div className="v2-regie-times"><label className="v2-field"><span>Début</span><input type="time" required value={form.start} onChange={e=>field('start',e.target.value)}/></label><label className="v2-field"><span>Fin</span><input type="time" required value={form.end} onChange={e=>field('end',e.target.value)}/></label></div>
 <label className="v2-field"><span>Diffusion</span><select value={form.mode} onChange={e=>field('mode',e.target.value as Form['mode'])}><option>Direct</option><option>PAD</option></select></label>
 <label className="v2-field"><span>Présentation</span><input maxLength={200} value={form.host} onChange={e=>field('host',e.target.value)}/></label>
 <div className="v2-actions"><button className="admin-btn admin-btn-primary" type="submit" disabled={busy||!form.show_id}>{busy?'Enregistrement…':'Enregistrer le créneau'}</button>{editing&&<button className="admin-btn admin-btn-ghost" type="button" onClick={reset}>Annuler</button>}</div>
 </form></section></div></div>;
}
