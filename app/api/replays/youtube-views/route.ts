import {NextRequest, NextResponse} from 'next/server';
import {getYoutubeReplayViewCount} from '../../../../lib/video/youtube-view-counts';
import {REPLAY_UUID} from '../../../../lib/video/youtube-view-snapshot';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const episodeId=request.nextUrl.searchParams.get('episodeId');
  if(!episodeId || !REPLAY_UUID.test(episodeId)) return NextResponse.json({error:'Identifiant invalide.'},{status:400,headers:{'Cache-Control':'no-store'}});
  const snapshot=await getYoutubeReplayViewCount(episodeId);
  return NextResponse.json({
    data:{source:'youtube',views:snapshot?.views??null,updatedAt:snapshot?.updatedAt??null,stale:snapshot?.stale??false},
  },{headers:{'Cache-Control':snapshot?'public, max-age=30, stale-while-revalidate=30':'no-store'}});
}
