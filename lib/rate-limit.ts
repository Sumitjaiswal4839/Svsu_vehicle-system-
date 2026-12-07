import { createHash, randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';

const defaultWindowMs = 15 * 60 * 1000;
const defaultMaxAttempts = 5;
const rateLimitPrefix = 'RATE_LIMIT:';

type IncrementCounter = (key: string, now: number, cleanupExpired: boolean) => Promise<number>;

interface RateLimiterOptions {
  maxAttempts?: number;
  windowMs?: number;
}

export function createRateLimiter(
  incrementCounter: IncrementCounter,
  now: () => number = Date.now,
  options: RateLimiterOptions = {}
) {
  const windowMs = options.windowMs ?? defaultWindowMs;
  const maxAttempts = options.maxAttempts ?? defaultMaxAttempts;

  return {
    async limit(identifier: string) {
      const currentTime = now();
      const windowStart = Math.floor(currentTime / windowMs) * windowMs;
      const digest = createHash('sha256').update(identifier).digest('hex');
      const key = `${rateLimitPrefix}${windowStart}:${digest}`;
      const count = await incrementCounter(key, currentTime, shouldCleanupCounters());

      return {
        success: count <= maxAttempts,
        reset: windowStart + windowMs,
      };
    },
  };
}

let requestsSinceCleanup = 0;
function shouldCleanupCounters(): boolean {
  requestsSinceCleanup += 1;
  if (requestsSinceCleanup >= 100) {
    requestsSinceCleanup = 0;
    return true;
  }
  return requestsSinceCleanup === 1;
}

async function incrementDatabaseCounter(key: string, now: number, cleanupExpired: boolean): Promise<number> {
  const timestamp = new Date(now);
  const expiration = new Date(now - 2 * defaultWindowMs);
  const rows = await prisma.$queryRaw<Array<{ value: string }>>`
    WITH expired AS (
      DELETE FROM "SystemSetting"
      WHERE ${cleanupExpired}
        AND "key" LIKE ${`${rateLimitPrefix}%`}
        AND "updatedAt" < ${expiration}
      RETURNING "key"
    ),
    counter AS (
      INSERT INTO "SystemSetting" ("id", "key", "value", "updatedAt")
      VALUES (${randomUUID()}, ${key}, '1', ${timestamp})
      ON CONFLICT ("key") DO UPDATE
      SET "value" = ("SystemSetting"."value"::integer + 1)::text,
          "updatedAt" = EXCLUDED."updatedAt"
      RETURNING "value"
    )
    SELECT "value" FROM counter
  `;
  const count = Number(rows[0]?.value);
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new Error('Rate-limit counter returned an invalid value.');
  }
  return count;
}

export const ratelimit = createRateLimiter(incrementDatabaseCounter);

export const ipBurstRatelimit = createRateLimiter(incrementDatabaseCounter, Date.now, {
  maxAttempts: 30,
});

export function getClientIp(request: Request): string {
  const headers = request.headers;
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (
    headers.get('x-real-ip') ||
    headers.get('cf-connecting-ip') ||
    forwarded ||
    '127.0.0.1'
  );
}
