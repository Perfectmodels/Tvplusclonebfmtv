import { NextRequest } from 'next/server';
import { ApiError } from './response';

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS=12000;
let lastSweep=0;

/**
 * Limiteur en mémoire, adapté à une instance unique.
 * En production multi-instances, remplacer par Supabase/Redis (table `rate_limits`).
 */
export function rateLimit(request: NextRequest, { limit = 5, windowMs = 60_000, prefix = 'global', identity }: { limit?: number; windowMs?: number; prefix?: string; identity?: string } = {}) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';
  const key = `${prefix}:${identity ? `user:${identity}` : `ip:${ip}`}`;
  const now = Date.now();
  if(now-lastSweep>60_000||buckets.size>=MAX_BUCKETS){for(const [k,v] of buckets)if(v.resetAt<=now)buckets.delete(k);lastSweep=now;}
  if(buckets.size>=MAX_BUCKETS&&!buckets.has(key))throw new ApiError('Service occupé. Réessayez dans un instant.',429,'RATE_LIMITED');
  const bucket = buckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (bucket.count >= limit) {
    throw new ApiError('Trop de requêtes. Réessayez dans un instant.', 429, 'RATE_LIMITED');
  }
  bucket.count += 1;

}
