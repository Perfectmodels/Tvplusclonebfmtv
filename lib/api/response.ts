import { NextResponse } from 'next/server';
import {actionFeedback,attachActionFeedback} from './action-feedback';

export type ErrorCode='BAD_REQUEST'|'UNAUTHORIZED'|'NOT_FOUND'|'RATE_LIMITED'|'CONFLICT'|'INTERNAL_ERROR'|'UNAVAILABLE';
export class ApiError extends Error {
 constructor(message:string,public status=400,public code:ErrorCode='BAD_REQUEST',public details?:unknown){super(message);this.name='ApiError';}
}
function sanitize<T>(data:T):T{
 if(data===null||data===undefined||typeof data!=='object')return data;
 if(Array.isArray(data))return data.map(sanitize) as T;
 const sensitive=['password','token','secret','key','api_key','apikey','access_token','refresh_token','authorization','cookie','session','csrf','private_key','secret_key'];
 const out:Record<string,unknown>={};
 for(const [k,v] of Object.entries(data as Record<string,unknown>)){if(sensitive.some(s=>k.toLowerCase().includes(s)))out[k]='[REDACTED]';else out[k]=typeof v==='object'&&v!==null?sanitize(v):v;}
 return out as T;
}
export function ok<T>(data:T,status=200,init?:ResponseInit){return NextResponse.json({success:true,data:sanitize(data)},{status,headers:{'Cache-Control':'private, no-store',...init?.headers}});}
export function created<T>(data:T){return NextResponse.json({success:true,data:sanitize(data)},{status:201,headers:{'Cache-Control':'private, no-store'}});}
export function fail(message:string,status=400,code:ErrorCode='BAD_REQUEST',details?:unknown,requestId=crypto.randomUUID()){return NextResponse.json({success:false,error:{message,code,requestId,...(details?{details:sanitize(details)}:{})}},{status,headers:{'Cache-Control':'private, no-store','X-Request-Id':requestId}});}
export function handleRoute<T extends unknown[]>(handler:(...args:T)=>Promise<Response>):(...args:T)=>Promise<Response>{
 return async(...args:T)=>{
  const request=args[0] as unknown as RequestLike;
  const isMutation=!!request&&typeof request.method==='string'&&['POST','PUT','PATCH','DELETE'].includes(request.method.toUpperCase());
  try{
   const response=await handler(...args);
   if(!isMutation)return response;
   const body=await response.clone().json().catch(()=>null);
   const success=response.ok&&(body?.success!==false);
   const message=!success?(typeof body?.error?.message==='string'?body.error.message:'La demande n’a pas abouti.'):undefined;
   return attachActionFeedback(response,actionFeedback(request,success?'success':'error',message));
  }catch(error){
   let response:Response;
   if(error instanceof ApiError){const id=crypto.randomUUID();if(error.status>=500)console.warn('[api] service error',{requestId:id,status:error.status,code:error.code});response=fail(error.message,error.status,error.code,error.details,id);}
   else{const id=crypto.randomUUID();console.error('[api] unexpected error',{requestId:id,type:error instanceof Error?error.name:'unknown'});response=fail('Une erreur interne est survenue. Réessayez. Référence : '+id.slice(0,8),500,'INTERNAL_ERROR',undefined,id);}
   return isMutation?attachActionFeedback(response,actionFeedback(request,'error',(await response.clone().json().catch(()=>null))?.error?.message)):response;
  }
 };
}
type RequestLike={method:string;url:string};
