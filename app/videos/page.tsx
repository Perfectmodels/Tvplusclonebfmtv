import Link from 'next/link';
import { ArrowRight, Headphones, Play, Radio, Video } from 'lucide-react';
import Breadcrumb from '../../components/Breadcrumb';
import HomeMediaStrip, { type StripItem } from '../../components/HomeMediaStrip';
import RedLineStrip from '../../components/RedLineStrip';
import { durationLabel } from '../../components/AvCatalog';
import { listCatalog, type CatalogItem } from '../../lib/media/catalog';
import { getEpisodes, getPrograms, listArticles } from '../../lib/db/repository';
import { listRedLine } from '../../lib/media/red-line';
import {replayPath} from '../../lib/video/replay-urls';
import { articlePath } from '../../lib/articles/urls';
import './videos-hub.css';

export const revalidate = 120;
export const metadata = {title:'Vidéos — TV+ Afrique',description:'Reportages, replays, vidéos courtes, articles vidéo et podcasts de TV+ Afrique.',alternates:{canonical:'/videos'}};
const mediaCard=(m:CatalogItem):StripItem=>({id:m.id,title:m.title,image:m.thumbnail_url,href:'/media/'+encodeURIComponent(m.id),meta:durationLabel(m.duration_seconds)});
const unavailable='Ce catalogue est momentanément indisponible.';
const sections=[
  ['#reportages','Reportages'],['#emissions','Émissions'],['#derniers-replays','Replays'],['#reels','Réels'],['#articles-video','Articles vidéo'],['#ligne-rouge','Ligne Rouge'],['#podcasts','Podcasts'],
] as const;

export default async function VideosPage(){
 const [reportCatalog,reelCatalog,podcastCatalog,programs,episodes,articles,redLine]=await Promise.all([
  listCatalog('reportage',8,1).catch(()=>null),
  listCatalog('reel',8,1).catch(()=>null),
  listCatalog('podcast',8,1).catch(()=>null),
  getPrograms().catch(()=>null),
  getEpisodes(8).catch(()=>null),
  listArticles({videoOnly:true,page:1,pageSize:6}).catch(()=>null),
  listRedLine(8,1).catch(()=>null),
 ]);
 const reports=(reportCatalog?.items??[]).filter(m=>m.kind==='reportage'&&m.source_url).slice(0,8);
 const reels=(reelCatalog?.items??[]).filter(m=>m.kind==='reel'&&m.source_url).slice(0,8);
 const podcasts=(podcastCatalog?.items??[]).filter(m=>m.kind==='podcast'&&m.source_url).slice(0,8);
 const covers=(programs?.data??[]).filter(p=>p.slug&&p.slug!=='ligne-rouge').map(p=>({id:p.id,title:p.name,image:p.image,href:'/replays?emission='+encodeURIComponent(p.slug!)}));
 const replays=(episodes?.data??[]).filter(e=>Boolean(e.videoUrl)).map(e=>({id:e.id,title:e.title,image:e.thumbnail,href:replayPath(e),meta:[e.duration,e.publishedAt&&Number.isFinite(Date.parse(e.publishedAt))?new Date(e.publishedAt).toLocaleDateString('fr-FR',{timeZone:'Africa/Libreville'}):''].filter(Boolean).join(' · ')}));
 const articleVideos=(articles?.items??[]).map(a=>({id:a.slug,title:a.title,image:a.image,href:articlePath(a),meta:a.category}));
 const featured=reports[0];
 return <main className="shell listing-page av-public tv-video-hub">
  <Breadcrumb items={[{label:'Accueil',href:'/'},{label:'Vidéos'}]}/>
  <header className="tv-video-header">
   <div><span className="tv-video-eyebrow">TV+ AFRIQUE</span><h1>Vidéos</h1><p>Retrouvez les reportages, émissions et formats audiovisuels de la rédaction.</p></div>
   <Link href="/direct" prefetch={false} className="tv-video-direct"><Radio size={19} aria-hidden="true"/> Accéder au direct <ArrowRight size={16} aria-hidden="true"/></Link>
  </header>
  <nav className="tv-video-nav" aria-label="Explorer les formats">{sections.map(([href,label])=><a key={href} href={href}>{label}</a>)}</nav>
  <section className="tv-video-feature" id="reportages" aria-labelledby="tv-video-feature-title">
   <header className="tv-video-section-head"><h2 id="tv-video-feature-title">À la une en vidéo</h2><Link href="/videos/reportages" prefetch={false}>Tous les reportages <ArrowRight size={16}/></Link></header>
   {featured?<div className="tv-video-feature-grid">
    <article className="tv-video-lead">
     <Link href={'/media/'+featured.id} prefetch={false} className="tv-video-lead-cover" aria-label={'Regarder '+featured.title}>
      {featured.thumbnail_url?<img src={featured.thumbnail_url} alt="" decoding="async" fetchPriority="high"/>:<Video size={42}/>}
      <span className="tv-video-play"><Play size={26} fill="currentColor"/></span>
     </Link>
     <div className="tv-video-lead-copy"><span className="tv-video-kicker">{featured.category||'REPORTAGE'}</span><h3><Link href={'/media/'+featured.id} prefetch={false}>{featured.title}</Link></h3>{featured.description&&<p>{featured.description}</p>}{featured.duration_seconds&&<small>{durationLabel(featured.duration_seconds)}</small>}</div>
    </article>
    {reports.length>1&&<div className="tv-video-feature-side">{reports.slice(1,4).map(m=><Link key={m.id} href={'/media/'+m.id} prefetch={false} className="tv-video-mini"><span>{m.thumbnail_url?<img src={m.thumbnail_url} alt="" loading="lazy" decoding="async"/>:<Video size={24}/>}<Play size={15} fill="currentColor" className="tv-video-mini-play"/></span><div><small>{m.category||'Reportage'}</small><strong>{m.title}</strong><small>{durationLabel(m.duration_seconds)}</small></div></Link>)}</div>}
   </div>:<p className="empty-state">{reportCatalog?.available?'Aucun reportage publié.':unavailable}</p>}
  </section>
  <HomeMediaStrip id="emissions" title="Vos émissions en replay" href="/replay-emissions" items={covers} program emptyMessage={programs?'Aucune émission disponible.':unavailable}/>
  <HomeMediaStrip id="derniers-replays" title="Les derniers replays" href="/replays" items={replays} emptyMessage={episodes?'Aucun replay disponible.':unavailable}/>
  <HomeMediaStrip id="reels" title="TV+ Réels" href="/reels" items={reels.map(mediaCard)} vertical emptyMessage={reelCatalog?.available?'Aucun Réel publié.':unavailable}/>
  <HomeMediaStrip id="articles-video" title="L’actualité en vidéo" href="/articles-video" items={articleVideos} emptyMessage={articles?'Aucun article vidéo publié.':unavailable}/>
  <RedLineStrip id="ligne-rouge" title="Ligne Rouge" href="/ligne-rouge" items={redLine?.items??[]} emptyMessage={redLine?'Aucune citation publiée.':unavailable}/>
  <section className="tv-video-podcast" id="podcasts" aria-labelledby="tv-video-podcast-title">
   <header className="tv-video-section-head"><h2 id="tv-video-podcast-title">TV+ Podcasts</h2><Link href="/podcasts" prefetch={false}>Tout écouter <ArrowRight size={16}/></Link></header>
   {podcasts.length?<div className="tv-video-podcast-grid">{podcasts.map(m=><Link key={m.id} href={'/media/'+m.id} prefetch={false} className="tv-video-podcast-item"><span className="tv-video-podcast-cover">{m.thumbnail_url?<img src={m.thumbnail_url} alt="" loading="lazy" decoding="async"/>:<Headphones size={25} aria-hidden="true"/>}</span><div><small>{m.studio_meta?.series||m.category||'Podcast'}</small><strong>{m.title}</strong><small>{durationLabel(m.duration_seconds)}</small></div><Play size={18} aria-hidden="true"/></Link>)}</div>:<p className="empty-state">{podcastCatalog?.available?'Aucun podcast publié.':unavailable}</p>}
  </section>
 </main>;
}
