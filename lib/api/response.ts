import { NextResponse } from 'next/server';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'INTERNAL_ERROR'
  | 'UNAVAILABLE';

export class ApiError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code: ErrorCode = 'BAD_REQUEST',
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Sanitize data for safe JSON output - removes sensitive fields */
function sanitize<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(sanitize) as T;
  
  const sensitiveKeys = [
    'password', 'token', 'secret', 'key', 'api_key', 'apikey',
    'access_token', 'refresh_token', 'authorization', 'cookie',
    'session', 'csrf', 'private_key', 'secret_key',
  ];
  
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(k => lowerKey.includes(k))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitize(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized as T;
}

export function ok<T>(data: T, status = 200, init?: ResponseInit) {
  return NextResponse.json(
    { success: true, data: sanitize(data) },
    { status, headers: { 'Cache-Control': 'private, no-store', ...init?.headers } },
  );
}

export function created<T>(data: T) {
  return NextResponse.json(
    { success: true, data: sanitize(data) },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export function fail(message: string, status = 400, code: ErrorCode = 'BAD_REQUEST', details?: unknown) {
  return NextResponse.json(
    { success: false, error: { message, code, ...(details ? { details: sanitize(details) } : {}) } },
    { status, headers: { 'Cache-Control': 'private, no-store' } },
  );
}

/** Wraps a route handler and normalizes every thrown error. */
export function handleRoute<T extends unknown[]>(
  handler: (...args: T) => Promise<Response>,
): (...args: T) => Promise<Response> {
  return async (...args: T) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof ApiError) return fail(error.message, error.status, error.code, error.details);
      console.error('[api] unexpected error', error);
      return fail('Une erreur interne est survenue.', 500, 'INTERNAL_ERROR');
    }
  };
}