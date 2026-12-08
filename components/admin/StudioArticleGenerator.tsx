'use client';
import {useRef,useState} from 'react';
import {Copy,Sparkles,Image as ImageIcon,Download} from 'lucide-react';
import {captionText,captionProposalSchema,proposalSchema,type StudioState,type Proposal} from '../../lib/editorial/studio-formats';
import './studio-article-generator.css';
type Props={state:StudioState;onChange:(s:StudioState)=>void;title:string;text:string;keywords:string;category:string;coverId:string|null;link:string;disabled:boolean;onApply:(p:Proposal)=>void};
export default function StudioArticleGenerator({state,onChange,title,text,keywords,category,coverId,link,disabled,onApply}:Props){
 const [facts,setFacts]=useState(''),[proposal,setProposal]=useState<Proposal|null>(null),[proposalSource,setProposalSource]=useState(''),[busy,setBusy]=useState(false),[rendering,setRendering]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[poster,setPoster]=useState<{key:string;url:string}|null>(null);
 const shortTitle=state.socialTitle||title;
 const rendered=captionText({...state,format:'pastille',caption:'lire'},title,link,keywords);
 const tooLong=[...shortTitle].length>75||shortTitle.trim().split(/\s+/).length>12;
 const key=JSON.stringify([coverId,shortTitle,category]);
 const sourceKey=JSON.stringify([title,text,facts]);
 const latest=useRef({key,sourceKey});latest.current={key,sourceKey};
 const currentPoster=poster?.key===key?poster.url:null;
 function update(p:Partial<StudioState>){onChange({...state,...p,format:'pastille',caption:'lire'});}
 async function generate(mode:'caption'|'article'){
  const source=mode==='article'?(facts.trim()||text.trim()):text.trim();
  if(source.length<80){setError('Rédigez au moins 80 caractères de faits vérifiés.');return;}
  if(busy||disabled)return;setBusy(true);setProposal(null);setError('');setMessage('');
  try{
   const r=await fetch('/api/admin-v2/articles/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,format:'pastille',caption:'lire',facts:source.slice(0,24000),title}),cache:'no-store'});
   const j=await r.json().catch(()=>null);
   if(!r.ok)throw Error(j?.error?.message||'Génération indisponible.');
   if(latest.current.sourceKey!==sourceKey){setError('Le texte a changé depuis la demande. Relancez la génération.');return;}
   if(mode==='caption'){
    const p=captionProposalSchema.parse(j?.data);update({socialTitle:p.socialTitle,tags:p.hashtags.join(' ')});setMessage('Légende générée à partir de l’article. Relisez avant diffusion.');
   }else{setProposal(proposalSchema.parse(j?.data));setProposalSource(sourceKey);setMessage('Proposition d’article à relire. Le texte original reste inchangé.');}
  }catch(e){setError(e instanceof Error?e.message:'Génération impossible.');}finally{setBusy(false);}
 }
 async function renderPoster(){
  if(!coverId||!shortTitle.trim()||rendering||disabled)return;
  setRendering(true);setError('');setMessage('');
  try{const {renderArticlePastille}=await import('../../lib/editorial/article-pastille');const url=await renderArticlePastille(coverId,shortTitle,category);if(latest.current.key!==key){setError('Le titre ou la couverture a changé. Régénérez la pastille.');return;}setPoster({key,url});setMessage('Pastille prête à enregistrer.');}
  catch(e){setError(e instanceof Error?e.message:'Pastille indisponible.');}finally{setRendering(false);}
 }
 return <section className="v2-card v2-compose-card studio-article-generator" id="article-partage" aria-labelledby="studio-article-title">
 <header className="v2-compose-card-header"><div><span className="v2-compose-number">04 · PRÉPARATION AU PARTAGE</span><h2 id="studio-article-title">Pastille et légende de l’article</h2><p>TV+ Studio · À lire. À préparer une fois le texte et le référencement terminés.</p></div></header>
 <div className="studio-article-format"><img src="/studio-modeles/pastille.webp" alt="Modèle original de pastille article TV+ Studio" loading="lazy" decoding="async"/><div><strong>Modèle officiel · Pastille article</strong><p>Reprend la couverture, la rubrique et le titre court de votre article. Aucun autre format n’est proposé ici.</p></div></div>
 <button type="button" className="v2-compose-button primary" disabled={disabled||busy||text.trim().length<80} onClick={()=>void generate('caption')}><Sparkles size={16}/>{busy?'Génération…':'Générer le titre court et la légende'}</button>
 {text.trim().length<80&&<small>Terminez d’abord la rédaction du contenu.</small>}
 <div className="studio-proposal"><h3>Légende officielle · À lire</h3>
 <label className="v2-field"><span>Titre court indépendant</span><input value={shortTitle} maxLength={300} disabled={disabled||busy} onChange={e=>update({socialTitle:e.target.value})}/></label>
 <label className="v2-field"><span>Introduction facultative</span><textarea rows={2} maxLength={500} value={state.intro||''} disabled={disabled||busy} onChange={e=>update({intro:e.target.value})}/></label>
 <label className="v2-field"><span>Hashtags</span><input value={state.tags||keywords} maxLength={500} disabled={disabled||busy} onChange={e=>update({tags:e.target.value})}/></label>
 {tooLong&&<p role="alert">Titre à raccourcir : 75 caractères et 12 mots maximum.</p>}
 {!link&&<p>Le lien public sera ajouté après la mise en ligne.</p>}
 <label className="v2-field"><span>Aperçu de la légende</span><textarea rows={7} value={rendered} readOnly/></label>
 <button type="button" className="v2-compose-button secondary" disabled={tooLong||!shortTitle.trim()||!link} onClick={async()=>{try{await navigator.clipboard.writeText(rendered);setMessage('Légende copiée.');}catch{setError('Copiez manuellement la légende.');}}}><Copy size={16}/> Copier la légende</button></div>
 <div className="studio-proposal"><h3>Pastille personnalisée</h3>{!coverId&&<p>Choisissez d’abord une couverture dans les paramètres de l’article.</p>}
 <button type="button" className="v2-compose-button secondary" disabled={disabled||busy||rendering||!coverId||!shortTitle.trim()||tooLong} onClick={()=>void renderPoster()}><ImageIcon size={16}/>{rendering?'Création…':'Générer la pastille'}</button>
 {currentPoster&&<><img className="studio-poster-preview" src={currentPoster} alt="Pastille personnalisée TV+ Afrique"/><a className="v2-compose-button secondary" href={currentPoster} download="tvplus-article.png"><Download size={16}/> Enregistrer la pastille PNG</a></>}</div>
 <details><summary>Option : générer ou retravailler l’article avec l’IA</summary><label className="v2-field"><span>Notes factuelles facultatives</span><textarea rows={4} value={facts} maxLength={24000} disabled={disabled||busy} onChange={e=>{setFacts(e.target.value);setProposal(null);}} placeholder="Si vide, le texte de l’article est utilisé."/></label><button type="button" className="v2-compose-button secondary" disabled={disabled||busy} onClick={()=>void generate('article')}>Générer une proposition d’article</button>
 {proposal&&<div className="studio-proposal"><h3>Proposition à valider</h3><strong>{proposal.title}</strong><p>{proposal.excerpt}</p>{proposal.paragraphs.map((p,i)=><div key={i}>{p.heading&&<h4>{p.heading}</h4>}<p>{p.text}</p></div>)}<p>Mots-clés : {proposal.keywords.join(', ')}</p>{proposal.issues.length>0&&<p>À vérifier : {proposal.issues.join(' · ')}</p>}<button type="button" className="v2-compose-button secondary" disabled={disabled} onClick={()=>{if(proposalSource!==sourceKey){setError('Le texte a changé. Régénérez la proposition.');return;}if((title||text)&&!window.confirm('Remplacer le titre, le chapeau, le corps et le SEO ?'))return;onApply(proposal);update({socialTitle:proposal.socialTitle,tags:proposal.hashtags.join(' ')});setProposal(null);setMessage('Article généré. Relisez avant publication.');}}>Appliquer la proposition</button></div>}</details>
 {message&&<p role="status">{message}</p>}{error&&<p className="v2-error" role="alert">{error}</p>}
 </section>;
}
