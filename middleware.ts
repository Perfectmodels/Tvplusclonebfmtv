import {createServerClient} from '@supabase/ssr';
import {NextResponse,type NextRequest} from 'next/server';
export async function middleware(request:NextRequest){
 const pathname=request.nextUrl.pathname;
 if(/^\/admin-v2(?:\/|$)/.test(pathname)){
  const destination=request.nextUrl.clone();
  destination.pathname='/admin'+pathname.slice('/admin-v2'.length);
  return NextResponse.redirect(destination,307);
 }
 // Keep the existing protected dashboard implementation; never expose the legacy admin.
 const dashboard=/^\/admin(?:\/|$)/.test(pathname);
 const internal=request.nextUrl.clone();
 if(dashboard)internal.pathname='/admin-v2'+pathname.slice('/admin'.length);
 const respond=()=>dashboard?NextResponse.rewrite(internal,{request}):NextResponse.next({request});
 let response=respond();
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!request.cookies.getAll().some(c=>c.name.startsWith('sb-')&&c.name.includes('-auth-token')))return response;
 const db=createServerClient(url,key,{cookies:{getAll:()=>request.cookies.getAll(),setAll(items){
  items.forEach(({name,value})=>request.cookies.set(name,value));
  response=respond();
  items.forEach(({name,value,options})=>response.cookies.set(name,value,options));
  response.headers.set('Cache-Control','private, no-store');
 }}});
 await db.auth.getUser();
 return response;
}
export const config={matcher:['/admin/:path*','/admin-v2/:path*','/compte/:path*','/direct/paiement/:path*','/direct/recette/:path*','/connexion','/inscription','/reinitialiser-mot-de-passe','/premiere-connexion']};
