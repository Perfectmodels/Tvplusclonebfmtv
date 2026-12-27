'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {ArrowUpRight,Send,X,RotateCcw,ChevronRight,GripHorizontal} from 'lucide-react';
import RobotAvatar from './RobotAvatar';
import {useFloatingChat} from './useFloatingChat';
import {useAssistantBrief} from './AssistantBriefContext';
import {safeAssistantLink,starters,cleanAssistantText,type AssistantResult} from '../lib/editorial/public-assistant';
type Turn={id:number;question:string;focusSlug?:string;result?:AssistantResult;error?:string;pending?:boolean};
const promptKey='tvplus.assistant.welcome.v3';
export default function PublicAssistant(){
 const pathname=usePathname(),brief=useAssistantBrief();
 const [open,setOpen]=useState(false),[showWelcome,setShowWelcome]=useState(false),[question,setQuestion]=useState(''),[messages,setMessages]=useState<Turn[]>([]),[busy,setBusy]=useState(false);
 const input=useRef<HTMLTextAreaElement>(null),launcher=useRef<HTMLButtonElement>(null),pending=useRef<AbortController|null>(null),results=useRef<HTMLDivElement>(null),nextId=useRef(0),shown=useRef(false);
 const floating=useFloatingChat(open);
 const last=messages[messages.length-1],mood=busy?'thinking':last?.error?'error':last?.result?'answer':'idle';
 useEffect(()=>{if(pathname==='/recherche'&&new URLSearchParams(window.location.search).get('assistant')==='1'){setOpen(true);setShowWelcome(false);}},[pathname]);
 useEffect(()=>{if(open||shown.current)return;try{if(sessionStorage.getItem(promptKey))return;}catch{}
  const timer=window.setTimeout(()=>{if(document.hidden||shown.current)return;shown.current=true;try{sessionStorage.setItem(promptKey,'1');}catch{}setShowWelcome(true);},550);
  return()=>window.clearTimeout(timer);
 },[pathname,open]);
 useEffect(()=>{if(open||floating.dragging)setShowWelcome(false);},[pathname,open,floating.dragging]);
 useEffect(()=>{if(open&&window.matchMedia('(pointer:fine)').matches)input.current?.focus();},[open]);
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{if(open&&results.current)results.current.scrollTop=messages.length?results.current.scrollHeight:0;},[messages,open]);
 function dismissWelcome(){shown.current=true;setShowWelcome(false);try{sessionStorage.setItem(promptKey,'1');}catch{}}
 function launch(){dismissWelcome();setOpen(true);}
 function close(){setOpen(false);requestAnimationFrame(()=>launcher.current?.focus());}
 function reset(){pending.current?.abort();pending.current=null;setBusy(false);setMessages([]);setQuestion('');input.current?.focus();}
 function addLocal(query:string,result:AssistantResult){setMessages(old=>[...old.slice(-11),{id:++nextId.current,question:query,result}]);}
 function showBrief(){
  launch();
  if(!brief.length){void ask('Que faut-il retenir de l’actualité ?');return;}
  addLocal('Le point sur l’actualité',{answer:'Voici les publications récentes à retenir sur TV+ Afrique. Choisissez un sujet pour en savoir plus.\n\n'+brief.slice(0,3).map((s,i)=>(i+1)+'. '+s.title+(s.summary?' — '+s.summary:'')).join('\n\n'),links:brief.slice(0,3).filter(s=>safeAssistantLink(s.href)).map(s=>({title:s.title,href:s.href,slug:s.slug})),suggestions:['Explique-moi le premier sujet','Que regarder sur TV+ ?'],mode:'brief'});
 }
 async function ask(value:string,focusSlug?:string){
  const query=value.trim();if(query.length<2||pending.current)return;
  launch();const id=++nextId.current,controller=new AbortController();pending.current=controller;
  const completed=messages.filter(m=>m.result);
  const previous=completed.slice(-2).map(m=>m.question),references=[...new Set((completed[completed.length-1]?.result?.links||[]).flatMap(l=>l.slug?[l.slug]:[]))].slice(0,3);
  setBusy(true);setQuestion('');setMessages(old=>[...old.slice(-11),{id,question:query,focusSlug,pending:true}]);
  const update=(patch:Partial<Turn>)=>setMessages(old=>old.map(m=>m.id===id?{...m,...patch,pending:false}:m));
  try{
   const r=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:query,previous,references,...(focusSlug?{focusSlug}:{})}),signal:controller.signal});
   const j=await r.json().catch(()=>null);if(!r.ok||typeof j?.data?.answer!=='string'||!Array.isArray(j.data.links))throw Error(j?.error?.message||'L’assistant est momentanément indisponible.');
   const result:AssistantResult={answer:cleanAssistantText(j.data.answer),links:j.data.links.filter((x:unknown):x is AssistantResult['links'][number]=>!!x&&typeof x==='object'&&'href' in x&&'title' in x&&typeof x.href==='string'&&typeof x.title==='string'&&safeAssistantLink(x.href)),suggestions:Array.isArray(j.data.suggestions)?j.data.suggestions.filter((s:unknown)=>typeof s==='string').slice(0,3):[],mode:['brief','navigation','ai','limited'].includes(j.data.mode)?j.data.mode:'limited'};
   if(!controller.signal.aborted)update({result});
  }catch(e){if(!controller.signal.aborted)update({error:e instanceof Error?e.message:'L’assistant est momentanément indisponible.'});}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <div ref={floating.root} className={'tv-chat tv-news-companion'+(open?' is-open':'')+(floating.dragging?' is-dragging':'')}>
  {open?<section id="tv-chat-panel" className={"tv-chat-panel tv-chat-conversation"+(messages.length?" has-turns":"")} role="dialog" aria-label="TV+ Assistant, compagnon d’actualité" onKeyDown={e=>{if(e.key==='Escape')close();}}>
   <header className="tv-chat-header"><button type="button" className="tv-chat-header-mark tv-chat-drag-handle" {...floating.dragHandle} aria-label="Déplacer l’assistant"><GripHorizontal size={17}/><span><strong>TV+ Assistant</strong><small>Votre compagnon d’actualité</small></span></button><div className="tv-chat-actions"><button type="button" onClick={reset} aria-label="Nouvelle conversation" title="Nouvelle conversation"><RotateCcw size={18}/></button><button type="button" onClick={close} aria-label="Fermer l’assistant" title="Fermer"><X size={22}/></button></div></header>
   <div className="tv-chat-robotbar"><RobotAvatar mood={mood} interactive welcome={!messages.length}/><div className="tv-chat-robot-bubble"><strong>{busy?'Je consulte les articles…':last?.error?'On peut réessayer.':last?.result?'Approfondissons le sujet.':'Bonjour ! Je suis votre assistant TV+.'}</strong><p>{busy?'Je vérifie les informations publiées.':last?.result?'Une autre question sur cette actualité ?':'Posez-moi une question sur l’actualité du Gabon ou retrouvez nos émissions.'}</p></div></div>
   <div ref={results} className="tv-chat-results" role="log" aria-live="polite" aria-relevant="additions text">
    {!messages.length&&<div className="tv-chat-start">
      <h3>De quoi souhaitez-vous parler ?</h3>
      {brief.length>0&&<div className="tv-chat-topic"><span>À la une</span><strong>{brief[0].title}</strong><button type="button" onClick={()=>void ask('Explique-moi ce sujet : '+brief[0].title.slice(0,300),brief[0].slug)}>Comprendre cette actualité <ChevronRight size={16}/></button></div>}
      <div className="tv-chat-suggestions"><button type="button" onClick={showBrief}>Les actualités à retenir<ChevronRight size={16}/></button>{starters.slice(1).map(s=><button key={s} type="button" onClick={()=>void ask(s)}>{s}<ChevronRight size={16}/></button>)}</div>
    </div>}
    {messages.map(m=><div key={m.id} className="tv-chat-turn"><div className="tv-chat-user">{m.question}</div>{m.pending?<div className="tv-chat-message tv-chat-typing"><span>Recherche dans les publications TV+</span><i/><i/><i/></div>:m.error?<div className="tv-chat-message"><p>{m.error}</p><button type="button" className="tv-chat-retry" disabled={busy} onClick={()=>void ask(m.question,m.focusSlug)}>Réessayer</button></div>:m.result?<div className="tv-chat-message"><div className="tv-chat-response-label">{m.result.mode==='brief'?'POINT SUR L’INFORMATION':'TV+ ASSISTANT'}</div><p className="tv-chat-answer">{m.result.answer}</p>{m.result.links.length>0&&<><small className="tv-chat-source-label">{m.result.mode==='navigation'?'À découvrir':'Sources de TV+ Afrique'}</small><ul>{m.result.links.map(l=><li key={l.href}><Link href={l.href} prefetch={false} onClick={close}>{l.title}<ArrowUpRight size={15}/></Link>{l.slug&&l.slug!==m.focusSlug&&<button className="tv-chat-explain" type="button" disabled={busy} onClick={()=>void ask('Explique-moi ce sujet : '+l.title.slice(0,300),l.slug)}>Comprendre ce sujet <ChevronRight size={14}/></button>}</li>)}</ul></>}{m.id===last?.id&&m.result.suggestions.length>0&&<div className="tv-chat-suggestions tv-chat-followups">{m.result.suggestions.map(s=><button key={s} type="button" disabled={busy} onClick={()=>void ask(s,m.focusSlug && !/actualit|replay|émission|regarder/i.test(s)?m.focusSlug:undefined)}>{s}<ChevronRight size={14}/></button>)}</div>}</div>:null}</div>)}
   </div>
   <form className="tv-chat-form" onSubmit={e=>{e.preventDefault();void ask(question);}}><div className="tv-chat-composer"><textarea ref={input} rows={2} aria-label="Votre question" placeholder="Écrivez votre question…" maxLength={360} value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&window.matchMedia('(pointer:fine)').matches){e.preventDefault();void ask(question);}}}/><div className="tv-chat-composer-actions"><span>{question.length?question.length+'/360':'Réponse basée sur nos publications'}</span><button type="submit" className="tv-chat-send" aria-label="Envoyer" disabled={busy||question.trim().length<2}><Send size={17}/><span>Envoyer</span></button></div></div></form><footer className="tv-chat-note">Assistant IA de TV+ Afrique · Vérifiez les sources.</footer>
  </section>:<div className="tv-chat-launch-stack">{showWelcome&&<aside className="tv-chat-welcome" aria-label="Invitation de TV+ Assistant"><button type="button" className="tv-chat-welcome-close" onClick={dismissWelcome} aria-label="Masquer l’invitation"><X size={16}/></button><strong>Bonjour, je suis votre assistant TV+ !</strong><p>Une question sur l’actualité du Gabon ? Je suis là pour vous aider.</p><button type="button" className="tv-chat-welcome-cta" onClick={launch}>Discuter avec moi <ArrowUpRight size={15}/></button></aside>}<button ref={launcher} type="button" className="tv-chat-launch tv-chat-drag-handle" {...floating.dragHandle} onClick={e=>{if(floating.allowLaunch(e.detail))launch();}} aria-label="Ouvrir TV+ Assistant" aria-expanded={false} aria-controls="tv-chat-panel"><RobotAvatar welcome={showWelcome}/><span className="tv-chat-launch-dot" aria-hidden="true"/></button></div>}
 </div>;
}
