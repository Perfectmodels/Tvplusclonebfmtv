import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {newsroom, usesLwsCatalog} from '../../../lib/admin-v2/lws';
export const dynamic='force-dynamic';
const publicArticleOrigins = new Set(['https://www.tvplusafrique.com', 'https://tvplusafrique.com']);
export async function POST(request:NextRequest){
  const origin=request.headers.get('origin');
  if(!origin || (origin !== request.nextUrl.origin && !publicArticleOrigins.has(origin)))return NextResponse.json({error:'Origine refusée'},{status:403});
  if((request.headers.get('sec-fetch-site')||'').toLowerCase()==='cross-site')return NextResponse.json({error:'Requête refusée'},{status:403});
  if(/bot|crawler|spider|preview|facebookexternalhit|whatsapp|googlebot|bingbot/i.test(request.headers.get('user-agent')||''))return new NextResponse(null,{status:204});
  let shortCode='';
  try{const body=await request.json();shortCode=String(body?.shortCode||'');}catch{return NextResponse.json({error:'Requête invalide'},{status:400});}
  if(!/^[A-Za-z0-9_-]{8}$/.test(shortCode))return NextResponse.json({error:'Article invalide'},{status:400});
  if(usesLwsCatalog()){
    try{
      const {reads}=await newsroom<{reads:number}>({id:'public',permissions:[]},'reads.record',{data:{shortCode}});
      return NextResponse.json({reads},{headers:{'Cache-Control':'no-store'}});
    }catch{return NextResponse.json({error:'Compteur indisponible'},{status:503,headers:{'Cache-Control':'no-store'}});}
  }
  try{
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Configuration serveur indisponible');
    const db = createClient(url, key, {
      auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    });
    const {data,error} = await db.rpc('record_server_article_read', {p_short_code: shortCode})
      .abortSignal(AbortSignal.timeout(6000));
    if(error)throw error;
    if(data == null) return NextResponse.json({error:'Article introuvable'},{status:404});
    return NextResponse.json({reads:Number(data)||0},{headers:{'Cache-Control':'no-store'}});
  }catch{return NextResponse.json({error:'Compteur indisponible'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
