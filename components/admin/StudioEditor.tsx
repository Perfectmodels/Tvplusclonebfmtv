'use client';
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowLeft,CheckCircle2,ExternalLink,Image as ImageIcon,Save} from 'lucide-react';
import {blankMeta,formats,metaSchema,saveSchema,stateLabels,targets,canEditStudioState,readyForReview,type StudioForm,type StudioItem,type StudioKind,type StudioMeta,type StudioState} from '../../lib/media/studio-types';
import SproutVideoPicker from './SproutVideoPicker';
import MediaPlayback from '../video/MediaPlayback';
import {useToast} from './ToastProvider';

const actionLabels:Partial<Record<StudioState,string>>={published:'Publier maintenant',scheduled:'Programmer',archived:'Archiver'};
function initialForm(kind:StudioKind,item?:StudioItem):StudioForm {
 return {kind,title:item?.title??'',description:item?.description??'',category:item?.category??'',source_url:item?.source_url??'',thumbnail_url:item?.thumbnail_url??'',duration_seconds:item?.duration_seconds??null,studio_meta:metaSchema.safeParse(item?.studio_meta??{}).data??blankMeta(),...(item?{id:item.id,revision:item.revision}:{})};
}
export default function StudioEditor({kind,initial,reviewer,canUpload,categories}:{kind:StudioKind;initial?:StudioItem;reviewer:boolean;canUpload:boolean;categories:string[]}){
 const f=formats[kind],base='/admin-v2/studio/'+f.slug,router=useRouter();
 const {confirm}=useToast();
 const [item,setItem]=useState(initial),[form,setForm]=useState(()=>initialForm(kind,initial)),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[when,setWhen]=useState('');
 const [library,setLibrary]=useState<{id:string;url:string;alt?:string}[]>([]),[libraryOpen,setLibraryOpen]=useState(false),[libraryPage,setLibraryPage]=useState(1),[libraryTotal,setLibraryTotal]=useState(0),[libraryLoading,setLibraryLoading]=useState(false);
 const current=item?.state??'draft',editable=canEditStudioState(current);
 const change=<K extends keyof StudioForm>(key:K,value:StudioForm[K])=>{setForm(v=>({...v,[key]:value}));setDirty(true);setMessage('');};
 const meta=<K extends keyof StudioMeta>(key:K,value:StudioMeta[K])=>{setForm(v=>({...v,studio_meta:{...v.studio_meta,[key]:value}}));setDirty(true);setMessage('');};
 async function call(body:unknown){const r=await fetch('/api/admin-v2/studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const b=await r.json();if(!r.ok||!b.success)throw Error(b.error?.message||'Enregistrement impossible.');return b.data as StudioItem;}
 function accept(result:StudioItem){setItem(result);setForm(initialForm(kind,result));setDirty(false);}
 async function save(e:React.FormEvent){e.preventDefault();if(busy||!editable)return;setBusy(true);setError('');setMessage('');try{const parsed=saveSchema.safeParse(form);if(!parsed.success)throw Error(parsed.error.issues[0]?.message||'Vérifiez les champs.');const result=await call(parsed.data);accept(result);setMessage(result.state==='draft'?'Brouillon enregistré.':'Modifications enregistrées.');if(!item)router.replace(base+'/'+result.id+'/edit');}catch(e){setError(e instanceof Error?e.message:'Erreur réseau');}finally{setBusy(false);}}
 async function transition(target:StudioState){
  if(!item||busy||dirty||!targets(current,reviewer).includes(target))return;
  if(['published','scheduled'].includes(current)&&target==='archived'&&!await confirm('Cette action retire le contenu de sa diffusion publique. Continuer ?', {title:'Archiver un contenu diffusé ?',confirmLabel:'Archiver',danger:true}))return;
  if(target==='archived'&&!['published','scheduled'].includes(current)&&!await confirm('Archiver ce contenu sans le supprimer ?', {title:'Archiver ce contenu ?',confirmLabel:'Archiver',danger:true}))return;
  setBusy(true);setError('');setMessage('');
  try{let publish_at:string|undefined;if(target==='scheduled'){if(!when)throw Error('Choisissez une date et une heure de Libreville.');const date=new Date(when+':00+01:00');if(!Number.isFinite(date.valueOf())||date.valueOf()<=Date.now()+60000)throw Error('Choisissez une date future.');publish_at=date.toISOString();}
   const result=await call({action:'transition',kind,id:item.id,revision:item.revision,target,...(publish_at?{publish_at}:{})});accept(result);setMessage('Statut mis à jour : '+stateLabels[result.state]+'.');
  }catch(e){setError(e instanceof Error?e.message:'Erreur réseau');}finally{setBusy(false);}
 }
 async function loadLibrary(page=1){setLibraryOpen(true);setLibraryLoading(true);setError('');try{const r=await fetch('/api/admin-v2/media?pageSize=12&page='+page,{cache:'no-store'}),b=await r.json();if(!r.ok||!b.success)throw Error(b.error?.message||'Médiathèque indisponible.');setLibrary((b.data.items||[]).filter((m:{url?:string})=>m.url?.startsWith('https://')));setLibraryTotal(Number(b.data.total)||0);setLibraryPage(page);}catch(e){setError(e instanceof Error?e.message:'Médiathèque indisponible.');}finally{setLibraryLoading(false);}}
 const available=targets(current,reviewer),ready=readyForReview(form);
 const input=(key:'title'|'category'|'source_url'|'thumbnail_url',label:string,required=false)=><label className="studio-field">{label}<input required={required} type={key==='source_url'||key==='thumbnail_url'?'url':'text'} list={key==='category'?'studio-categories':undefined} value={form[key]} onChange={e=>change(key,e.target.value)} maxLength={key==='source_url'||key==='thumbnail_url'?1300:key==='title'?200:100}/></label>;
 return <div className="studio-shell"><header className="studio-head"><div><Link className="studio-back" href={base}><ArrowLeft size={16}/> Retour au catalogue</Link><p className="studio-kicker">{f.title.toUpperCase()} · ÉDITEUR</p><h1>{item?item.title:'Nouveau contenu'}</h1><p>Préparez les informations, vérifiez le lecteur, puis suivez les étapes de validation.</p></div><span className={'studio-status state-'+current}>{stateLabels[current]}</span></header>
 {error&&<div role="alert" className="v2-error">{error}</div>}{message&&<div role="status" className="v2-success"><CheckCircle2 size={16}/> {message}</div>}
 <div className="studio-editor-grid"><form onSubmit={save} className="studio-panel studio-editor-form"><fieldset disabled={!editable||busy}>
 <legend>Informations éditoriales</legend>{input('title','Titre *',true)}{input('category','Rubrique')}<datalist id="studio-categories">{categories.map(c=><option value={c} key={c}/>)}</datalist>
 {kind==='podcast'&&<label className="studio-field">Résumé<textarea rows={4} maxLength={5000} value={form.description} onChange={e=>change('description',e.target.value)}/></label>}
 <h2>{kind==='reel'?'Vidéo verticale':kind==='podcast'?'Source audio':'Vidéo du reportage'}</h2>
 {kind!=='podcast'&&<SproutVideoPicker kind={kind} disabled={!editable||busy} onSelect={video => {
  setForm(current => ({
   ...current,
   source_url: video.sourceUrl,
   title: current.title.trim() ? current.title : video.title,
   duration_seconds: video.durationSeconds,
   thumbnail_url: current.thumbnail_url || video.thumbnailUrl,
  }));
  setDirty(true);
  setMessage('');
 }}/>}
 {kind==='podcast'?<>
  {input('source_url','Lien vers le fichier audio ou la plateforme')}
  <p className="studio-help">MP3, M4A, OGG, WAV, AAC ou plateforme audio compatible.</p>
 </>:<details>
  <summary>Saisir un lien vidéo manuellement</summary>
  {input('source_url','Lien vers la vidéo hébergée')}
 </details>}
 <label className="studio-field">Durée (secondes)<input type="number" min={1} max={864000} step={1} value={form.duration_seconds??''} onChange={e=>change('duration_seconds',e.target.value?Number(e.target.value):null)}/></label>
 <h2>Couverture {kind==='reel'?'verticale 9:16':kind==='podcast'?'carrée 1:1':'horizontale 16:9'}</h2>{input('thumbnail_url','URL HTTPS de la couverture')}
 <button className="admin-btn admin-btn-ghost" type="button" onClick={()=>{if(libraryOpen)setLibraryOpen(false);else void loadLibrary();}}><ImageIcon size={16}/> {libraryOpen?'Fermer':'Choisir dans la médiathèque'}</button>{canUpload&&<p className="studio-help">Pour ajouter une nouvelle image à la bibliothèque, ouvrez la <Link href="/admin-v2/media" target="_blank">médiathèque</Link>. Vérifiez le recadrage spécifique au format.</p>}
 {libraryOpen&&<div className="studio-library-picker">{libraryLoading?<p role="status">Chargement…</p>:<><div className="studio-picker-grid">{library.map(m=><button type="button" key={m.id} aria-pressed={form.thumbnail_url===m.url} onClick={()=>{change('thumbnail_url',m.url);setLibraryOpen(false);}}><img src={m.url} alt={m.alt||'Choisir cette couverture'} loading="lazy"/></button>)}</div><nav className="studio-pages" aria-label="Pages de la médiathèque"><button type="button" disabled={libraryPage<=1} onClick={()=>void loadLibrary(libraryPage-1)}>Précédent</button><span>Page {libraryPage}</span><button type="button" disabled={libraryPage*12>=libraryTotal} onClick={()=>void loadLibrary(libraryPage+1)}>Suivant</button></nav></>}</div>}
 {kind==='podcast'&&<><h2>Série et épisode</h2><label className="studio-field">Nom de la série<input value={form.studio_meta.series} maxLength={140} onChange={e=>meta('series',e.target.value)}/></label><div className="studio-two"><label className="studio-field">Saison<input type="number" min={1} max={1000} value={form.studio_meta.season??''} onChange={e=>meta('season',e.target.value?Number(e.target.value):null)}/></label><label className="studio-field">Épisode<input type="number" min={1} max={100000} value={form.studio_meta.episode??''} onChange={e=>meta('episode',e.target.value?Number(e.target.value):null)}/></label></div><label className="studio-field">Présentateur / animatrice<input value={form.studio_meta.host} maxLength={160} onChange={e=>meta('host',e.target.value)}/></label><label className="studio-field">Invités<input value={form.studio_meta.guest} maxLength={300} onChange={e=>meta('guest',e.target.value)}/></label><label className="studio-field">Notes et transcription<textarea rows={6} maxLength={20000} value={form.studio_meta.transcript} onChange={e=>meta('transcript',e.target.value)}/></label></>}
 {kind==='podcast'&&<label className="studio-field">Mots-clés<input maxLength={500} value={form.studio_meta.keywords} onChange={e=>meta('keywords',e.target.value)}/></label>}
 <button className="admin-btn admin-btn-primary" disabled={busy||!editable||(!dirty&&!!item)} type="submit"><Save size={17}/> {busy?'Enregistrement…':'Enregistrer le contenu'}</button>
 </fieldset>{!editable&&<p className="studio-help">Archivez ce contenu avant de le modifier.</p>}</form>
 <aside className="studio-editor-side"><section className="studio-panel"><h2>Aperçu {kind==='reel'?'vertical':kind==='podcast'?'audio':'vidéo'}</h2><MediaPlayback key={form.source_url} kind={kind} title={form.title||f.singular} source={form.source_url} cover={form.thumbnail_url} preview/><strong>{form.title||'Titre du contenu'}</strong>{kind==='podcast'&&<p>{form.description||'Le résumé apparaîtra ici.'}</p>}</section>
 <section className="studio-panel"><h2>Workflow éditorial</h2><p className={'studio-status state-'+current}>{stateLabels[current]}</p>{item?.published_at&&<p>Publication : {new Date(item.published_at).toLocaleString('fr-FR',{timeZone:'Africa/Libreville'})}</p>}<div className="studio-checklist"><span>{form.title.trim().length>=3?'✓':'○'} Titre renseigné</span><span>{ready?'✓':'○'} Source compatible et couverture renseignée</span><span>{item&&!dirty?'✓':'○'} Modifications enregistrées</span></div>
 {!item?<p>Enregistrez le contenu pour afficher les actions de publication.</p>:dirty?<p>Enregistrez les modifications avant de publier, programmer ou archiver.</p>:!available.length?<p>Les actions de publication sont réservées aux responsables éditoriaux.</p>:<div className="studio-transition">{available.includes('scheduled')&&<label className="studio-field">Publication programmée · Libreville<input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/></label>}{available.map(target=><button key={target} type="button" disabled={busy||(['scheduled','published'].includes(target)&&!ready)||(target==='scheduled'&&!when)} className={'admin-btn '+(['review','approved','published','scheduled'].includes(target)?'admin-btn-primary':'admin-btn-ghost')} onClick={()=>void transition(target)}>{actionLabels[target]}</button>)}</div>}
 {item?.state==='published'&&<Link href={'/media/'+item.id} target="_blank" className="admin-btn admin-btn-ghost"><ExternalLink size={16}/> Voir la publication</Link>}</section></aside>
 </div></div>;
}
