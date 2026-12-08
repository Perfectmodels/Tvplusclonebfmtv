'use client';
import {useEffect,useState} from 'react';
import {Play,Radio,RefreshCw} from 'lucide-react';
import type {ExternalLive} from '../../lib/video/external-live';
export default function ExternalLivePlayer({source}:{source:ExternalLive|null}){
 const [playing,setPlaying]=useState(false),[now,setNow]=useState(0),[revision,setRevision]=useState(0);
 useEffect(()=>{const update=()=>setNow(Date.now());update();const timer=window.setInterval(update,15000);document.addEventListener('visibilitychange',update);return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',update);};},[]);
 const available=!!source&&!!now&&(!source.startsAt||Date.parse(source.startsAt)<=now)&&(!source.endsAt||Date.parse(source.endsAt)>now);
 return <section aria-label="Lecteur du direct" className="external-live-player">
 <div className="external-live-screen">{available&&playing&&source?<iframe key={revision} src={source.embedUrl} title={source.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<div className="external-live-standby"><Radio size={36}/><strong>{available?'TV+ Afrique · Le direct':'Le direct TV+ Afrique'}</strong><p>{available?'Lancez le lecteur pour regarder le signal de la régie.':source?.standby||'Aucune diffusion publique configurée pour le moment.'}</p>{available&&<button type="button" onClick={()=>setPlaying(true)}><Play size={20} fill="currentColor"/> Regarder le direct</button>}</div>}</div>
 {available&&playing&&<div className="external-live-controls"><button type="button" onClick={()=>setRevision(v=>v+1)}><RefreshCw size={16}/> Relancer le lecteur</button><button type="button" onClick={()=>setPlaying(false)}>Arrêter la lecture</button></div>}
 </section>;
}
