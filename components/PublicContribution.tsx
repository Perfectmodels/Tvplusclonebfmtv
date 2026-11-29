'use client';
import {useId,useRef,useState,type FormEvent} from 'react';
import {MessageCircle,Mic,Flag,MessageSquare,ArrowUpRight,ChevronDown,ChevronUp,ShieldCheck} from 'lucide-react';
import {contributionTypes,contributionMessage,contributionUrl,type ContributionType} from '../lib/public-contribution';
import {useNotifications} from './notifications/NotificationProvider';
import './public-contribution.css';

const icons={temoignage:Mic,signalement:Flag,avis:MessageSquare};
export default function PublicContribution({number}:{number:string}){
 const id=useId(),titleId=id+'-title',formId=id+'-form';
 const [type,setType]=useState<ContributionType|null>(null),[name,setName]=useState(''),[place,setPlace]=useState(''),[subject,setSubject]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[redirected,setRedirected]=useState(false);
 const formRef=useRef<HTMLFormElement>(null),lock=useRef(false);
 const notifications=useNotifications();
 const validNumber=/^[1-9]\d{7,14}$/.test(number);
 const selected=contributionTypes.find(t=>t.id===type);
 const formatted=type?contributionMessage({type,name,place,subject,message}):'';
 function choose(next:ContributionType){setType(current=>current===next?null:next);setError('');setRedirected(false);lock.current=false;}
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||!type)return;setError('');
  if(!validNumber){setError('Le contact WhatsApp est momentanément indisponible.');return;}
  if(subject.trim().length<3||message.trim().length<10){setError('Précisez un objet et un message d’au moins 10 caractères.');return;}
  try{
   const url=contributionUrl(number,formatted);
   lock.current=true;setRedirected(true);
   // A direct link in a new tab preserves the draft; never claim WhatsApp delivery.
   const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';document.body.append(a);a.click();a.remove();
   notifications.info('Vérifiez votre message dans WhatsApp, puis appuyez sur Envoyer.');
  }catch{setError('Impossible d’ouvrir WhatsApp. Utilisez le lien ci-dessous.');}
  finally{lock.current=false;}
 }
 return <section className="tv-contribute" aria-labelledby={titleId}>
  <div className="tv-contribute-head"><div className="tv-contribute-emblem"><MessageCircle size={24} aria-hidden="true"/></div><div><span className="tv-contribute-kicker">TV+ AFRIQUE · PARTICIPEZ</span><h2 id={titleId}>Votre voix compte</h2><p>Un fait à partager, une situation à signaler ou un avis ? Écrivez directement à la rédaction.</p></div></div>
  <div className="tv-contribute-options" role="group" aria-label="Type de contribution">{contributionTypes.map(item=>{const Icon=icons[item.id];return <button type="button" key={item.id} className={'tv-contribute-choice'+(type===item.id?' is-selected':'')} aria-expanded={type===item.id} aria-controls={formId} onClick={()=>choose(item.id)}><Icon size={20} aria-hidden="true"/><strong>{item.label}</strong>{type===item.id?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button>})}</div>
  <div id={formId} hidden={!selected}>{selected&&<form ref={formRef} className="tv-contribute-form" onSubmit={submit}>
   <div className="tv-contribute-form-intro"><strong>{selected.label}</strong><p>{selected.hint}</p></div>
   <div className="tv-contribute-fields"><label><span>Votre nom <small>(facultatif)</small></span><input autoComplete="name" maxLength={80} value={name} onChange={e=>{setName(e.target.value);setRedirected(false)}} placeholder="Nom ou pseudonyme"/></label><label><span>Lieu <small>(facultatif)</small></span><input maxLength={100} value={place} onChange={e=>{setPlace(e.target.value);setRedirected(false)}} placeholder="Ville, quartier ou province"/></label></div>
   <label><span>Objet de votre message</span><input required minLength={3} maxLength={100} value={subject} onChange={e=>{setSubject(e.target.value);setRedirected(false)}} placeholder="Résumez votre contribution"/></label>
   <label><span>Votre message</span><textarea required minLength={10} maxLength={900} rows={5} value={message} onChange={e=>{setMessage(e.target.value);setRedirected(false)}} placeholder={selected.hint}/><small className="tv-contribute-count">{message.length}/900 caractères</small></label>
   <details className="tv-contribute-preview"><summary>Prévisualiser le message WhatsApp</summary><p>{formatted}</p></details>
   <div className="tv-contribute-privacy"><ShieldCheck size={17} aria-hidden="true"/><p>Ne transmettez pas de mots de passe, coordonnées bancaires ou données sensibles de tiers. Votre saisie n’est pas enregistrée sur le site. WhatsApp ouvrira le message ; votre numéro pourra être visible par le destinataire.</p></div>
   {type==='signalement'&&<p className="tv-contribute-safety">Ce formulaire n’est pas un service d’urgence. En cas de danger immédiat, contactez les services compétents.</p>}
   {error&&<p className="tv-feedback-error" role="alert">{error}</p>}
   {!validNumber?<p role="status">Le contact WhatsApp est momentanément indisponible.</p>:<button className="tv-contribute-submit" type="submit"><MessageCircle size={19} aria-hidden="true"/> Continuer sur WhatsApp <ArrowUpRight size={17} aria-hidden="true"/></button>}
   <p className="tv-contribute-note">Vous pourrez relire votre message, joindre des photos ou vidéos directement dans WhatsApp et confirmer l’envoi.</p>
   {redirected&&validNumber&&<p className="tv-contribute-status" role="status">Message préparé. L’envoi n’est pas encore confirmé. <a href={contributionUrl(number,formatted)} target="_blank" rel="noopener noreferrer">Rouvrir WhatsApp</a>.</p>}
  </form>}</div>
 </section>;
}
