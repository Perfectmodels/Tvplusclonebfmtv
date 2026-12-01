'use client';
import {useEffect,useState} from 'react';
type AlertItem={id:string;time:string;title:string};
export default function NewsTicker({items,variant='full',limit=20}:{items:AlertItem[];variant?:'full'|'rail';limit?:number}){
 const [alerts,setAlerts]=useState(items);
 useEffect(() => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
   timer = setTimeout(refresh, 120_000 + Math.random() * 30_000);
  };
  async function refresh() {
   try {
    if (document.hidden) return;
    const response = await fetch('/api/public/alerts', {signal: controller.signal});
    if (response.ok) {
     const data = await response.json();
     if (!controller.signal.aborted && Array.isArray(data.items) && data.items.length) setAlerts(data.items);
    }
   } catch {
    // Keep the last successful feed when the network is unavailable.
   } finally {
    if (!controller.signal.aborted) schedule();
   }
  }
  schedule();
  return () => {clearTimeout(timer); controller.abort();};
 }, []);
 if(!alerts.length)return null;
 return <section className={'tvplus-alert-feed '+(variant==='rail'?' is-rail':'')} aria-label="Alerte Info, flux en continu"><header><span className="news-ticker-pulse" aria-hidden="true"/> <strong>ALERTE INFO</strong><small>EN CONTINU</small></header><div className="tvplus-alert-feed-list" role="region" tabIndex={0} aria-label="Défiler les informations">{alerts.slice(0,limit).map(item=><div key={item.id} className="tvplus-alert-feed-item"><span>{item.time}</span><strong>{item.title}</strong></div>)}</div></section>;
}
