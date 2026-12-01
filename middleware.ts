import {createServerClient} from '@supabase/ssr';
import {NextResponse,type NextRequest} from 'next/server';

const AUTH_BUDGET_MS=2500;
function unavailable(request:NextRequest){
  const headers={'Cache-Control':'private, no-store','Retry-After':'15'};
  if(request.nextUrl.pathname.startsWith('/api/')){
    return NextResponse.json({success:false,error:{code:'UNAVAILABLE',message:'Service de connexion momentanément indisponible. Réessayez sans fermer votre éditeur.'}},{status:503,headers});
  }
  return new NextResponse('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TV+ Afrique — Service indisponible</title><main style="max-width:38rem;margin:15vh auto;padding:24px;font-family:system-ui"><h1>Connexion momentanément indisponible</h1><p>Le service de connexion de TV+ Afrique ne répond pas. Votre session n’a pas été volontairement fermée. Réessayez dans quelques instants.</p><button onclick="location.reload()">Réessayer</button></main></html>',{status:503,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}

export async function middleware(request:NextRequest){
  if(/^\/admin(?:\/|$)/.test(request.nextUrl.pathname)){
    const destination=new URL('/admin-v2'+request.nextUrl.pathname.slice(6),request.url);
    destination.search=request.nextUrl.search;
    return NextResponse.redirect(destination,307);
  }
  let response=NextResponse.next({request});
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key||!request.cookies.getAll().some(c=>c.name.startsWith('sb-')&&c.name.includes('-auth-token')))return response;
  const controller=new AbortController();
  let active=true;
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    const db=createServerClient(url,key,{
      global:{fetch:(input,init)=>fetch(input,{...init,signal:init?.signal?AbortSignal.any([init.signal,controller.signal]):controller.signal})},
      cookies:{getAll:()=>request.cookies.getAll(),setAll(items){
        if(!active)return;
        items.forEach(({name,value})=>request.cookies.set(name,value));
        response=NextResponse.next({request});
        items.forEach(({name,value,options})=>response.cookies.set(name,value,options));
        response.headers.set('Cache-Control','private, no-store');
      }},
    });
    const result=await Promise.race([
      // Refresh cookies here only. Every protected handler independently validates the user.
      db.auth.getSession(),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>{active=false;controller.abort();reject(new Error('auth_timeout'));},AUTH_BUDGET_MS);}),
    ]);
    if(result.error&&(!result.error.status||result.error.status>=500||result.error.status===429)){
      console.warn('[middleware] auth temporarily unavailable',result.error.status??'network');
      return unavailable(request);
    }
    // Server layouts and route handlers still enforce identity, permissions and RLS.
    return response;
  }catch{
    console.warn('[middleware] auth request failed or exceeded budget');
    return unavailable(request);
  }finally{
    active=false;
    if(timer)clearTimeout(timer);
    controller.abort();
  }
}

// Public articles, assets, RSS, sitemaps and public APIs never wait for session refresh.
export const config={matcher:[
  '/admin/:path*','/admin-v2/:path*','/compte/:path*',
  '/direct/paiement/:path*','/direct/recette/:path*','/reinitialiser-mot-de-passe',
  '/api/admin/:path*','/api/admin-v2/:path*','/api/account/:path*',
  '/api/auth/me','/api/premium/payment/:path*',
]};
