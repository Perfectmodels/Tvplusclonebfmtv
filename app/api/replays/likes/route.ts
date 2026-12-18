import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {ApiError,handleRoute,ok} from '../../../../lib/api/response';
import {rateLimit} from '../../../../lib/api/rate-limit';
import {getReplayLikes,requirePublicReplay,REPLAY_VOTER_COOKIE,setReplayLike,validVoter} from '../../../../lib/video/replay-reactions';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const idSchema=z.string().uuid();
const bodySchema=z.object({episodeId:idSchema,liked:z.boolean()});
function getId(request:NextRequest){
 const parsed=idSchema.safeParse(request.nextUrl.searchParams.get('episodeId'));
 if(!parsed.success)throw new ApiError('Identifiant invalide.',400);
 return parsed.data;
}
export const GET=handleRoute(async(request:NextRequest)=>{
 rateLimit(request,{limit:120,windowMs:60_000,prefix:'replay-like-read'});
 const episodeId=getId(request);await requirePublicReplay(episodeId);
 return ok(await getReplayLikes(episodeId,request.cookies.get(REPLAY_VOTER_COOKIE)?.value));
});
export const POST=handleRoute(async(request:NextRequest)=>{
 const origin=request.headers.get('origin');
 const productionOrigins=['https://tvplusafrique.com','https://www.tvplusafrique.com'];
 const requestIsProduction=productionOrigins.includes(request.nextUrl.origin);
 if(!origin||(origin!==request.nextUrl.origin&&!(requestIsProduction&&productionOrigins.includes(origin))))throw new ApiError('Origine non autorisée.',403,'UNAUTHORIZED');
 if(!request.headers.get('content-type')?.includes('application/json'))throw new ApiError('Format invalide.',400);
 if(Number(request.headers.get('content-length')||0)>1024)throw new ApiError('Requête trop volumineuse.',400);
 rateLimit(request,{limit:20,windowMs:60_000,prefix:'replay-like-write'});
 const parsed=bodySchema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)throw new ApiError('Réaction invalide.',400);
 const {episodeId,liked}=parsed.data;await requirePublicReplay(episodeId);
 const existing=request.cookies.get(REPLAY_VOTER_COOKIE)?.value;
 if(!liked&&!validVoter(existing))return ok(await getReplayLikes(episodeId));
 const voter=validVoter(existing)?existing!:randomUUID();
 const result=await setReplayLike(episodeId,voter,liked);
 const response=NextResponse.json({success:true,data:result},{headers:{'Cache-Control':'private, no-store'}});
 if(!validVoter(existing))response.cookies.set(REPLAY_VOTER_COOKIE,voter,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:60*60*24*180});
 return response;
});
