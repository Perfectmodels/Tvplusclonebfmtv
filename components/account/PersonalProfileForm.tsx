'use client';
import {useState,useRef,useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {Camera,UserRound,CheckCircle2} from 'lucide-react';
type Profile={full_name:string|null;email:string;avatar_url?:string|null;bio?:string|null;role:string};
const labels:Record<string,string>={super_admin:'Super administrateur',admin:'Administrateur',editor_in_chief:'Rédacteur en chef',journalist:'Journaliste',writer:'Rédacteur',video_editor:'Éditeur vidéo',community_manager:'Community manager',reader:'Lecteur'};
export default function PersonalProfileForm({profile}:{profile:Profile}){
 const router=useRouter(),input=useRef<HTMLInputElement>(null);
 const [name,setName]=useState(profile.full_name??''),[bio,setBio]=useState(profile.bio??''),[avatar,setAvatar]=useState(profile.avatar_url??''),[file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file]);
 const completed=[name.trim().length>=2,Boolean(avatar||file),Boolean(bio.trim())].filter(Boolean).length;
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage('');setError('');
 try{const body=new FormData();body.set('full_name',name);body.set('bio',bio);if(file)body.set('photo',file);
 const res=await fetch('/api/account/profile',{method:'PATCH',body});const j=await res.json();
 if(!res.ok)throw Error(j.error?.message??'Enregistrement impossible.');
 setAvatar(j.data.avatar_url??'');setFile(null);if(input.current)input.current.value='';setName(j.data.full_name);setBio(j.data.bio??'');setMessage('Votre profil a été mis à jour.');router.refresh();
 }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');}finally{setBusy(false);}}
 return <form onSubmit={save} style={{maxWidth:760,margin:'0 auto',display:'grid',gap:18}}>
 <section style={{border:'1px solid #dce4ed',borderRadius:16,padding:24,background:'#fff',color:'#17263c'}}>
 <div style={{display:'flex',alignItems:'center',gap:20,flexWrap:'wrap'}}>
 <div style={{width:96,height:96,borderRadius:'50%',background:'#eaf0f7',display:'grid',placeItems:'center',overflow:'hidden',flexShrink:0}}>
 {preview||avatar?<img src={preview||avatar} alt="Votre photo de profil" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:<UserRound size={42}/>}</div>
 <div style={{minWidth:0,flex:1}}><h2 style={{margin:'0 0 6px',fontSize:20}}>{name||'Votre profil'}</h2><p style={{margin:'0 0 10px',color:'#52657a'}}>{labels[profile.role]??profile.role}</p>
 <button type="button" onClick={()=>input.current?.click()} className="admin-btn admin-btn-ghost" style={{display:'inline-flex',gap:8,alignItems:'center'}}><Camera size={16}/> Choisir une photo</button>
 <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>3_000_000||!['image/jpeg','image/png','image/webp'].includes(f.type)){setError('JPEG, PNG ou WebP, 3 Mo maximum.');e.target.value='';return;}setError('');setFile(f)}}/>
 <p style={{fontSize:12,color:'#52657a',margin:'8px 0 0'}}>JPEG, PNG ou WebP · 3 Mo maximum. La photo peut apparaître publiquement sur votre fiche auteur.</p></div></div>
 <div style={{marginTop:20}}><div style={{display:'flex',justifyContent:'space-between',fontSize:13,marginBottom:6}}><strong>Profil complété</strong><span>{Math.round(completed/3*100)} %</span></div><div role="progressbar" aria-label="Profil complété" aria-valuenow={completed} aria-valuemax={3} style={{height:7,background:'#eaf0f7',borderRadius:10,overflow:'hidden'}}><div style={{width:completed/3*100+'%',height:'100%',background:'#155eaf',borderRadius:10}}/></div></div>
 </section>
 <section style={{border:'1px solid #dce4ed',borderRadius:16,padding:24,background:'#fff',color:'#17263c',display:'grid',gap:14}}>
 <h2 style={{fontSize:18,margin:0}}>Informations personnelles</h2>
 <label style={{display:'grid',gap:6}}><strong>Nom complet</strong><input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} style={{padding:12,border:'1px solid #cbd5e1',borderRadius:8,width:'100%'}}/></label>
 <label style={{display:'grid',gap:6}}><strong>Adresse e-mail</strong><input readOnly type="email" value={profile.email} style={{padding:12,border:'1px solid #cbd5e1',borderRadius:8,width:'100%',background:'#f1f5f9'}}/></label>
 <label style={{display:'grid',gap:6}}><strong>Présentation (publique)</strong><textarea rows={4} maxLength={500} value={bio} placeholder="Présentez votre parcours et vos centres d’intérêt professionnels." onChange={e=>setBio(e.target.value)} style={{padding:12,border:'1px solid #cbd5e1',borderRadius:8,width:'100%',resize:'vertical'}}/><small style={{textAlign:'right'}}>{bio.length}/500</small></label>
 {error&&<p role="alert" style={{color:'#b91c1c'}}>{error}</p>}{message&&<p role="status" style={{color:'#166534',display:'flex',gap:8}}><CheckCircle2 size={18}/>{message}</p>}
 <button type="submit" disabled={busy} style={{padding:'12px 18px',background:'#124c94',color:'white',border:0,borderRadius:8,fontWeight:700,cursor:'pointer'}}>{busy?'Enregistrement…':'Enregistrer mon profil'}</button>
 </section></form>;
}