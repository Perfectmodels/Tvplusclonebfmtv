import {requireV2Api,hasV2Permission} from '../../../../../../lib/auth/v2-admin';
import {handleRoute,ok,ApiError} from '../../../../../../lib/api/response';
import {z} from 'zod';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
const statuses=['published','draft','in_review','approved','scheduled','inactive','archived'];
export const GET=handleRoute(async(_req:Request,{params}:Context)=>{
 const {actor,db}=await requireV2Api('articles.read_all');const {id}=await params;
 if(!z.string().uuid().safeParse(id).success)throw new ApiError('Identifiant invalide.',400);
 if(id!==actor.id&&!hasV2Permission(actor,'articles.review')&&!hasV2Permission(actor,'users.manage'))throw new ApiError('Accès refusé.',403,'UNAUTHORIZED');
 const [profile,articles,totals,productivity]=await Promise.all([
  db.from('profiles').select('id,full_name,role,is_active,avatar_url').eq('id',id).maybeSingle(),
  db.from('articles').select('id,title,status,country_code,published_at,created_at,categories(name)').eq('author_id',id).is('source_post_id',null).order('published_at',{ascending:false,nullsFirst:false}).limit(100),
  Promise.all([db.from('articles').select('id',{count:'exact',head:true}).eq('author_id',id).is('source_post_id',null),...statuses.map(s=>db.from('articles').select('id',{count:'exact',head:true}).eq('author_id',id).is('source_post_id',null).eq('status',s))]),
  db.rpc('tvplus_newsroom_productivity')
 ]);
 if(profile.error||articles.error||totals.some(t=>t.error))throw new ApiError('Espace rédacteur indisponible.',503,'UNAVAILABLE');
 if(!profile.data)throw new ApiError('Profil introuvable.',404,'NOT_FOUND');
 const {data:role,error}=await db.from('roles').select('permissions').eq('key',profile.data.role).maybeSingle();
 if(error)throw new ApiError('Rôle indisponible.',503,'UNAVAILABLE');
 let email=id===actor.id?actor.email:'';
 if(hasV2Permission(actor,'users.manage')){const {data}=await db.rpc('tvplus_admin_account_directory');email=data?.find((p:{id:string;email:string})=>p.id===id)?.email??email;}
 return ok({profile:{...profile.data,email,photo_url:profile.data.avatar_url,permissions:role?.permissions??[]},articles:(articles.data??[]).map(a=>({...a,category:Array.isArray(a.categories)?a.categories[0]?.name??null:(a.categories as {name?:string}|null)?.name??null})),counts:Object.fromEntries(statuses.map((s,i)=>[s,totals[i+1].count??0])),total:totals[0].count??0,productivity:productivity.error?null:(productivity.data?.authors??[]).find((w:{id:string})=>w.id===id)??null,authorIds:[id]});
});