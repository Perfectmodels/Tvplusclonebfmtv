'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { randomBytes } = require('node:crypto');

const [source, target, expectedHost, overlay] = process.argv.slice(2);
if (!source || !target || !expectedHost) {
  throw Error('Usage: node prepare-lws-runtime.cjs SOURCE DOSSIER_PRIVE HOTE_SUPABASE [EXPORT_VERCEL]');
}
const allowed = /^(?:SUPABASE_|NEXT_PUBLIC_|LWS_|BLOB_|SPROUTVIDEO_|MUX_|RESTREAM_|GROQ_|SINGPAY_|TVPLUS_|YOUTUBE_|WHATSAPP_|SMTP_|RESEND_|AUTH_SESSION_SECRET$|CRON_SECRET$|PAYMENT_RECONCILE_SECRET$|LIVE_PLAYBACK_VERIFIED$)/;
const groups = {
  Supabase: ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY'],
  'API éditoriale': ['LWS_EDITORIAL_API_URL','LWS_EDITORIAL_SERVICE_KEY'],
  'API médias': ['LWS_MEDIA_URL','LWS_MEDIA_SERVICE_KEY'],
  Blob: ['BLOB_READ_WRITE_TOKEN'], Mux: ['MUX_TOKEN_ID','MUX_TOKEN_SECRET'],
  Groq: ['GROQ_API_KEY'], Restream: ['RESTREAM_CLIENT_ID','RESTREAM_CLIENT_SECRET','RESTREAM_REDIRECT_URI'],
  SproutVideo: ['SPROUTVIDEO_API_KEY'], SingPay: ['SINGPAY_CLIENT_ID','SINGPAY_CLIENT_SECRET','SINGPAY_WALLET_ID'],
};
async function main() {
  process.umask(0o077);
  const privateDir = fs.realpathSync(target);
  if (privateDir.split(path.sep).includes('public_html') || (fs.statSync(privateDir).mode & 0o077)) {
    throw Error('Le dossier cible doit être privé et hors de public_html.');
  }
  const env = {};
  const files = ['.env','.env.production','.env.local','.env.production.local'].map(f=>path.join(source,f));
  if (overlay) files.push(overlay);
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    const entries = parseEnv(fs.readFileSync(file,'utf8'));
    for (const [name,value] of Object.entries(entries)) {
      if (allowed.test(name) && (!overlay || file !== overlay || value.trim())) env[name]=value;
    }
  }
  const url = new URL(env.SUPABASE_URL);
  if (url.origin !== 'https://'+expectedHost || url.pathname !== '/' || url.username || url.password || url.search || url.hash) throw Error('Projet Supabase inattendu.');
  if (env.NEXT_PUBLIC_SUPABASE_URL && new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin !== url.origin) throw Error('Projets client et serveur différents.');
  for (const name of ['SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY']) {
    if (!env[name]) throw Error(name+' absente');
    const key=env[name];
    if (name==='SUPABASE_SECRET_KEY' && !key.startsWith('sb_secret_')) {
      const claims=JSON.parse(Buffer.from(key.split('.')[1] || '', 'base64url').toString());
      if(claims.role!=='service_role'||claims.ref!==expectedHost.split('.')[0]) throw Error('Clé serveur incompatible.');
    }
    const headers={apikey:key};
    if (key.startsWith('eyJ')) headers.Authorization='Bearer '+key;
    const reply=await fetch(new URL('/rest/v1/categories?select=id&limit=1', url),{method:'HEAD',headers,redirect:'error',signal:AbortSignal.timeout(12000)});
    if (!reply.ok) throw Error(name+' refusée par Supabase (HTTP '+reply.status+')');
    console.log(name+' acceptée par Supabase');
  }
  env.SINGPAY_HARD_DISABLE='true';
  if (!env.AUTH_SESSION_SECRET) env.AUTH_SESSION_SECRET=randomBytes(32).toString('hex');
  const lines=Object.entries(env).filter(([,v])=>v).map(([k,v])=>{
    const quote=["'",'"','`'].find(q=>!v.includes(q));
    if(!quote)throw Error('Encodage dotenv non pris en charge pour '+k);
    const line=k+'='+quote+v+quote;
    if(parseEnv(line)[k]!==v) throw Error('Encodage dotenv invalide pour '+k);
    return line;
  });
  const output=path.join(privateDir,'runtime.env');
  const tmp=fs.mkdtempSync(path.join(privateDir,'.env-'));
  try {
    const candidate=path.join(tmp,'runtime.env');
    fs.writeFileSync(candidate,lines.join('\n')+'\n',{mode:0o600,flag:'wx'});
    fs.linkSync(candidate,output);
  } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
  for (const [service,keys] of Object.entries(groups)) {
    const missing=keys.filter(k=>!env[k]);
    console.log(service+' — '+(missing.length?'manque '+missing.join(', '):'variables présentes'));
  }
}
main().catch(err=>{console.error(err.code==='EEXIST'?'runtime.env existe déjà, aucun remplacement.':err.message.replace(/https?:\/\/\S+/g,'[URL]'));process.exitCode=1});
