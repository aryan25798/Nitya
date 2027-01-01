interface Bucket {
  timestamps: number[];
}

declare global {
  // eslint-disable-next-line no-var
  var __nityadhamRateBuckets: Map<string, Bucket> | undefined;
}

function getBuckets(): Map<string, Bucket> {
  if (!globalThis.__nityadhamRateBuckets) {
    globalThis.__nityadhamRateBuckets = new Map();
  }
  return globalThis.__nityadhamRateBuckets;
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  backend: 'upstash_redis' | 'memory';
};

export function getRateLimitBackend(): 'upstash_redis' | 'memory' {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? 'upstash_redis' : 'memory';
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const buckets = getBuckets();
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    buckets.set(key, bucket);
    return { allowed: false, remaining: 0, resetAt: oldest + windowMs, backend: 'memory' };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  // Periodic lightweight cleanup to prevent unbounded growth
  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      const fresh = b.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) buckets.delete(k);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    resetAt: now + windowMs,
    backend: 'memory',
  };
}

/**
 * Distributed rate limiter backed by Upstash Redis REST pipeline when
 * UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN are configured.
 * Gracefully falls back to in-memory limiting when unset or unreachable.
 */
export async function checkRateLimitAsync(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    return checkRateLimit(key, maxRequests, windowMs);
  }

  const redisKey = `nd:rl:${key}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);

  try {
    const res = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['PEXPIRE', redisKey, String(windowMs), 'NX'],
        ['PTTL', redisKey],
      ]),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Upstash HTTP ${res.status}`);
    }

    const data = (await res.json()) as Array<{ result?: number; error?: string }>;
    const count = Number(data[0]?.result ?? 1);
    const pttl = Number(data[2]?.result ?? windowMs);
    const resetAt = Date.now() + (pttl > 0 ? pttl : windowMs);

    return {
      allowed: count <= maxRequests,
      remaining: Math.max(0, maxRequests - count),
      resetAt,
      backend: 'upstash_redis',
    };
  } catch (err) {
    // Structured fallback log without exposing credentials
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'rate_limit_redis_fallback',
        reason: err instanceof Error ? err.message : 'redis_unreachable',
        timestamp: new Date().toISOString(),
      })
    );
    return checkRateLimit(key, maxRequests, windowMs);
  } finally {
    clearTimeout(timer);
  }
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]!.trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}
