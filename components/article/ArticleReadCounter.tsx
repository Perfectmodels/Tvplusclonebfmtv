'use client';
import {useEffect,useRef,useState} from 'react';
import {Eye} from 'lucide-react';

type Registration = {shortCode:string; request:Promise<number | null>};

export default function ArticleReadCounter({shortCode,initial}:{shortCode?:string;initial:number}){
 const [reads,setReads]=useState(initial);
 const registration=useRef<Registration|null>(null);
 useEffect(()=>{
  if(!shortCode||!/^[A-Za-z0-9_-]{8}$/.test(shortCode))return;
  let cancelled=false;
  const register=()=>{
   if(cancelled||document.visibilityState==='hidden')return;
   if(registration.current?.shortCode!==shortCode){
    const request=fetch('/api/article-reads',{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({shortCode}),cache:'no-store',keepalive:true
    }).then(async response=>{
     if(response.status===204)return null;
     if(!response.ok)throw new Error('Lecture non enregistrée ('+response.status+')');
     const body=await response.json();
     return typeof body.reads==='number'&&Number.isFinite(body.reads)?body.reads:null;
    }).catch(error=>{console.warn('[article-reads]',error);return null;});
    registration.current={shortCode,request};
   }
   void registration.current.request.then(count=>{
    if(!cancelled&&count!==null)setReads(previous=>Math.max(previous,count));
   });
  };
  register();
  document.addEventListener('visibilitychange',register);
  return ()=>{cancelled=true;document.removeEventListener('visibilitychange',register);};
 },[shortCode]);
 return <span className="article-read-counter" aria-label={reads.toLocaleString('fr-FR')+' lectures enregistrées'}>
  <Eye size={16} aria-hidden="true"/> {reads.toLocaleString('fr-FR')} lecture{reads!==1?'s':''}
 </span>;
}
