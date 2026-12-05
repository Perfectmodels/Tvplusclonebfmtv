import Link from 'next/link';
import Breadcrumb from '../../components/Breadcrumb';
import { getEpisodes, getTvSchedule } from '../../lib/db/repository';
import { getTvplusV2PublicClient } from '../../lib/db/v2-public';
import LiveRefresh from './LiveRefresh';
import './direct.css';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Direct gratuit — TV+ Afrique',
  description: 'Regardez TV+ Afrique Live gratuitement depuis le site.',
  alternates: { canonical: '/direct' },
};

const channel = 'UC3vC6Or1bs1lrgyKBpzbQbQ';
const localDate = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Africa/Libreville', dateStyle: 'long', timeStyle: 'short',
});

async function currentBroadcast() {
  const { data, error } = await getTvplusV2PublicClient().from('youtube_live_now')
    .select('video_id,title,checked_at,upcoming_title,upcoming_at').eq('channel_id', channel).maybeSingle();
  if (error || !data || Date.now() - Date.parse(data.checked_at) > 45 * 60_000) return null;
  return data;
}

export default async function DirectPage() {
  const [signal, schedule, episodes] = await Promise.all([
    currentBroadcast().catch(() => null),
    getTvSchedule().catch(() => ({ data: [] })),
    getEpisodes(1).catch(() => ({ data: [] })),
  ]);
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Libreville', weekday: 'short' }).format(new Date());
  const today = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(weekday) + 1;
  const slots = schedule.data.filter(s => s.weekday == null || s.weekday === today || (today === 7 && s.weekday === 0));
  const videoId = signal?.video_id && /^[\w-]{11}$/.test(signal.video_id) ? signal.video_id : null;
  const upcoming = signal?.upcoming_at && Date.parse(signal.upcoming_at) > Date.now();
  const latest = episodes.data[0];

  return <main className="shell direct-page">
    <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Direct' }]} />
    <header className="direct-hero"><div>
      <p className="direct-kicker">TV+ AFRIQUE LIVE · YOUTUBE</p>
      <h1 className="page-title">Le direct gratuit</h1>
      <p>Regardez la chaîne ici, sans compte ni paiement.</p>
    </div></header>
    <LiveRefresh />
    <div className="direct-watch-layout">
      <section className="direct-stage-panel" aria-label="Direct YouTube">
        {videoId ? <>
          <h2>{signal?.title || 'TV+ Afrique en direct'}</h2>
          <iframe title={signal?.title || 'TV+ Afrique en direct'}
            src={'https://www.youtube-nocookie.com/embed/' + videoId}
            style={{ width: '100%', aspectRatio: '16 / 9', border: 0 }}
            allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" />
        </> : <>
          <h2>{signal ? 'La chaîne est hors antenne' : 'État du direct momentanément indisponible'}</h2>
          {upcoming && <p>Prochain direct · {signal?.upcoming_title} · {localDate.format(new Date(signal!.upcoming_at))} (Libreville)</p>}
          {latest && <p>Dernier replay · <Link href={'/replays/' + latest.id}>{latest.title}</Link></p>}
          <Link href="/replays">Tous les replays</Link>
        </>}
      </section>
      <aside className="direct-agenda">
        <div className="direct-agenda-head"><h2>Programme du jour</h2><span>Heure de Libreville</span></div>
        {slots.length > 0 && <ol>{slots.slice(0,8).map((s,i) => <li key={s.time + s.title + i}><time>{s.time}</time><span>{s.title}</span></li>)}</ol>}
        <Link href="/programme-tv">Grille des programmes</Link>
        <Link href="/direct/premium">Découvrir l’offre Premium</Link>
      </aside>
    </div>
  </main>;
}
