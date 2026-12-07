// Copy public WebP article covers without deleting sources or changing database URLs.
// Default: dry run. Apply only with --apply and the explicit preview bucket.
import { list } from '@vercel/blob';
import { createHash, createHmac } from 'node:crypto';
const required=(k)=>{const v=process.env[k];if(!v)throw new Error(k+' manquante');return v;};
const apply=process.argv.includes('--apply');
const blobToken=required('BLOB_READ_WRITE_TOKEN');
const bucket=process.env.R2_BUCKET||'tvplusafrique-media-preview';
if(bucket!=='tvplusafrique-media-preview')throw new Error('Ce script est limité au bucket de préproduction.');
const account=apply?required('CLOUDFLARE_ACCOUNT_ID'):'';
const access=apply?required('R2_ACCESS_KEY_ID'):'';
const secret=apply?required('R2_SECRET_ACCESS_KEY'):'';
if(apply&&!/^[a-f0-9]{32}$/.test(account))throw new Error('Compte Cloudflare invalide');
const hash=(b)=>createHash('sha256').update(b).digest('hex');
const hmac=(k,v)=>createHmac('sha256',k).update(v).digest();
async function s3(method,key,bytes=new Uint8Array()){
  const host=account+'.r2.cloudflarestorage.com';
  const path='/'+bucket+'/'+key.split('/').map(encodeURIComponent).join('/');
  const date=new Date().toISOString().replace(/[:-]|\.\d{3}/g,'');
  const day=date.slice(0,8),scope=day+'/auto/s3/aws4_request',payload=hash(bytes);
  const headers={'host':host,'x-amz-content-sha256':payload,'x-amz-date':date};
  if(method==='PUT'){headers['content-type']='image/webp';headers['if-none-match']='*';}
  const names=Object.keys(headers).sort();
  const canonical=method+'\n'+path+'\n\n'+names.map(k=>k+':'+headers[k]+'\n').join('')+'\n'+names.join(';')+'\n'+payload;
  const sig=hmac(hmac(hmac(hmac('AWS4'+secret,day),'auto'),'s3'),'aws4_request');
  const signature=createHmac('sha256',sig).update('AWS4-HMAC-SHA256\n'+date+'\n'+scope+'\n'+hash(canonical)).digest('hex');
  headers.authorization='AWS4-HMAC-SHA256 Credential='+access+'/'+scope+', SignedHeaders='+names.join(';')+', Signature='+signature;
  return fetch('https://'+host+path,{method,headers,...(method==='PUT'?{body:bytes}:{}),redirect:'error',signal:AbortSignal.timeout(30000)});
}
let cursor,seen=0,copied=0,skipped=0,failed=0;
do {
  const page=await list({prefix:'article-covers/',limit:100,cursor,token:blobToken});
  for(const item of page.blobs){
    seen++;
    try {
      if(!/^article-covers\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.webp$/.test(item.pathname)||!item.size||item.size>1024*1024){skipped++;continue;}
      const url=new URL(item.url);
      if(url.protocol!=='https:'||url.username||url.password||url.port||! /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/i.test(url.hostname)){skipped++;continue;}
      if(!apply){console.log('PLAN',item.pathname,item.size);continue;}
      const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw new Error('Source HTTP '+response.status);
      const bytes=new Uint8Array(await response.arrayBuffer());
      if(bytes.length!==item.size||bytes.length<12||Buffer.from(bytes.slice(0,4)).toString()!=='RIFF'||Buffer.from(bytes.slice(8,12)).toString()!=='WEBP')throw new Error('Source invalide');
      const put=await s3('PUT',item.pathname,bytes);
      if(!put.ok&&put.status!==412)throw new Error('R2 PUT '+put.status);
      const check=await s3('GET',item.pathname);
      if(!check.ok||hash(new Uint8Array(await check.arrayBuffer()))!==hash(bytes))throw new Error('Vérification R2 échouée');
      if(put.status===412){skipped++;console.log('EXISTE ET VÉRIFIÉ',item.pathname);}else{copied++;console.log('COPIÉ ET VÉRIFIÉ',item.pathname);}
    }catch(e){failed++;console.error('ERREUR',item.pathname,e.message);}
  }
  cursor=page.hasMore?page.cursor:undefined;
  if(page.hasMore&&!cursor)throw new Error('Pagination interrompue');
}while(cursor);
console.log(JSON.stringify({mode:apply?'apply':'dry-run',seen,copied,skipped,failed}));
if(failed)process.exitCode=1;
