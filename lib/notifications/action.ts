import type {AdminNoticeKind,AdminNoticeInput} from './server';
type Resource={label:string;href:string;deletedTitle:string;deletedMessage:string};
const resources:Record<string,Resource>={
 articles:{label:'article',href:'/admin-v2/articles',deletedTitle:'Article supprimé',deletedMessage:'L’article a été retiré du catalogue éditorial.'},
 categories:{label:'rubrique',href:'/admin-v2/categories',deletedTitle:'Rubrique supprimée',deletedMessage:'La rubrique a été supprimée de l’arborescence.'},
 shows:{label:'émission',href:'/admin-v2/shows',deletedTitle:'Émission supprimée',deletedMessage:'L’émission a été supprimée du catalogue.'},
 episodes:{label:'replay',href:'/admin-v2/replays',deletedTitle:'Replay supprimé',deletedMessage:'Le replay a été retiré de la bibliothèque et du site public.'},
 sproutvideo:{label:'vidéo SproutVideo',href:'/admin-v2/media',deletedTitle:'Vidéo supprimée',deletedMessage:'La vidéo a été supprimée de SproutVideo.'},
 sprout:{label:'vidéo SproutVideo',href:'/admin-v2/media',deletedTitle:'Vidéo supprimée',deletedMessage:'La vidéo a été supprimée de SproutVideo.'},
 media:{label:'média',href:'/admin-v2/media',deletedTitle:'Média supprimé',deletedMessage:'Le média a été supprimé de la médiathèque.'},
 'editorial-media':{label:'média éditorial',href:'/admin-v2/editorial-media',deletedTitle:'Média supprimé',deletedMessage:'Le média éditorial a été supprimé.'},
 ads:{label:'publicité',href:'/admin-v2/advertising',deletedTitle:'Publicité supprimée',deletedMessage:'La publicité a été supprimée.'},
 users:{label:'compte',href:'/admin-v2/utilisateurs',deletedTitle:'Compte supprimé',deletedMessage:'Le compte utilisateur a été supprimé.'},
 roles:{label:'rôle',href:'/admin-v2/roles',deletedTitle:'Rôle supprimé',deletedMessage:'Le rôle a été supprimé.'},
 live:{label:'configuration du direct',href:'/admin-v2/live',deletedTitle:'Configuration supprimée',deletedMessage:'La configuration de diffusion a été supprimée.'},
 restream:{label:'connexion Restream',href:'/admin-v2/live',deletedTitle:'Restream déconnecté',deletedMessage:'Le compte Restream a été déconnecté de la régie TV+ Afrique.'},
 veille:{label:'veille éditoriale',href:'/admin-v2/veille',deletedTitle:'Élément supprimé',deletedMessage:'L’élément de veille a été supprimé.'},
 homepage:{label:'configuration de l’accueil',href:'/admin-v2/homepage',deletedTitle:'Bloc supprimé',deletedMessage:'Le bloc de la page d’accueil a été supprimé.'},
 premium:{label:'offre Premium',href:'/admin-v2/premium',deletedTitle:'Offre supprimée',deletedMessage:'L’offre Premium a été supprimée.'},
 whatsapp:{label:'élément WhatsApp',href:'/admin-v2/whatsapp',deletedTitle:'Élément supprimé',deletedMessage:'L’élément WhatsApp a été supprimé.'},
 seo:{label:'paramètre SEO',href:'/admin-v2/seo',deletedTitle:'Paramètre supprimé',deletedMessage:'Le paramètre SEO a été supprimé.'},
 studio:{label:'contenu Studio',href:'/admin-v2/studio',deletedTitle:'Contenu supprimé',deletedMessage:'Le contenu a été supprimé du Studio.'},
};
function record(value:unknown):Record<string,unknown>{return value&&typeof value==='object'?value as Record<string,unknown>:{};}
function errorMessage(body:unknown,status:number,requestId:string){
 const error=record(record(body).error),serverMessage=typeof error.message==='string'?error.message.trim():'';
 if(status===401)return 'Votre session a expiré. Reconnectez-vous pour continuer.';
 if(status===403)return serverMessage||'Votre rôle ne permet pas d’effectuer cette action.';
 if(status===404)return serverMessage||'Cet élément est introuvable ou n’est plus disponible.';
 if(status===409)return serverMessage||'Cette action entre en conflit avec une modification récente. Actualisez les données avant de réessayer.';
 if(status===429)return serverMessage||'Trop de demandes ont été effectuées. Attendez quelques instants avant de réessayer.';
 if(status>=500)return 'Le serveur n’a pas pu terminer cette action. Réessayez. Référence : '+requestId.slice(0,8);
 return serverMessage||'La demande n’a pas abouti. Vérifiez les informations puis réessayez.';
}
function workflowCopy(action:string):{title:string;message:string}|null{
 const values:Record<string,{title:string;message:string}>={
  submit:{title:'Article envoyé en validation',message:'L’article a été transmis à la rédaction en chef.'},
  approve:{title:'Article approuvé',message:'L’article a été validé par la rédaction.'},
  publish:{title:'Article publié',message:'L’article est maintenant publié sur le site TV+ Afrique.'},
  schedule:{title:'Publication programmée',message:'La date de publication a bien été enregistrée.'},
  revert:{title:'Brouillon restauré',message:'L’article est repassé au statut brouillon.'},
  archive:{title:'Article archivé',message:'L’article a été retiré de la publication et archivé.'},
  restore:{title:'Article restauré',message:'L’article a été restauré dans le circuit éditorial.'},
  activate:{title:'Article réactivé',message:'L’article est de nouveau actif.'},
  deactivate:{title:'Article désactivé',message:'L’article a été retiré de la publication.'},
 };
 return values[action]??null;
}
export function buildAdminActionNotice(input:{requestId:string;method:string;path:string;status:number;responseBody:unknown;requestBody:unknown}):AdminNoticeInput{
 const parts=input.path.replace(/^\/api\/admin-v2\/?/,'').split('/').filter(Boolean);
 const key=parts[0]||'studio',resource=resources[key]??{label:'élément',href:'/admin-v2',deletedTitle:'Élément supprimé',deletedMessage:'L’élément a été supprimé.'};
 const body=record(input.requestBody),result=record(record(input.responseBody).data),method=input.method.toUpperCase();
 let kind:AdminNoticeKind='success',title='Action effectuée',message='Votre demande a été exécutée.',action=method.toLowerCase();
 if(input.path.includes('/sproutvideo/')&&input.path.endsWith('/status')&&input.status>=400){
  kind='error';title='Traitement vidéo échoué';message=errorMessage(input.responseBody,input.status,input.requestId);action='video_processing_failed';
 }else if(input.status>=400||record(input.responseBody).success===false){
  kind='error';title=input.status===401?'Session expirée':input.status===403?'Action non autorisée':input.status===409?'Conflit détecté':input.status>=500?'Service indisponible':'Action non effectuée';
  message=errorMessage(input.responseBody,input.status,input.requestId);action='failed_'+action;
 }else if(input.status===202){
  kind='info';title='Traitement lancé';message='Le serveur a accepté la demande. Le traitement se poursuit en arrière-plan.';action='processing';
 }else if(parts.includes('workflow')){
  const copy=workflowCopy(typeof body.action==='string'?body.action:'');if(copy){title=copy.title;message=copy.message;action='workflow_'+String(body.action);}
 }else if((key==='sproutvideo'||key==='sprout')&&parts.includes('status')&&result.state==='deployed'){
  if(result.selectable===false){kind='warning';title='Vidéo prête mais non intégrable';message=typeof result.warning==='string'?result.warning:'La vidéo est prête, mais ses paramètres SproutVideo empêchent son intégration publique.';action='video_ready_with_warning';}
  else{title='Vidéo prête';message='La vidéo « '+(typeof result.title==='string'?result.title:'')+' » est prête dans la vidéothèque SproutVideo.';action='video_ready';}
 }else if((key==='sproutvideo'||key==='sprout')&&parts.includes('upload-token')){
  kind='info';title='Téléversement préparé';message='Le serveur a préparé l’autorisation d’envoi. Vous pouvez commencer le transfert vers SproutVideo.';action='prepare_upload';
 }else if(key==='articles'&&method==='POST'&&parts.length===1){
  if(body.publish_now===true||result.status==='published'){title='Article publié';message='L’article a été publié sur le site TV+ Afrique.';action='publish';}
  else if(body.submit_for_review===true||result.status==='in_review'){title='Article envoyé en validation';message='L’article a été transmis à la rédaction en chef.';action='submit';}
  else{title='Brouillon enregistré';message='Le brouillon a bien été créé dans la rédaction.';action='create_draft';}
 }else if(key==='articles'&&method==='POST'&&parts.includes('generate')){
  title='Brouillon généré';message='Le brouillon généré par le serveur est prêt à être relu.';action='article_generated';
 }else if(key==='articles'&&method==='POST'){
  title='Assistance rédactionnelle terminée';message='Les suggestions de rédaction sont prêtes à être relues.';action='article_assist';
 }else if(key==='sprout'&&parts.includes('poster')){
  title='Vignette mise à jour';message='La vignette de la vidéo a été mise à jour dans SproutVideo.';action='video_poster_update';
 }else if(key==='seo'&&parts.includes('suggestions')){
  title='Suggestions SEO générées';message='Les propositions SEO ont été préparées par le serveur.';action='seo_suggestions';
 }else if(key==='studio'&&body.action==='transition'){
  const target=typeof body.target==='string'?body.target:'';
  title=target==='published'?'Contenu publié':target==='scheduled'?'Contenu programmé':target==='archived'?'Contenu archivé':'Statut du contenu mis à jour';
  message=target==='archived'?'Le contenu a été retiré de la diffusion et archivé.':target==='published'?'Le contenu est maintenant publié.':target==='scheduled'?'La publication du contenu a été programmée.':'Le statut du contenu a été modifié.';action='studio_'+target;
 }else if(method==='DELETE'){
  title=resource.deletedTitle;message=resource.deletedMessage;action='delete';
 }else if(method==='POST'){
  title='Création enregistrée';message='Le nouvel élément a bien été créé dans '+resource.label+'.';action='create';
  if(key==='veille'){title='Contenu préparé';message='Le contenu de veille a été traité par le serveur et peut être vérifié.';}
  if(key==='restream'){title='Connexion Restream mise à jour';message='La configuration Restream a été mise à jour.';}
 }else if(method==='PATCH'||method==='PUT'){
  title='Modifications enregistrées';message='Les modifications de '+resource.label+' ont bien été enregistrées.';action='update';
 }
 return {requestId:input.requestId,kind,title,message,action,resource:key,href:resource.href};
}
