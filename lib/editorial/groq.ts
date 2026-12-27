import 'server-only';
import {ApiError} from '../api/response';
type Message={role:'system'|'user'|'assistant';content:string};
export function requireGroqKey(){
 const key=process.env.GROQ_API_KEY?.trim();
 if(!key)throw new ApiError('Clé GROQ_API_KEY absente de la configuration du serveur. Contactez un administrateur.',503,'UNAVAILABLE');
 return key;
}
export async function completeGroq(key:string,messages:Message[],maxTokens:number,json=false,schemaOrTimeout?:Record<string,unknown>|number):Promise<string>{
 const schema=typeof schemaOrTimeout==='number'?undefined:schemaOrTimeout;
 const timeoutMs=typeof schemaOrTimeout==='number'?schemaOrTimeout:65000;
 const model=process.env.GROQ_MODEL?.trim()||'openai/gpt-oss-120b';
 const started=Date.now();
 let response:Response;
 try{
 response=await fetch('https://api.groq.com/openai/v1/chat/completions',{
 method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(timeoutMs),
 body:JSON.stringify({model,messages,max_completion_tokens:maxTokens,...(model.startsWith('openai/gpt-oss-')?{reasoning_effort:schema?'low':'medium'}:{}),...(json?{response_format:schema&&/^openai\/gpt-oss-(?:20b|120b)$/.test(model)?{type:'json_schema',json_schema:{name:'tvplus_article_analysis',strict:true,schema}}:{type:'json_object'}}:{})})
 });
 }catch(e){console.warn('[editorial-ai] network/timeout',{model,elapsed:Date.now()-started});throw new ApiError('Le délai de réponse Groq est dépassé ou la connexion a échoué. Réessayez.',503,'UNAVAILABLE');}
 const result=await response.json().catch(()=>null);
 if(!response.ok){
 const code=String(result?.error?.code??'').slice(0,80);
 const type=String(result?.error?.type??'').slice(0,80);
 console.warn('[editorial-ai] provider rejected',{status:response.status,code,type,model,requestId:response.headers.get('x-request-id')});
 if(response.status===401||response.status===403)throw new ApiError('La clé Groq est refusée ou ne dispose pas des droits nécessaires.',503,'UNAVAILABLE');
 if(response.status===429)throw new ApiError(code==='insufficient_quota'?'Le crédit API Groq est insuffisant. Vérifiez la facturation du projet Groq.':'Groq limite temporairement les demandes. Réessayez.',429,'RATE_LIMITED');
 if(response.status===404)throw new ApiError('Le modèle Groq configuré est indisponible pour ce projet.',503,'UNAVAILABLE');
 if(response.status===400)throw new ApiError('Groq refuse les paramètres du modèle configuré. Vérifiez GROQ_MODEL.',503,'UNAVAILABLE');
 throw new ApiError('Groq est temporairement indisponible.',503,'UNAVAILABLE');
 }
 const choice=result?.choices?.[0];const content=choice?.message?.content;
 if(choice?.finish_reason==='length')throw new ApiError('La réponse IA a été interrompue. Réduisez la longueur du texte ou relancez.',502,'UNAVAILABLE');
 if(typeof content!=='string'||!content.trim()){console.warn('[editorial-ai] empty response',{model,finish:choice?.finish_reason});throw new ApiError('La réponse Groq est vide. Relancez la génération.',502,'UNAVAILABLE');}
 return content.trim();
}
