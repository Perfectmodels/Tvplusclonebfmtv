import { NextRequest } from 'next/server';
import { requireV2Api } from '../../../../lib/auth/v2-admin';
import { handleRoute, ok, ApiError } from '../../../../lib/api/response';
import { editorialAuthorName } from '../../../../lib/articles/author-names';
import { reportDay, reportPeriod, reportCountries, REPORT_HOUR } from '../../../../lib/admin-v2/control-report';

export const dynamic = 'force-dynamic';
const statuses = ['published','draft','in_review','approved','scheduled','inactive','archived'] as const;

export const GET = handleRoute(async (request: NextRequest) => {
  const { actor, db } = await requireV2Api('articles.review');
  if (!actor.permissions.includes('articles.read_all')) throw new ApiError('Permission de lecture globale requise.',403,'UNAUTHORIZED');
  const days = Number(request.nextUrl.searchParams.get('days') ?? '30');
  if (![7,30,90].includes(days)) throw new ApiError('Période invalide.',400);
  const now = new Date();
  const { start,end,keys } = reportPeriod(days,now);
  const auditAllowed = actor.permissions.includes('audit.read');

  const [totals, media, queue, audit, overdue, delayed, visible] = await Promise.all([
    Promise.all(statuses.map(status => db.from('articles').select('id',{count:'exact',head:true}).eq('status',status))),
    db.from('media').select('id',{count:'exact',head:true}),
    db.from('articles').select('id,title,status,updated_at,published_at,author_id,source_author_name',{count:'exact'})
      .in('status',['in_review','approved','scheduled']).order('updated_at',{ascending:true}).order('id').limit(100),
    auditAllowed ? db.from('audit_logs').select('id,action,entity_id,actor_id,created_at',{count:'exact'})
      .eq('entity','articles').gte('created_at',start).lte('created_at',end).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100)
      : Promise.resolve({data:[],count:0,error:null}),
    db.from('articles').select('id',{head:true,count:'exact'}).eq('status','scheduled').lt('published_at',end),
    db.from('articles').select('id',{head:true,count:'exact'}).eq('status','in_review').lt('updated_at',new Date(now.getTime()-48*REPORT_HOUR).toISOString()),
    db.from('articles').select('id',{head:true,count:'exact'}).eq('status','published').lte('published_at',end),
  ]);
  if ([...totals,media,queue,audit,overdue,delayed,visible].some(result => result.error))
    throw new ApiError('Impossible de charger les indicateurs de contrôle.',503,'UNAVAILABLE');

  // Read only the selected period, in stable keyset batches to avoid the PostgREST row limit.
  type Row = { id:string; author_id:string; source_author_name:string|null; country_code:string|null;
    source_country_codes:string[]|null; category_id:string; created_at:string; published_at:string|null };
  async function readPeriod(column:'created_at'|'published_at'): Promise<Row[]> {
    const rows: Row[] = [];
    let cursor: string | null = null;
    for (;;) {
      let query = db.from('articles').select('id,author_id,source_author_name,country_code,source_country_codes,category_id,created_at,published_at')
        .gte(column,start).lte(column,end).order('id').limit(500);
      if (column === 'published_at') query = query.eq('status','published');
      if (cursor) query = query.gt('id',cursor);
      const { data,error }: {data:Row[]|null;error:unknown} = await query;
      if (error) throw new ApiError('Impossible de calculer la production.',503,'UNAVAILABLE');
      const batch = (data ?? []) as Row[];
      rows.push(...batch);
      if (rows.length > 50000) throw new ApiError('Période trop volumineuse. Sélectionnez une période plus courte.',503,'UNAVAILABLE');
      if (!batch.length) break;
      cursor = batch[batch.length-1].id;
    }
    return rows;
  }
  const [written,published,categories] = await Promise.all([
    readPeriod('created_at'),readPeriod('published_at'),db.from('categories').select('id,name'),
  ]);
  if (categories.error) throw new ApiError('Impossible de charger les rubriques.',503,'UNAVAILABLE');
  const ids = Array.from(new Set([...written,...published,...(queue.data??[])].map(row=>row.author_id)
    .concat((audit.data??[]).flatMap(row=>row.actor_id?[row.actor_id]:[])))).filter(Boolean);
  const names = new Map<string,string>();
  for (let i=0;i<ids.length;i+=100) {
    const {data,error}=await db.from('profiles').select('id,full_name').in('id',ids.slice(i,i+100));
    if(error) throw new ApiError('Impossible de charger les rédacteurs.',503,'UNAVAILABLE');
    for(const profile of data??[]) if(profile.full_name?.trim())names.set(profile.id,profile.full_name.trim());
  }
  const authorName = (row:{author_id:string;source_author_name:string|null}) =>
    editorialAuthorName(row.source_author_name?.trim() || names.get(row.author_id)) || 'Rédaction TV+';
  const dailyWritten = new Map<string,number>();
  const dailyPublished = new Map<string,number>();
  for(const key of keys){dailyWritten.set(key,0);dailyPublished.set(key,0);}
  const authors=new Map<string,{full_name:string;total:number;published:number}>();
  const countries=new Map<string,number>();
  const categoryCounts=new Map<string,number>();
  const increment=(map:Map<string,number>,key:string)=>map.set(key,(map.get(key)??0)+1);
  for(const [rows,kind] of [[written,'total'],[published,'published']] as const){
    for(const row of rows){
      const name=authorName(row);
      const key=name.toLocaleLowerCase('fr').replace(/\s+/g,' ');
      // Keep unknown accounts separate instead of assigning all their output to one writer.
      const groupKey=(!row.source_author_name?.trim()&&!names.has(row.author_id))?'unknown:'+row.author_id:key;
      const entry=authors.get(groupKey)??{full_name:name,total:0,published:0};
      entry[kind]++; authors.set(groupKey,entry);
      if(kind==='total'){
        increment(dailyWritten,reportDay(row.created_at));
        const codes=reportCountries(row.source_country_codes,row.country_code);
        for(const code of codes) increment(countries,code);
        increment(categoryCounts,row.category_id);
      }else if(row.published_at) increment(dailyPublished,reportDay(row.published_at));
    }
  }
  const counts=Object.fromEntries(statuses.map((status,i)=>[status,totals[i].count??0]));
  const categoryNames=new Map((categories.data??[]).map(row=>[row.id,row.name]));
  return ok({
    days,start,end,counts,total:Object.values(counts).reduce((a,b)=>a+b,0),media:media.count??0,
    visible:visible.count??0,writtenTotal:written.length,publishedTotal:published.length,
    authors:[...authors.entries()].map(([key,entry])=>({...entry,key})).sort((a,b)=>b.total-a.total||b.published-a.published||a.full_name.localeCompare(b.full_name,'fr')),
    dailyWritten:[...dailyWritten].map(([day,n])=>({day,n})),
    dailyPublished:[...dailyPublished].map(([day,n])=>({day,n})),
    countries:[...countries].sort((a,b)=>b[1]-a[1]).map(([country_code,n])=>({country_code,n})),
    categories:[...categoryCounts].sort((a,b)=>b[1]-a[1]).map(([id,n])=>({id,name:categoryNames.get(id)??'Autres',n})),
    reviewQueue:(queue.data??[]).map(row=>({...row,author_name:authorName(row)})),
    queueTotal:queue.count??0, overdue:overdue.count??0, delayed:delayed.count??0,
    auditAllowed,auditTotal:audit.count??0,
    audit:(audit.data??[]).map(row=>({...row,id:String(row.id),actor_name:row.actor_id?(names.get(row.actor_id)??'Collaborateur non identifié'):'Acteur non renseigné'})),
  });
});
