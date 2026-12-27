'use client';
import {useEffect,useId,useRef,useState,type PointerEvent} from 'react';

type Mood='idle'|'thinking'|'answer'|'error';
const ART='/tvplus-robot-reference.svg';
export default function RobotAvatar({mood='idle',interactive=false,onGreet,speechText}:{mood?:Mood;interactive?:boolean;onGreet?:()=>void;speechText?:string}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const stage=useRef<HTMLDivElement>(null),speech=useRef<SpeechSynthesisUtterance|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [greeting,setGreeting]=useState(false),[speaking,setSpeaking]=useState(false),[voice,setVoice]=useState(false);
 useEffect(()=>{const synth='speechSynthesis' in window?window.speechSynthesis:null;const update=()=>setVoice(!!synth&&'SpeechSynthesisUtterance' in window&&synth.getVoices().some(v=>/^fr[-_]/i.test(v.lang)&&v.localService));update();synth?.addEventListener('voiceschanged',update);
  return()=>{synth?.removeEventListener('voiceschanged',update);if(timer.current)clearTimeout(timer.current);if(speech.current){speech.current.onend=null;speech.current.onerror=null;window.speechSynthesis.cancel();speech.current=null;}};
 },[]);
 useEffect(()=>{if(mood==='thinking'&&speech.current){speech.current.onend=null;speech.current.onerror=null;window.speechSynthesis.cancel();speech.current=null;setSpeaking(false);}},[mood]);
 function look(e:PointerEvent<HTMLDivElement>){if(e.pointerType!=='mouse'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const box=e.currentTarget.getBoundingClientRect();stage.current?.style.setProperty('--robot-look', Math.max(-5,Math.min(5,((e.clientX-box.left)/box.width-.5)*10))+'deg');}
 function resetLook(){stage.current?.style.setProperty('--robot-look','0deg');}
 function greet(){setGreeting(true);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setGreeting(false),1800);onGreet?.();}
 function speak(){
  if(!voice)return;
  if(speech.current){window.speechSynthesis.cancel();speech.current=null;setSpeaking(false);return;}
  const utterance=new SpeechSynthesisUtterance(speechText?.trim()||'Bonjour, je suis votre assistant TV Plus Afrique. Que souhaitez-vous savoir ?');
  utterance.lang='fr-FR';utterance.rate=.96;
  const preferred=window.speechSynthesis.getVoices().find(v=>/^fr[-_]/i.test(v.lang)&&v.localService);
  // Only device-local French voices, after a deliberate click.
  if(!preferred){greet();return;}utterance.voice=preferred;
  speech.current=utterance;utterance.onstart=()=>setSpeaking(true);
  utterance.onend=utterance.onerror=()=>{if(speech.current===utterance){speech.current=null;setSpeaking(false);}};
  window.speechSynthesis.speak(utterance);greet();
 }
 return <div className={'tv-robot tv-robot-rig tv-robot--'+mood+(interactive?' tv-robot--interactive':'')+(greeting?' is-greeting':'')+(speaking?' is-speaking':'')} onPointerMove={look} onPointerLeave={resetLook}>
  <div ref={stage} className="tv-robot-stage tv-robot-rig-stage" aria-hidden="true">
   <svg viewBox="0 0 960 1080" className="tv-robot-rig-svg" focusable="false" aria-hidden="true">
    <defs>
     <image id={id+'-art'} href={ART} x="0" y="0" width="960" height="1080"/>
     <clipPath id={id+'-head'}><path d="M146 334 Q145 250 213 213 Q243 144 313 94 Q358 62 398 49 Q403 1 526 1 Q641 0 669 65 Q790 105 817 210 Q876 223 884 325 Q890 433 804 466 Q719 535 565 540 Q417 539 313 486 Q267 470 223 471 Q146 454 146 334Z"/></clipPath>
     <clipPath id={id+'-body'}><path d="M263 594 Q287 521 384 517 L538 532 L650 515 Q737 515 777 548 L956 534 L960 1080 H248 L243 858 L320 763 L306 729Z"/></clipPath>
     <clipPath id={id+'-arm'}><path d="M0 505 L83 506 L83 449 L135 443 L206 507 L259 536 L322 553 L376 608 L356 695 L300 770 L187 792 L100 742 L66 659 L0 604Z"/></clipPath>
     <linearGradient id={id+'-screen'} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#040a23"/><stop offset="1" stopColor="#03133c"/></linearGradient>
     <linearGradient id={id+'-mouth'} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#06091e"/><stop offset="1" stopColor="#200a2d"/></linearGradient>
    </defs>
    <g className="tv-robot-rig-body"><use href={'#'+id+'-art'} clipPath={'url(#'+id+'-body)'}/></g>
    <g className="tv-robot-rig-arm"><use href={'#'+id+'-art'} clipPath={'url(#'+id+'-arm)'}/></g>
    <g className="tv-robot-rig-head">
     <use href={'#'+id+'-art'} clipPath={'url(#'+id+'-head)'}/>
     <g className="tv-robot-rig-blink">
      <path d="M365 320 Q365 276 430 276 Q491 276 494 320 L493 375 Q436 354 366 375Z M623 320 Q623 276 682 276 Q744 276 746 320 L745 375 Q687 354 623 375Z" fill={'url(#'+id+'-screen)'}/>
      <path d="M382 337 Q429 367 477 337 M640 337 Q685 367 728 337" fill="none" stroke="#65dbff" strokeWidth="8" strokeLinecap="round"/>
      <path d="M382 337 Q429 367 477 337 M640 337 Q685 367 728 337" fill="none" stroke="#d8f9ff" strokeWidth="3" strokeLinecap="round"/>
     </g>
     <g className="tv-robot-rig-thought">
      <path d="M376 279 Q430 253 475 278 M644 278 Q683 252 732 280" fill="none" stroke="#a9e8ff" strokeWidth="7" strokeLinecap="round"/>
      <circle cx="450" cy="319" r="7" fill="#d5fcff"/><circle cx="707" cy="319" r="7" fill="#d5fcff"/>
     </g>
     <g className="tv-robot-rig-talk">
      <path d="M472 378 Q554 407 636 378 Q627 488 554 488 Q480 488 472 378Z" fill={'url(#'+id+'-screen)'}/>
      <g className="tv-robot-rig-mouth">
       <path d="M482 390 Q555 422 629 390 Q609 473 556 476 Q503 476 482 390Z" fill={'url(#'+id+'-mouth)'} stroke="#235ed9" strokeWidth="3"/>
       <path d="M484 390 Q557 415 627 390 Q587 420 556 419 Q519 418 484 390Z" fill="#e9f9ff"/>
       <path d="M517 459 Q551 429 595 458 Q577 474 556 474 Q536 474 517 459Z" fill="#f03353"/>
      </g>
     </g>
    </g>
   </svg>
  </div>
  {interactive&&<button type="button" className="tv-robot-rig-greet" onClick={greet} title="Saluer le robot" aria-label="Saluer le robot"><span aria-hidden="true">✦</span></button>}
  {interactive&&voice&&<button type="button" className="tv-robot-rig-speech" onClick={speak} disabled={mood==='thinking'} aria-pressed={speaking} aria-label={speaking?'Arrêter la lecture':'Écouter le robot'} title={speaking?'Arrêter la lecture':'Écouter le robot'}>{speaking?'■':'▶'}</button>}
 </div>;
}
