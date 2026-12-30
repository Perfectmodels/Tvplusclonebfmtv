import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getEpisodeByShortCode,getPrograms,getEpisodes,type PublicEpisode} from '../../../lib/db/repository';
import {getSiteUrl} from '../../../lib/articles/site-url';
import {replayPath} from '../../../lib/video/replay-urls';
import ReplayShare from '../../../components/video/ReplayShare';
import ReplayLike from '../../../components/video/ReplayLike';
import ReplayYoutubeViews from '../../../components/video/ReplayYoutubeViews';
import {getYoutubeReplayViewCount} from '../../../lib/video/youtube-view-counts';
import {parseVideoUrl} from '../../../lib/video/providers';
import {videoSeo} from '../../../lib/seo/video';
import ReplayEmbed from '../../../components/video/ReplayEmbed';
import ReplayWatchLayout from '../../../components/video/ReplayWatchLayout';
import {ArrowLeft,ArrowRight,CalendarDays,Clock,Play,Film} from 'lucide-react';
import './replay-watch.css';
import {cache} from 'react';
export const revalidate=120;
const getEpisode=cache(getEpisodeByShortCode);
type Props={params:Promise<{code:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const episode=await getEpisode((await params).code);
 if(!episode)return {title:'Replay introuvable',robots:{index:false,follow:false}};
 const base=await getSiteUrl();const url=base+replayPath(episode);
 const seo=videoSeo(episode,base);
 return {title:episode.title+' — Replay TV+ Afrique',description:episode.description||episode.title,alternates:{canonical:url},robots:{index:!!seo,follow:true,googleBot:{index:!!seo,follow:true,'max-image-preview':'large'}},openGraph:{type:'website',title:episode.title,url,description:episode.description||episode.title,images:seo?[seo.thumbnail]:[]}};
}
function dateLabel(value:string){
 const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Libreville'}):'';
}
function EpisodeCard({episode,showName,cover}:{episode:PublicEpisode;showName?:string;cover?:string}){
 return <Link href={replayPath(episode)} prefetch={false} className="replay-watch-card">
   <div className="replay-watch-thumb">{episode.thumbnail||cover?<img src={episode.thumbnail||cover} alt="" loading="lazy" decoding="async"/>:<Film size={24} aria-hidden="true"/>}<span className="replay-watch-thumb-play"><Play size={15} fill="currentColor" aria-hidden="true"/></span>{episode.duration&&<span className="replay-watch-duration">{episode.duration}</span>}</div>
   <div className="replay-watch-card-info">{showName&&<span className="replay-watch-card-show">{showName}</span>}<strong>{episode.title}</strong>{dateLabel(episode.publishedAt)&&<time dateTime={episode.publishedAt}>{dateLabel(episode.publishedAt)}</time>}</div>
 </Link>;
}
export default async function ReplayPage({params}:Props){
 const episode=await getEpisode((await params).code);
 if(!episode)notFound();
 // Reuse public catalog caches; never fetch individual players or provider data for recommendations.
 const source = parseVideoUrl(episode.videoUrl);
 const [base,programs,similar,latest,youtubeViews]=await Promise.all([
  getSiteUrl(),getPrograms().catch(()=>null),
  episode.programId?getEpisodes(7,episode.programId).catch(()=>null):Promise.resolve(null),
  getEpisodes(12).catch(()=>null),
  source?.platform==='youtube'?getYoutubeReplayViewCount(episode.id,source.externalId):Promise.resolve(null),
 ]);
 const programIndex=new Map((programs?.data??[]).map(p=>[p.id,p]));
 const program=episode.programId?programIndex.get(episode.programId):undefined;
 const same=(similar?.data??[]).filter(e=>e.id!==episode.id&&!!e.videoUrl).slice(0,6);
 const sameIds=new Set(same.map(e=>e.id));
 const other=(latest?.data??[]).filter(e=>e.id!==episode.id&&!sameIds.has(e.id)&&!!e.videoUrl).slice(0,6);
 const sidebar=same.length?same:other;
 const showHref=program?.slug?'/replays?emission='+encodeURIComponent(program.slug):'/replays';
 const seo=videoSeo(episode,base);
 const schema=seo?{'@context':'https://schema.org','@type':'VideoObject',name:seo.title,description:seo.description,thumbnailUrl:[seo.thumbnail],uploadDate:seo.uploadDate,embedUrl:seo.embedUrl,url:seo.url}:null;
 const date=dateLabel(episode.publishedAt);
 const description=episode.description.trim();
 return <main className="replay-watch">
  {schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>}
  <div className="replay-watch-inner">
   <nav className="replay-watch-nav" aria-label="Navigation des replays"><Link href="/replays" prefetch={false}><ArrowLeft size={18}/> Tous les replays</Link><span><span className="replay-watch-brand-dot"/> TV+ AFRIQUE · À LA DEMANDE</span></nav>
   <ReplayWatchLayout sidebar={<aside className="replay-watch-queue" aria-labelledby="replay-queue-title"><div className="replay-watch-section-head"><div><span className="replay-watch-eyebrow">CONTINUER À REGARDER</span><h2 id="replay-queue-title">{same.length?'De la même émission':'Les derniers replays'}</h2></div></div>
    {sidebar.length?<div className="replay-watch-queue-list">{sidebar.map(e=><EpisodeCard key={e.id} episode={e} showName={programIndex.get(e.programId??'')?.name} cover={programIndex.get(e.programId??'')?.image}/>)}</div>:<p className="replay-watch-muted">Aucun autre épisode disponible actuellement.</p>}
    <Link className="replay-watch-all" href={same.length?showHref:'/replays'} prefetch={false}>Voir tous les épisodes <ArrowRight size={16}/></Link>
   </aside>}>
    <div className="replay-watch-player">
     <ReplayEmbed title={episode.title} url={episode.videoUrl} thumbnail={episode.thumbnail} immersive/>
    </div>
    <section className="replay-watch-details" aria-labelledby="replay-title">
      <div className="replay-watch-episode-label"><span className="replay-watch-pill">REPLAY</span>{program&&<Link href={showHref} prefetch={false}>{program.name}</Link>}</div>
      <h1 id="replay-title">{episode.title}</h1>
      <div className="replay-watch-meta">{date&&<span><CalendarDays size={16}/><time dateTime={episode.publishedAt}>{date}</time></span>}{episode.duration&&<span><Clock size={16}/>{episode.duration}</span>}</div>
      {source?.platform==='youtube'&&<div className="replay-watch-meta"><ReplayYoutubeViews snapshot={youtubeViews}/></div>}
      <ReplayLike episodeId={episode.id}/>
      <ReplayShare url={base+replayPath(episode)} title={episode.title}/>
      {description&&description.toLowerCase()!==episode.title.trim().toLowerCase()&&<div className="replay-watch-description"><h2>À propos de cet épisode</h2><p>{description}</p></div>}
      {program&&<Link href={showHref} prefetch={false} className="replay-watch-program">{program.image?<img src={program.image} alt="" loading="lazy"/>:<span className="replay-watch-program-fallback"><Film size={28}/></span>}<div><span className="replay-watch-eyebrow">VOTRE ÉMISSION</span><strong>{program.name}</strong><span>Retrouvez tous les épisodes</span></div><ArrowRight size={20}/></Link>}
    </section>
   </ReplayWatchLayout>
   {same.length>0&&other.length>0&&<section className="replay-watch-more" aria-labelledby="replay-more-title"><div className="replay-watch-section-head"><div><span className="replay-watch-eyebrow">DÉCOUVRIR</span><h2 id="replay-more-title">À regarder aussi</h2></div><Link href="/replays" prefetch={false}>Tous les replays <ArrowRight size={16}/></Link></div><div className="replay-watch-more-grid">{other.map(e=><EpisodeCard key={e.id} episode={e} showName={programIndex.get(e.programId??'')?.name} cover={programIndex.get(e.programId??'')?.image}/>)}</div></section>}
  </div>
 </main>;
}
