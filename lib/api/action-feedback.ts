import {randomUUID} from 'node:crypto';
type State='success'|'error';
type RequestLike={method:string;url:string};
const MUTATIONS=new Set(['POST','PUT','PATCH','DELETE']);
function label(path:string,method:string):{success:string;pending:string;title:string}{
 const p=path.toLowerCase();
 if(p.endsWith('/articles/generate'))return {success:'Contenu généré. Relisez-le avant de l’enregistrer.',pending:'Génération du contenu…',title:'Rédaction'};
 if(p.endsWith('/articles/assist'))return {success:'Suggestions éditoriales prêtes.',pending:'Préparation des suggestions…',title:'Assistance éditoriale'};
 if(p.endsWith('/veille/remix'))return {success:'Proposition de remix générée.',pending:'Génération du remix…',title:'Veille éditoriale'};
 if(p.endsWith('/contact'))return {success:'Votre message a bien été transmis à TV+ Afrique.',pending:'Envoi de votre message…',title:'Contact'};
 if(p.endsWith('/newsletter'))return {success:'Votre inscription à la newsletter est enregistrée.',pending:'Enregistrement de votre inscription…',title:'Newsletter'};
 if(p.endsWith('/questions'))return {success:'Votre question a bien été transmise.',pending:'Envoi de votre question…',title:'Question'};
 if(p.endsWith('/premium/payment'))return {success:'Votre demande de paiement a été prise en compte. Le statut sera confirmé après vérification.',pending:'Vérification de votre demande de paiement…',title:'Paiement'};
 if(/\/articles(?:\/|$)/.test(p))return {success:method==='POST'?'Article créé et enregistré.':method==='DELETE'?'Article supprimé.':'Modifications de l’article enregistrées.',pending:method==='POST'?'Création de l’article…':'Enregistrement de l’article…',title:'Articles'};
 if(/\/episodes?(?:\/|$)|\/replays?(?:\/|$)/.test(p))return {success:method==='DELETE'?'Replay supprimé.':'Replay enregistré.',pending:'Mise à jour du replay…',title:'Replays'};
 if(/\/media(?:\/|$)/.test(p))return {success:method==='DELETE'?'Média supprimé.':'Média ajouté à la médiathèque.',pending:'Traitement du média…',title:'Médiathèque'};
 if(/\/categories?(?:\/|$)/.test(p))return {success:method==='DELETE'?'Rubrique supprimée.':'Rubrique enregistrée.',pending:'Enregistrement de la rubrique…',title:'Rubriques'};
 if(/\/shows?(?:\/|$)|\/programs?(?:\/|$)/.test(p))return {success:method==='DELETE'?'Émission supprimée.':'Émission enregistrée.',pending:'Enregistrement de l’émission…',title:'Émissions'};
 if(/\/users?(?:\/|$)|\/roles?(?:\/|$)/.test(p))return {success:method==='DELETE'?'Accès supprimé.':'Modifications des accès enregistrées.',pending:'Mise à jour des accès…',title:'Utilisateurs'};
 if(/\/ads?(?:\/|$)|advertis/.test(p))return {success:method==='DELETE'?'Publicité supprimée.':'Publicité enregistrée.',pending:'Enregistrement de la publicité…',title:'Publicités'};
 if(/\/homepage|\/settings|\/seo/.test(p))return {success:'Configuration enregistrée.',pending:'Enregistrement de la configuration…',title:'Configuration'};
 if(/\/live|\/restream|\/sprout/.test(p))return {success:'Configuration de diffusion mise à jour.',pending:'Mise à jour de la diffusion…',title:'Diffusion'};
 return {success:method==='DELETE'?'Suppression effectuée.':'Opération enregistrée avec succès.',pending:'Traitement de votre demande…',title:'TV+ Afrique'};
}
export function actionFeedback(request:RequestLike,state:State,message?:string){
 if(!MUTATIONS.has(request.method.toUpperCase()))return null;
 const path=new URL(request.url).pathname,meta=label(path,request.method.toUpperCase());
 return {id:randomUUID(),state,title:state==='success'?'Opération réussie':state==='error'?'Opération impossible':meta.title,message:(message||meta.success).slice(0,400),pending:meta.pending,at:new Date().toISOString()};
}
export function attachActionFeedback(response:Response,feedback:ReturnType<typeof actionFeedback>){
 if(!feedback)return response;
 const headers=new Headers(response.headers);
 headers.set('X-TVPlus-Action-Id',feedback.id);
 headers.set('X-TVPlus-Action-State',feedback.state);
 headers.set('X-TVPlus-Action-Title',feedback.title);
 headers.set('X-TVPlus-Action-Message',feedback.message);
 headers.set('X-TVPlus-Action-At',feedback.at);
 headers.set('Cache-Control','private, no-store');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
