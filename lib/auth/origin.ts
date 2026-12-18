import type {NextRequest} from 'next/server';

// Passenger may expose an internal HTTP origin while the browser uses HTTPS.
export function validAuthOrigin(request:NextRequest) {
  const origin=request.headers.get('origin');
  if(!origin||origin==='null'||request.headers.get('sec-fetch-site')==='cross-site')return false;
  const host=request.headers.get('host')?.toLowerCase().replace(/:443$/,'');
  if(host==='www.tvplusafrique.com'||host==='tvplusafrique.com'){
    return origin==='https://'+host;
  }
  return origin===request.nextUrl.origin;
}
