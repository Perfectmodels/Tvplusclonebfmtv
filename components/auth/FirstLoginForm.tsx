'use client';
import {useState} from 'react';
import PasswordFields from './PasswordFields';
export default function FirstLoginForm(){
 const [currentPassword,setCurrent]=useState(''),[password,setPassword]=useState(''),[repeat,setRepeat]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:React.FormEvent){e.preventDefault();if(password!==repeat){setError('Les mots de passe ne correspondent pas.');return;}setBusy(true);setError('');
 try{const r=await fetch('/api/auth/first-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword,password})});const j=await r.json();if(!r.ok)throw Error(j.error?.message||'Activation impossible');window.location.replace(j.data.next);}catch(e){setError(e instanceof Error?e.message:'Erreur');}finally{setBusy(false);}}
 return <form className="auth-form" onSubmit={submit}><label><span>Mot de passe provisoire ou actuel</span><input type="password" autoComplete="current-password" required disabled={busy} value={currentPassword} onChange={e=>setCurrent(e.target.value)}/></label><PasswordFields title="Nouveau mot de passe" password={password} repeat={repeat} onPassword={setPassword} onRepeat={setRepeat} disabled={busy}/>{error&&<p className="form-error" role="alert">{error}</p>}<button className="auth-submit" type="submit" disabled={busy}>{busy?'Activation…':'Activer mon compte'}</button></form>;
}
