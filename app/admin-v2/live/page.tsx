'use client';
import {useNotifications,useResultNotifications} from '../../../components/notifications/NotificationProvider';

import PaginatedList from '../../../components/admin/PaginatedList';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
 ArrowUpRight, CheckCircle2, CircleAlert, ExternalLink, Link2, LoaderCircle,
 MonitorPlay, Radio, RefreshCw, ShieldCheck, Unplug, Users, Video,
} from 'lucide-react';
import LiveWatchPlayer from '../../../components/video/LiveWatchPlayer';
import LiveTargetsPanel from '../../../components/admin/LiveTargetsPanel';
import {offlineLiveSource} from '../../../lib/video/public-live-source';
import '../../../components/video/live-watch.css';
import { resolveLivePlayback,LIVE_PLAYER_PLATFORMS } from '../../../lib/video/live-platforms';

type Channel = { id: number; name: string; url: string };
type Account = {
 configured: boolean; connected: boolean; account?: string; warning?: string; channels: Channel[];
 embedPlayerUrl?: string; hasEmbedChannel?: boolean; youtubeLiveUrl?: string;
 liveEventTitle?: string; inProgressCount?: number;
};
type Settings = {
 title: string; description: string; standby_message: string;
 player_platform: string; playback_url: string; enabled: boolean;
 starts_at: string | null; ends_at: string | null;
};
type ApiResponse<T> = { data?: T; error?: { message?: string; details?: { fieldErrors?: Record<string,string[]> } } };

const api = '/api/admin-v2/restream';
// L'origine réelle du navigateur est utilisée pour l'affichage ; l'OAuth serveur doit autoriser cette origine.
const callbackPath = '/api/admin-v2/restream/callback';

export default function RegieDirect() {
 const {confirm:askConfirm}=useNotifications();
 const [callback,setCallback]=useState(callbackPath);
 const [account, setAccount] = useState<Account | null>(null);
 const [settings, setSettings] = useState<Settings | null>(null);
 const [playerCode, setPlayerCode] = useState('');
 const [platform,setPlatform]=useState('restream');
 const [host,setHost]=useState('tvplusclonebfmtv.vercel.app');
 const lock=useRef(false);
 const [playerEnabled, setPlayerEnabled] = useState(false);
 const [loading, setLoading] = useState(true);
 const [saving, setSaving] = useState(false);
 const [error, setError] = useState('');
 const [success, setSuccess] = useState('');
  useResultNotifications(success,error);

 const reload = useCallback(async () => {
  const results = await Promise.allSettled([
   fetch(api, { cache:'no-store' }).then(async response => {
    const body = await response.json() as ApiResponse<Account>;
    if (!response.ok || !body.data) throw new Error(body.error?.message || 'Connexion Restream indisponible.');
    return body.data;
   }),
   fetch('/api/admin-v2/live', { cache:'no-store' }).then(async response => {
    const body = await response.json() as ApiResponse<Settings>;
    if (!response.ok || !body.data) throw new Error(body.error?.message || 'Lecteur TV+ indisponible.');
    return body.data;
   }),
  ]);
  if (results[0].status === 'fulfilled') setAccount(results[0].value);
  if (results[1].status === 'fulfilled') {
   const data = results[1].value;
   setSettings(data);
   setPlayerCode(data.playback_url||'');
   setPlatform(data.player_platform||'restream');
   setPlayerEnabled(data.enabled);
  }
  const failures = results.filter(x=>x.status === 'rejected') as PromiseRejectedResult[];
  if (failures.length) throw new Error(failures.map(x => x.reason instanceof Error ? x.reason.message : 'Erreur réseau.').join(' '));
 }, []);

 useEffect(() => {
  setCallback(window.location.origin+callbackPath);setHost(window.location.hostname);
  const feedback = new URLSearchParams(window.location.search).get('restream');
  if (feedback === 'connected') setSuccess('Compte Restream connecté avec succès.');
  if (feedback === 'setup') setError('La connexion Restream doit être activée dans les paramètres serveur.');
  if (feedback === 'cancelled') setError('Connexion Restream annulée ou session expirée.');
  if (feedback === 'storage-error') setError('Impossible de sauvegarder la connexion Restream.');
  if (feedback === 'error') setError('La connexion Restream a échoué. Réessayez.');
  void reload().catch(e => setError(e instanceof Error ? e.message : 'Régie indisponible.'))
   .finally(() => setLoading(false));
 }, [reload]);

 const preview = resolveLivePlayback(platform,playerCode,host);
 const validPlayer = Boolean(preview.supported&&(preview.embedUrl||preview.hlsUrl));
 const previewSource={...offlineLiveSource,enabled:validPlayer,mode:preview.embedUrl?'iframe' as const:'hls' as const,hlsUrl:preview.hlsUrl,embedUrl:preview.embedUrl,externalUrl:preview.externalUrl,title:settings?.title||'Aperçu TV+ Afrique'};

 async function savePlayer(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); if (!settings||lock.current) return;
  lock.current=true;
  setSaving(true); setError(''); setSuccess('');
  try {
   if (playerEnabled && !validPlayer) throw new Error('Renseignez un lien public HTTPS ou un code iframe compatible.');
   const response = await fetch('/api/admin-v2/live', {
    method:'PATCH', headers:{ 'Content-Type':'application/json' },
    body:JSON.stringify({
     ...settings,player_platform:platform,playback_url:playerCode.trim(),enabled:playerEnabled,
    }),
   });
   const body = await response.json() as ApiResponse<Settings>;
   if (!response.ok || !body.data) {
    const field = Object.values(body.error?.details?.fieldErrors || {}).flat().find(Boolean);
    throw new Error(field || body.error?.message || 'Enregistrement impossible.');
   }
   setSettings(body.data);setPlayerCode(body.data.playback_url);setSuccess(playerEnabled?'Lecteur public enregistré.':'Lecteur désactivé.');
  } catch(e) { setError(e instanceof Error ? e.message : 'Erreur de réseau.'); }
  finally { lock.current=false;setSaving(false); }
 }

 async function activateLive(mode:'youtube'|'restream'='youtube') {
  if(lock.current)return;lock.current=true;
  setSaving(true);setError('');setSuccess('');
  try {
   const response=await fetch('/api/admin-v2/restream/activate',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({mode}),
   });
   const body=await response.json() as ApiResponse<{enabled:boolean}>;
   if(!response.ok)throw new Error(body.error?.message || 'Impossible d’activer le lecteur.');
   await reload();
   setSuccess('Le lecteur est maintenant publié sur TV+ Afrique. Le signal est produit dans Restream.');
  } catch(e) {setError(e instanceof Error?e.message:'Erreur de réseau.');}
  finally {lock.current=false;setSaving(false);}
 }

 async function disconnect() {
  if(lock.current)return;
  if (!await askConfirm('Déconnecter Restream de la régie TV+ Afrique ? Le flux public déjà enregistré ne sera pas modifié.')) return;
  if(lock.current)return;lock.current=true;setSaving(true); setError(''); setSuccess('');
  try {
   const response = await fetch(api, { method:'DELETE', headers:{ 'Content-Type':'application/json' } });
   const body = await response.json() as ApiResponse<{disconnected:boolean}>;
   if (!response.ok) throw new Error(body.error?.message || 'Déconnexion impossible.');
   await reload(); setSuccess('Compte Restream déconnecté.'); 
  } catch(e) { setError(e instanceof Error ? e.message : 'Erreur réseau.'); }
  finally {lock.current=false;setSaving(false); }
 }

 return <div className="v2-regie restream-simple">
  <header className="v2-head">
   <div>
    <p className="v2-newsroom-eyebrow">TV+ AFRIQUE · DIFFUSION</p>
    <h1 className="v2-title">Régie du direct</h1>
    <p className="v2-lede">Configurez le lecteur public et les sources de diffusion. Le visionnage est libre, sans compte.</p>
   </div>
   <Link href="/direct" className="admin-btn admin-btn-ghost" target="_blank">
    Voir le direct <ExternalLink size={16}/>
   </Link>
  </header>
  {error && <div className="v2-error" role="alert"><CircleAlert size={16}/> {error}</div>}
  {success && <div className="v2-success" role="status"><CheckCircle2 size={16}/> {success}</div>}

  <section className="v2-card restream-account-panel" aria-labelledby="restream-account-title">
   <div className="restream-account-head">
    <div className="restream-brand-icon"><Radio size={25}/></div>
    <div className="restream-account-heading">
     <h2 id="restream-account-title">Votre compte Restream</h2>
     <p>Une seule connexion sécurisée. Pas de serveur RTMP ni de clé à saisir dans cette interface.</p>
    </div>
    {account?.connected && <span className="restream-connected"><CheckCircle2 size={15}/> Connecté</span>}
   </div>
   {loading ? <div className="restream-center"><LoaderCircle className="restream-spin" size={24}/> Vérification du compte…</div>
    : account?.connected ? <>
      <div className="restream-profile">
       <span className="restream-profile-avatar"><Users size={21}/></span>
       <div><strong>{account.account || 'Compte Restream'}</strong><small>Compte autorisé à consulter les chaînes</small></div>
      </div>
      {account.warning && <p className="restream-help-warning"><CircleAlert size={15}/> {account.warning}</p>}
      <div className="restream-actions">
       <a href="https://restream.io/" target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn-primary">
        Ouvrir Restream <ExternalLink size={16}/>
       </a>
       <button type="button" className="admin-btn admin-btn-ghost" onClick={() => {setLoading(true);void reload().catch(e=>setError(e.message)).finally(()=>setLoading(false));}}>
        <RefreshCw size={15}/> Actualiser
       </button>
       <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void disconnect()} disabled={saving}>
        <Unplug size={15}/> Déconnecter
       </button>
      </div>
     </>
    : <>
      <div className="restream-connection-intro">
       <p>Autorisez TV+ Afrique à accéder à votre compte Restream. Vos identifiants ne sont jamais demandés ni enregistrés par notre site.</p>
       {account?.configured ?
        <a className="admin-btn admin-btn-primary restream-connect" href="/api/admin-v2/restream/connect">
         <Link2 size={18}/> Connecter mon compte Restream <ArrowUpRight size={16}/>
        </a>
       : <div className="restream-setup">
         <p><strong>Activation initiale requise.</strong> Créez une application Restream et configurez ses identifiants OAuth côté serveur pour activer le bouton de connexion.</p>
         <a href="https://developers.restream.io/apps" target="_blank" rel="noopener noreferrer">
          Créer une application Restream <ExternalLink size={14}/>
         </a>
         <p className="restream-setup-callback">Adresse de retour à enregistrer dans Restream : <code>{callback}</code></p>
         <p>Variables Vercel : <code>RESTREAM_CLIENT_ID</code>, <code>RESTREAM_CLIENT_SECRET</code>, <code>RESTREAM_REDIRECT_URI</code>.</p>
        </div>}
      </div>
     </>}
  </section>

  {account?.connected && <section className="v2-card restream-channels-panel" aria-labelledby="restream-channels-title">
   <div className="restream-section-heading">
    <div><h2 id="restream-channels-title">Chaînes connectées</h2><p>Synchronisées avec votre compte Restream.</p></div>
    <a href="https://restream.io/" target="_blank" rel="noopener noreferrer">Gérer sur Restream <ArrowUpRight size={14}/></a>
   </div>
   {account.channels.length ? <div className="restream-channel-grid">
    <PaginatedList items={account.channels} pageSize={6}>{(entries) => entries.map(ch => <div className="restream-channel" key={ch.id}>
     <span><Video size={20}/></span>
     <div><strong>{ch.name}</strong><small>Chaîne liée au compte Restream</small></div>
     {ch.url && <a href={ch.url} target="_blank" rel="noopener noreferrer" aria-label={'Ouvrir '+ch.name}><ExternalLink size={16}/></a>}
    </div>)}</PaginatedList>
   </div> : <p className="restream-empty">Aucune chaîne disponible. Ajoutez YouTube, Facebook ou une autre destination directement dans Restream.</p>}
  </section>}

  <section className="v2-card restream-site-panel" aria-labelledby="restream-site-title">
   <div className="restream-section-heading"><div><h2 id="restream-site-title">Lecteur public TV+ Afrique</h2><p>Choisissez la source de visionnage, testez le signal puis publiez le lecteur. La connexion Restream est facultative.</p></div><MonitorPlay size={22}/></div>
   <div className="restream-current-source"><strong>{settings?.enabled?'Lecteur publié':'Lecteur non publié'}</strong> · Le signal est transmis directement par le fournisseur vidéo. Ne collez jamais une clé de diffusion, un lien WHIP, RTMP ou SRT dans le champ public.</div>
   {account?.connected&&(account.youtubeLiveUrl||account.embedPlayerUrl)&&<div className="restream-auto-panel"><p>Lecteurs détectés dans Restream</p><div className="tv-live-regie-actions">{account.embedPlayerUrl&&<button type="button" className="admin-btn admin-btn-primary" disabled={saving} onClick={()=>void activateLive('restream')}>Publier Restream</button>}{account.youtubeLiveUrl&&<button type="button" className="admin-btn admin-btn-ghost" disabled={saving} onClick={()=>void activateLive('youtube')}>Publier YouTube Live</button>}</div></div>}
   {settings?<div className="tv-live-regie-grid">
    <form className="tv-live-regie-fields" onSubmit={savePlayer} aria-busy={saving}>
     <label className="v2-field"><span>Type de lecteur</span><select value={platform} onChange={e=>setPlatform(e.target.value)} disabled={saving}>{LIVE_PLAYER_PLATFORMS.filter(([value])=>value!=='tiktok').map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
     <label className="v2-field"><span>Adresse publique HTTPS ou code iframe</span><textarea rows={4} maxLength={3500} spellCheck={false} value={playerCode} onChange={e=>setPlayerCode(e.target.value)} disabled={saving} placeholder={platform==='hls'?'https://cdn-video.example/live/index.m3u8':'Collez le lien public ou le code iframe'}/><small>OBS et vMix envoient le signal à Restream ou à un serveur externe. Ici, renseignez son URL de lecture, jamais son adresse d’ingestion.</small></label>
     {playerCode&&<p className={validPlayer?'restream-valid':'restream-invalid'} role="status">{validPlayer?'Format reconnu : '+(preview.hlsUrl?'HLS / M3U8':'lecteur intégré'):'Format ou fournisseur non autorisé. Vérifiez le type de lecteur et le lien.'}</p>}
     <label className="v2-field"><span>Titre public</span><input required maxLength={120} value={settings.title} disabled={saving} onChange={e=>setSettings(old=>old?{...old,title:e.target.value}:old)}/></label>
     <label className="v2-field"><span>Description</span><textarea rows={3} maxLength={1200} value={settings.description} disabled={saving} onChange={e=>setSettings(old=>old?{...old,description:e.target.value}:old)}/></label>
     <label className="v2-field"><span>Message hors antenne</span><input maxLength={350} value={settings.standby_message} disabled={saving} onChange={e=>setSettings(old=>old?{...old,standby_message:e.target.value}:old)}/></label>
     <label className="v2-field"><span>Début programmé (heure de Libreville, facultatif)</span><input type="datetime-local" value={settings.starts_at?new Date(Date.parse(settings.starts_at)+3600000).toISOString().slice(0,16):''} disabled={saving} onChange={e=>setSettings(old=>old?{...old,starts_at:e.target.value?new Date(e.target.value+':00+01:00').toISOString():null}:old)}/></label>
     <label className="v2-field"><span>Fin programmée (heure de Libreville, facultatif)</span><input type="datetime-local" value={settings.ends_at?new Date(Date.parse(settings.ends_at)+3600000).toISOString().slice(0,16):''} disabled={saving} onChange={e=>setSettings(old=>old?{...old,ends_at:e.target.value?new Date(e.target.value+':00+01:00').toISOString():null}:old)}/></label>
     <label className="restream-toggle"><input type="checkbox" checked={playerEnabled} disabled={saving} onChange={e=>setPlayerEnabled(e.target.checked)}/><span><strong>Publier le lecteur sur le site</strong><small>La diffusion effective dépend du fournisseur. Désactivez pour retirer le signal public.</small></span></label>
     <button type="submit" className="admin-btn admin-btn-primary" disabled={saving||(!!playerCode&&!validPlayer)||(playerEnabled&&!validPlayer)}>{saving?<LoaderCircle className="restream-spin" size={16}/>:<CheckCircle2 size={16}/>} {saving?'Enregistrement…':'Enregistrer la configuration'}</button>
    </form>
    <aside><h3>Aperçu du lecteur</h3><LiveWatchPlayer key={platform+':'+preview.playbackUrl} source={previewSource} preview/><p className="tv-live-regie-help">Le test ouvre le flux dans votre navigateur. Il ne lance pas OBS et ne garantit pas que la diffusion soit en cours. Seules les sources autorisées sont intégrables.</p><Link href="/direct" target="_blank" rel="noopener noreferrer">Ouvrir le direct public <ExternalLink size={14}/></Link></aside>
   </div>:<p role="status">{loading?'Chargement des paramètres…':'Paramètres indisponibles. Actualisez la régie.'}</p>}
  </section>
  <LiveTargetsPanel/>
  <div className="restream-bottom-note"><ShieldCheck size={16}/> Les jetons Restream et les identifiants d’ingestion restent côté serveur. Le public ne reçoit que l’adresse de visionnage autorisée.</div>
 </div>;
}
