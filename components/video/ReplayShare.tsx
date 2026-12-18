'use client';
import {useState} from 'react';
import {Copy,Share2,MessageCircle} from 'lucide-react';
import {audienceEvent} from '../AnalyticsConsent';
export default function ReplayShare({url,title='Replay TV+ Afrique'}:{url:string;title?:string}){
 const [message,setMessage]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(url);setMessage('Lien court copié.');audienceEvent('tvplus_replay_share',{method:'copy'});}catch{setMessage('Sélectionnez le lien pour le copier.');}}
 async function share(){try{if(navigator.share){await navigator.share({title,url});audienceEvent('tvplus_replay_share',{method:'native'});}else await copy();}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setMessage('Partage indisponible. Vous pouvez copier le lien.');}}
 return <div className="replay-share">
  <div className="replay-share-buttons"><button type="button" onClick={()=>void share()}><Share2 size={17}/> Partager</button><a href={'https://wa.me/?text='+encodeURIComponent(title+'\n'+url)} target="_blank" rel="noopener noreferrer" onClick={()=>audienceEvent('tvplus_replay_share',{method:'whatsapp'})}><MessageCircle size={17}/> WhatsApp</a><button type="button" onClick={()=>void copy()}><Copy size={17}/> Copier le lien</button></div>
  <input aria-label="Lien court du replay" readOnly value={url} onFocus={e=>e.target.select()}/>
  {message&&<small role="status">{message}</small>}
 </div>;
}
