import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {newsroom, usesLwsCatalog} from '../../../lib/admin-v2/lws';
export const dynamic='force-dynamic';
function allowedOrigin(request:NextRequest,origin:string){
  if(origin===request.nextUrl.origin)return true;
  // Vercel can reconstruct the internal origin with a different hostname.
  // Trust only the two fixed first-party public origins, on an exact host match.
  const host=request.headers.get('host')?.toLowerCase();
  return (origin==='https://tvplusafrique.com'&&host==='tvplusafrique.com')||
    (origin==='https://www.tvplusafrique.com'&&host==='www.tvplusafrique.com');
}
export async function POST(request:NextRequest){
  const origin=request.headers.get('origin');
  if(!origin||!allowedOrigin(request,origin))return NextResponse.json({error:'Origine refusée'},{status:403});
  if((request.headers.get('sec-fetch-site')||'').toLowerCase()==='cross-site')return NextResponse.json({error:'Requête refusée'},{status:403});
  if(/bot|crawler|spider|preview|facebookexternalhit|googlebot|bingbot/i.test(request.headers.get('user-agent')||''))return new NextResponse(null,{status:204});
  let shortCode='';
  try{const body=await request.json();shortCode=String(body?.shortCode||'');}catch{return NextResponse.json({error:'Requête invalide'},{status:400});}
  if(!/^[A-Za-z0-9_-]{1,120}$/.test(shortCode))return NextResponse.json({error:'Article invalide'},{status:400});
  if(usesLwsCatalog()){
    try{
      const {reads}=await newsroom<{reads:number}>({id:'public',permissions:[]},'reads.record',{data:{shortCode}});
      return NextResponse.json({reads},{headers:{'Cache-Control':'no-store'}});
    }catch{return NextResponse.json({error:'Compteur indisponible'},{status:503,headers:{'Cache-Control':'no-store'}});}
  }
  try{
    const url=process.env.SUPABASE_URL?.trim();
    const viewKey=process.env.TVPLUS_VIEW_KEY?.trim();
    const keys=viewKey?[process.env.SUPABASE_PUBLISHABLE_KEY?.trim()||""]:[...new Set([process.env.SUPABASE_SECRET_KEY,process.env.SUPABASE_SERVICE_ROLE_KEY]
      .map(key=>key?.trim()).filter((key):key is string=>!!key&&!key.startsWith('sb_publishable_')))];
    if(!url||!keys[0])throw Error('Missing Supabase server configuration');
    const record=(key:string)=>{
      const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:viewKey?{'x-tvplus-view':viewKey}:{},fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(6000),cache:'no-store'})}});
      return db.rpc(viewKey?'record_lws_article_view':'record_article_view_v2',{p_short_code:shortCode});
    };
    let result=await record(keys[0]);
    // Only an authentication rejection guarantees the write never ran.
    if(result.status===401&&keys[1])result=await record(keys[1]);
    if(result.error){
      console.error('[article-reads] RPC failed',{status:result.status});
      throw result.error;
    }
    const data=result.data;
    if(data===null)return NextResponse.json({error:'Article introuvable'},{status:404,headers:{'Cache-Control':'no-store'}});
    const reads=Number(data);
    if(!Number.isSafeInteger(reads)||reads<1)throw Error('Invalid counter response');
    return NextResponse.json({reads},{headers:{'Cache-Control':'no-store'}});
  }catch{return NextResponse.json({error:'Compteur indisponible'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
