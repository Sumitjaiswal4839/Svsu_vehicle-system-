import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRateLimiter } from './rate-limit';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

describe('database-backed rate limiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows five requests and blocks further attempts in the same window', async () => {
    const counts = new Map<string, number>();
    const limiter = createRateLimiter(async (key) => {
      const count = (counts.get(key) || 0) + 1;
      counts.set(key, count);
      return count;
    });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(limiter.limit('guard:127.0.0.1')).resolves.toMatchObject({
        success: true,
      });
    }

    await expect(limiter.limit('guard:127.0.0.1')).resolves.toMatchObject({
      success: false,
    });
  });

  it('allows requests again after the 15-minute window expires', async () => {
    const counts = new Map<string, number>();
    const limiter = createRateLimiter(async (key) => {
      const count = (counts.get(key) || 0) + 1;
      counts.set(key, count);
      return count;
    });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await limiter.limit('guard:127.0.0.1');
    }

    vi.advanceTimersByTime(15 * 60 * 1000);

    await expect(limiter.limit('guard:127.0.0.1')).resolves.toMatchObject({
      success: true,
    });
  });
});
