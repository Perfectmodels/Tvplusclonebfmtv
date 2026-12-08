import { NextResponse, type NextRequest } from 'next/server';

const RATE_LIMIT_WINDOW = 60_000;
const RATE_LIMIT_MAX = 100;
const API_RATE_LIMIT_MAX = 30;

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

function checkRateLimit(ip: string, isApi: boolean): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const key = `${ip}:${isApi ? 'api' : 'web'}`;
  const limit = isApi ? API_RATE_LIMIT_MAX : RATE_LIMIT_MAX;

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
    "connect-src 'self' https://www.google-analytics.com https://analytics.google.com",
    "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://videos.sproutvideo.com https://player.vimeo.com https://www.facebook.com https://www.tiktok.com https://geo.dailymotion.com",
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
  const isTrusted = TRUSTED_PATHS.some(p => request.nextUrl.pathname.startsWith(p));

  // 1. Block sensitive paths
  if (isSensitivePath(request)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  // 2. Rate limiting
  if (!isTrusted) {
    const { allowed, retryAfter } = checkRateLimit(ip, isApi);
    if (!allowed) {
      const response = new NextResponse('Trop de requêtes', { status: 429 });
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
  return addSecurityHeaders(response, isApi);
}

export const config = {
  matcher: [
    '/admin/:path*', '/admin-v2/:path*', '/compte/:path*',
    '/direct/paiement/:path*', '/direct/recette/:path*', '/reinitialiser-mot-de-passe',
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.css$|.*\\.js$|.*\\.woff2$).*)',
  ],
};
