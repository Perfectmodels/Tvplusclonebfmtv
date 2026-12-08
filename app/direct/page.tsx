import Link from 'next/link';
import {redirect} from 'next/navigation';
// Temporary pause; re-enable once the public signal is reliable.
const PUBLIC_LIVE_ENABLED=false;
import {Radio,ArrowRight} from 'lucide-react';
import {readExternalLive} from '../../lib/video/external-live';
import ExternalLivePlayer from '../../components/video/ExternalLivePlayer';
import './direct.css';
export const revalidate=120;
export const metadata={title:'Le direct — TV+ Afrique',description:'Regardez le direct public de TV+ Afrique et retrouvez nos émissions en replay.',alternates:{canonical:'/direct'}};
export default async function DirectPage(){
 if(!PUBLIC_LIVE_ENABLED)redirect('/replays');
 const source=await readExternalLive().catch(()=>null);
 return <main className="external-live-page"><div className="external-live-inner"><div className="external-live-heading"><span><Radio size={17}/> TV+ AFRIQUE · DIFFUSION</span><h1>{source?.title||'Regardez TV+ Afrique en direct'}</h1><p>{source?.description||'Retrouvez les éditions d’information et les grands rendez-vous de TV+ Afrique.'}</p></div>
 <ExternalLivePlayer source={source}/>
 <div className="external-live-footer"><p>Le signal est distribué par notre hébergeur vidéo externe. Le lecteur indique l’état réel de la diffusion.</p><Link href="/replays" prefetch={false}>Toutes les émissions en replay <ArrowRight size={16}/></Link><Link href="/programme-tv" prefetch={false}>Grille des programmes <ArrowRight size={16}/></Link></div>
 </div></main>;
}
