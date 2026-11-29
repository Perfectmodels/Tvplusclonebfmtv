import Link from 'next/link';
import LegacyCoverImage from './LegacyCoverImage';
import type {Program} from '../lib/extra';
export type ScheduleItem={weekday?:number;time:string;title:string;category:string;live:boolean;showId?:string|null};
const DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const signature=(rows:ScheduleItem[])=>JSON.stringify(rows.map(r=>[r.time,r.title,r.category,r.showId]));
export default function ScheduleBoard({items,programs=[]}:{items:ScheduleItem[];programs?:Program[]}){
 if(!items.length)return <p className="empty-state">Aucun horaire renseigné.</p>;
 const groups:{first:number;last:number;rows:ScheduleItem[]}[]=[];
 for(let day=1;day<=7;day++){
  const rows=items.filter(r=>r.weekday===day||(day===7&&r.weekday===0)).sort((a,b)=>a.time.localeCompare(b.time));
  if(!rows.length)continue;
  const previous=groups[groups.length-1];
  if(previous&&previous.last===day-1&&signature(previous.rows)===signature(rows)){previous.last=day;}
  else groups.push({first:day,last:day,rows});
 }
 const undated=items.filter(r=>r.weekday==null);
 if(undated.length)groups.push({first:0,last:0,rows:undated.sort((a,b)=>a.time.localeCompare(b.time))});
 const byId=new Map(programs.map(p=>[p.id,p]));
 return <section className="tvplus-weekly-guide" aria-label="Grille des programmes TV+ Afrique">
 {groups.map(group=><section className="tvplus-guide-group" key={group.first}>
 <h2>{group.first===0?'Horaires sans jour précisé':group.first===group.last?(group.first===7?'Chaque dimanche':DAYS[group.first-1]):'Du '+DAYS[group.first-1].toLowerCase()+' au '+DAYS[group.last-1].toLowerCase()}</h2>
 <div className="tvplus-guide-list">{group.rows.map((slot,i)=>{
  const [hours,mode,host]=slot.category.split(' · ');
  const tagged=mode==='Direct'||mode==='PAD'||mode==='Enregistré';
  const isLive=tagged?mode==='Direct':slot.live;
  const program=slot.showId?byId.get(slot.showId):programs.find(p=>p.name===slot.title);
  const href=program?.slug?'/emissions/'+encodeURIComponent(program.slug):null;
  return <article key={slot.time+slot.title+i} className="tvplus-guide-row">
   <div className="tvplus-guide-image"><LegacyCoverImage src={program?.image} alt="" loading="lazy"/></div>
   <div className="tvplus-guide-text"><time>{tagged?hours:slot.time}</time><strong>{href?<Link href={href} prefetch={false}>{slot.title}</Link>:slot.title}</strong>{(host||program?.host)&&<small>{host||program?.host}</small>}{!tagged&&slot.category&&<small>{slot.category}</small>}</div>
   {tagged?<span className={'tvplus-guide-mode'+(isLive?' is-direct':'')}>{isLive?'DIRECT':'PAD'}</span>:isLive?<span className="tvplus-guide-mode is-direct">DIRECT</span>:null}
  </article>;
 })}</div></section>)}
 </section>;
}
