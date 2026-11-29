import {AvPageHeader} from '../../components/AvCatalog';
import { redirect } from 'next/navigation';
import Breadcrumb from '../../components/Breadcrumb';
import ProgramGrid from '../../components/video/ProgramGrid';
import { getPrograms } from '../../lib/db/repository';

export const dynamic = 'force-dynamic';
export const metadata = {title:'Émissions et replays — TV+ Afrique',alternates:{canonical:'/replays'}};

export default async function ReplaysPage({searchParams}:{searchParams:Promise<{emission?:string|string[];page?:string|string[]}>}) {
 const {emission,page}=await searchParams;
 if(typeof emission==='string'&&/^[a-z0-9-]+$/.test(emission)){
   const suffix=typeof page==='string'&&/^[1-9]\d{0,7}$/.test(page)?'?page='+page:'';
   redirect('/emissions/'+encodeURIComponent(emission)+suffix);
 }
 const {data:programs}=await getPrograms().catch(()=>({data:[]}));
 return <main className="shell listing-page av-public">
  <Breadcrumb items={[{label:'Accueil',href:'/'},{label:'Émissions et replays'}]}/>
  <AvPageHeader current="/replays" title="Les émissions TV+ Afrique" description="Choisissez votre émission pour retrouver tous ses épisodes en replay."/>
  <ProgramGrid programs={programs}/>
 </main>;
}
