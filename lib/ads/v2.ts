import 'server-only';
import {unstable_cache} from 'next/cache';
import {getTvplusV2PublicClient} from '../db/v2-public';
import {placements,adAsset,imageUrlAllowed,targetUrlAllowed,inCampaignWindow,type Ad,type Placement} from './placements';
export type {Ad,Placement} from './placements';
type Ads=Record<Placement,Ad[]>;
const empty=():Ads=>({'after-hero':[],'after-feed':[],'after-live':[],'after-selection':[],'before-newsletter':[]});
const cached=unstable_cache(async():Promise<Ads>=>{
 const {data,error}=await getTvplusV2PublicClient().from('homepage_ad_slots').select('banner,slot,advertiser,image_url,mobile_image_url,target_url,alt,starts_at,ends_at').eq('active',true).order('banner').order('slot').limit(25);
 if(error)throw error;
 const output=empty();
 for(const row of data??[]){
  if(row.banner<1||row.banner>5||row.slot<1||row.slot>5||!row.image_url||!row.alt||!imageUrlAllowed(adAsset(row.image_url)))continue;
  output[placements[row.banner-1]].push({id:'homepage-'+row.banner+'-'+row.slot,imageUrl:adAsset(row.image_url),mobileImageUrl:imageUrlAllowed(row.mobile_image_url||'')?adAsset(row.mobile_image_url||''):'',href:targetUrlAllowed(row.target_url||'')?row.target_url||'':'',alt:row.alt,advertiser:row.advertiser||'',startsAt:row.starts_at,endsAt:row.ends_at});
 }
 return output;
},['tvplus-v2-homepage-ads-v3'],{revalidate:60,tags:['homepage-ads']});
export async function getHomepageAds():Promise<Ads>{
 try{const output=await cached();const now=Date.now();return Object.fromEntries(placements.map(p=>[p,output[p].filter(ad=>inCampaignWindow(ad.startsAt,ad.endsAt,now))])) as Ads;}
 catch(error){console.warn('[homepage-ads] unavailable');return empty();}
}
