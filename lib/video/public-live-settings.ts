import 'server-only';
import {unstable_cache} from 'next/cache';
import {getTvplusV2PublicClient} from '../db/v2-public';
import {resolveLivePlayback,isSafePublicWatchUrl} from './live-platforms';
import {offlineLiveSource,type PublicLiveSource} from './public-live-source';
const read=unstable_cache(async()=>{
 const {data,error}=await getTvplusV2PublicClient().from('site_live_settings').select('enabled,title,description,standby_message,player_platform,playback_url,hls_url,starts_at,ends_at').eq('id',1).maybeSingle();
 if(error)throw Error('Configuration du direct indisponible');
 return data;
},['tvplus-public-live-settings-v3'],{revalidate:60,tags:['tvplus-public-live-settings']});
export async function getPublicLiveSettings(host:string):Promise<PublicLiveSource>{
 const row=await read();
 if(!row?.enabled)return offlineLiveSource;
 const now=Date.now();
 const message={...offlineLiveSource,title:row.title||offlineLiveSource.title,description:row.description||'',standbyMessage:row.standby_message||offlineLiveSource.standbyMessage};
 if((row.starts_at&&Date.parse(row.starts_at)>now)||(row.ends_at&&Date.parse(row.ends_at)<=now))return message;
 const url=row.playback_url||row.hls_url||'';
 if(!isSafePublicWatchUrl(url))return message;
 const player=resolveLivePlayback(row.player_platform||'hls',url,host);
 if(!player.supported||(!player.hlsUrl&&!player.embedUrl))return message;
 return {...message,enabled:true,mode:player.embedUrl?'iframe':'hls',hlsUrl:player.hlsUrl,embedUrl:player.embedUrl,externalUrl:player.externalUrl};
}
