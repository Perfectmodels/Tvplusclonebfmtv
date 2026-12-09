'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, RotateCw, Sparkles, ArrowLeft, FileText, Search, Clock, CheckCircle2 } from 'lucide-react';
import { watchDraftKey, wordCount, type WatchDraft, type WatchItem, type WatchRegion } from '../../lib/editorial/veille-types';

type AnalyzedItem = WatchItem & {
  analysis: { desk: string; brief: boolean; angles: { label: string; question: string; prompt: string }[] };
};
type Snapshot = { items: AnalyzedItem[]; total: number; pageSize: number; canRemix: boolean; groqReady: boolean; desks:string[];sources:string[];today:number;regionTotal:number;rich:number };
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Libreville' });

export default function EditorialWatch({ actorId }: { actorId: string }) {
  const router = useRouter();
  const [region, setRegion] = useState<WatchRegion>('gabon');
  const [page, setPage] = useState(1);
  const [days,setDays]=useState('3'),[desk,setDesk]=useState(''),[source,setSource]=useState('');
  const [reviewed,setReviewed]=useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<AnalyzedItem | null>(null);
  const [angle, setAngle] = useState('');
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<WatchDraft | null>(null);
  const [generating, setGenerating] = useState(false);
  const [remixError, setRemixError] = useState('');
  const generation = useRef<AbortController | null>(null);

  useEffect(() => () => generation.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ region, page: String(page), q: query,days,desk,source });
    fetch('/api/admin-v2/veille?' + params, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message ?? 'Veille indisponible.');
        if (!controller.signal.aborted) setSnapshot(result.data);
      })
      .catch((reason: Error) => { if (!controller.signal.aborted) { setSnapshot(null); setError(reason.message); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [region, page, query, revision,days,desk,source]);

  function select(item: AnalyzedItem | null) {
    generation.current?.abort();
    setGenerating(false);
    setSelected(item);
    setAngle((item?.analysis.angles[0]?.prompt ?? '').slice(0,280));
    setNotes('');
    setDraft(null);setReviewed(false);
    setRemixError('');
  }

  async function remix(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || generating) return;
    const controller = new AbortController();
    generation.current = controller;
    setGenerating(true);setDraft(null);setReviewed(false);
    setRemixError('');
    try {
      const response = await fetch('/api/admin-v2/veille/remix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selected.id, region: selected.region, angle, notes }),
        signal: controller.signal,
      });
      const result = await response.json().catch(()=>null);
      if (!response.ok || !result?.data) throw new Error((typeof result?.error==='string'?result.error:result?.error?.message) ?? (response.status===504?'Le serveur a interrompu la génération. Réessayez.':response.status===429?'Quota temporaire atteint. Réessayez dans un instant.':'Le remix a échoué. Réessayez.'));
      if (!controller.signal.aborted) setDraft(result.data);
    } catch (reason) {
      if (!controller.signal.aborted) setRemixError(reason instanceof Error ? reason.message : 'Le remix a échoué.');
    } finally {
      if (!controller.signal.aborted) setGenerating(false);
    }
  }

  function openEditor() {
    if (!draft||!reviewed) return;
    try {
      sessionStorage.setItem(watchDraftKey + ':' + actorId, JSON.stringify(draft));
      router.push('/admin-v2/articles/new?veille=1');
    } catch {
      setRemixError('Le navigateur n’a pas pu transmettre le texte à l’éditeur.');
    }
  }

  const pages = Math.max(1, Math.ceil((snapshot?.total ?? 0) / (snapshot?.pageSize ?? 8)));

  return <div className="v2-newsroom-page">
    <header className="v2-newsroom-page-header"><div>
      <h1>Veille éditoriale</h1>
      <p>Priorité Gabon · Afrique. Collecte RSS partagée, sources à relire et préparation éditoriale assistée par Groq.</p>
    </div></header>
    <div className="v2-section-nav" role="group" aria-label="Zone de veille">
      {(['gabon', 'afrique'] as const).map((zone) => <button key={zone} type="button" aria-pressed={region === zone}
        className={'admin-btn ' + (region === zone ? 'admin-btn-primary' : 'admin-btn-ghost')}
        onClick={() => { setRegion(zone); setPage(1); setDesk('');setSource('');select(null); }}>{zone === 'gabon' ? 'Gabon' : 'Afrique'}</button>)}
    </div>
    {selected ? <section className="v2-dashboard-panel v2-watch-panel watch-workspace">
      <button type="button" className="admin-btn admin-btn-ghost" onClick={() => select(null)}><ArrowLeft size={16}/> Retour aux sujets</button>
      <h2>{selected.title}</h2>
      <p><a href={selected.href} target="_blank" rel="noopener noreferrer">Consulter la source · {selected.source}</a></p>
      <div className="watch-source-box"><strong>Éléments transmis par le flux RSS</strong><p>{selected.summary||'Aucun extrait disponible.'}</p><small>{selected.aggregator?'Agrégateur Google Actualités : ouvrez le média original et ajoutez des faits vérifiés.':selected.analysis.brief?'Extrait insuffisant : Groq pourra utiliser le corps de l’article si le média l’expose, sinon ajoutez vos notes.':'Extrait développé disponible, à vérifier avec le média original.'}</small></div>
      <h3>Angles à discuter</h3>
      <div className="v2-watch-angles">
        {selected.analysis.angles.map((idea) => <div key={idea.label}>
          <button type="button" className="admin-btn admin-btn-ghost" aria-pressed={angle === idea.prompt} disabled={generating}
            onClick={() => { setAngle(idea.prompt.slice(0,280)); setDraft(null); }}>{idea.label}</button>
          <p>{idea.question}</p>
        </div>)}
      </div>
      {snapshot?.canRemix && !snapshot.groqReady && <p className="v2-error" role="alert">Remix indisponible : la configuration Groq est absente du serveur.</p>}
      {snapshot?.canRemix && snapshot.groqReady && <form onSubmit={remix}>
        <label className="v2-field"><span>Angle retenu</span>
          <textarea required disabled={generating} value={angle} maxLength={280} onChange={(event) => { setAngle(event.target.value); setDraft(null); }} />
        </label>
        <label className="v2-field"><span>Faits vérifiés / contenu source complémentaire</span>
          <textarea disabled={generating} required={!!selected.aggregator} rows={7} placeholder="Ajoutez les faits vérifiés, avec attribution, dates et chiffres. Au moins 25 mots si la source ne fournit pas de corps exploitable." value={notes} maxLength={16000} onChange={(event) => {setNotes(event.target.value);setDraft(null);setReviewed(false);}} />
        </label>
        <button type="submit" className="admin-btn admin-btn-primary" disabled={generating || angle.trim().length < 8 || (!!selected.aggregator && wordCount(notes)<25)}>
          <Sparkles size={16} aria-hidden="true" />{generating ? 'Réécriture en cours…' : 'Rédiger une proposition avec Groq'}
        </button>
      </form>}
      {remixError && <p className="v2-error" role="alert">{remixError}</p>}
      {draft&&<article className="watch-draft"><div className="watch-draft-head"><FileText size={20}/><strong>Proposition TV+ · À relire</strong><small>{({article:'Corps de source récupéré',rss:'Extrait RSS développé',notes:'Notes du rédacteur',combined:'Source + notes'})[draft.evidence]}</small></div>
      <p className="watch-kicker">TITRE RÉSEAUX SOCIAUX</p><strong>{draft.socialTitle}</strong>
      <p className="watch-kicker">TITRE DE L’ARTICLE</p><h2>{draft.title}</h2>
      <p className="watch-kicker">CHAPEAU · {wordCount(draft.excerpt)} MOTS</p><p className="watch-excerpt">{draft.excerpt}</p>
      {draft.paragraphs.map((paragraph,index)=><div key={index}>{paragraph.heading&&<h3>{paragraph.heading}</h3>}<p>{paragraph.text}</p></div>)}
      <div className="watch-keywords">{draft.keywords.map(k=><span key={k}>{k}</span>)}</div>
      <p><a href={draft.href} target="_blank" rel="noopener noreferrer">Source : {draft.source} <ExternalLink size={13}/></a></p>
      <div className="watch-checks"><strong>Points à vérifier avant publication</strong>{draft.issues.length?<ul>{draft.issues.map((issue,i)=><li key={i}>{issue}</li>)}</ul>:<p>Aucun point signalé par Groq. La vérification humaine reste nécessaire.</p>}</div>
      <label className="watch-review"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> J’ai relu la proposition et identifié les points à vérifier.</label>
      <button type="button" className="admin-btn admin-btn-primary" disabled={!reviewed} onClick={openEditor}>Reprendre dans l’éditeur <ArrowLeft size={16} style={{transform:'rotate(180deg)'}}/></button>
      </article>}
    </section> : <>
      {snapshot&&<div className="watch-metrics"><div><small>Sujets sur 24 h</small><strong>{snapshot.today}</strong></div><div><small>Période sélectionnée</small><strong>{snapshot.regionTotal}</strong></div><div><small>Extraits développés</small><strong>{snapshot.rich}</strong></div></div>}
      <form className="v2-toolbar watch-filters" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search.trim()); }}>
        <input type="search" aria-label="Rechercher un sujet ou un média" placeholder="Sujet ou média…" maxLength={100}
          value={search} onChange={(event) => setSearch(event.target.value)} />
        <button className="admin-btn admin-btn-primary" type="submit"><Search size={15}/> Rechercher</button>
        <select aria-label="Période" value={days} onChange={e=>{setDays(e.target.value);setPage(1);setDesk('');setSource('');}}><option value="1">Dernières 24 h</option><option value="3">3 derniers jours</option><option value="7">7 derniers jours</option><option value="14">14 jours</option></select>
        <select aria-label="Rubrique" value={desk} onChange={e=>{setDesk(e.target.value);setPage(1);}}><option value="">Toutes les rubriques</option>{snapshot?.desks.map(x=><option key={x}>{x}</option>)}</select>
        <select aria-label="Média" value={source} onChange={e=>{setSource(e.target.value);setPage(1);}}><option value="">Tous les médias</option>{snapshot?.sources.map(x=><option key={x}>{x}</option>)}</select>
        <button className="admin-btn admin-btn-ghost" type="button" onClick={() => setRevision((value) => value + 1)}>
          <RotateCw size={16} aria-hidden="true" /> Actualiser la liste
        </button>
      </form>
      {snapshot?.canRemix && !snapshot.groqReady && <p className="v2-note">Remix IA indisponible. La clé Groq doit être configurée.</p>}
      {error && <p className="v2-error" role="alert">{error}</p>}
      {loading ? <p role="status">Collecte des flux…</p> : snapshot && <>
        <p role="status">{snapshot.total} sujet{snapshot.total !== 1 ? 's' : ''} disponible{snapshot.total !== 1 ? 's' : ''}.</p>
        <div className="watch-grid">
          {snapshot.items.map((item) => <article className="v2-dashboard-panel v2-watch-panel" key={item.id}>
            <p className="v2-lede">{item.source}{item.publishedAt && <> · <time dateTime={item.publishedAt}>{dateFormat.format(new Date(item.publishedAt))}</time></>}</p>
            <h2>{item.title}</h2>
            {item.summary && item.summary !== item.title && <p>{item.summary.length > 320 ? item.summary.slice(0, 317) + '…' : item.summary}</p>}
            <div className="watch-meta"><span>{item.analysis.desk}</span><small>{item.analysis.brief?'Source à compléter':'Extrait développé'}</small></div>
            <div className="v2-actions">
              <a href={item.href} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn-ghost">
                Lire la source <ExternalLink size={15} aria-hidden="true" />
              </a>
              <button className="admin-btn admin-btn-primary" type="button" onClick={() => select(item)}>
                <Sparkles size={16} aria-hidden="true" /> Préparer un article
              </button>
            </div>
          </article>)}
        </div>
        {!snapshot.items.length&&<p className="v2-note">Aucun sujet ne correspond aux filtres. Élargissez la période ou changez de média.</p>}
        {pages > 1 && <nav className="v2-local-pagination" aria-label="Pagination de la veille">
          <button className="admin-btn admin-btn-ghost" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</button>
          <span aria-live="polite">Page {page} / {pages}</span>
          <button className="admin-btn admin-btn-ghost" type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</button>
        </nav>}
      </>}
    </>}
  </div>;
}
