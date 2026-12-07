import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const AUTH_BUDGET_MS = 6000;

// Rate limiting store (in-memory, resets on deploy)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const RATE_LIMIT_MAX = 100; // requests per window
const API_RATE_LIMIT_MAX = 30; // stricter for APIs

// Suspicious patterns to block
const SUSPICIOUS_PATTERNS = [
  // SQL injection
  /(\bunion\b.*\bselect\b|\bselect\b.*\bunion\b)/i,
  /(\binsert\b|\bupdate\b|\bdelete\b|\bdrop\b|\balter\b|\bcreate\b|\bexec\b).*\bfrom\b/i,
  /('|;|--|\bor\b|\band\b)\s*\d+\s*=\s*\d+/i,
  /\b(benchmark|sleep|waitfor)\s*\(/i,
  
  // XSS
  /<script[^>]*>.*<\/script>/i,
  /javascript:/i,
  /on\w+\s*=/i,
  /<iframe/i,
  /<object/i,
  /<embed/i,
  
  // Path traversal
  /\.\.\//,
  /\.\.\\/,
  
  // Scanner bots
  /\b(nmap|nikto|sqlmap|wpscan|dirb|gobuster|zap|burp|acunetix|nessus)\b/i,
];

// Known bad user agents
const BAD_USER_AGENTS = [
  /bot/i, /crawler/i, /spider/i, /scraper/i, /scan/i,
  /curl/i, /wget/i, /python/i, /go-http/i, /java/i,
  /postman/i, /insomnia/i, /httpclient/i,
];

// Sensitive files/folders that must NEVER be accessible via HTTP
const SENSITIVE_PATHS = [
  /^\/\.git(\/|$)/,           // .git folder
  /^\/\.env(\.|$)/,           // .env files
  /^\/\.htaccess$/,           // Apache config
  /^\/\.htpasswd$/,           // Password file
  /^\/\.npmrc$/,              // npm config
  /^\/\.gitignore$/,          // Git ignore
  /^\/\.gitattributes$/,      // Git attributes
  /^\/\.gitmodules$/,         // Git submodules
  /^\/\.github(\/|$)/,        // GitHub workflows
  /^\/\.vscode(\/|$)/,        // VS Code settings
  /^\/\.idea(\/|$)/,          // IntelliJ settings
  /^\/docker-compose\.ya?ml$/, // Docker compose
  /^\/Dockerfile/,            // Docker file
  /^\/package(-lock)?\.json$/, // Package files (info disclosure)
  /^\/yarn\.lock$/,           // Yarn lock
  /^\/pnpm-lock\.yaml$/,      // pnpm lock
  /^\/\.well-known\/security\.txt$/, // Security.txt (ok but we control it)
  /^\/server\.ts$/,           // Server entry
  /^\/next\.config/,          // Next config
  /^\/tsconfig\.json$/,       // TypeScript config
  /^\/\.eslint/,              // ESLint config
  /^\/\.prettier/,            // Prettier config
];

// Trusted paths that don't need strict rate limiting
const TRUSTED_PATHS = ['/api/health', '/robots.txt', '/sitemap.xml', '/rss.xml'];

function isSensitivePath(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  return SENSITIVE_PATHS.some(pattern => pattern.test(pathname));
}

function isSuspicious(request: NextRequest): string | null {
  // First check for sensitive path access
  if (isSensitivePath(request)) {
    return `blocked sensitive path: ${request.nextUrl.pathname}`;
  }
  
  const url = request.nextUrl.toString();
  const ua = request.headers.get('user-agent') || '';
  const body = request.method !== 'GET' ? request.nextUrl.searchParams.toString() : '';
  
  // Check user agent
  for (const pattern of BAD_USER_AGENTS) {
    if (pattern.test(ua)) return `blocked UA: ${ua.slice(0, 50)}`;
  }
  
  // Check URL and params for suspicious patterns
  const checkString = url + ' ' + body;
  for (const pattern of SUSPICIOUS_PATTERNS) {
    if (pattern.test(checkString)) {
      return `suspicious pattern: ${pattern.source.slice(0, 50)}`;
    }
  }
  
  return null;
}

function getClientIp(request: NextRequest): string {
  // Check various proxy headers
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

function unavailable(request: NextRequest, message = 'Service momentanément indisponible.') {
  const headers = { 'Cache-Control': 'private, no-store', 'Retry-After': '15' };
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAVAILABLE', message } },
      { status: 503, headers }
    );
  }
  return new NextResponse(
    `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TV+ Afrique — Service indisponible</title><main style="max-width:38rem;margin:15vh auto;padding:24px;font-family:system-ui"><h1>Service indisponible</h1><p>${message}</p><button onclick="location.reload()">Réessayer</button></main></html>`,
    { status: 503, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

function addSecurityHeaders(response: NextResponse, isApi = false) {
  let storageOrigin = '';
  try { const url = new URL(process.env.SUPABASE_URL ?? ''); if(url.protocol==='https:'&&!url.username&&!url.password)storageOrigin=' '+url.origin; } catch { /* no external storage configured */ }
  // Content Security Policy
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: https: blob:",
    "connect-src 'self' https://www.google-analytics.com https://analytics.google.com"+storageOrigin,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "media-src 'self' blob: data:",
  ].join('; ');
  
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  
  // HSTS (only in production with HTTPS)
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  // Remove server header
  response.headers.delete('Server');
  response.headers.delete('X-Powered-By');
  
  // Cache control for API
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
  
  // 1. Block suspicious requests
  const suspicious = isSuspicious(request);
  if (suspicious) {
    console.warn(`[SECURITY] Blocked ${ip}: ${suspicious} - ${request.nextUrl.pathname}`);
    return new NextResponse('Forbidden', { status: 403 });
  }
  
  // 2. Rate limiting
  if (!isTrusted) {
    const { allowed, retryAfter } = checkRateLimit(ip, isApi);
    if (!allowed) {
      console.warn(`[SECURITY] Rate limited ${ip} on ${request.nextUrl.pathname}`);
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
  
  // 4. Auth check for protected routes
  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  
  if (!(request.method==='GET' && request.nextUrl.pathname==='/api/public/fil-actu') && url && key && request.cookies.getAll().some(c => c.name.startsWith('sb-') && c.name.includes('-auth-token'))) {
    const controller = new AbortController();
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    
    try {
      const db = createServerClient(url, key, {
        global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, controller.signal]) : controller.signal }) },
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(items) {
            if (!active) return;
            items.forEach(({ name, value }) => request.cookies.set(name, value));
            response = NextResponse.next({ request });
            items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
            response.headers.set('Cache-Control', 'private, no-store');
          },
        },
      });
      
      const result = await Promise.race([
        db.auth.getUser(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => { active = false; controller.abort(); reject(new Error('auth_timeout')); }, AUTH_BUDGET_MS);
        }),
      ]);
      
      if (result.error && (!result.error.status || result.error.status >= 500 || result.error.status === 429)) {
        console.warn('[middleware] auth temporarily unavailable', result.error.status ?? 'network');
        return unavailable(request);
      }
    } catch {
      console.warn('[middleware] auth request failed or exceeded budget');
      return unavailable(request);
    } finally {
      active = false;
      if (timer) clearTimeout(timer);
      controller.abort();
    }
  }
  
  // The anonymous feed has its own public cache headers; never override private APIs.
  return addSecurityHeaders(response, isApi && !(request.method==='GET' && request.nextUrl.pathname==='/api/public/fil-actu'));
}

export const config = {
  matcher: [
    '/admin/:path*', '/admin-v2/:path*', '/compte/:path*',
    '/direct/paiement/:path*', '/direct/recette/:path*', '/reinitialiser-mot-de-passe',
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.css$|.*\\.js$|.*\\.woff2$).*)',
  ],
};