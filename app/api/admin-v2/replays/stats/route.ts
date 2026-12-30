import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requireV2Api} from '../../../../../lib/auth/v2-admin';
import {ApiError,handleRoute,ok} from '../../../../../lib/api/response';
import {getSproutReplayCounts} from '../../../../../lib/video/sproutvideo';
import {getYoutubeReplayViewCount} from '../../../../../lib/video/youtube-view-counts';
import {getGa4ReplayAudience} from '../../../../../lib/analytics/ga4';
import {getReplayLikes} from '../../../../../lib/video/replay-reactions';
import {parseVideoUrl,videoWatchUrl} from '../../../../../lib/video/providers';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export const GET=handleRoute(async(request:NextRequest)=>{
 const {db}=await requireV2Api('shows.manage');
 const id=z.string().uuid().safeParse(request.nextUrl.searchParams.get('id'));
 if(!id.success)throw new ApiError('Identifiant invalide.',400);
 const {data:episode,error}=await db.from('episodes').select('id,short_code,platform,external_id,source_url,status').eq('id',id.data).maybeSingle();
 if(error||!episode)throw new ApiError('Replay introuvable.',404,'NOT_FOUND');
 const source=parseVideoUrl(videoWatchUrl(episode.platform,episode.external_id,episode.source_url));
 const [provider,audience,likes,youtubeViews]=await Promise.all([
  source?.platform==='sproutvideo'?getSproutReplayCounts(source.externalId.split('/')[0]).catch(()=>null):Promise.resolve(null),
  getGa4ReplayAudience().catch(()=>null),
  getReplayLikes(id.data).then(x=>x.likes).catch(()=>null),
  source?.platform==='youtube'?getYoutubeReplayViewCount(id.data,source.externalId):Promise.resolve(null)
 ]);
 const code=episode.short_code;
 return ok({provider,youtubeViews,platform:source?.platform??null,likes,site:audience&&typeof code==='string'&&/^[0-9a-f]{8}$/.test(code)?audience[code]??{pageViews:0,visitors:0,shareActions:0}:null});
});
