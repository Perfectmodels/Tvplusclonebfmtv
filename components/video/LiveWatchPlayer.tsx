'use client';
import {useEffect,useRef,useState} from 'react';
import {Radio,RefreshCw,Maximize,ExternalLink,LoaderCircle,AlertCircle,Play} from 'lucide-react';
import TvPlusLogo from '../TvPlusLogo';
import type {PublicLiveSource} from '../../lib/video/public-live-source';

export default function LiveWatchPlayer({source,preview=false}:{source:PublicLiveSource;preview?:boolean}){
 const video=useRef<HTMLVideoElement>(null),screen=useRef<HTMLDivElement>(null);
 const [attempt,setAttempt]=useState(0),[error,setError]=useState(''),[phase,setPhase]=useState<'loading'|'ready'|'playing'|'paused'>('loading'),[started,setStarted]=useState(!preview);
 const active=source.enabled&&started;
 useEffect(()=>{setError('');setPhase('loading');},[source.hlsUrl,source.embedUrl,attempt,active]);
 useEffect(()=>{
  const el=video.current;if(!active||!source.hlsUrl||source.embedUrl||!el)return;
  let disposed=false,instance:{destroy:()=>void}|undefined;
  const fail=()=>{if(!disposed)setError('Le signal est momentanément indisponible. Réessayez.');};
  const start=()=>{if(!disposed){setError('');setPhase('ready');if(!preview)void el.play().catch(()=>{});}};
  if(el.canPlayType('application/vnd.apple.mpegurl')){el.src=source.hlsUrl;el.addEventListener('loadedmetadata',start);}
  else void import('hls.js').then(({default:Hls})=>{
   if(disposed)return;if(!Hls.isSupported()){setError('Ce navigateur ne prend pas en charge le flux HLS.');return;}
   const hls=new Hls({lowLatencyMode:true,backBufferLength:20});instance=hls;
   hls.on(Hls.Events.MANIFEST_PARSED,start);hls.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)fail();});
   hls.loadSource(source.hlsUrl);hls.attachMedia(el);
  }).catch(fail);
  el.addEventListener('error',fail);
  return()=>{disposed=true;instance?.destroy();el.removeEventListener('loadedmetadata',start);el.removeEventListener('error',fail);el.pause();el.removeAttribute('src');el.load();};
 },[active,source.hlsUrl,source.embedUrl,attempt,preview]);
 useEffect(()=>{if(!active||phase!=='loading')return;const timeout=setTimeout(()=>setError('Le chargement du lecteur prend trop de temps. Réessayez.'),20000);return()=>clearTimeout(timeout);},[active,phase,attempt]);
 async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(screen.current?.requestFullscreen)await screen.current.requestFullscreen();else{const el=video.current as (HTMLVideoElement&{webkitEnterFullscreen?:()=>void})|null;el?.webkitEnterFullscreen?.();}}catch{}}
 return <div className="tv-live-player">
  <div ref={screen} className="tv-live-screen">
   {!source.enabled?<div className="tv-live-placeholder"><TvPlusLogo/><Radio size={32}/><strong>En attente du signal</strong><p>{source.standbyMessage}</p></div>:!started?<button className="tv-live-preview-start" onClick={()=>setStarted(true)} type="button"><Play size={34}/> Tester le lecteur</button>:source.embedUrl?<iframe key={source.embedUrl+attempt} title={source.title} src={source.embedUrl} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin" onLoad={()=>{setError('');setPhase('ready');}}/>:<video key={attempt} ref={video} controls playsInline muted preload="metadata" onPlaying={()=>{setError('');setPhase('playing');}} onPause={()=>setPhase('paused')} onWaiting={()=>setPhase('loading')}/>}
   {active&&phase==='loading'&&!error&&<div className="tv-live-loading" role="status"><LoaderCircle className="tv-spin" size={24}/> Connexion au lecteur…</div>}
   {error&&active&&<div className="tv-live-error" role="alert"><AlertCircle size={28}/><p>{error}</p><button type="button" onClick={()=>{setError('');setAttempt(n=>n+1)}}><RefreshCw size={15}/> Réessayer</button></div>}
  </div>
  {source.replay&&<div className="tv-live-replay-banner" role="status">REDIFFUSION — En attendant le direct</div>}
  <div className="tv-live-toolbar"><span className="tv-live-status"><i className={phase==='playing'&&active&&!source.replay?'is-playing':''}/>{source.replay&&!error?'Replay en boucle':!source.enabled?'En attente':!started?'Aperçu prêt':phase==='playing'?'En lecture':error?'Signal indisponible':phase==='loading'?'Connexion…':source.embedUrl?'Lecteur connecté':'Lecteur prêt'}</span>
  {active&&<div><button type="button" onClick={()=>setAttempt(n=>n+1)} aria-label="Relancer le lecteur"><RefreshCw size={17}/></button><button type="button" onClick={()=>void fullscreen()} aria-label="Plein écran"><Maximize size={17}/></button>{source.externalUrl&&source.mode==='iframe'&&<a href={source.externalUrl} target="_blank" rel="noopener noreferrer" aria-label={source.replay?'Ouvrir la fiche du replay':'Ouvrir le lecteur externe'}><ExternalLink size={17}/></a>}</div>}</div>
 </div>;
}
