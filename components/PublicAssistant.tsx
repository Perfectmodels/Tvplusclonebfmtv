'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {ArrowUpRight,Send,X,RotateCcw,ChevronRight,GripHorizontal,Sparkles,MessageCircle,Newspaper} from 'lucide-react';
import RobotAvatar from './RobotAvatar';
import {useFloatingChat} from './useFloatingChat';
import {useAssistantBrief} from './AssistantBriefContext';
import {safeAssistantLink,starters,type AssistantResult} from '../lib/editorial/public-assistant';
type Turn={id:number;question:string;result?:AssistantResult;error?:string;pending?:boolean};
const promptKey='tvplus.assistant.welcome.v2';
export default function PublicAssistant(){
 const pathname=usePathname(),brief=useAssistantBrief();
 const [open,setOpen]=useState(false),[showWelcome,setShowWelcome]=useState(false),[question,setQuestion]=useState(''),[messages,setMessages]=useState<Turn[]>([]),[busy,setBusy]=useState(false);
 const input=useRef<HTMLInputElement>(null),launcher=useRef<HTMLButtonElement>(null),pending=useRef<AbortController|null>(null),results=useRef<HTMLDivElement>(null),nextId=useRef(0),shown=useRef(false);
 const floating=useFloatingChat(open);
 const last=messages[messages.length-1],mood=busy?'thinking':last?.error?'error':last?.result?'answer':'idle';
 useEffect(()=>{if(pathname==='/recherche'&&new URLSearchParams(window.location.search).get('assistant')==='1'){setOpen(true);setShowWelcome(false);}},[pathname]);
 useEffect(()=>{if(pathname!=='/'||open||shown.current)return;try{if(sessionStorage.getItem(promptKey))return;}catch{}
  const timer=window.setTimeout(()=>{if(document.hidden||shown.current)return;shown.current=true;try{sessionStorage.setItem(promptKey,'1');}catch{}setShowWelcome(true);},2200);
  return()=>window.clearTimeout(timer);
 },[pathname,open]);
 useEffect(()=>{if(pathname!=='/'||open||floating.dragging)setShowWelcome(false);},[pathname,open,floating.dragging]);
 useEffect(()=>{if(open&&window.matchMedia('(pointer:fine)').matches)input.current?.focus();},[open]);
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{if(open&&results.current)results.current.scrollTop=results.current.scrollHeight;},[messages,open]);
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
  setBusy(true);setQuestion('');setMessages(old=>[...old.slice(-11),{id,question:query,pending:true}]);
  const update=(patch:Partial<Turn>)=>setMessages(old=>old.map(m=>m.id===id?{...m,...patch,pending:false}:m));
  try{
   const r=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:query,previous,references,...(focusSlug?{focusSlug}:{})}),signal:controller.signal});
   const j=await r.json().catch(()=>null);if(!r.ok||typeof j?.data?.answer!=='string'||!Array.isArray(j.data.links))throw Error(j?.error?.message||'L’assistant est momentanément indisponible.');
   const result:AssistantResult={answer:j.data.answer,links:j.data.links.filter((x:unknown):x is AssistantResult['links'][number]=>!!x&&typeof x==='object'&&'href' in x&&'title' in x&&typeof x.href==='string'&&typeof x.title==='string'&&safeAssistantLink(x.href)),suggestions:Array.isArray(j.data.suggestions)?j.data.suggestions.filter((s:unknown)=>typeof s==='string').slice(0,3):[],mode:['brief','navigation','ai','limited'].includes(j.data.mode)?j.data.mode:'limited'};
   if(!controller.signal.aborted)update({result});
  }catch(e){if(!controller.signal.aborted)update({error:e instanceof Error?e.message:'L’assistant est momentanément indisponible.'});}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <div ref={floating.root} className={'tv-chat tv-news-companion'+(open?' is-open':'')+(floating.dragging?' is-dragging':'')}>
  {open?<section id="tv-chat-panel" className="tv-chat-panel" role="dialog" aria-label="TV+ Assistant, compagnon d’actualité" onKeyDown={e=>{if(e.key==='Escape')close();}}>
   <header className="tv-chat-header"><button type="button" className="tv-chat-header-mark tv-chat-drag-handle" {...floating.dragHandle} aria-label="Déplacer l’assistant"><GripHorizontal size={17}/><span><strong>TV+ Assistant</strong><small>{busy?'Analyse en cours…':'Votre compagnon d’actualité'}</small></span></button><div className="tv-chat-actions"><button type="button" onClick={reset} aria-label="Nouvelle conversation"><RotateCcw size={17}/></button><button type="button" onClick={close} aria-label="Fermer l’assistant"><X size={21}/></button></div></header>
   <div className="tv-chat-robotbar"><RobotAvatar mood={mood} interactive speechText={last?.result?.answer}/><div className="tv-chat-intro"><strong>{busy?'Je prépare votre réponse':last?.result?'Approfondissons le sujet':'L’actualité, autrement'}</strong><small>Comprendre, découvrir, rester informé.</small></div></div>
   <div ref={results} className="tv-chat-results" role="log" aria-live="polite" aria-relevant="additions text">
    {!messages.length&&<><div className="tv-chat-message"><strong>Bonjour, que souhaitez-vous savoir ?</strong><p>Je peux faire le point sur les nouvelles du Gabon, expliquer une information ou vous orienter vers nos émissions.</p></div>{brief.length>0&&<div className="tv-chat-brief-card"><span><Newspaper size={14}/> À RETENIR</span><strong>{brief[0].title}</strong><button type="button" onClick={showBrief}>Découvrir les dernières informations <ArrowUpRight size={14}/></button></div>}<div className="tv-chat-suggestions">{starters.map(s=><button key={s} type="button" onClick={()=>void ask(s)}>{s}<ChevronRight size={14}/></button>)}</div></>}
    {messages.map(m=><div key={m.id} className="tv-chat-turn"><div className="tv-chat-user">{m.question}</div>{m.pending?<div className="tv-chat-message tv-chat-typing"><Sparkles size={15}/><span>Je consulte les publications TV+</span><i/><i/><i/></div>:m.error?<div className="tv-chat-message"><p>{m.error}</p><button type="button" className="tv-chat-retry" disabled={busy} onClick={()=>void ask(m.question)}>Réessayer</button></div>:m.result?<div className="tv-chat-message"><p className="tv-chat-answer">{m.result.answer}</p>{m.result.links.length>0&&<><small className="tv-chat-source-label">{m.result.mode==='navigation'?'À découvrir':'Publications TV+ Afrique'}</small><ul>{m.result.links.map(l=><li key={l.href}><Link href={l.href} prefetch={false} onClick={close}>{l.title}<ArrowUpRight size={14}/></Link>{l.slug&&<button className="tv-chat-explain" type="button" disabled={busy} onClick={()=>void ask('Explique-moi ce sujet : '+l.title.slice(0,300),l.slug)}>Comprendre ce sujet</button>}</li>)}</ul></>}{m.id===last?.id&&m.result.suggestions.length>0&&<div className="tv-chat-suggestions tv-chat-followups">{m.result.suggestions.map(s=><button key={s} type="button" disabled={busy} onClick={()=>void ask(s)}>{s}<ChevronRight size={14}/></button>)}</div>}</div>:null}</div>)}
   </div>
   <form className="tv-chat-form" onSubmit={e=>{e.preventDefault();void ask(question);}}><input ref={input} aria-label="Votre question" placeholder="Posez votre question…" maxLength={360} value={question} onChange={e=>setQuestion(e.target.value)}/><button type="submit" className="tv-chat-send" aria-label="Envoyer" disabled={busy||question.trim().length<2}><Send size={18}/></button></form><footer className="tv-chat-note">Assistant IA · Informations issues de TV+ Afrique. Les réponses peuvent comporter des erreurs.</footer>
  </section>:<div className="tv-chat-launch-stack">{showWelcome&&pathname==='/'&&<aside className="tv-chat-welcome" aria-label="Invitation de TV+ Assistant"><button type="button" className="tv-chat-welcome-close" onClick={dismissWelcome} aria-label="Masquer l’invitation"><X size={16}/></button><span className="tv-chat-welcome-kicker"><Sparkles size={13}/> TV+ ASSISTANT</span><strong>Bonjour ! On fait le point ?</strong><p>{brief.length?brief[0].title:'Envie de comprendre les dernières actualités du Gabon ?'}</p><button type="button" className="tv-chat-welcome-cta" onClick={showBrief}>Faire le point <ArrowUpRight size={15}/></button></aside>}<button ref={launcher} type="button" className="tv-chat-launch tv-chat-drag-handle" {...floating.dragHandle} onClick={e=>{if(floating.allowLaunch(e.detail))launch();}} aria-label="Ouvrir TV+ Assistant" aria-expanded={false} aria-controls="tv-chat-panel"><RobotAvatar/><span className="tv-chat-launch-dot" aria-hidden="true"/></button></div>}
 </div>;
}
