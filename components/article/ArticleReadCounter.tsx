'use client';
import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';

export default function ArticleReadCounter({shortCode,initial}:{shortCode?:string;initial:number}){
  const [reads,setReads]=useState(initial);
  // Incrémentation à chaque affichage de la page article.
  // Keepalive : l'écriture ne bloque pas le rendu de la page.
  // Utilise la même regex que le routage : 1 à 120 caractères
  useEffect(()=>{
    if(!shortCode||!/^[A-Za-z0-9_-]{1,120}$/.test(shortCode))return;
    void fetch('/api/article-reads',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({shortCode}),
      keepalive:true,
    });
  },[shortCode]);
  return <span className="article-read-counter" aria-label={reads.toLocaleString('fr-FR')+' lectures enregistrées'}>
    <Eye size={16} aria-hidden="true"/> {reads.toLocaleString('fr-FR')} lecture{reads!==1?'s':''}
  </span>;
}