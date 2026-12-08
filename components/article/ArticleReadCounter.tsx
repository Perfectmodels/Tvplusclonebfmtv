'use client';
import { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';

export default function ArticleReadCounter({shortCode,initial}:{shortCode?:string;initial:number}){
  const [reads,setReads]=useState(initial);
  const sent=useRef<string|null>(null);
  useEffect(()=>{
    if(!shortCode||!/^[A-Za-z0-9_-]{1,120}$/.test(shortCode))return;
    let mounted=true;
    // One write per actual page entry; no write on Next.js prefetch or React re-render.
    const record=()=>{
      void fetch('/api/article-reads',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({shortCode}),keepalive:true,cache:'no-store',
      }).then(async response=>{
        if(!response.ok||response.status===204)return;
        const body=await response.json();
        if(mounted&&typeof body.reads==='number'&&Number.isSafeInteger(body.reads)&&body.reads>=0)
          setReads(previous=>Math.max(previous,body.reads));
      }).catch(()=>{/* Do not show an unconfirmed view or retry a non-idempotent write. */});
    };
    // The ref is also retained through the development StrictMode effect replay.
    if(sent.current!==shortCode){sent.current=shortCode;record();}
    const restored=(event:PageTransitionEvent)=>{if(event.persisted)record();};
    window.addEventListener('pageshow',restored);
    return()=>{mounted=false;window.removeEventListener('pageshow',restored);};
  },[shortCode]);
  return <span className="article-read-counter" aria-label={reads.toLocaleString('fr-FR')+' vues enregistrées'}>
    <Eye size={16} aria-hidden="true"/> {reads.toLocaleString('fr-FR')} vue{reads!==1?'s':''}
  </span>;
}
