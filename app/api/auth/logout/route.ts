import {isSameAuthOrigin} from '../../../../lib/auth/origin';
import {NextRequest} from 'next/server';
import {handleRoute,ok,ApiError} from '../../../../lib/api/response';
import {clearSession} from '../../../../lib/auth/session';
import {createAuthClient} from '../../../../lib/auth/server';
import {cookies} from 'next/headers';
export const dynamic='force-dynamic';
export const POST=handleRoute(async(req:NextRequest)=>{
 const origin=req.headers.get('origin');
 if(origin&&!isSameAuthOrigin(req))throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 const store=await cookies();
 const names=store.getAll().map(c=>c.name).filter(n=>/^sb-[a-z0-9]+-auth-token(?:\.\d+|-code-verifier)?$/i.test(n));
 let revoked=true;
 try{const db=await createAuthClient();const {error}=await db.auth.signOut({scope:'local'});if(error&&error.name!=='AuthSessionMissingError'){revoked=false;console.warn('[auth] logout revocation failed',error.code??error.name);}}
 catch{revoked=false;console.warn('[auth] logout service unavailable');}
 await clearSession();
 for(const name of names)store.set(name,'',{path:'/',maxAge:0,httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax'});
 return ok({signedOut:true,sessionRevoked:revoked});
});