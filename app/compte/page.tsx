import Link from 'next/link';
import Breadcrumb from '../../components/Breadcrumb';
import ProfileNameForm from '../../components/auth/ProfileNameForm';
import LogoutButton from '../../components/auth/LogoutButton';
import { getProfile, requireUser } from '../../lib/auth/server';

export const dynamic = 'force-dynamic';

export default async function ComptePage() {
  await requireUser();
  const profile = await getProfile();

  return (
    <main className="shell listing-page">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Mon compte' }]} />
      <h1 className="page-title">Mon compte</h1>
      <p className="page-intro">Gérez vos informations personnelles et vos préférences TV Plus.</p>

      <div className="account-card">
        <div className="account-head">
          <span className="account-avatar" aria-hidden="true">{(profile?.full_name || profile?.email || 'U').slice(0, 1).toUpperCase()}</span>
          <div>
            <h2>{profile?.full_name || 'Utilisateur TV Plus'}</h2>
            <span className="account-role">{({'super_admin':'Super administrateur',admin:'Administrateur',editor_in_chief:'Rédacteur en chef',journalist:'Journaliste',video_editor:'Éditeur vidéo',community_manager:'Community manager',reader:'Lecteur'} as Record<string,string>)[profile?.role??'reader']??'Utilisateur'}</span>
          </div>
        </div>
        <dl className="account-details">
          <div><dt>Adresse e-mail</dt><dd>{profile?.email}</dd></div>
          <div><dt>Membre depuis</dt><dd>{profile?.created_at ? new Date(profile.created_at).toLocaleDateString('fr-FR') : '—'}</dd></div>
          <div><dt>Identifiant</dt><dd className="account-id">{profile?.id}</dd></div>
        </dl>
        <ProfileNameForm fullName={profile?.full_name??''}/>
        <div className="account-actions">
          <Link href="/direct" className="not-found-secondary">Accéder au direct</Link>
          <Link href="/direct/paiement" className="not-found-secondary">Mes paiements et accès au direct</Link>
          <Link href="/newsletters" className="not-found-secondary">Suivre TV+ Afrique sur WhatsApp</Link>
          <LogoutButton />
        </div>
      </div>
    </main>
  );
}
