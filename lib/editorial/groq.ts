import 'server-only';
import {ApiError} from '../api/response';
type Message={role:'system'|'user'|'assistant';content:string};
export function requireGroqKey(){
 const key=process.env.OPENAI_API_KEY?.trim();
 if(!key)throw new ApiError('Clé OPENAI_API_KEY absente de la configuration du serveur. Contactez un administrateur.',503,'UNAVAILABLE');
 return key;
}
export async function completeGroq(key:string,messages:Message[],maxTokens:number,json=false):Promise<string>{
 const model=process.env.OPENAI_MODEL?.trim()||'gpt-4.1';
 const started=Date.now();
 let response:Response;
 try{
 response=await fetch('https://api.openai.com/v1/chat/completions',{
 method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(65000),
 body:JSON.stringify({model,messages,max_completion_tokens:maxTokens,...(json?{response_format:{type:'json_object'}}:{})})
 });
 }catch(e){console.warn('[editorial-ai] network/timeout',{model,elapsed:Date.now()-started});throw new ApiError('Le délai de réponse OpenAI est dépassé ou la connexion a échoué. Réessayez.',503,'UNAVAILABLE');}
 const result=await response.json().catch(()=>null);
 if(!response.ok){
 const code=String(result?.error?.code??'').slice(0,80);
 const type=String(result?.error?.type??'').slice(0,80);
 console.warn('[editorial-ai] provider rejected',{status:response.status,code,type,model,requestId:response.headers.get('x-request-id')});
 if(response.status===401||response.status===403)throw new ApiError('La clé OpenAI est refusée ou ne dispose pas des droits nécessaires.',503,'UNAVAILABLE');
 if(response.status===429)throw new ApiError(code==='insufficient_quota'?'Le crédit API OpenAI est insuffisant. Vérifiez la facturation du projet OpenAI.':'OpenAI limite temporairement les demandes. Réessayez.',429,'RATE_LIMITED');
 if(response.status===404)throw new ApiError('Le modèle OpenAI configuré est indisponible pour ce projet.',503,'UNAVAILABLE');
 if(response.status===400)throw new ApiError('OpenAI refuse les paramètres du modèle configuré. Vérifiez OPENAI_MODEL.',503,'UNAVAILABLE');
 throw new ApiError('OpenAI est temporairement indisponible.',503,'UNAVAILABLE');
 }
 const choice=result?.choices?.[0];const content=choice?.message?.content;
 if(choice?.finish_reason==='length')throw new ApiError('La réponse IA a été interrompue. Réduisez la longueur du texte ou relancez.',502,'UNAVAILABLE');
 if(typeof content!=='string'||!content.trim()){console.warn('[editorial-ai] empty response',{model,finish:choice?.finish_reason});throw new ApiError('La réponse OpenAI est vide. Relancez la génération.',502,'UNAVAILABLE');}
 return content.trim();
}
