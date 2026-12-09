'use client';

import Link from 'next/link';
import PaginatedList from '../../../../../components/admin/PaginatedList';
import { useCallback, useEffect, useState } from 'react';

type Profile = {
  id: string; email: string; full_name: string | null; first_name: string | null;
  last_name: string | null; photo_url: string | null; birth_date: string | null;
  phone: string | null; city: string | null; bio: string | null;
  role: string; is_active: boolean; is_temporary: boolean; permissions: string[];
};
type Article = { id: string; title: string; status: string; country_code: string; category: string | null; published_at: string | null };
type Workspace = { profile: Profile; articles: Article[]; counts: Record<string, number>; total: number; productivity?:{day_count:number;week_count:number;month_count:number;historical:number}|null; authorIds?: string[] };

export default function RedacteurWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  const [data, setData] = useState<Workspace | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editable, setEditable] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/admin-v2/me', { cache: 'no-store' }).then((response) => response.json())
      .then(({ data }) => setEditable(data?.id !== profile?.id && !!data?.permissions?.includes('users.manage')))
      .catch(() => setEditable(false));
  }, [profile?.id]);
  useEffect(() => { params.then((p) => setId(p.id)); }, [params]);
  const load = useCallback(async () => {
    const response = await fetch(`/api/admin-v2/users/${id}/workspace`, { cache: 'no-store' });
    const body = await response.json();
    if (!body.success) throw new Error(body?.error?.message ?? 'Espace indisponible');
    setData(body.data); setProfile(body.data.profile);
  }, [id]);
  useEffect(() => { if (id) load().catch((error) => setMessage(error.message)); }, [id, load]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setMessage('');
    if (!profile) return;
    const response = await fetch(`/api/admin-v2/users/${profile.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: profile.full_name, avatar_url: profile.photo_url || null,
        role: profile.role,
      }),
    });
    const body = await response.json();
    setMessage(response.ok ? 'Profil mis à jour.' : (body?.error?.message ?? 'Échec'));
    if (response.ok) await load();
  };

  const field = (key: keyof Profile, label: string, type = 'text') => (
    <label key={key}><span>{label}</span>
      <input type={type} value={(profile?.[key] as string | null) ?? ''}
        onChange={(e) => setProfile((p) => p ? { ...p, [key]: e.target.value } : p)}/>
    </label>
  );

  return <div className="v2-newsroom-page">
    <header className="v2-newsroom-page-header">
      <div><p className="v2-newsroom-eyebrow">ESPACE RÉDACTEUR</p>
        <h1>{profile?.full_name || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || 'Profil'}</h1>
        <p>{data?data.total:'—'} articles créés hors import · {data?data.counts.published:'—'} publiés</p></div>
      <Link href="/admin-v2/articles?vue=redacteurs" className="v2-newsroom-secondary">Retour</Link>
    </header>
    {message && <p className="form-info" role="status">{message}</p>}

    {profile && <section className="nr-personal"><div className="nr-personal-heading"><div><p className="nr-kicker">ACTIVITÉ INDIVIDUELLE</p><h2>Productivité du rédacteur</h2><p>Créations sur le nouveau site · heure de Libreville.</p></div></div><div className="nr-metrics">{[{label:'Aujourd’hui',value:data?.productivity?.day_count},{label:'Cette semaine',value:data?.productivity?.week_count},{label:'Ce mois',value:data?.productivity?.month_count},{label:'Archives signées',value:data?.productivity?.historical}].map(m=><div className="nr-metric" key={m.label}><span>{m.label}</span><strong>{m.value==null?'—':Number(m.value).toLocaleString('fr-FR')}</strong></div>)}</div></section>}
    {profile && <details className="v2-dashboard-panel v2-section-details" aria-labelledby="acces-title"><summary>Permissions et accès du rédacteur</summary>
      <header><div><h2 id="acces-title">Accès du rédacteur</h2>
        <p>Rôle : {profile.role==='writer'?'Rédacteur':profile.role} — {(profile.permissions ?? []).length} permission(s).</p></div></header>
      <ul className="v2-permission-list">{(profile.permissions ?? []).map((permission) =>
        <li key={permission}><code>{permission}</code></li>)}
        {!(profile.permissions ?? []).length && <li>Aucune permission particulière.</li>}
      </ul>
    </details>}

    {profile && editable && <details className="v2-dashboard-panel v2-section-details">
      <summary>Modifier le profil</summary>
      <form onSubmit={save} className="v2-profile-form">
        {field('full_name', 'Nom complet')}<label><span>E-mail</span><input value={profile.email} readOnly /></label>
        {field('photo_url', 'Photo (URL)', 'url')}
        <label><span>Rôle</span>
          <select value={profile.role} onChange={(e) => setProfile({ ...profile, role: e.target.value })}>
            {Array.from(new Set([profile.role, 'writer', 'journalist', 'editor_in_chief', 'admin', 'reader'])).map((role) => <option key={role} value={role}>{role==='writer'?'Rédacteur':role}</option>)}
          </select>
        </label>
        <button type="submit">Enregistrer</button>
      </form>
    </details>}

    <section className="v2-dashboard-panel" aria-labelledby="articles-title">
      <header><div><h2 id="articles-title">Derniers articles créés sur le nouveau site</h2>{(data?.authorIds ?? [id]).map((authorId, index, authors) => <p key={authorId}><Link href={`/admin-v2/articles?auteur=${authorId}`}>{authors.length === 1 ? 'Voir la liste complète' : `Historique des articles · profil ${index + 1}`}</Link></p>)}</div></header>
      <PaginatedList items={data?.articles ?? []}>{(visible) => <table className="v2-table">
        <thead><tr><th>Titre</th><th>Rubrique</th><th>Pays</th><th>Statut</th><th>Publication</th></tr></thead>
        <tbody>{visible.map((article) => <tr key={article.id}>
          <td data-label="Titre"><Link href={'/admin-v2/articles/'+article.id+'/edit'}>{article.title}</Link></td><td data-label="Rubrique">{article.category ?? '—'}</td><td data-label="Pays">{article.country_code}</td>
          <td data-label="Statut">{article.status}</td><td data-label="Publication">{article.published_at ?? '—'}</td>
        </tr>)}</tbody>
      </table>}</PaginatedList>
    </section>
  </div>;
}
