'use client';
import { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';

export default function ArticleReadCounter({shortCode,initial}:{shortCode?:string;initial:number}){
  const [reads,setReads]=useState(initial);
  const counted=useRef<string|null>(null);
  // Incrémentation à chaque affichage de la page article.
  // Keepalive : l'écriture ne bloque pas le rendu de la page.
  // Utilise la même regex que le routage : 1 à 120 caractères
  useEffect(()=>{
    if(!shortCode||!/^[A-Za-z0-9_-]{1,120}$/.test(shortCode))return;
    if(counted.current===shortCode)return;
    counted.current=shortCode;
    setReads(initial);
    void fetch('/api/article-reads',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({shortCode}),
      keepalive:true,
    }).then(async response=>{if(!response.ok||response.status===204)return;const data=await response.json();if(counted.current===shortCode&&typeof data.reads==='number'&&Number.isFinite(data.reads))setReads(data.reads);}).catch(()=>{/* a failed count must not interrupt reading; no duplicate retry */});
  },[shortCode,initial]);
  return <span className="article-read-counter" aria-label={reads.toLocaleString('fr-FR')+' lectures enregistrées'}>
    <Eye size={16} aria-hidden="true"/> {reads.toLocaleString('fr-FR')} lecture{reads!==1?'s':''}
  </span>;
}