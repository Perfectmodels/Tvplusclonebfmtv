import {NextResponse} from 'next/server';
import {buildAdminActionNotice} from '../notifications/action';
import {recordAdminNotification} from '../notifications/server';

export type ErrorCode='BAD_REQUEST'|'UNAUTHORIZED'|'NOT_FOUND'|'RATE_LIMITED'|'CONFLICT'|'INTERNAL_ERROR'|'UNAVAILABLE';
export class ApiError extends Error{
 constructor(message:string,public status=400,public code:ErrorCode='BAD_REQUEST',public details?:unknown){super(message);this.name='ApiError';}
}
function sanitize<T>(data:T):T{
 if(data===null||data===undefined)return data;
 if(typeof data!=='object')return data;
 if(Array.isArray(data))return data.map(sanitize) as T;
 const sensitiveKeys=['password','token','secret','key','api_key','apikey','access_token','refresh_token','authorization','cookie','session','csrf','private_key','secret_key'];
 const sanitized:Record<string,unknown>={};
 for(const [key,value] of Object.entries(data as Record<string,unknown>)){
  const lowerKey=key.toLowerCase();
  if(sensitiveKeys.some(k=>lowerKey.includes(k)))sanitized[key]='[REDACTED]';
  else if(typeof value==='object'&&value!==null)sanitized[key]=sanitize(value);
  else sanitized[key]=value;
 }
 return sanitized as T;
}
export function ok<T>(data:T,status=200,init?:ResponseInit){
 return NextResponse.json({success:true,data:sanitize(data)},{status,headers:{'Cache-Control':'private, no-store',...init?.headers}});
}
export function created<T>(data:T){
 return NextResponse.json({success:true,data:sanitize(data)},{status:201,headers:{'Cache-Control':'private, no-store'}});
}
export function fail(message:string,status=400,code:ErrorCode='BAD_REQUEST',details?:unknown,requestId?:string){
 return NextResponse.json({success:false,error:{message,code,...(details?{details:sanitize(details)}:{}),...(requestId?{requestId}:{})}},{status,headers:{'Cache-Control':'private, no-store',...(requestId?{'X-Request-Id':requestId}:{})}});
}
type ActionContext={method:string;path:string;requestId:string;body:Promise<unknown>};
function actionContext(args:unknown[]):ActionContext|null{
 const request=args[0] as (Request&{nextUrl?:{pathname?:string}})|undefined;
 if(!request||typeof request.method!=='string'||typeof request.url!=='string'||typeof request.clone!=='function')return null;
 const method=request.method.toUpperCase();
 if(!['POST','PUT','PATCH','DELETE'].includes(method))return null;
 const path=request.nextUrl?.pathname||new URL(request.url).pathname;
 if(!path.startsWith('/api/admin-v2/')||path==='/api/admin-v2/notifications'||path.startsWith('/api/admin-v2/restream/callback'))return null;
 const contentType=request.headers.get('content-type')||'',length=Number(request.headers.get('content-length')||'0');
 const needsBody=path.endsWith('/workflow')||path==='/api/admin-v2/studio';
 const body=needsBody&&contentType.includes('application/json')&&(!length||length<=65536)?request.clone().json().catch(()=>null):Promise.resolve(null);
 return {method,path,requestId:crypto.randomUUID(),body};
}
async function persistAction(context:ActionContext,status:number,responseBody:unknown){
 const requestBody=await context.body;
 const notice=buildAdminActionNotice({requestId:context.requestId,method:context.method,path:context.path,status,responseBody,requestBody});
 await recordAdminNotification(notice);
}
export function handleRoute<T extends unknown[]>(handler:(...args:T)=>Promise<Response>):(...args:T)=>Promise<Response>{
 return async(...args:T)=>{
  const context=actionContext(args);
  try{
   const response=await handler(...args);
   if(context){
    const body=await response.clone().json().catch(()=>null);
    await persistAction(context,response.status,body);
   }
   return response;
  }catch(error){
   const requestId=context?.requestId??crypto.randomUUID();
   const status=error instanceof ApiError?error.status:500;
   const code=error instanceof ApiError?error.code:'INTERNAL_ERROR';
   const message=error instanceof ApiError?error.message:'Une erreur interne est survenue.';
   const details=error instanceof ApiError?error.details:undefined;
   if(!(error instanceof ApiError))console.error('[api] unexpected error',{requestId,error});
   const response=fail(message,status,code,details,requestId);
   if(context)await persistAction(context,status,{success:false,error:{message,code}});
   return response;
  }
 };
}
