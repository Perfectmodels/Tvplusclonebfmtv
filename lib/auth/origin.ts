import type {NextRequest} from 'next/server';

const PUBLIC_HOSTS = new Set(['tvplusafrique.com', 'www.tvplusafrique.com']);

export function isSameAuthOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin || request.headers.get('sec-fetch-site') === 'cross-site') return false;

  const host = request.headers.get('host')?.toLowerCase();
  if (host && PUBLIC_HOSTS.has(host)) return origin === 'https://' + host;

  return origin === request.nextUrl.origin;
}
