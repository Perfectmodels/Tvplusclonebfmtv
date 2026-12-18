'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
type Gtag=(...args:unknown[])=>void;
type AnalyticsWindow=Window & {gtag?:Gtag;dataLayer?:unknown[];tvplusGaReady?:boolean;tvplusGaAllowed?:boolean};
const measurement=process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID??'';
const choiceKey='tvplus-analytics-choice-v1';
const safePath=(path:string)=>/^\/(?:$|a\/[A-Za-z0-9_-]+$|r\/[0-9a-f]{8}$|article(?:s)?\/[a-z0-9-]+$|rubrique\/[a-z0-9-]+$|pays\/[a-z0-9-]+$|(?:actualites|replays|reels|videos|podcasts|programme-tv|rubriques|ligne-rouge|articles-video)(?:\/[a-z0-9-]+)?$)/i.test(path);
export function audienceEvent(name:string,params:Record<string,string|number>={}){
 if(typeof window==='undefined')return;
 const w=window as AnalyticsWindow;
 if(w.tvplusGaReady&&w.tvplusGaAllowed&&safePath(window.location.pathname))w.gtag?.('event',name,params);
}
export default function AnalyticsConsent(){
 const pathname=usePathname(),[choice,setChoice]=useState<'yes'|'no'|null>(null),[loaded,setLoaded]=useState(false),[open,setOpen]=useState(false);
 const last=useRef('');
 const enabled=/^G-[A-Z0-9]+$/.test(measurement);
 useEffect(()=>{if(!enabled)return;try{const v=localStorage.getItem(choiceKey);if(v==='yes'||v==='no')setChoice(v);else setOpen(true);}catch{setOpen(true);}setLoaded(true);},[enabled]);
 useEffect(()=>{
 if(!enabled||choice!=='yes')return;
 const w=window as AnalyticsWindow;const permitted=safePath(pathname);w.tvplusGaAllowed=permitted;(window as unknown as Record<string,unknown>)['ga-disable-'+measurement]=!permitted;if(!permitted)return;
 if(!w.tvplusGaReady){
 w.dataLayer=w.dataLayer??[];
 w.gtag=function(){w.dataLayer?.push(arguments);};
 w.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 w.gtag('js',new Date());
 w.gtag('config',measurement,{send_page_view:false,page_location:window.location.origin+pathname,page_referrer:'',allow_google_signals:false,allow_ad_personalization_signals:false});
 w.tvplusGaReady=true;
 const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(measurement);document.head.appendChild(script);
 }
 if(safePath(pathname)&&last.current!==pathname){const location=window.location.origin+pathname;let referrer='';try{referrer=last.current?window.location.origin+last.current:document.referrer?new URL(document.referrer).origin:'';}catch{}w.gtag?.('set',{page_location:location,page_referrer:referrer});w.gtag?.('event','page_view',{page_location:location,page_referrer:referrer,page_title:document.title});last.current=pathname;}
 },[enabled,choice,pathname]);
 useEffect(()=>{
 if(choice!=='yes')return;
 const track=(e:MouseEvent)=>{const target=e.target instanceof Element?e.target.closest('a[href]'):null;if(!(target instanceof HTMLAnchorElement)||target.closest('[data-tvplus-ad]'))return;let url:URL;try{url=new URL(target.href);}catch{return;}if(url.origin!==window.location.origin||!safePath(url.pathname))return;const event=target.closest('header,nav')?'tvplus_menu_click':/^\/a\/|^\/articles?\//.test(url.pathname)?'tvplus_article_click':'tvplus_link_click';audienceEvent(event,{link_path:url.pathname});};
 document.addEventListener('click',track);return()=>document.removeEventListener('click',track);
 },[choice]);
 const choose=(v:'yes'|'no')=>{try{localStorage.setItem(choiceKey,v);}catch{}setChoice(v);setOpen(false);if(v==='no'){const w=window as AnalyticsWindow;w.tvplusGaAllowed=false;w.gtag?.('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});for(const c of document.cookie.split(';')){const name=c.split('=')[0].trim();if(/^_ga(?:_|$)/.test(name)){document.cookie=name+'=; Max-Age=0; path=/';document.cookie=name+'=; Max-Age=0; path=/; domain=.tvplusafrique.com';}}if(w.tvplusGaReady)window.location.reload();}};
 if(!enabled||!loaded)return null;
 return <><div className="tvplus-analytics-settings"><button type="button" onClick={()=>setOpen(true)}>Préférences de mesure d’audience</button></div>{open&&<section className="tvplus-analytics-consent" aria-label="Mesure d’audience"><div><strong>Mesure d’audience</strong><p>Avec votre accord, Google Analytics mesure les visites, la navigation et le temps d’engagement. Vous pouvez refuser ou modifier votre choix à tout moment.</p></div><div className="tvplus-analytics-actions"><button type="button" onClick={()=>choose('no')}>Refuser</button><button type="button" onClick={()=>choose('yes')}>Accepter</button></div></section>}</>;
}
