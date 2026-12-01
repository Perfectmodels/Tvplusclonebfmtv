import 'server-only';

export const LWS_MEDIA_BUCKET = 'lws-mysql';

export function lwsMediaUrl(id: string): URL | null {
  const endpoint = process.env.LWS_MEDIA_URL;
  if (!endpoint || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return null;
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('Adresse de stockage LWS invalide.');
  }
  url.searchParams.set('id', id);
  return url;
}

export async function writeLwsMedia(url: URL, method: 'PUT' | 'DELETE', data?: Buffer) {
  const token = process.env.LWS_EDITORIAL_SERVICE_KEY;
  if (!token) throw new Error('Clé de stockage LWS manquante.');
  const response = await fetch(url, {
    method,
    headers: {'X-TVPlus-Media-Key': token, 'Content-Type': 'image/webp'},
    body: data ? new Uint8Array(data) : undefined,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Stockage MySQL indisponible.');
}
