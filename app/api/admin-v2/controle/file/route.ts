import { NextRequest } from 'next/server';
import { requireV2Api } from '../../../../../lib/auth/v2-admin';
import { handleRoute, ok, ApiError } from '../../../../../lib/api/response';
import { editorialAuthorName } from '../../../../../lib/articles/author-names';
import { reportSearchPattern, postgrestQuoted } from '../../../../../lib/admin-v2/control-report';

export const dynamic='force-dynamic';
const states=['in_review','approved','scheduled'];
const pageSize=15;
export const GET=handleRoute(async(request:NextRequest)=>{
  const {actor,db}=await requireV2Api('articles.review');
  if(!actor.permissions.includes('articles.read_all'))throw new ApiError('Permission de lecture globale requise.',403,'UNAUTHORIZED');
  const params=request.nextUrl.searchParams;
  const page=Number(params.get('page')??'1');
  const status=params.get('status')??'';
  if(!Number.isSafeInteger(page)||page<1||page>10000||(status&&!states.includes(status)))throw new ApiError('Filtre invalide.',400);
  const pattern=reportSearchPattern(params.get('q')??'');
  let query=db.from('articles').select('id,title,status,updated_at,published_at,author_id,source_author_name',{count:'exact'})
    .in('status',status?[status]:states);
  if(pattern){
    const profileIds:string[]=[];
    let cursor:string|null=null;
    for(;;){
      let lookup=db.from('profiles').select('id').ilike('full_name',pattern).order('id').limit(100);
      if(cursor)lookup=lookup.gt('id',cursor);
      const {data,error}:{data:{id:string}[]|null;error:unknown}=await lookup;
      if(error)throw new ApiError('Impossible de rechercher les rédacteurs.',503,'UNAVAILABLE');
      if(!data?.length)break;
      profileIds.push(...data.map(p=>p.id));
      if(profileIds.length>100)throw new ApiError('Recherche trop large. Précisez le nom du rédacteur.',400);
      cursor=data[data.length-1].id;
    }
    const quoted=postgrestQuoted(pattern);
    const conditions=['title.ilike.'+quoted,'source_author_name.ilike.'+quoted];
    if(profileIds.length)conditions.push('and(author_id.in.('+profileIds.join(',')+'),or(source_author_name.is.null,source_author_name.eq.""))');
    query=query.or(conditions.join(','));
  }
  const {data,count,error}=await query.order('updated_at',{ascending:true}).order('id').range((page-1)*pageSize,page*pageSize-1);
  if(error)throw new ApiError('Impossible de charger la file de validation.',503,'UNAVAILABLE');
  const rows=data??[];
  const ids=Array.from(new Set(rows.map(row=>row.author_id)));
  const profiles=ids.length?await db.from('profiles').select('id,full_name').in('id',ids):{data:[],error:null};
  if(profiles.error)throw new ApiError('Impossible de charger les rédacteurs.',503,'UNAVAILABLE');
  const names=new Map((profiles.data??[]).map(profile=>[profile.id,profile.full_name]));
  return ok({items:rows.map(row=>({...row,author_name:editorialAuthorName(row.source_author_name?.trim()||names.get(row.author_id))||'Rédaction TV+'})),total:count??0,page,pageSize});
});
