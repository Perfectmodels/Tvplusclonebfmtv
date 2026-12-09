import {requireV2AnyApi} from '../../../../lib/auth/v2-admin';
import {handleRoute,ok} from '../../../../lib/api/response';
import {ga4Configured,getGa4Report,type Period} from '../../../../lib/analytics/ga4';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export const GET=handleRoute(async(request:Request)=>{
 const {db}=await requireV2AnyApi(['settings.manage','articles.review']);
 const p=new URL(request.url).searchParams.get('period');
 const period:Period=p==='today'||p==='29daysAgo'?p:'6daysAgo';
 const configured=ga4Configured();
 const [history,analytics]=await Promise.all([
 db.rpc('tvplus_audience_history'),
 configured?getGa4Report(period).then(data=>({data,error:false})).catch(()=>({data:null,error:true})):Promise.resolve({data:null,error:false})
 ]);
 return ok({history:history.error?null:history.data,historyUnavailable:!!history.error,configured,collectionConfigured:/^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID??''),analytics:analytics.data,analyticsUnavailable:analytics.error});
});
