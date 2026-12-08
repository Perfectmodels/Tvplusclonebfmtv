import {analyzeWatchItem} from '../../../../lib/editorial/watch-angles';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requireV2Api} from '../../../../lib/auth/v2-admin';
import {ApiError,handleRoute,ok} from '../../../../lib/api/response';
import {watchRegions,normalizeWatchText} from '../../../../lib/editorial/veille-types';
import {getEditorialWatch} from '../../../../lib/rss/editorial-watch';
export const dynamic='force-dynamic';
export const GET=handleRoute(async(req:NextRequest)=>{
 const {actor}=await requireV2Api('articles.read_all');const p=req.nextUrl.searchParams;
 const region=z.enum(watchRegions).safeParse(p.get('region')??'gabon');if(!region.success)throw new ApiError('Zone de veille invalide.');
 const page=z.coerce.number().int().min(1).max(100).catch(1).parse(p.get('page')??1);
 const days=z.coerce.number().int().min(1).max(14).catch(3).parse(p.get('days')??3),q=normalizeWatchText((p.get('q')??'').slice(0,100)),desk=(p.get('desk')??'').slice(0,60),source=(p.get('source')??'').slice(0,180);
 try{
  const snapshot=await getEditorialWatch(region.data),now=Date.now(),base=snapshot.map(item=>({...item,analysis:analyzeWatchItem(item)}));
  const recent=base.filter(item=>days===14&&!item.publishedAt||!!item.publishedAt&&Date.parse(item.publishedAt)>=now-days*86400000);
  const filtered=recent.filter(item=>(!q||[item.title,item.summary,item.source].some(s=>normalizeWatchText(s).includes(q)))&&(!desk||item.analysis.desk===desk)&&(!source||item.source===source));
  const pageSize=12,total=filtered.length;
  return ok({items:filtered.slice((page-1)*pageSize,page*pageSize).map(item=>({...item,summary:item.summary.slice(0,6500)})),total,pageSize,canRemix:actor.permissions.includes('articles.create'),groqReady:Boolean(process.env.GROQ_API_KEY?.trim()),desks:[...new Set(recent.map(i=>i.analysis.desk))].sort(),sources:[...new Set(recent.map(i=>i.source))].sort(),today:base.filter(i=>!!i.publishedAt&&Date.parse(i.publishedAt)>=now-86400000).length,regionTotal:recent.length,rich:recent.filter(i=>!i.analysis.brief).length});
 }catch{throw new ApiError('Flux de cette zone temporairement indisponibles.',503,'UNAVAILABLE');}
});
