import 'server-only';
import {unstable_cache} from 'next/cache';
import {getTvplusV2PublicClient} from '../db/v2-public';
export const defaultHomeOrder=['replays','ligne-rouge','reels','reportages','podcasts'] as const;
export type HomeBlock=typeof defaultHomeOrder[number];
export const readHomeConfig=unstable_cache(async()=>{
 const {data,error}=await getTvplusV2PublicClient().from('homepage_editorial_settings').select('block_order,hidden_blocks').eq('id',1).maybeSingle();
 if(error)throw error;
 if(!data)return {order:[...defaultHomeOrder],hidden:[] as HomeBlock[]};
 const order=(Array.isArray(data.block_order)?data.block_order:[]).filter((v:unknown):v is HomeBlock=>defaultHomeOrder.includes(v as HomeBlock));
 const hidden=(Array.isArray(data.hidden_blocks)?data.hidden_blocks:[]).filter((v:unknown):v is HomeBlock=>defaultHomeOrder.includes(v as HomeBlock));
 return {order:[...new Set<HomeBlock>([...order,...defaultHomeOrder])],hidden};
},['home-editorial-settings'],{revalidate:300,tags:['home-editorial-settings']});
