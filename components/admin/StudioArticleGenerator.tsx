'use client';
import {useState} from 'react';
import {Copy,Sparkles} from 'lucide-react';
import {formats,captions,captionText,proposalSchema,type StudioState,type Proposal} from '../../lib/editorial/studio-formats';
import './studio-article-generator.css';
export default function StudioArticleGenerator({state,onChange,title,text,keywords,link,disabled,onApply}:{state:StudioState;onChange:(s:StudioState)=>void;title:string;text:string;keywords:string;link:string;disabled:boolean;onApply:(p:Proposal)=>void}){
 const [facts,setFacts]=useState(''),[proposal,setProposal]=useState<Proposal|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[manual,setManual]=useState<string|null>(null);
 const shortTitle=state.socialTitle||title;
 const rendered=manual??captionText(state,title,link,keywords);
 const tooLong=(state.caption==='lire'||state.caption==='60secondes')&&([...shortTitle].length>75||shortTitle.trim().split(/\s+/).length>12);
 function update(p:Partial<StudioState>){onChange({...state,...p});setManual(null);}
 async function generate(){
  const source=(facts.trim()||text.trim());if(source.length<80){setError('Ajoutez au moins 80 caractères de faits vérifiés.');return;}
  if(busy||disabled)return;setBusy(true);setProposal(null);setError('');setMessage('');
  try{
   const r=await fetch('/api/admin-v2/articles/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({format:state.format,caption:state.caption,facts:source,title}),cache:'no-store'});
   const j=await r.json().catch(()=>null);
   if(!r.ok)throw Error(j?.error?.message||'Génération indisponible.');
   const p=proposalSchema.parse(j?.data);setProposal(p);update({socialTitle:p.socialTitle,tags:p.hashtags.join(' ')});setMessage('Proposition disponible. Relisez les faits avant de l’appliquer.');
  }catch(e){setError(e instanceof Error?e.message:'Génération impossible.');}finally{setBusy(false);}
 }
 return <section className="v2-card studio-article-generator" aria-labelledby="studio-article-title">
 <header><h2 id="studio-article-title"><Sparkles size={20}/> TV+ Studio · Article et légende</h2><p>Choisissez un modèle éditorial original, puis générez le texte et la légende sur cette page.</p></header>
 <div className="studio-format-grid" role="group" aria-label="Modèles originaux TV+ Studio">{formats.map(f=><button type="button" key={f[0]} aria-pressed={state.format===f[0]} disabled={disabled||busy} onClick={()=>{update({format:f[0],caption:f[0]==='alerte'?'alerte':f[0]==='reportage'?'reportage':'lire'});setProposal(null);}}><img src={'/studio-modeles/'+f[0]+'.webp'} alt="" loading="lazy"/><strong>{f[1]}</strong></button>)}</div>
 <label className="v2-field"><span>Faits vérifiés, notes ou communiqué</span><textarea rows={5} value={facts} maxLength={24000} disabled={disabled||busy} onChange={e=>{setFacts(e.target.value);setProposal(null);}} placeholder="Collez les faits et sources. Si vide, le corps actuel est utilisé."/></label>
 <label className="v2-field"><span>Format de légende</span><select value={state.caption} disabled={disabled||busy} onChange={e=>update({caption:e.target.value as StudioState['caption']})}>{captions.map(c=><option value={c[0]} key={c[0]}>{c[1]}</option>)}</select></label>
 <button type="button" className="v2-compose-button primary" disabled={disabled||busy} onClick={()=>void generate()}><Sparkles size={16}/>{busy?'Génération…':'Générer article + légende'}</button>
 {proposal&&<div className="studio-proposal"><h3>Proposition à valider</h3><strong>{proposal.title}</strong><p>{proposal.excerpt}</p>{proposal.paragraphs.map((p,i)=><div key={i}>{p.heading&&<h4>{p.heading}</h4>}<p>{p.text}</p></div>)}<p>Mots-clés : {proposal.keywords.join(', ')}</p>{proposal.pollOptions.length>0&&<p>Réponses : {proposal.pollOptions.join(' · ')}</p>}{proposal.issues.length>0&&<p>À vérifier : {proposal.issues.join(' · ')}</p>}<button type="button" className="v2-compose-button secondary" disabled={disabled} onClick={()=>{if((title||text)&&!window.confirm('Remplacer le titre, le chapeau, le corps et le SEO ?'))return;onApply(proposal);setProposal(null);setMessage('Article généré. Relisez avant publication.');}}>Appliquer à l’article</button></div>}
 <div className="studio-proposal"><h3>Légende Facebook</h3><label className="v2-field"><span>Titre court indépendant</span><input value={shortTitle} maxLength={300} disabled={disabled||busy} onChange={e=>update({socialTitle:e.target.value})}/></label><label className="v2-field"><span>Hashtags</span><input value={state.tags||keywords} maxLength={500} disabled={disabled||busy} onChange={e=>update({tags:e.target.value})}/></label>{tooLong&&<p role="alert">Titre à raccourcir : 75 caractères et 12 mots maximum.</p>}{state.caption==='lire'&&!link&&<p>Le lien sera ajouté après publication.</p>}
 <label className="v2-field"><span>Légende modifiable</span><textarea rows={7} value={rendered} onChange={e=>setManual(e.target.value)}/></label><div className="studio-caption-actions"><button type="button" className="v2-compose-button secondary" onClick={()=>setManual(null)}>Actualiser</button><button type="button" className="v2-compose-button secondary" disabled={tooLong||!shortTitle.trim()||(state.caption==='lire'&&!link)} onClick={async()=>{try{await navigator.clipboard.writeText(rendered);setMessage('Légende copiée.');}catch{setError('Copiez manuellement la légende.');}}}><Copy size={16}/> Copier</button></div></div>
 {message&&<p role="status">{message}</p>}{error&&<p className="v2-error" role="alert">{error}</p>}
 </section>;
}
