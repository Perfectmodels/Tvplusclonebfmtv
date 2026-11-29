import Link from 'next/link';
import LegacyCoverImage from '../LegacyCoverImage';
import type { Program } from '../../lib/extra';

export default function ProgramGrid({programs,horizontal=false}:{programs:Program[];horizontal?:boolean}) {
 const items=programs.filter(p=>Boolean(p.slug));
 if(!items.length)return <p className="empty-state">Les émissions sont momentanément indisponibles.</p>;
 return <div className={horizontal?'tvplus-program-grid is-horizontal':'tvplus-program-grid'} tabIndex={horizontal?0:undefined} role={horizontal?'region':undefined} aria-label={horizontal?'Émissions disponibles en replay — défilement horizontal':undefined}>
  {items.map(p=><Link key={p.id} href={'/emissions/'+encodeURIComponent(p.slug!)} prefetch={false} className="tvplus-program-card">
    <span className="tvplus-program-poster">{p.image&&p.image!=='/logo.png'?<LegacyCoverImage src={p.image} alt={p.name} loading="lazy" decoding="async"/>:<span className="tvplus-program-placeholder"><img src="/logo.png" alt="" loading="lazy"/><strong>{p.name}</strong><small>TV+ AFRIQUE</small></span>}</span>
    <span className="tvplus-program-details"><strong>{p.name}</strong>{p.host&&<small>{p.host}</small>}{p.slot&&<small>{p.slot}</small>}<span className="tvplus-program-cta">Voir les épisodes</span></span>
  </Link>)}
 </div>;
}
