'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import PaginatedList from './PaginatedList';
import CreateProfile from './CreateProfile';
import {Search,RefreshCw,UsersRound,UserRound,Shield,Check,UserCog} from 'lucide-react';

type Account = { id: string; full_name: string | null; email: string; role: string; is_active: boolean; article_count?: number; confirmed?:boolean; pending_role?:string|null; last_sign_in_at?:string|null; collective?:boolean };
type Role = { key: string; label: string };

export default function UserManagement({ actorId }: { actorId: string }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [directoryError,setDirectoryError]=useState(false);
  const [pendingRoles,setPendingRoles]=useState<Record<string,string>>({});

  const load = useCallback(async () => {
    const read = async (url: string, label: string) => {
      const response = await fetch(url, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? label);
      return body.data.items;
    };
    const [accountsResult, rolesResult] = await Promise.allSettled([
      read('/api/admin-v2/users', 'Utilisateurs indisponibles.'),
      read('/api/admin-v2/users?roles=1', 'Rôles indisponibles.'),
    ]);
    setDirectoryError(accountsResult.status==='rejected');
    if (accountsResult.status === 'fulfilled') setAccounts(accountsResult.value);
    if (rolesResult.status === 'fulfilled') setRoles(rolesResult.value);
    const failures = [accountsResult, rolesResult].flatMap(result =>
      result.status === 'rejected' ? [result.reason instanceof Error ? result.reason.message : 'Chargement impossible.'] : []);
    setMessage(failures.join(' '));
  }, []);

  useEffect(() => {
    load().catch((error: Error) => setMessage(error.message)).finally(() => setLoading(false));
  }, [load]);

  async function update(account: Account, change: { role?: string; is_active?: boolean }) {
    setBusy(account.id);
    setMessage('');
    try {
      const response = await fetch('/api/admin-v2/users/' + account.id, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? 'Modification impossible.');
      setAccounts((current) => current.map((item) => item.id === account.id ? { ...item, ...change } : item));
      setPendingRoles(current=>{const next={...current};delete next[account.id];return next;});
      setMessage('Compte mis à jour.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Modification impossible.');
    } finally {
      setBusy('');
    }
  }

  const filtered = accounts.filter((account) =>
    [account.full_name, account.email].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase())));

  return <section className="v2-access-workspace">
    <div className="v2-access-intro"><div><p className="v2-access-kicker">ÉQUIPE & ACCÈS</p><h2>Comptes utilisateurs</h2><p>Gérez les identités, les rôles et les accès à la plateforme.</p></div><CreateProfile onCreated={load} roles={roles.filter(role=>role.key!=='super_admin')}/></div>
    <div className="v2-access-people-summary"><div><UsersRound size={21}/><span><small>Comptes enregistrés</small><strong>{accounts.length}</strong></span></div><div><Check size={21}/><span><small>Comptes actifs</small><strong>{accounts.filter(a=>a.is_active).length}</strong></span></div><div><Shield size={21}/><span><small>Rôles attribuables</small><strong>{roles.length}</strong></span></div></div>
    <section className="v2-access-detail">
      <header className="v2-access-detail-head"><span className="v2-access-feature-icon"><UsersRound size={26}/></span><div><h3>Annuaire de l’équipe</h3><p>{filtered.length} compte{filtered.length!==1?'s':''} correspondant à votre recherche.</p></div><button className="v2-access-secondary" type="button" disabled={loading||!!busy} onClick={()=>{setLoading(true);void load().finally(()=>setLoading(false));}}><RefreshCw size={16}/>Actualiser</button></header>
      <div className="v2-access-people-body">
      <label className="v2-access-search"><Search size={18}/><input aria-label="Rechercher un utilisateur" placeholder="Rechercher par nom ou adresse e-mail" type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
      {message&&<p className="v2-access-feedback" role="status">{message}</p>}
      {loading?<p role="status">Chargement des comptes…</p>:directoryError?<p role="alert">Annuaire indisponible. Utilisez Actualiser.</p>:filtered.length===0?<p>Aucun utilisateur trouvé.</p>:
      <PaginatedList key={query} items={filtered}>{visible=><div className="v2-access-people-list">{visible.map(account=>{
        const protectedAccount=!!account.collective||account.id===actorId||account.role==='super_admin';
        const currentRole=account.pending_role||account.role;
        const roleLabel=roles.find(r=>r.key===currentRole)?.label??({super_admin:'Super administrateur',admin:'Administrateur'} as Record<string,string>)[currentRole]??currentRole;
        const chosen=pendingRoles[account.id]??currentRole;
        const canChange=!protectedAccount&&!account.pending_role&&!busy;
        return <article key={account.id} className="v2-access-person">
          <div className="v2-access-person-identity"><span className="v2-access-person-avatar"><UserRound size={22}/></span><div><strong>{account.full_name||account.email||'Compte éditorial'}</strong><small>{account.email||'Identité éditoriale'}</small><span className={'v2-access-person-state'+(account.is_active?' is-active':'')}>{account.is_active?'Actif':'Inactif'}{account.collective?' · Sans connexion':account.pending_role?' · Activation en attente':account.confirmed?' · E-mail confirmé':''}</span></div></div>
          <div className="v2-access-person-role"><label><span>Rôle attribué</span><select value={chosen} disabled={!canChange} onChange={event=>setPendingRoles(p=>({...p,[account.id]:event.target.value}))}>{!roles.some(r=>r.key===currentRole)&&<option value={currentRole}>{roleLabel}</option>}{roles.map(r=><option value={r.key} key={r.key}>{r.label}</option>)}</select></label>{chosen!==currentRole&&<div className="v2-access-person-actions"><button className="v2-access-secondary" type="button" disabled={!!busy} onClick={()=>setPendingRoles(p=>({...p,[account.id]:currentRole}))}>Annuler</button><button className="v2-access-primary" type="button" disabled={!canChange} onClick={()=>void update(account,{role:chosen})}>Appliquer</button></div>}</div>
          <div className="v2-access-person-actions"><Link className="v2-access-secondary" href={'/admin-v2/articles/redacteurs/'+account.id}><UserCog size={16}/> Profil</Link><button className="v2-access-secondary" type="button" disabled={protectedAccount||!!busy} onClick={()=>void update(account,{is_active:!account.is_active})}>{busy===account.id?'En cours…':account.is_active?'Désactiver':'Activer'}</button></div>
        </article>})}</div>}</PaginatedList>}
      </div>
    </section>
  </section>;
}
