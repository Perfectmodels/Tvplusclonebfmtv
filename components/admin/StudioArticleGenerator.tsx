'use client';
import {useEffect,useRef,useState} from 'react';
import {Copy,Download,ImagePlus,RotateCcw,Sparkles,Share2,ExternalLink} from 'lucide-react';
import {captionText,captionProposalSchema,normalizeCaptionTags,defaultPastille,type StudioState,type PastilleSettings} from '../../lib/editorial/studio-formats';
import {drawArticlePastille,loadPastilleLogo,loadPastilleImage,loadPastilleMedia} from '../../lib/editorial/article-pastille';
import './studio-article-generator.css';
type Props={state:StudioState;onChange:(s:StudioState)=>void;title:string;text:string;excerpt:string;keywords:string;category:string;coverId:string|null;link:string;disabled:boolean};
type Media={id:string;url:string;alt?:string};
function Range({label,value,min,max,step=1,onChange,disabled=false}:{label:string;value:number;min:number;max:number;step?:number;onChange:(n:number)=>void;disabled?:boolean}){return <label className="studio-range"><span>{label}<output>{value}</output></span><input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={e=>onChange(Number(e.target.value))}/></label>;}
export default function StudioArticleGenerator({state,onChange,title,text,excerpt,keywords,category,coverId,link,disabled}:Props){
 const s=state.pastille??defaultPastille,shortTitle=state.socialTitle||title;
 const [open,setOpen]=useState(false),[local,setLocal]=useState<File|null>(null),[photo,setPhoto]=useState<HTMLImageElement|null>(null),[logo,setLogo]=useState<HTMLImageElement|null>(null),[photoBusy,setPhotoBusy]=useState(false),[fontReady,setFontReady]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[fontSize,setFontSize]=useState(0),[selected,setSelected]=useState<number|null>(null),[libraryOpen,setLibraryOpen]=useState(false),[library,setLibrary]=useState<Media[]>([]),[page,setPage]=useState(0),[total,setTotal]=useState(0),[libraryBusy,setLibraryBusy]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null),libraryRequest=useRef(false);
 const [generating,setGenerating]=useState(false),[preparing,setPreparing]=useState(false);
 const [prepared,setPrepared]=useState<{key:string;file:File}|null>(null);
 const requestInFlight=useRef(false);
 const sourceKey=JSON.stringify([title,excerpt,text,category]);
 const designKey=JSON.stringify([shortTitle,category,s,coverId]);
 const latest=useRef({state,sourceKey,designKey,local,photo});latest.current={state,sourceKey,designKey,local,photo};
 const [photoVersion,setPhotoVersion]=useState(0);
 const shareKey=JSON.stringify([designKey,photoVersion]);
 const usableFile=prepared?.key===shareKey?prepared.file:null;
 const hashtags=normalizeCaptionTags(state.tags||keywords);
 const captionReady=!!link&&!!state.socialTitle.trim()&&hashtags.length>=10;
 async function generateCaption(){
  if(requestInFlight.current||disabled)return;
  if(text.trim().length<80){setError('Terminez d’abord la rédaction de l’article (80 caractères minimum).');return;}
  if(text.trim().length>80000){setError('Le texte dépasse 80 000 caractères. Réduisez-le avant la génération.');return;}
  requestInFlight.current=true;setGenerating(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/admin-v2/articles/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'caption',format:'pastille',caption:'lire',title,excerpt,category,facts:text}),cache:'no-store'});
   const j=await response.json().catch(()=>null);
   if(!response.ok)throw Error(j?.error?.message||'Groq indisponible.');
   const p=captionProposalSchema.parse(j?.data);
   if(latest.current.sourceKey!==sourceKey||latest.current.state.socialTitle!==state.socialTitle||latest.current.state.tags!==state.tags){setError('L’article ou la légende a changé. Relancez la génération.');return;}
   const current=latest.current.state;
   onChange({...current,format:'pastille',caption:'lire',socialTitle:p.socialTitle,tags:normalizeCaptionTags(p.hashtags).join(' '),intro:'',pastille:{...(current.pastille??defaultPastille),highlights:[],wordSizes:{}}});
   setSelected(null);setOpen(true);setMessage('Titre et hashtags générés par Groq à partir de votre article. Relisez avant diffusion.');
  }catch(e){setError(e instanceof Error?e.message:'Génération impossible.');}finally{requestInFlight.current=false;setGenerating(false);}
 }

 const photoId=s.photoId??coverId;
 const words=shortTitle.trim().split(/\s+/).filter(Boolean);
 const ready=!!(open&&logo&&photo&&fontReady&&!photoBusy&&shortTitle.trim()&&fontSize>=23);
 function update(p:Partial<StudioState>){onChange({...state,...p,format:'pastille',caption:'lire'});}
 function settings(p:Partial<PastilleSettings>){update({pastille:{...s,...p}});}
 function changeTitle(value:string){setSelected(null);update({socialTitle:value,pastille:{...s,highlights:[],wordSizes:{}}});}
 useEffect(()=>{if(!open)return;let live=true;loadPastilleLogo().then(x=>{if(live)setLogo(x);}).catch(()=>{if(live)setError('Logo officiel inaccessible.');});Promise.all([document.fonts.load('900 74px Barlow'),document.fonts.load('400 29px Barlow')]).catch(()=>[]).finally(()=>{if(live)setFontReady(true);});return()=>{live=false;};},[open]);
 useEffect(()=>{if(!open)return;const ctrl=new AbortController();let active=true;setPhoto(null);setPrepared(null);setError('');if(!local&&!photoId){setPhotoBusy(false);return;}
 setPhotoBusy(true);let url:string|undefined;
 const run=local?(url=URL.createObjectURL(local),loadPastilleImage(url)):loadPastilleMedia(photoId!,ctrl.signal);
 run.then(im=>{if(active){setPhoto(im);setPhotoVersion(v=>v+1);}}).catch(e=>{if(active&&!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Photo inaccessible.');}).finally(()=>{if(url)URL.revokeObjectURL(url);if(active)setPhotoBusy(false);});
 return()=>{active=false;ctrl.abort();if(url)URL.revokeObjectURL(url);};},[open,local,photoId]);
 useEffect(()=>{if(!open||!canvas.current||!logo||!fontReady)return;const frame=requestAnimationFrame(()=>{try{if(canvas.current)setFontSize(drawArticlePastille(canvas.current,photo,logo,shortTitle,category,s));}catch(e){setFontSize(0);setError(e instanceof Error?e.message:'Aperçu indisponible.');}});return()=>cancelAnimationFrame(frame);},[open,photo,logo,fontReady,shortTitle,category,s]);
 async function loadLibrary(next=1){if(libraryRequest.current)return;libraryRequest.current=true;setLibraryBusy(true);try{const r=await fetch('/api/admin-v2/media?pageSize=18&page='+next,{cache:'no-store'});const j=await r.json();if(!r.ok||!Array.isArray(j.data?.items))throw Error(j.error?.message||'Médiathèque indisponible');setLibrary(x=>Array.from(new Map([...x,...j.data.items as Media[]].map(m=>[m.id,m])).values()));setPage(next);setTotal(j.data.total??0);}catch(e){setError(e instanceof Error?e.message:'Médiathèque indisponible.');}finally{libraryRequest.current=false;setLibraryBusy(false);}}
 function chooseMedia(id:string|null){setLocal(null);settings({photoId:id,zoom:100,photoX:0,photoY:0,rotation:0});}
 function chooseLocal(file:File){if(!file.type.startsWith('image/')||file.size>15*1024*1024||!file.size){setError('Choisissez une photo de 15 Mo maximum.');return;}setLocal(file);settings({zoom:100,photoX:0,photoY:0,rotation:0});}
 async function exportImage(){if(!ready||!canvas.current||!logo||!photo)return;try{const fresh=drawArticlePastille(canvas.current,photo,logo,shortTitle,category,s);if(fresh<23)throw Error('Raccourcissez le titre avant export.');const blob=await new Promise<Blob|null>(resolve=>canvas.current!.toBlob(resolve,'image/png'));if(!blob)throw Error('Export PNG impossible.');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='tvplus-article.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage('Pastille exportée.');}catch(e){setError(e instanceof Error?e.message:'Export impossible.');}}
 async function prepareFacebook(){
  if(!ready||!canvas.current||!logo||!photo||preparing||disabled)return;
  setPreparing(true);setError('');setMessage('');
  try{
   const size=drawArticlePastille(canvas.current,photo,logo,shortTitle,category,s);
   if(size<23)throw Error('Raccourcissez le titre avant export.');
   const blob=await new Promise<Blob|null>(resolve=>canvas.current!.toBlob(resolve,'image/png'));
   if(!blob)throw Error('Préparation PNG impossible.');
   if(latest.current.designKey!==designKey||latest.current.local!==local||latest.current.photo!==photo){setError('La pastille a changé. Préparez-la à nouveau.');return;}
   setPrepared({key:shareKey,file:new File([blob],'tvplus-article.png',{type:'image/png'})});
   setMessage('Pastille prête. Vérifiez la légende puis choisissez le partage.');
  }catch(e){setError(e instanceof Error?e.message:'Préparation impossible.');}finally{setPreparing(false);}
 }
 function downloadPrepared(file:File){const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 async function shareNative(){
  if(!usableFile||!captionReady)return;
  try{
   if(!navigator.share||!navigator.canShare?.({files:[usableFile]})){setMessage('Partage natif indisponible. Utilisez Copier, exporter et ouvrir Facebook.');return;}
   await navigator.share({files:[usableFile],text:caption});
   setMessage('Partage transmis à l’application choisie. Vérifiez le texte avant publication.');
  }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setError('Partage indisponible. Utilisez la méthode manuelle.');}
 }
 async function openFacebook(){
  if(!usableFile||!captionReady)return;
  // Open only in a real user click, never post automatically or put caption in the URL.
  window.open('https://www.facebook.com/','_blank','noopener,noreferrer');
  downloadPrepared(usableFile);
  try{await navigator.clipboard.writeText(caption);setMessage('Pastille exportée et légende copiée. Sur Facebook, ajoutez le PNG puis collez la légende.');}
  catch{setMessage('Pastille exportée. Copiez manuellement la légende puis ouvrez Facebook.');}
  // noopener may return null even if the tab opened. Always provide the explicit link.
 }
 const caption=captionText({...state,format:'pastille',caption:'lire'},title,link,keywords);
 return <section className="v2-card v2-compose-card studio-article-generator" id="article-partage" aria-labelledby="studio-article-title">
 <header className="v2-compose-card-header"><div><span className="v2-compose-number">04 · PRÉPARATION AU PARTAGE</span><h2 id="studio-article-title">Pastille article · TV+ Studio</h2><p>Composez le visuel réseaux sociaux sans modifier l’article ni sa couverture.</p></div></header>
 <button type="button" className="v2-compose-button primary" disabled={disabled||generating||text.trim().length<80} onClick={()=>void generateCaption()}><Sparkles size={16}/>{generating?'Groq analyse l’article…':'Générer le titre et la légende Facebook avec Groq'}</button>
 <small>Une seule demande à Groq par clic, à partir de votre article. Le texte de l’article reste inchangé.</small>
 <button type="button" className="v2-compose-button secondary" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{open?'Replier l’éditeur':'Ouvrir l’éditeur de pastille'}</button>
 {open&&<><div className="studio-editor-layout"><div className="studio-editor-preview"><canvas ref={canvas} width={1200} height={1200} aria-label="Aperçu en direct de la pastille"/>{photoBusy&&<p role="status">Chargement de la photo…</p>}{!photo&&!photoBusy&&<p>Choisissez une photo.</p>}<small>{fontSize>0?'Taille adaptée : '+fontSize+' px · 1200 × 1200':'Aperçu en attente'}</small>{fontSize>0&&fontSize<23&&<p role="alert">Titre trop long : raccourcissez-le.</p>}<button type="button" className="v2-compose-button primary" disabled={!ready||disabled} onClick={()=>void exportImage()}><Download size={16}/> Exporter PNG</button></div>
 <div className="studio-editor-controls">
 <label className="v2-field"><span>Titre réseaux sociaux</span><textarea rows={3} value={shortTitle} maxLength={300} disabled={disabled} onChange={e=>changeTitle(e.target.value)}/></label>
 <small>{shortTitle.length} caractères · Rubrique : {category}</small>
 <div className="studio-word-tools"><strong>Mots à mettre en valeur (jaune)</strong><div className="studio-words">{words.map((w,i)=><button key={i} type="button" aria-pressed={s.highlights.includes(i)} disabled={disabled} onClick={()=>settings({highlights:s.highlights.includes(i)?s.highlights.filter(n=>n!==i):[...s.highlights,i]})}>{w}</button>)}</div>
 <label className="v2-field"><span>Taille d’un mot</span><select value={selected??''} onChange={e=>setSelected(e.target.value===''?null:Number(e.target.value))}><option value="">Choisir un mot</option>{words.map((w,i)=><option key={i} value={i}>{w} ({i+1})</option>)}</select></label>
 {selected!==null&&<Range label="Taille du mot (%)" min={60} max={150} value={s.wordSizes[String(selected)]??100} disabled={disabled} onChange={n=>settings({wordSizes:{...s.wordSizes,[String(selected)]:n}})}/>}</div>
 <details open><summary>Texte et typographie</summary><Range label="Taille globale (%)" min={50} max={150} value={s.fontScale} disabled={disabled} onChange={n=>settings({fontScale:n})}/><Range label="Largeur (%)" min={85} max={115} value={s.width} disabled={disabled} onChange={n=>settings({width:n})}/><Range label="Interligne" min={0.9} max={1.5} step={0.01} value={s.lineHeight} disabled={disabled} onChange={n=>settings({lineHeight:n})}/><Range label="Espacement des lettres" min={-3} max={8} step={0.5} value={s.tracking} disabled={disabled} onChange={n=>settings({tracking:n})}/><Range label="Position horizontale du texte" min={40} max={200} value={s.textX} disabled={disabled} onChange={n=>settings({textX:n})}/><Range label="Position verticale du texte" min={720} max={850} value={s.textY} disabled={disabled} onChange={n=>settings({textY:n})}/></details>
 <details open><summary>Photo et cadrage</summary><div className="studio-caption-actions"><button type="button" className="v2-compose-button secondary" disabled={!coverId||disabled} onClick={()=>chooseMedia(null)}>Photo de couverture</button><label className="v2-compose-button secondary studio-local-upload"><ImagePlus size={16}/> Importer une photo<input type="file" accept="image/*" disabled={disabled} onChange={e=>{const f=e.target.files?.[0];if(f)chooseLocal(f);e.target.value='';}}/></label><button type="button" className="v2-compose-button secondary" disabled={disabled} onClick={()=>{setLibraryOpen(x=>!x);if(!page)void loadLibrary();}}>Médiathèque</button></div>
 {local&&<small>Photo locale : {local.name} (non envoyée au serveur)</small>}
 {libraryOpen&&<div><div className="studio-media-grid">{library.map(m=><button key={m.id} type="button" aria-pressed={!local&&photoId===m.id} onClick={()=>chooseMedia(m.id)} disabled={disabled}><img src={m.url} alt={m.alt||'Image de la médiathèque'} loading="lazy"/></button>)}</div>{libraryBusy&&<p>Chargement…</p>}{!libraryBusy&&page*18<total&&<button type="button" onClick={()=>void loadLibrary(page+1)}>Voir plus</button>}</div>}
 <label className="v2-field"><span>Ajustement</span><select value={s.fit} disabled={disabled} onChange={e=>settings({fit:e.target.value as PastilleSettings['fit']})}><option value="cover">Remplir le cadre</option><option value="contain">Photo entière</option></select></label>
 <Range label="Zoom (%)" min={100} max={500} value={s.zoom} disabled={disabled} onChange={n=>settings({zoom:n})}/><Range label="Déplacement horizontal" min={-1200} max={1200} step={5} value={s.photoX} disabled={disabled} onChange={n=>settings({photoX:n})}/><Range label="Déplacement vertical" min={-1200} max={1200} step={5} value={s.photoY} disabled={disabled} onChange={n=>settings({photoY:n})}/><Range label="Rotation (°)" min={-180} max={180} value={s.rotation} disabled={disabled} onChange={n=>settings({rotation:n})}/>
 <button type="button" className="v2-compose-button secondary" disabled={disabled} onClick={()=>settings({photoX:0,photoY:0,zoom:100,rotation:0})}>Recentrer la photo</button>
 <details><summary>Dimensions et position du cadre</summary><Range label="Largeur du cadre (%)" min={20} max={100} value={s.frameWidth} onChange={n=>settings({frameWidth:n})} disabled={disabled}/><Range label="Hauteur du cadre (%)" min={20} max={100} value={s.frameHeight} onChange={n=>settings({frameHeight:n})} disabled={disabled}/><Range label="Position X du cadre (%)" min={0} max={100} value={s.frameX} onChange={n=>settings({frameX:n})} disabled={disabled}/><Range label="Position Y du cadre (%)" min={0} max={100} value={s.frameY} onChange={n=>settings({frameY:n})} disabled={disabled}/></details></details>
 <details open><summary>Dégradé</summary><Range label="Intensité (%)" min={0} max={100} value={s.darkness} disabled={disabled} onChange={n=>settings({darkness:n})}/><Range label="Début du dégradé" min={0} max={750} value={s.gradientStart} disabled={disabled} onChange={n=>settings({gradientStart:n})}/></details>
 <button type="button" className="v2-compose-button secondary" disabled={disabled} onClick={()=>{setLocal(null);setSelected(null);settings({...defaultPastille});}}><RotateCcw size={16}/> Réinitialiser les réglages</button>
 </div></div></>}
 <div className="studio-proposal"><h3>Légende officielle · À lire</h3><p>Le même titre réseaux sociaux est utilisé pour la pastille et la légende.</p><label className="v2-field"><span>Hashtags</span><input value={state.tags||keywords} maxLength={500} disabled={disabled} onChange={e=>update({tags:e.target.value})}/></label><small>{hashtags.length} hashtags distincts · 10 minimum</small>{!link&&<small>Le lien sera ajouté après publication.</small>}<textarea aria-label="Légende générée" rows={12} value={caption} readOnly/><button type="button" className="v2-compose-button secondary" disabled={!captionReady||generating} onClick={async()=>{try{await navigator.clipboard.writeText(caption);setMessage('Légende copiée.');}catch{setError('Copiez manuellement la légende.');}}}><Copy size={16}/> Copier la légende</button>
 <div className="studio-caption-actions">
 <button type="button" className="v2-compose-button secondary" disabled={!ready||disabled||preparing||generating} onClick={()=>void prepareFacebook()}><ImagePlus size={16}/>{preparing?'Préparation…':'Préparer la pastille pour Facebook'}</button>
 <button type="button" className="v2-compose-button primary" disabled={!usableFile||!captionReady||disabled||generating||!ready} onClick={()=>void openFacebook()}><ExternalLink size={16}/> Partager sur Facebook</button>
 <button type="button" className="v2-compose-button secondary" disabled={!usableFile||!captionReady||disabled||generating||!ready} onClick={()=>void shareNative()}><Share2 size={16}/> Partage natif (image + texte)</button>
 </div><small>Facebook peut ignorer le texte du partage natif. La méthode Facebook ouvre le site, exporte le PNG et copie la légende ; vous confirmez la publication.</small>
 <a href="https://www.facebook.com/" target="_blank" rel="noopener noreferrer">Ouvrir Facebook manuellement</a></div>
 {message&&<p role="status">{message}</p>}{error&&<p className="v2-error" role="alert">{error}</p>}
 </section>;
}
