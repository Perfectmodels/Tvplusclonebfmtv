import Breadcrumb from '../../../components/Breadcrumb';
import { AvCard, AvPageHeader, AvPagination } from '../../../components/AvCatalog';
import { listCatalog } from '../../../lib/media/catalog';

export const revalidate=120;
export const metadata={title:'Reportages — TV+ Afrique',alternates:{canonical:'/videos/reportages'}};
export default async function Reportages({searchParams}:{searchParams:Promise<{page?:string}>}){
 const page=Math.max(1,Math.min(10000,Math.floor(Number((await searchParams).page)||1))),size=12;
 const data=await listCatalog('reportage',size,page);
 return <main className="shell listing-page av-public"><Breadcrumb items={[{label:'Accueil',href:'/'},{label:'Vidéos',href:'/videos'},{label:'Reportages'}]}/><AvPageHeader current="/videos/reportages" title="Reportages TV+" description="Les reportages, interviews et décryptages de la rédaction."/>
 {!data.available?<p role="alert">Les reportages sont momentanément indisponibles.</p>:data.items.length?<section className="av-section" aria-label="Reportages publiés"><div className="av-grid av-report-grid">{data.items.map(item=><AvCard key={item.id} item={item}/>)}</div></section>:<p className="empty-state">Aucun reportage publié sur cette page.</p>}
 <AvPagination path="/videos/reportages" page={page} total={data.total} size={size}/></main>;
}
