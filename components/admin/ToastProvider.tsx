'use client';
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {AlertTriangle,Bell,CheckCircle2,ChevronRight,CircleAlert,Info,X} from 'lucide-react';
import styles from './ToastProvider.module.css';

type Kind='success'|'error'|'warning'|'info';
type ServerNotice={id:string;kind:Kind;title:string;message:string;action:string;resource:string;href:string;created_at:string;read_at:string|null};
type Toast={id:string;kind:Kind;title:string;message:string;href?:string};
type ConfirmOptions={title?:string;confirmLabel?:string;cancelLabel?:string;danger?:boolean};
type ConfirmRequest={message:string;options:ConfirmOptions;resolve:(value:boolean)=>void};
const kindClasses:Record<Kind,string>={success:'success',error:'error',warning:'warning',info:'info'};
type ContextValue={
 success:(message:string)=>void;error:(message:string)=>void;info:(message:string)=>void;warning:(message:string)=>void;
 confirm:(message:string,options?:ConfirmOptions)=>Promise<boolean>;
 notifications:ServerNotice[];unread:number;connected:boolean;
 markRead:(ids?:string[])=>Promise<void>;
 refresh:()=>void;
};
const Context=createContext<ContextValue|null>(null);
export function useToast(){const value=useContext(Context);if(!value)throw new Error('useToast doit être utilisé dans ToastProvider.');return value;}
function formatDate(value:string){const date=new Date(value);return Number.isNaN(date.getTime())?'':date.toLocaleString('fr-FR',{timeZone:'Africa/Libreville',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});}
export function NotificationBell(){
 const {notifications,unread,connected,markRead,refresh}=useToast();
 const [open,setOpen]=useState(false);
 return <div className={styles.bellWrap}>
  <button type="button" className={styles.bellButton} aria-label={'Notifications'+(unread?' : '+unread+' non lue(s)':'')} aria-expanded={open} onClick={()=>{if(!open)refresh();setOpen(v=>!v)}}>
   <Bell size={19}/>{unread>0&&<span className={styles.badge}>{unread>99?'99+':unread}</span>}
  </button>
  {open&&<section className={styles.panel} role="dialog" aria-label="Centre de notifications">
   <header className={styles.panelHead}><div><strong>Notifications</strong><small>{connected?'Synchronisées avec le serveur':'Synchronisation momentanément interrompue'}</small></div><button type="button" onClick={()=>setOpen(false)} aria-label="Fermer"><X size={17}/></button></header>
   <div className={styles.noticeList}>
    {notifications.length===0?<div className={styles.empty}><Bell size={24}/><strong>Aucune notification</strong><span>Les confirmations de vos actions apparaîtront ici.</span></div>:notifications.map(item=>{
      const content=<><span className={styles.noticeTitle}>{item.title}</span><span className={styles.noticeMessage}>{item.message}</span><span className={styles.noticeDate}>{formatDate(item.created_at)}</span></>;
      return <div key={item.id} className={styles.noticeItem+(item.read_at?'':' '+styles.unread)}>
       {item.href?<Link href={item.href} onClick={()=>{void markRead([item.id]);setOpen(false);}}>{content}<ChevronRight size={15}/></Link>:<button type="button" onClick={()=>void markRead([item.id])}>{content}</button>}
       <span className={styles.kindMark+' '+styles[kindClasses[item.kind]]} aria-hidden="true"/>
      </div>;
    })}
   </div>
   <footer className={styles.panelFoot}><span>{unread} non lue(s)</span><button type="button" disabled={!unread} onClick={()=>void markRead()}>Tout marquer comme lu</button></footer>
  </section>}
 </div>;
}
export default function ToastProvider({children}:{children:ReactNode}){
 const [toasts,setToasts]=useState<Toast[]>([]),[notifications,setNotifications]=useState<ServerNotice[]>([]);
 const [unread,setUnread]=useState(0),[connected,setConnected]=useState(false),[confirmRequest,setConfirmRequest]=useState<ConfirmRequest|null>(null);
 const lastPoll=useRef(0),retryAfter=useRef(0);
 const seen=useRef(new Set<string>()),initialized=useRef(false),polling=useRef(false);
 const timers=useRef(new Map<string,ReturnType<typeof setTimeout>>()),confirmRef=useRef<ConfirmRequest|null>(null),dialog=useRef<HTMLDialogElement>(null);
 const push=useCallback((kind:Kind,title:string,message:string,href?:string,id?:string)=>{
  const toastId=id||'local-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  setToasts(current=>[...current.slice(-3),{id:toastId,kind,title,message,href}]);
  const timer=window.setTimeout(()=>{setToasts(current=>current.filter(item=>item.id!==toastId));timers.current.delete(toastId);},kind==='error'?10000:7000);
  timers.current.set(toastId,timer);
 },[]);
 const poll=useCallback(async(announce=true)=>{
  if(polling.current||document.visibilityState==='hidden'||(announce&&Date.now()<Math.max(lastPoll.current+10000,retryAfter.current)))return;
  polling.current=true;lastPoll.current=Date.now();
  try{
   const response=await fetch('/api/admin-v2/notifications',{cache:'no-store',credentials:'same-origin'});
   if(!response.ok)throw new Error('Notification service unavailable');
   const body=await response.json(),items=Array.isArray(body?.data?.items)?body.data.items as ServerNotice[]:[];
   if(!initialized.current){items.forEach(item=>seen.current.add(item.id));initialized.current=true;}
   else if(announce){
    const fresh=items.filter(item=>!seen.current.has(item.id));
    fresh.slice().reverse().forEach(item=>{seen.current.add(item.id);push(item.kind,item.title,item.message,item.href,item.id);});
   }
   items.forEach(item=>seen.current.add(item.id));
   setNotifications(items);setUnread(Number(body?.data?.unread)||0);setConnected(true);retryAfter.current=0;
  }catch{setConnected(false);retryAfter.current=Date.now()+120000;}
  finally{polling.current=false;}
 },[push]);
 const markRead=useCallback(async(ids?:string[])=>{
  try{
   const response=await fetch('/api/admin-v2/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify(ids?.length?{ids}:{all:true})});
   const body=await response.json().catch(()=>null);
   if(!response.ok)throw new Error(body?.error?.message||'Mise à jour impossible.');
   await poll(false);
  }catch(error){push('error','Notifications indisponibles',error instanceof Error?error.message:'Impossible de mettre à jour les notifications.');}
 },[poll,push]);
 const confirm=useCallback((message:string,options:ConfirmOptions={})=>new Promise<boolean>(resolve=>{
  if(confirmRef.current){resolve(false);return;}
  const request={message,options,resolve};confirmRef.current=request;setConfirmRequest(request);
 }),[]);
 const finishConfirm=useCallback((accepted:boolean)=>{
  const current=confirmRef.current;if(!current)return;
  confirmRef.current=null;setConfirmRequest(null);
  if(dialog.current?.open)dialog.current.close();
  current.resolve(accepted);
 },[]);
 useEffect(()=>{
  void poll(false);
  const interval=window.setInterval(()=>void poll(true),60000);
  const onVisibility=()=>{if(document.visibilityState==='visible')void poll(true);};
  document.addEventListener('visibilitychange',onVisibility);
  return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',onVisibility);timers.current.forEach(timer=>window.clearTimeout(timer));timers.current.clear();confirmRef.current?.resolve(false);confirmRef.current=null;};
 },[poll]);
 useEffect(()=>{if(confirmRequest&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[confirmRequest]);
 const value=useMemo<ContextValue>(()=>({
  success:(message)=>push('success','Opération réussie',message),
  error:(message)=>push('error','Action non effectuée',message),
  info:(message)=>push('info','Information',message),
  warning:(message)=>push('warning','Attention',message),
  refresh:()=>void poll(true),confirm,notifications,unread,connected,markRead,
 }),[push,confirm,notifications,unread,connected,markRead]);
 return <Context.Provider value={value}>
  {children}
  <div className={styles.toastStack} aria-live="polite" aria-relevant="additions">
   {toasts.map(toast=><article key={toast.id} className={styles.toast+' '+styles[kindClasses[toast.kind]]} role={toast.kind==='error'?'alert':'status'}>
    <span className={styles.toastIcon}>{toast.kind==='success'?<CheckCircle2 size={19}/>:toast.kind==='error'?<CircleAlert size={19}/>:toast.kind==='warning'?<AlertTriangle size={19}/>:<Info size={19}/>}</span>
    <span className={styles.toastCopy}><strong>{toast.title}</strong><span>{toast.message}</span>{toast.href&&<Link href={toast.href}>Ouvrir</Link>}</span>
    <button type="button" onClick={()=>{const timer=timers.current.get(toast.id);if(timer)window.clearTimeout(timer);timers.current.delete(toast.id);setToasts(list=>list.filter(item=>item.id!==toast.id));}} aria-label="Fermer"><X size={16}/></button>
   </article>)}
  </div>
  <dialog ref={dialog} className={styles.confirmDialog} onCancel={event=>{event.preventDefault();finishConfirm(false);}} onClose={()=>{if(confirmRef.current)finishConfirm(false);}}>
   {confirmRequest&&<div className={styles.confirmCard}>
    <span className={styles.confirmIcon}><AlertTriangle size={22}/></span>
    <h2>{confirmRequest.options.title||'Confirmer cette action'}</h2>
    <p>{confirmRequest.message}</p>
    <div className={styles.confirmActions}>
     <button type="button" className={styles.cancelButton} onClick={()=>finishConfirm(false)}>{confirmRequest.options.cancelLabel||'Annuler'}</button>
     <button type="button" className={confirmRequest.options.danger?styles.dangerButton:styles.primaryButton} onClick={()=>finishConfirm(true)}>{confirmRequest.options.confirmLabel||'Confirmer'}</button>
    </div>
   </div>}
  </dialog>
 </Context.Provider>;
}
