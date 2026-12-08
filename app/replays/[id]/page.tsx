import {notFound,permanentRedirect} from 'next/navigation';
import {getEpisodeById} from '../../../lib/db/repository';
import {replayPath,isReplayShortCode} from '../../../lib/video/replay-urls';
export const revalidate=120;
export default async function LegacyReplayPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const replay=await getEpisodeById(id);
 if(!replay?.shortCode||!isReplayShortCode(replay.shortCode))notFound();
 permanentRedirect(replayPath(replay));
}
