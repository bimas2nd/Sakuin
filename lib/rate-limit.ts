import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type Bucket = { count: number; resetAt: number };

const store = new Map<string, Bucket>();

const DEFAULT_WINDOW_MS = 10 * 60 * 1000;

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || "";
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || "";
const HAS_REDIS = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

const limitersByWindow = new Map<string, Ratelimit>();
let redisClient: Redis | null = null;

function getRedisClient(): Redis | null {
  if (!HAS_REDIS) return null;
  if (!redisClient) {
    redisClient = new Redis({ url: UPSTASH_URL, token: UPSTASH_TOKEN });
  }
  return redisClient;
}

function getRatelimit(max: number, windowMs: number): Ratelimit {
  const cacheKey = `${max}:${windowMs}`;
  const existing = limitersByWindow.get(cacheKey);
  if (existing) return existing;
  const client = getRedisClient();
  if (!client) throw new Error("Redis not configured");
  const rl = new Ratelimit({
    redis: client,
    limiter: Ratelimit.slidingWindow(max, `${Math.max(1, Math.round(windowMs / 1000))} s`),
    prefix: "sakuin:rl",
    analytics: false,
  });
  limitersByWindow.set(cacheKey, rl);
  return rl;
}

export async function rateLimit(
  key: string,
  max: number,
  windowMs: number = DEFAULT_WINDOW_MS
): Promise<{ ok: boolean; retryAfter: number }> {
  if (HAS_REDIS) {
    try {
      const rl = getRatelimit(max, windowMs);
      const result = await rl.limit(key);
      return {
        ok: result.success,
        retryAfter: result.success
          ? 0
          : Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
      };
    } catch {
      // Kalau Redis error, biarkan request jalan (fail-open)
    }
  }

  const now = Date.now();
  const bucket = store.get(key);

  if (!bucket || bucket.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }

  if (bucket.count >= max) {
    return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { ok: true, retryAfter: 0 };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "unknown";
}

// Mencegah Map membengkak: bersihkan bucket yang sudah kedaluwarsa berkala.
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
let lastCleanup = Date.now();

export function cleanupExpiredBuckets() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) store.delete(key);
  }
}
