'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
export default function ProfileNameForm({fullName}:{fullName:string}){
 const [name,setName]=useState(fullName),[busy,setBusy]=useState(false),[message,setMessage]=useState('');const router=useRouter();
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage('');try{const r=await fetch('/api/auth/profile',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:name})});const j=await r.json();if(!r.ok)throw Error(j.error?.message||'Modification impossible');setMessage('Profil mis à jour.');router.refresh();}catch(e){setMessage(e instanceof Error?e.message:'Erreur');}finally{setBusy(false);}}
 return <form className="auth-form" onSubmit={save}><label><span>Nom complet</span><input autoComplete="name" required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></label><button className="auth-submit" disabled={busy||name.trim()===fullName} type="submit">Enregistrer mon profil</button>{message&&<p role="status">{message}</p>}</form>;
}