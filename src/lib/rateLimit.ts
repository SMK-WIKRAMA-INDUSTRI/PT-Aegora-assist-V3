import { NextResponse } from 'next/server';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  __aegoraRateLimitStore?: Map<string, RateLimitEntry>;
};

const store = globalForRateLimit.__aegoraRateLimitStore ?? new Map<string, RateLimitEntry>();
globalForRateLimit.__aegoraRateLimitStore = store;

/**
 * Extracts a client identifier from standard proxy/request headers.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'local-client';
}

/**
 * Sliding/fixed-window in-memory rate limiter keyed by route and client IP.
 */
export function checkRateLimit(
  req: Request,
  bucket: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}`;

  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) store.delete(k);
    }
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  store.set(key, existing);
  return { allowed: true, remaining: Math.max(0, limit - existing.count), resetAt: existing.resetAt };
}

export function rateLimitExceededResponse(resetAt: number, locale: 'id' | 'en' = 'id') {
  const retryAfterSec = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  const message =
    locale === 'en'
      ? `Too many requests. Please try again in ${retryAfterSec} seconds.`
      : `Terlalu banyak permintaan. Silakan coba lagi dalam ${retryAfterSec} detik.`;

  return NextResponse.json(
    { error: message, retryAfter: retryAfterSec },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSec),
      },
    }
  );
}
