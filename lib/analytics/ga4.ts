import 'server-only';
import {createSign} from 'node:crypto';
import {unstable_cache} from 'next/cache';

type Row={dimensionValues?:{value:string}[];metricValues?:{value:string}[]};
type Report={rows?:Row[]};
export type Period='today'|'6daysAgo'|'29daysAgo';
const credentials=()=>{
 const property=process.env.GA4_PROPERTY_ID?.trim();
 const email=process.env.GA4_CLIENT_EMAIL?.trim();
 const key=process.env.GA4_PRIVATE_KEY?.replace(/\\n/g,'\n');
 if(!property||!/^\d+$/.test(property)||!email||!key)return null;
 return {property,email,key};
};
export const ga4Configured=()=>!!credentials();
async function token(c:NonNullable<ReturnType<typeof credentials>>){
 const now=Math.floor(Date.now()/1000),encode=(x:object)=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const assertion=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:c.email,scope:'https://www.googleapis.com/auth/analytics.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
 const signature=createSign('RSA-SHA256').update(assertion).end().sign(c.key).toString('base64url');
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:assertion+'.'+signature}),cache:'no-store',signal:AbortSignal.timeout(7000)});
 if(!response.ok)throw Error('Google authentication unavailable');
 const data=await response.json();if(typeof data.access_token!=='string')throw Error('Google authentication unavailable');return data.access_token as string;
}
async function collect(period:Period){
 const c=credentials();if(!c)return null;
 const access=await token(c);
 const request=async(method:string,body:object):Promise<Report>=>{
 const response=await fetch('https://analyticsdata.googleapis.com/v1beta/properties/'+c.property+':'+method,{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Google Analytics report unavailable');return response.json();
 };
 const dates=[{startDate:period,endDate:'today'}];
 const metric=(...names:string[])=>names.map(name=>({name}));
 const report=(metrics:string[],dimensions:string[]=[],extra:object={})=>request('runReport',{dateRanges:dates,metrics:metric(...metrics),dimensions:metric(...dimensions),...extra});
 const number=(r:Row|undefined,i=0)=>Number(r?.metricValues?.[i]?.value??0)||0;
 const pairs=(r:Report)=> (r.rows??[]).map(row=>({name:row.dimensionValues?.[0]?.value??'Non renseigné',value:number(row)}));
 const ranking=(dimension:string,measure:string)=>report([measure],[dimension],{limit:10,orderBys:[{metric:{metricName:measure},desc:true}]});
 const [totals,daily,sources,pages,countries,cities,devices,events,live]=await Promise.all([
 report(['activeUsers','sessions','screenPageViews','userEngagementDuration','engagementRate']),
 report(['activeUsers','screenPageViews'],['date'],{orderBys:[{dimension:{dimensionName:'date'}}],limit:32}),
 ranking('sessionSourceMedium','sessions'),ranking('pagePath','screenPageViews'),ranking('country','activeUsers'),ranking('city','activeUsers'),ranking('deviceCategory','activeUsers'),
 report(['eventCount'],['eventName'],{dimensionFilter:{filter:{fieldName:'eventName',inListFilter:{values:['tvplus_link_click','tvplus_ad_click','tvplus_ad_impression','tvplus_article_click','tvplus_menu_click']}}}}),
 request('runRealtimeReport',{metrics:metric('activeUsers')}).catch(()=>null)
 ]);
 const row=totals.rows?.[0],sessions=number(row,1);
 return {visitors:number(row),visits:sessions,views:number(row,2),avgEngagement:sessions?number(row,3)/sessions:0,engagementRate:number(row,4),realtime:live?number(live.rows?.[0]):null,daily:(daily.rows??[]).map(r=>({day:r.dimensionValues?.[0]?.value??'',visitors:number(r),views:number(r,1)})),sources:pairs(sources),pages:pairs(pages),countries:pairs(countries),cities:pairs(cities),devices:pairs(devices),events:pairs(events),updated:new Date().toISOString()};
}
export const getGa4Report=unstable_cache(collect,['tvplus-ga4-audience-v1'],{revalidate:60});

type ReplayAudience={pageViews:number;visitors:number;shareActions:number};
async function collectReplayAudience():Promise<Record<string,ReplayAudience>|null>{
 const c=credentials();if(!c||!/^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID??''))return null;
 const access=await token(c);
 const startDate='29daysAgo',dates=[{startDate,endDate:'today'}];
 const filter={filter:{fieldName:'pagePath',stringFilter:{matchType:'FULL_REGEXP',value:'^/r/[0-9a-f]{8}/?$'}}};
 const request=async(metrics:string[],dimensions:string[],dimensionFilter:object):Promise<Report>=>{
  const response=await fetch('https://analyticsdata.googleapis.com/v1beta/properties/'+c.property+':runReport',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({dateRanges:dates,metrics:metrics.map(name=>({name})),dimensions:dimensions.map(name=>({name})),dimensionFilter,limit:10000}),cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Audience replay indisponible');return response.json();
 };
 const [views,shares]=await Promise.all([
  request(['screenPageViews','activeUsers'],['pagePath'],filter),
  request(['eventCount'],['pagePath'],{andGroup:{expressions:[filter,{filter:{fieldName:'eventName',stringFilter:{matchType:'EXACT',value:'tvplus_replay_share'}}}]}})
 ]);
 const stats:Record<string,ReplayAudience>={};
 const value=(r:Row,i:number)=>Math.max(0,Number(r.metricValues?.[i]?.value??0)||0);
 const code=(r:Row)=>r.dimensionValues?.[0]?.value.match(/^\/r\/([0-9a-f]{8})\/?$/)?.[1];
 for(const r of views.rows??[]){const id=code(r);if(id)stats[id]={pageViews:value(r,0),visitors:value(r,1),shareActions:0};}
 for(const r of shares.rows??[]){const id=code(r);if(id){stats[id]??={pageViews:0,visitors:0,shareActions:0};stats[id].shareActions+=value(r,0);}}
 return stats;
}
export const getGa4ReplayAudience=unstable_cache(collectReplayAudience,['tvplus-ga4-replays-v1'],{revalidate:300});
