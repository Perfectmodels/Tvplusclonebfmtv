import Link from 'next/link';
import LegacyCoverImage from '../LegacyCoverImage';
import type { Program } from '../../lib/extra';

export default function ProgramGrid({programs}:{programs:Program[]}) {
 const items=programs.filter(p=>Boolean(p.slug));
 if(!items.length)return <p className="empty-state">Les émissions sont momentanément indisponibles.</p>;
 return <div className="tvplus-program-grid">
  {items.map(p=><Link key={p.id} href={'/emissions/'+encodeURIComponent(p.slug!)} prefetch={false} className="tvplus-program-card">
    <span className="tvplus-program-poster"><LegacyCoverImage src={p.image} backup={p.image==='/logo.png'?undefined:'/logo.png'} alt={p.name} loading="lazy" decoding="async"/></span>
    <span className="tvplus-program-details"><strong>{p.name}</strong>{p.host&&<small>{p.host}</small>}{p.slot&&<small>{p.slot}</small>}<span className="tvplus-program-cta">Voir les épisodes</span></span>
  </Link>)}
 </div>;
}
