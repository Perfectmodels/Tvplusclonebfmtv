'use client';
import {useEffect,useState} from 'react';
import {LoaderCircle,RefreshCw} from 'lucide-react';
import LiveWatchPlayer from './LiveWatchPlayer';
import {resolvePublicLiveSource,offlineLiveSource,type PublicLiveSource} from '../../lib/video/public-live-source';
export default function DirectLiveStage(){
 const [source,setSource]=useState<PublicLiveSource|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const ctrl=new AbortController();let busy=false,lastRefresh=0;async function refresh(){
  if(busy||document.visibilityState==='hidden'||Date.now()-lastRefresh<60000)return;busy=true;lastRefresh=Date.now();
  try{const r=await fetch('/api/live-stream?fallback=replay',{signal:ctrl.signal});if(!r.ok)throw Error('Configuration du direct momentanément indisponible.');const j=await r.json();if(!ctrl.signal.aborted){setSource(resolvePublicLiveSource(j.data));setError('');}}
  catch(e){if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Direct indisponible.');}finally{busy=false;}
 }void refresh();const interval=window.setInterval(refresh,120000);document.addEventListener('visibilitychange',refresh);return()=>{ctrl.abort();clearInterval(interval);document.removeEventListener('visibilitychange',refresh);};},[attempt]);
 return <>{!source&&!error?<div className="tv-live-player"><div className="tv-live-screen"><div className="tv-live-placeholder" role="status"><LoaderCircle className="tv-spin" size={26}/> Connexion à TV+ Afrique…</div></div></div>:<LiveWatchPlayer source={source??offlineLiveSource}/>}<div className="direct-player-description"><div>{source?.replay&&<span className="tv-live-replay-label">REDIFFUSION · EN BOUCLE</span>}<h2>{source?.title||'TV+ Afrique'}</h2><p>{source?.description||'Le signal est diffusé par la régie de TV+ Afrique.'}</p>{source?.replay&&<p>Le direct reprend automatiquement lorsqu’un signal est publié par la régie.</p>}{error&&<p role="alert">{error}</p>}</div><button type="button" onClick={()=>setAttempt(n=>n+1)}><RefreshCw size={16}/> Actualiser</button></div></>;
}
