'use client';
import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Pause,Play} from 'lucide-react';
import {placements,placementLabels,mobileAsset,inCampaignWindow,targetUrlAllowed,type Ad,type Placement} from '../lib/ads/placements';
const INTERVAL=8000;
export default function AdvertisingCarousel({placement,ads:suppliedAds=[]}:{placement:Placement;ads?:Ad[]}){
 const [active,setActive]=useState(0),[paused,setPaused]=useState(false),[hover,setHover]=useState(false),[focused,setFocused]=useState(false),[visible,setVisible]=useState(false),[tabVisible,setTabVisible]=useState(true),[reduced,setReduced]=useState(false),[failed,setFailed]=useState<string[]>([]),[now,setNow]=useState(0);
 const ref=useRef<HTMLElement>(null),touchStart=useRef<{x:number;y:number}|null>(null),swiped=useRef(false);
 const available=suppliedAds.filter(a=>!failed.includes(a.id+'|'+a.imageUrl+'|'+(a.mobileImageUrl||''))&&(!now||inCampaignWindow(a.startsAt,a.endsAt,now)));
 const count=available.length;
 const current=count?available[active%count]:null;
 const currentIndex=count?active%count:0;
 const label=placementLabels[placements.indexOf(placement)];
 const move=(offset:number)=>{if(count>1)setActive(i=>(i%count+offset+count)%count);};
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 useEffect(()=>{const el=ref.current;if(!el)return;if(!('IntersectionObserver' in window)){setVisible(true);return;}const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting&&entry.intersectionRatio>=.35),{threshold:[0,.35]});observer.observe(el);return()=>observer.disconnect();},[!!current]);
 useEffect(()=>{const update=()=>{setTabVisible(!document.hidden);setNow(Date.now());};update();document.addEventListener('visibilitychange',update);const timer=window.setInterval(()=>{if(!document.hidden)setNow(Date.now());},30000);return()=>{document.removeEventListener('visibilitychange',update);window.clearInterval(timer);};},[]);
 useEffect(()=>{if(count<2||paused||hover||focused||reduced||!visible||!tabVisible)return;const timer=window.setTimeout(()=>setActive(i=>(i+1)%count),INTERVAL);return()=>window.clearTimeout(timer);},[count,currentIndex,paused,hover,focused,reduced,visible,tabVisible]);
 if(!current)return null;
 const mobile=mobileAsset(current.imageUrl,current.mobileImageUrl);
 const href=targetUrlAllowed(current.href)&&current.href?current.href:null;
 const graphic=<picture className="advertising-carousel__picture" key={current.id+'|'+current.imageUrl+'|'+mobile}>
 {mobile&&<source srcSet={mobile} media="(max-width: 560px)"/>}
 <img className="advertising-carousel__image" src={current.imageUrl} alt={current.alt} loading="lazy" decoding="async" onError={()=>setFailed(old=>[...old,current.id+'|'+current.imageUrl+'|'+(current.mobileImageUrl||'')])}/>
 </picture>;
 return <section ref={ref} className={'advertising-carousel ad-refined'+(mobile?' has-mobile-creative':'')} aria-label={'Publicité — '+label} aria-roledescription="carrousel" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setFocused(false);}}>
 <div className="advertising-carousel__heading"><span>PUBLICITÉ</span>{count>1&&<span className="advertising-carousel__counter">{currentIndex+1} / {count}</span>}</div>
 <div className="advertising-carousel__creative" role="group" aria-roledescription="diapositive" aria-label={'Annonce '+(currentIndex+1)+' sur '+count} onTouchStart={e=>{swiped.current=false;const t=e.touches[0];touchStart.current=t?{x:t.clientX,y:t.clientY}:null;}} onTouchEnd={e=>{const start=touchStart.current,t=e.changedTouches[0];touchStart.current=null;if(!start||!t)return;const dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){swiped.current=true;move(dx<0?1:-1);}}} onTouchCancel={()=>{touchStart.current=null;swiped.current=false;}} onClickCapture={e=>{if(swiped.current){e.preventDefault();e.stopPropagation();swiped.current=false;}}}>
 {href?<a href={href} target="_blank" rel="noopener noreferrer sponsored" className="advertising-carousel__link" aria-label={'Voir l’annonce'+(current.advertiser?' de '+current.advertiser:'')+' (nouvel onglet)'}>{graphic}</a>:graphic}
 </div>
 {count>1&&<div className="advertising-carousel__controls">
 <button type="button" className="advertising-carousel__control" onClick={()=>move(-1)} aria-label="Publicité précédente"><ChevronLeft size={18}/></button>
 <div className="advertising-carousel__dots" role="group" aria-label="Choisir une publicité">{available.map((ad,i)=><button key={ad.id} type="button" className={'advertising-carousel__dot'+(currentIndex===i?' is-active':'')} onClick={()=>setActive(i)} aria-label={'Afficher la publicité '+(i+1)} aria-pressed={currentIndex===i}><span/></button>)}</div>
 <button type="button" className="advertising-carousel__control" onClick={()=>move(1)} aria-label="Publicité suivante"><ChevronRight size={18}/></button>
 <button type="button" className="advertising-carousel__control advertising-carousel__pause" onClick={()=>setPaused(v=>!v)} aria-label={paused?'Reprendre le défilement':'Mettre en pause'} aria-pressed={paused}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>
 </div>}
 </section>;
}
