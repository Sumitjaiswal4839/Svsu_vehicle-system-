import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = 'student-login-unit-test-secret-key';
  return {
    rateLimit: vi.fn(),
    getClientIp: vi.fn(),
    profileFindUnique: vi.fn(),
    profileUpdate: vi.fn(),
    sessionCreate: vi.fn(),
    compare: vi.fn(),
    loggerError: vi.fn(),
  };
});

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ 'user-agent': 'vitest' })),
}));
vi.mock('@/lib/rate-limit', () => ({
  ratelimit: { limit: mocks.rateLimit },
  getClientIp: mocks.getClientIp,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userVehicleProfile: {
      findUnique: mocks.profileFindUnique,
      update: mocks.profileUpdate,
    },
    session: { create: mocks.sessionCreate },
  },
}));
vi.mock('bcryptjs', () => ({ default: { compare: mocks.compare } }));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { POST } from './route';

describe('POST /api/auth/student/login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue('203.0.113.11');
    mocks.rateLimit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
    mocks.profileFindUnique.mockResolvedValue(null);
  });

  it('enforces per-roll-number rate limit in addition to IP rate limit', async () => {
    mocks.rateLimit
      .mockResolvedValueOnce({ success: true, reset: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, reset: Date.now() + 120_000 });

    const response = await POST(
      new Request('http://localhost/api/auth/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollNo: ' SVSU-1001 ', password: 'StrongPass123!' }),
      })
    );

    expect(response.status).toBe(429);
    expect(mocks.rateLimit).toHaveBeenNthCalledWith(1, 'student:203.0.113.11');
    expect(mocks.rateLimit).toHaveBeenNthCalledWith(2, 'student:roll:svsu-1001');
    expect(mocks.profileFindUnique).not.toHaveBeenCalled();
  });
});
