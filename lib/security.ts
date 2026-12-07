/** Security utilities for input validation and sanitization */

/** Sanitize string input - removes potentially dangerous characters */
export function sanitizeString(input: string, maxLength = 1000): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .trim()
    .slice(0, maxLength)
    .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
    .replace(/[<>]/g, ''); // Remove basic HTML brackets
}

/** Sanitize HTML - keeps only safe tags */
export function sanitizeHtml(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/** Validate UUID format */
export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

/** Validate email format */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Validate URL - only HTTPS allowed for external */
export function isValidUrl(value: string, requireHttps = true): boolean {
  try {
    const url = new URL(value);
    if (requireHttps && url.protocol !== 'https:') return false;
    // Block localhost and private IPs in production
    if (process.env.NODE_ENV === 'production') {
      const hostname = url.hostname;
      if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return false;
      if (/^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Validate file upload - check MIME type and extension */
export function isValidFileType(fileName: string, allowedMimes: string[]): boolean {
  const ext = fileName.slice(fileName.lastIndexOf('.') + 1).toLowerCase();
  const mimeMap: Record<string, string[]> = {
    jpg: ['image/jpeg'], jpeg: ['image/jpeg'],
    png: ['image/png'],
    webp: ['image/webp'],
    gif: ['image/gif'],
    mp4: ['video/mp4'],
    pdf: ['application/pdf'],
  };
  const mimes = mimeMap[ext] || [];
  return mimes.some(m => allowedMimes.includes(m));
}

/** Generate secure random token */
export function generateToken(length = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, b => chars[b % chars.length]).join('');
}

/** Hash token for storage (using Web Crypto API) */
export async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

/** Verify constant-time string comparison */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/** CSRF token management */
const CSRF_HEADER = 'x-csrf-token';
const CSRF_COOKIE = 'csrf_token';

export function generateCsrfToken(): string {
  return generateToken(32);
}

export function setCsrfCookie(response: Response, token: string): void {
  response.headers.append('Set-Cookie', `${CSRF_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600`);
}

export function getCsrfToken(request: Request): string | null {
  // Check header first
  const headerToken = request.headers.get(CSRF_HEADER);
  if (headerToken) return headerToken;
  
  // Check cookie
  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const match = cookieHeader.match(new RegExp(`${CSRF_COOKIE}=([^;]+)`));
    if (match) return match[1];
  }
  return null;
}

export function validateCsrfToken(request: Request, expectedToken: string): boolean {
  const token = getCsrfToken(request);
  return token ? constantTimeEqual(token, expectedToken) : false;
}

/** Security headers for manual use */
export const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: https: blob:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
} as const;

export function applySecurityHeaders(headers: Headers): void {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
}

/** Environment validation at startup */
export function validateEnvironment(): { valid: boolean; errors: string[] } {
  const required = [
    'SUPABASE_URL',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_SECRET_KEY',
  ];
  
  const errors: string[] = [];
  for (const key of required) {
    if (!process.env[key]) {
      errors.push(`Missing required environment variable: ${key}`);
    }
  }
  
  // Warn about optional but recommended
  const recommended = [
    'LWS_EDITORIAL_API_URL',
    'LWS_EDITORIAL_SERVICE_KEY',
    'BLOB_READ_WRITE_TOKEN',
  ];
  
  for (const key of recommended) {
    if (!process.env[key]) {
      console.warn(`[SECURITY] Optional env var not set: ${key}`);
    }
  }
  
  return { valid: errors.length === 0, errors };
}