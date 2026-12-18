import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
import {ApiError} from '../api/response';
import {getTvplusV2PublicClient} from '../db/v2-public';

export const REPLAY_VOTER_COOKIE='tvplus_replay_voter';
export const validVoter=(value?:string)=>!!value&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const voterHash=(value:string)=>createHash('sha256').update(value).digest('hex');
function reactionDb(){
 const url=process.env.SUPABASE_URL?.trim(),key=process.env.SUPABASE_SECRET_KEY?.trim()||process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
 if(!url||!key)throw new ApiError('Réactions indisponibles.',503,'UNAVAILABLE');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export async function requirePublicReplay(episodeId:string){
 const {data,error}=await getTvplusV2PublicClient().from('episodes').select('id').eq('id',episodeId).eq('status','published').eq('is_paid',false).maybeSingle();
 if(error)throw new ApiError('Replay indisponible.',503,'UNAVAILABLE');
 if(!data)throw new ApiError('Replay introuvable.',404,'NOT_FOUND');
}
export async function getReplayLikes(episodeId:string,voter?:string){
 const db=reactionDb();
 const count= db.from('replay_likes').select('episode_id',{head:true,count:'exact'}).eq('episode_id',episodeId);
 const [total,own]=await Promise.all([count,validVoter(voter)?db.from('replay_likes').select('episode_id').eq('episode_id',episodeId).eq('voter_hash',voterHash(voter!)).maybeSingle():Promise.resolve({error:null,data:null})]);
 if(total.error||own.error||total.count==null)throw new ApiError('Réactions indisponibles.',503,'UNAVAILABLE');
 return {likes:total.count,liked:!!own.data};
}
export async function setReplayLike(episodeId:string,voter:string,liked:boolean){
 const db=reactionDb();
 const voter_hash=voterHash(voter);
 const result=liked
 ?await db.from('replay_likes').upsert({episode_id:episodeId,voter_hash},{onConflict:'episode_id,voter_hash',ignoreDuplicates:true})
 :await db.from('replay_likes').delete().eq('episode_id',episodeId).eq('voter_hash',voter_hash);
 if(result.error)throw new ApiError('Réaction impossible.',503,'UNAVAILABLE');
 return getReplayLikes(episodeId,voter);
}
