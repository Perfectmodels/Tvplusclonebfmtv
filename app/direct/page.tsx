import Link from 'next/link';
import {Radio,ChevronRight,Tv,CalendarDays} from 'lucide-react';
import Breadcrumb from '../../components/Breadcrumb';
import DirectLiveStage from '../../components/video/DirectLiveStage';
import {getTvSchedule} from '../../lib/db/repository';
import './direct.css';
import '../../components/video/live-watch.css';
export const dynamic = 'force-dynamic';
export const metadata={title:'TV+ Afrique en direct',description:'Regardez TV+ Afrique en direct, gratuitement et sans compte.',alternates:{canonical:'/direct'}};
export default async function DirectPage(){
 const schedule=await getTvSchedule().catch(()=>({data:[]}));
 const day=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'Africa/Libreville'}).format(new Date());
 const today=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(day)+1;
 const slots=schedule.data.filter(s=>s.weekday==null||s.weekday===today||(today===7&&s.weekday===0)).slice(0,8);
 return <main className="shell direct-page direct-watch-page">
  <Breadcrumb items={[{label:'Accueil',href:'/'},{label:'Le direct'}]}/>
  <header className="direct-watch-heading"><div><p className="direct-kicker"><Radio size={16}/> TV+ AFRIQUE · TÉLÉVISION</p><h1 className="page-title">TV+ Afrique en direct</h1><p>Regardez les émissions et l’actualité de la chaîne, sans inscription ni abonnement.</p></div><span className="direct-free-tag">Accès libre</span></header>
  <div className="direct-watch-layout"><section className="direct-stage-panel" aria-label="Lecteur TV+ Afrique"><DirectLiveStage/></section>
  <aside className="direct-agenda" aria-labelledby="direct-schedule-title"><div className="direct-agenda-head"><h2 id="direct-schedule-title"><CalendarDays size={18}/> Programme du jour</h2><span>Heure de Libreville</span></div>{slots.length?<ol>{slots.map((slot,i)=><li key={slot.time+slot.title+i}><time>{slot.time}</time><span>{slot.title}</span></li>)}</ol>:<p>Aucun programme renseigné pour aujourd’hui.</p>}<Link href="/programme-tv">Voir la grille TV <ChevronRight size={16}/></Link></aside></div>
  <section className="direct-watch-more"><div><Tv size={22}/><h2>Prolongez le visionnage</h2><p>Retrouvez les émissions, les reportages et les autres contenus de TV+ Afrique.</p></div><Link href="/videos">Espace vidéo <ChevronRight size={17}/></Link><Link href="/replays">Émissions et replays <ChevronRight size={17}/></Link></section>
 </main>;
}
