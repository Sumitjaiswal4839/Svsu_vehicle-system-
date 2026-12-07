import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = 'guard-otp-unit-test-secret-value';
  return {
    rateLimit: vi.fn(),
    getClientIp: vi.fn(),
    profileFindUnique: vi.fn(),
    profileFindFirst: vi.fn(),
    guardOtpUpsert: vi.fn(),
    guardOtpDeleteMany: vi.fn(),
    guardOtpFindUnique: vi.fn(),
    guardOtpUpdateMany: vi.fn(),
    loggerError: vi.fn(),
  };
});

vi.mock('@/lib/rate-limit', () => ({
  ratelimit: { limit: mocks.rateLimit },
  ipBurstRatelimit: { limit: mocks.rateLimit },
  getClientIp: mocks.getClientIp,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userVehicleProfile: {
      findUnique: mocks.profileFindUnique,
      findFirst: mocks.profileFindFirst,
    },
    guardOtpRequest: {
      upsert: mocks.guardOtpUpsert,
      deleteMany: mocks.guardOtpDeleteMany,
      findUnique: mocks.guardOtpFindUnique,
      updateMany: mocks.guardOtpUpdateMany,
    },
  },
}));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { POST as requestOtp } from './request/route';
import { POST as verifyOtp } from './verify/route';
import { decryptGuardOtpCode, hashGuardOtp } from '@/lib/guard-otp';

describe('Guard OTP request and verify endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue('203.0.113.9');
    mocks.rateLimit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
    mocks.guardOtpDeleteMany.mockResolvedValue({ count: 0 });
    mocks.guardOtpUpsert.mockResolvedValue({});
    mocks.guardOtpUpdateMany.mockResolvedValue({ count: 1 });
  });

  it('returns identical generic 200 response for unknown RESET_PASSWORD roll numbers without creating a challenge', async () => {
    mocks.profileFindFirst.mockResolvedValue(null);

    const response = await requestOtp(
      new Request('http://localhost/api/auth/student/guard-otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'RESET_PASSWORD',
          rollNo: 'SVSU-9999',
          vehicleNo: 'HR 26 AB 9999',
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.guardOtpUpsert).not.toHaveBeenCalled();
  });

  it('encrypts the OTP code on REGISTER request so only the guard desk can decrypt it', async () => {
    mocks.profileFindUnique.mockResolvedValue(null);

    const response = await requestOtp(
      new Request('http://localhost/api/auth/student/guard-otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'REGISTER',
          name: 'Aarav Sharma',
          rollNo: 'SVSU-2026',
          vehicleNo: 'HR 26 AB 1234',
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.guardOtpUpsert).toHaveBeenCalledTimes(1);
    const created = mocks.guardOtpUpsert.mock.calls[0][0].create;
    expect(created.status).toBe('PENDING');
    expect(decryptGuardOtpCode(created.encryptedCode)).toMatch(/^\d{6}$/);
  });

  it('blocks OTP verification until a guard approves the request', async () => {
    mocks.guardOtpFindUnique.mockResolvedValue({
      id: 'req-1',
      rollNo: 'SVSU-2026',
      purpose: 'REGISTER',
      status: 'PENDING',
      approvedByUserId: null,
      approvedAt: null,
      consumedAt: null,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      codeHash: hashGuardOtp('SVSU-2026', 'REGISTER', '123456'),
    });

    const response = await verifyOtp(
      new Request('http://localhost/api/auth/student/guard-otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'REGISTER',
          rollNo: 'SVSU-2026',
          code: '123456',
        }),
      })
    );

    expect(response.status).toBe(403);
  });

  it('verifies OTP once guard has approved it', async () => {
    mocks.guardOtpFindUnique.mockResolvedValue({
      id: 'req-1',
      rollNo: 'SVSU-2026',
      purpose: 'REGISTER',
      status: 'APPROVED',
      approvedByUserId: 'guard-1',
      approvedAt: new Date(),
      consumedAt: null,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      codeHash: hashGuardOtp('SVSU-2026', 'REGISTER', '123456'),
    });

    const response = await verifyOtp(
      new Request('http://localhost/api/auth/student/guard-otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'REGISTER',
          rollNo: 'SVSU-2026',
          code: '123456',
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.guardOtpUpdateMany).toHaveBeenCalled();
  });
});
