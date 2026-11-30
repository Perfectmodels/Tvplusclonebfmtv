'use client';
import {useRef,useState} from 'react';
const initial={fullName:'',email:'',password:'',role:''};
export default function CreateProfile({onCreated,roles}:{onCreated:()=>Promise<void>;roles:{key:string;label:string}[]}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [form,setForm]=useState(initial),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[notice,setNotice]=useState(''),[visible,setVisible]=useState(false);
 function open(){setMessage('');setNotice('');setForm(initial);setVisible(false);dialog.current?.showModal();}
 function close(){if(!busy)dialog.current?.close();}
 function generate(){const random=crypto.getRandomValues(new Uint8Array(18));const password=Array.from(random,b=>b.toString(16).padStart(2,'0')).join('')+'!7aA';setForm(f=>({...f,password}));setVisible(true);}
 async function create(e:React.FormEvent){e.preventDefault();if(busy||!roles.some(r=>r.key===form.role))return;setBusy(true);setMessage('');
  try{const response=await fetch('/api/admin-v2/users/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});const j=await response.json();
   if(!response.ok)throw Error(j.error?.message||'Création impossible.');
   dialog.current?.close();setNotice('Compte créé avec succès.');await onCreated();
  }catch(e){setMessage(e instanceof Error?e.message:'Création impossible.');}finally{setBusy(false);}
 }
 return <><div className="v2-actions"><button type="button" className="admin-btn admin-btn-primary" onClick={open}>Nouvel utilisateur</button></div>
 {notice&&<p role="status" className="form-info">{notice}</p>}
 <dialog ref={dialog} aria-labelledby="create-user-title" onCancel={e=>{if(busy)e.preventDefault()}} onClose={()=>{setForm(initial);setVisible(false);setMessage('')}} style={{width:'min(94vw,520px)',maxHeight:'85dvh',overflowY:'auto',border:'1px solid #d6dce4',borderRadius:12,padding:24,margin:'auto',background:'var(--admin-surface,#fff)',color:'var(--admin-text,#17263c)',boxShadow:'0 12px 60px #0004'}}>
 <div className="v2-actions" style={{justifyContent:'space-between',alignItems:'center'}}><h2 id="create-user-title">Créer un utilisateur</h2><button type="button" aria-label="Fermer" onClick={close} disabled={busy}>Fermer</button></div>
 {message&&<p className="form-info" role="alert">{message}</p>}
 <form className="v2-profile-form" onSubmit={create} style={{display:'grid',gridTemplateColumns:'1fr',gap:12}}>
 <label><span>Nom complet</span><input autoComplete="name" required minLength={2} maxLength={120} value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})}/></label>
 <label><span>E-mail</span><input autoComplete="email" type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
 <label><span>Mot de passe</span><input autoComplete="new-password" type={visible?'text':'password'} minLength={10} maxLength={200} pattern=".*[0-9].*" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>
 <div className="v2-actions"><button type="button" onClick={generate}>Générer</button><button type="button" onClick={()=>setVisible(v=>!v)}>{visible?'Masquer':'Afficher'}</button></div>
 <label><span>Rôle</span><select required value={form.role} onChange={e=>setForm({...form,role:e.target.value})} disabled={!roles.length}><option value="">{roles.length?'Choisir un rôle':'Rôles indisponibles'}</option>{roles.map(r=><option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
 <p>10 caractères minimum, dont un chiffre. Transmettez le mot de passe de façon sécurisée.</p>
 <div className="v2-actions"><button type="button" onClick={close} disabled={busy}>Annuler</button><button className="admin-btn admin-btn-primary" type="submit" disabled={busy||!roles.some(r=>r.key===form.role)}>{busy?'Création…':'Créer le compte'}</button></div>
 </form></dialog></>;
}
