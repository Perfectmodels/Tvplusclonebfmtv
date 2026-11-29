import Breadcrumb from '../../components/Breadcrumb';
import ProgramGrid from '../../components/video/ProgramGrid';
import ScheduleBoard from '../../components/ScheduleBoard';
import { getPrograms, getTvSchedule } from '../../lib/db/repository';

export const dynamic = 'force-dynamic';

export default async function ProgrammeTvPage() {
  const [{ data: schedule }, { data: programs }] = await Promise.all([
    getTvSchedule().catch(()=>({data:[]})),
    getPrograms().catch(()=>({data:[]})),
  ]);

  return (
    <main className="shell listing-page">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Grille des programmes' }]} />
      <h1 className="page-title">Grille des programmes</h1>
      <p className="page-intro"><strong>Du 16 novembre 2026 au 1er août 2027</strong> · Heure de Libreville</p>
      <p className="page-intro">
        Consultez les horaires de diffusion des émissions TV+ Afrique.
        La programmation est indicative et peut évoluer.
      </p>
      <ScheduleBoard items={schedule} programs={programs} />
      <div className="section-head has-rule"><h2>Les émissions de la semaine</h2></div>
      <ProgramGrid programs={programs} />
    </main>
  );
}
