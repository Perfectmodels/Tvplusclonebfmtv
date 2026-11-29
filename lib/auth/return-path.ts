export function safeReturnPath(input:unknown,fallback='/compte'){
 if(typeof input!=='string'||!input.startsWith('/')||input.startsWith('//')||/[\\\u0000-\u001f]/.test(input))return fallback;
 try{
  const u=new URL(input,'https://tvplus.invalid');
  if(u.origin!=='https://tvplus.invalid'||!/^\/(direct|compte|admin(?:-v2)?)(\/|$)/.test(u.pathname))return fallback;
  return u.pathname.replace(/^\/admin-v2(?=\/|$)/,'/admin')+u.search;
 }catch{return fallback;}
}
