'use client';
import {useState} from 'react';
const initial={fullName:'',email:'',role:'reader'};
export default function CreateProfile({onCreated,roles}:{onCreated:()=>Promise<void>;roles:{key:string;label:string}[]}){
 const [form,setForm]=useState(initial),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[credentials,setCredentials]=useState<{email:string;temporaryPassword:string}|null>(null);
 async function create(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage('');setCredentials(null);
  try{const response=await fetch('/api/admin-v2/users/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});const j=await response.json();
   if(!response.ok)throw Error(j.error?.message||'Création impossible');
   setCredentials({email:j.data.email,temporaryPassword:j.data.temporaryPassword});setForm(initial);setMessage('Compte créé. Les droits seront activés après le changement de mot de passe.');
   await onCreated();
  }catch(e){setMessage(e instanceof Error?e.message:'Erreur');}finally{setBusy(false);}
 }
 return <details className="v2-dashboard-panel v2-section-details"><summary>Créer un compte utilisateur</summary>
 {message&&<p className="form-info" role="status">{message}</p>}
 {credentials&&<div className="v2-card"><strong>Identifiants temporaires — à transmettre de manière sécurisée</strong><p>{credentials.email}</p><p><code>{credentials.temporaryPassword}</code></p><button type="button" onClick={()=>void navigator.clipboard.writeText(credentials.temporaryPassword).catch(()=>setMessage('Copiez manuellement le mot de passe affiché.'))}>Copier le mot de passe</button> <button type="button" onClick={()=>setCredentials(null)}>Masquer définitivement</button></div>}
 <form className="v2-profile-form" onSubmit={create}><label><span>Nom complet</span><input required minLength={2} maxLength={120} value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})}/></label><label><span>E-mail</span><input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
 <label><span>Rôle</span><select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{roles.map(r=><option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
 <p>Un mot de passe provisoire est généré automatiquement et affiché une seule fois.</p><button type="submit" disabled={busy||!roles.some(r=>r.key===form.role)}>{busy?'Création…':'Créer le compte'}</button></form></details>;
}
