import {NextRequest,NextResponse} from 'next/server';
import {getPublicLiveSettings} from '../../../lib/video/public-live-settings';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 try{const s=await getPublicLiveSettings(req.nextUrl.hostname);return NextResponse.json({success:true,data:{...s,playbackUrl:s.externalUrl}},{headers:{'Cache-Control':'public, s-maxage=30, stale-while-revalidate=30'}});}
 catch{return NextResponse.json({success:false,error:{message:'Configuration du direct indisponible.'}},{status:503,headers:{'Cache-Control':'no-store'}});}
}
