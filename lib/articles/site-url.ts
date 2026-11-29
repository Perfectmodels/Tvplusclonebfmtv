import 'server-only';
/** Domaine de production vérifié : le domaine racine redirige en 308 vers www. */
export function canonicalSiteUrl(){return 'https://www.tvplusafrique.com';}
export async function getSiteUrl(){return canonicalSiteUrl();}
