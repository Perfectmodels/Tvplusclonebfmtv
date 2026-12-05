import {NextRequest,NextResponse} from 'next/server';
import {getTvplusV2PublicClient} from '../../../lib/db/v2-public';
import {newsroom, usesLwsCatalog} from '../../../lib/admin-v2/lws';
export const dynamic='force-dynamic';
export async function POST(request:NextRequest){
  const origin=request.headers.get('origin');
  const fetchSite=(request.headers.get('sec-fetch-site')||'').toLowerCase();
  if(fetchSite&&fetchSite!=='same-origin'&&fetchSite!=='none')return NextResponse.json({error:'Requête refusée'},{status:403});
  // Passenger and reverse proxies may expose an internal origin to Next.js.
  // Keep the browser same-origin guard and accept only explicitly trusted public origins.
  const trusted=new Set([request.nextUrl.origin,'https://www.tvplusafrique.com','https://tvplusafrique.com','https://v2.tvplusafrique.com']);
  try{if(process.env.NEXT_PUBLIC_SITE_URL)trusted.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin);}catch{}
  if(!origin||!trusted.has(origin))return NextResponse.json({error:'Origine refusée'},{status:403});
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
    const {data,error}=await getTvplusV2PublicClient().rpc('record_public_article_read',{p_short_code:shortCode});
    if(error)throw error;
    return NextResponse.json({reads:Number(data)||0},{headers:{'Cache-Control':'no-store'}});
  }catch{return NextResponse.json({error:'Compteur indisponible'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
