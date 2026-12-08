import 'server-only';
import {unstable_cache} from 'next/cache';
import {getTvplusV2PublicClient} from '../db/v2-public';
import {resolveLivePlayback} from './live-platforms';
export type ExternalLive={title:string;description:string;standby:string;provider:'restream'|'sproutvideo';embedUrl:string;startsAt:string|null;endsAt:string|null};
export const readExternalLive=unstable_cache(async():Promise<ExternalLive|null>=>{
 const {data,error}=await getTvplusV2PublicClient().from('site_live_settings').select('title,description,standby_message,player_platform,playback_url,enabled,starts_at,ends_at').eq('id',1).eq('enabled',true).maybeSingle();
 if(error)throw error;
 if(!data||!['restream','sproutvideo'].includes(data.player_platform))return null;
 const player=resolveLivePlayback(data.player_platform,data.playback_url,'www.tvplusafrique.com');
 if(!player.embedUrl)return null;
 return {title:data.title||'TV+ Afrique en direct',description:data.description||'',standby:data.standby_message||'Le direct reprendra prochainement.',provider:data.player_platform as ExternalLive['provider'],embedUrl:player.embedUrl,startsAt:data.starts_at,endsAt:data.ends_at};
},['public-external-live-v1'],{revalidate:120,tags:['tvplus-public-live-settings']});
