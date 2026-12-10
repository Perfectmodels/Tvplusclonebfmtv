import { NextResponse, type NextRequest } from 'next/server';

const RATE_LIMIT_WINDOW = 60_000;
const MAX_BUCKETS=12000;
let lastSweep=0;
const CACHEABLE_PUBLIC_APIS=new Set(['/api/public/fil-actu','/api/articles','/api/news-24-7','/api/public/alerts']);

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

const SENSITIVE_PATHS = [
  /^\/\.git(\/|$)/,
  /^\/\.env(\.|$)/,
  /^\/\.htaccess$/,
  /^\/\.htpasswd$/,
  /^\/\.npmrc$/,
  /^\/\.gitignore$/,
  /^\/\.gitattributes$/,
  /^\/\.github(\/|$)/,
  /^\/\.vscode(\/|$)/,
  /^\/\.idea(\/|$)/,
  /^\/server\.ts$/,
  /^\/next\.config/,
  /^\/tsconfig\.json$/,
  /^\/package(-lock)?\.json$/,
];

const TRUSTED_PATHS = ['/api/health', '/robots.txt', '/sitemap.xml', '/rss.xml'];

function isSensitivePath(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  return SENSITIVE_PATHS.some(pattern => pattern.test(pathname));
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp;
  return 'unknown';
}

function checkRateLimit(ip: string, bucket:string, limit:number): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const key = `${ip}:${bucket}`;
  if(now-lastSweep>RATE_LIMIT_WINDOW||rateLimitMap.size>=MAX_BUCKETS){for(const [k,v] of rateLimitMap)if(v.resetAt<=now)rateLimitMap.delete(k);lastSweep=now;}
  if(rateLimitMap.size>=MAX_BUCKETS&&!rateLimitMap.has(key))return {allowed:false,retryAfter:60};

  const record = rateLimitMap.get(key);
  if (!record || now > record.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return { allowed: true };
  }

  if (record.count >= limit) {
    return { allowed: false, retryAfter: Math.ceil((record.resetAt - now) / 1000) };
  }

  record.count++;
  return { allowed: true };
}

function addSecurityHeaders(response: NextResponse, isApi = false) {
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: https: blob:",
    "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://api.sproutvideo.com",
    "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://videos.sproutvideo.com https://player.restream.io https://player.vimeo.com https://www.facebook.com https://www.tiktok.com https://geo.dailymotion.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "media-src 'self' blob: data:",
  ].join('; ');

  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.delete('Server');
  response.headers.delete('X-Powered-By');

  if (isApi) {
    response.headers.set('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    response.headers.set('Pragma', 'no-cache');
  }

  return response;
}

export async function middleware(request: NextRequest) {
  const ip = getClientIp(request);
  const isApi = request.nextUrl.pathname.startsWith('/api/');
  const isTrusted = TRUSTED_PATHS.includes(request.nextUrl.pathname);

  // 1. Block sensitive paths
  if (isSensitivePath(request)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const path=request.nextUrl.pathname;
  // Reject only obvious bulk scanners, not legitimate search engines or social previews.
  if(/^(?:\/wp-(?:admin|login\.php|content)|\/xmlrpc\.php|\/phpmyadmin|\/\.aws|\/\.ssh|\/vendor\/phpunit)(?:\/|$)/i.test(path))return new NextResponse('Not found',{status:404});
  const method=request.method.toUpperCase();
  const read=method==='GET'||method==='HEAD';
  const publicCache=read&&CACHEABLE_PUBLIC_APIS.has(path);
  // Preserve old search URLs without making the homepage dynamic.
  if(path==='/'&&request.nextUrl.searchParams.has('q')){const dest=new URL('/recherche',request.url);dest.search=request.nextUrl.search;return addSecurityHeaders(NextResponse.redirect(dest,307));}
  // Static assets never consume a visitor's request budget.
  const asset=!isApi&&!/^\/admin(?:-v2)?(?:\/|$)/.test(path)&&/\.(?:webp|avif|svg|ico|woff2?|ttf|jpeg|jpg|png|css|js|mp4|mp3)$/i.test(path);
  const limits=path==='/api/article-reads'?['views',90] as const:path==='/api/assistant'?['public-assistant',6] as const:path==='/api/search'?['search',25] as const:path==='/api/admin-v2/veille/remix'?['watch-remix',30] as const:path==='/api/admin-v2/articles/generate'||path==='/api/admin-v2/articles/assist'?['ai',12] as const:path==='/api/admin-v2/sproutvideo/upload-token'&&!read?['video-upload-token',6] as const:path==='/api/admin-v2/media'&&!read?['uploads',20] as const:isApi&&!read?['api-write',60] as const:isApi?['api-read',120] as const:['web',180] as const;
  // Instance-local safety net. Edge WAF provides regional throttling ahead of functions.
  if (!isTrusted&&!asset) {
    const { allowed, retryAfter } = checkRateLimit(ip,limits[0],limits[1]);
    if (!allowed) {
      const response = isApi?NextResponse.json({success:false,error:{message:'Trop de requêtes. Réessayez dans un instant.',code:'RATE_LIMITED'}},{status:429}):new NextResponse('Trop de requêtes',{status:429});
      response.headers.set('Cache-Control','private, no-store');
      response.headers.set('Retry-After', String(retryAfter || 60));
      return addSecurityHeaders(response, isApi);
    }
  }

  // 3. Admin redirect
  if (/^\/admin(?:\/|$)/.test(request.nextUrl.pathname)) {
    const destination = new URL('/admin-v2' + request.nextUrl.pathname.slice(6), request.url);
    destination.search = request.nextUrl.search;
    const response = NextResponse.redirect(destination, 307);
    return addSecurityHeaders(response);
  }

  let response = NextResponse.next({ request });
  return addSecurityHeaders(response, isApi&&!publicCache);
}

export const config = {
  matcher: [
    '/admin/:path*', '/admin-v2/:path*', '/compte/:path*',
    '/direct/paiement/:path*', '/direct/recette/:path*', '/reinitialiser-mot-de-passe',
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.css$|.*\\.js$|.*\\.woff2$).*)',
  ],
};
