import 'server-only';
import {unstable_cache} from 'next/cache';
import {getTvplusV2PublicClient} from '../db/v2-public';

export const defaultHomeOrder=['reels','replays','ligne-rouge','reportages','podcasts'] as const;
export type HomeBlock=typeof defaultHomeOrder[number];

const cachedHomeConfig=unstable_cache(async()=>{
  const {data,error}=await getTvplusV2PublicClient().from('homepage_editorial_settings')
    .select('block_order,hidden_blocks').eq('id',1).maybeSingle();
  if(error)throw error;
  return {
    order:(data?.block_order??[...defaultHomeOrder]) as HomeBlock[],
    hidden:(data?.hidden_blocks??[]) as HomeBlock[],
  };
},['home-editorial-settings-v2'],{revalidate:300,tags:['home-editorial-settings']});

export async function readHomeConfig(strict=false){
  try{return await cachedHomeConfig();}
  catch(error){
    if(strict)throw error;
    return {order:[...defaultHomeOrder],hidden:[] as HomeBlock[]};
  }
}
