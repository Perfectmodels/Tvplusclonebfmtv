import {NextRequest} from 'next/server';
import {z} from 'zod';
import {createAuthClient,getUser} from '../../../../lib/auth/server';
import {ApiError,handleRoute,ok} from '../../../../lib/api/response';
import {parseJson} from '../../../../lib/api/validate';
export const PATCH=handleRoute(async(req:NextRequest)=>{
 if(req.headers.get('origin')!==req.nextUrl.origin)throw new ApiError('Origine refusée.',403,'UNAUTHORIZED');
 const user=await getUser();if(!user)throw new ApiError('Connexion requise.',401,'UNAUTHORIZED');
 const p=parseJson(z.object({fullName:z.string().trim().min(2).max(120)}).strict(),await req.json());
 const db=await createAuthClient();
 const {data,error}=await db.from('profiles').update({full_name:p.fullName}).eq('id',user.id).select('full_name').maybeSingle();
 if(error||!data)throw new ApiError('Modification impossible.',503,'UNAVAILABLE');
 return ok(data);
});