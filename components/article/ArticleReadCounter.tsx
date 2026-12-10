'use client';
import { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';

async function recordView(shortCode:string):Promise<number|null>{
  try{
    const response=await fetch('/api/article-reads',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({shortCode}),keepalive:true,cache:'no-store',
    });
    if(!response.ok||response.status===204)return null;
    const body=await response.json();
    return typeof body.reads==='number'&&Number.isSafeInteger(body.reads)&&body.reads>=0?body.reads:null;
  }catch{return null;} // Do not retry a non-idempotent write.
}

export default function ArticleReadCounter({shortCode,initial}:{shortCode?:string;initial:number}){
  const [reads,setReads]=useState(initial);
  const sent=useRef<{code:string;promise:Promise<number|null>}|null>(null);
  useEffect(()=>{
    if(!shortCode||!/^[A-Za-z0-9_-]{1,120}$/.test(shortCode))return;
    let mounted=true;
    const display=(promise:Promise<number|null>)=>{
      void promise.then(total=>{if(mounted&&total!==null)setReads(previous=>Math.max(previous,total));});
    };
    // One POST per actual entry, including reloads, not per render or prefetch.
    // StrictMode replays subscribe to the original response instead of posting again.
    const recordVisible=()=>{if(document.visibilityState!=='visible')return;if(sent.current?.code!==shortCode)sent.current={code:shortCode,promise:recordView(shortCode)};display(sent.current.promise);};
    recordVisible();document.addEventListener('visibilitychange',recordVisible);
    const restored=(event:PageTransitionEvent)=>{
      if(event.persisted){sent.current=null;recordVisible();}
    };
    window.addEventListener('pageshow',restored);
    return()=>{mounted=false;window.removeEventListener('pageshow',restored);document.removeEventListener('visibilitychange',recordVisible);};
  },[shortCode]);
  return <span className="article-read-counter" aria-label={reads.toLocaleString('fr-FR')+' vues enregistrées'}>
    <Eye size={16} aria-hidden="true"/> {reads.toLocaleString('fr-FR')} vue{reads!==1?'s':''}
  </span>;
}
