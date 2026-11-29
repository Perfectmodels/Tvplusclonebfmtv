import 'server-only';
import {getEpisodes} from '../db/repository';
import {parseVideoUrl,videoEmbedUrl,videoFeedUrl} from './providers';
import {offlineLiveSource,type PublicLiveSource} from './public-live-source';

/** Only published, free replays from the public catalogue; never expose draft or premium content. */
export async function getReplayFallback():Promise<PublicLiveSource>{
 const {data}=await getEpisodes(24);
 for(const episode of data){
  const parsed=parseVideoUrl(episode.videoUrl);
  if(!parsed||!['sproutvideo','youtube','vimeo'].includes(parsed.platform))continue;
  const embed=videoEmbedUrl(parsed.platform,parsed.externalId,episode.videoUrl);
  if(!embed)continue;
  const url=new URL(videoFeedUrl(embed,parsed.platform,true));
  if(parsed.platform==='sproutvideo')url.searchParams.set('loop','true');
  else{
   url.searchParams.set('loop','1');
   if(parsed.platform==='youtube')url.searchParams.set('playlist',parsed.externalId);
  }
  return {...offlineLiveSource,enabled:true,mode:'iframe',embedUrl:url.href,externalUrl:'/replays/'+encodeURIComponent(episode.id),title:episode.title,description:'Rediffusion de TV+ Afrique en attendant la reprise du direct.',replay:true};
 }
 return offlineLiveSource;
}
