'use client';
import {useState} from 'react';
import {Copy} from 'lucide-react';
export default function ReplayShare({url}:{url:string}){
 const [message,setMessage]=useState('');
 return <div className="replay-share" style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',margin:'16px 0'}}>
 <input aria-label="Lien court du replay" readOnly value={url} onFocus={e=>e.target.select()} style={{width:'100%',maxWidth:340,padding:8}}/>
 <button type="button" className="filter-chip" onClick={async()=>{try{await navigator.clipboard.writeText(url);setMessage('Lien copié.');}catch{setMessage('Sélectionnez le lien pour le copier.');}}}><Copy size={15}/> Copier le lien</button>
 {message&&<small role="status">{message}</small>}</div>;
}
