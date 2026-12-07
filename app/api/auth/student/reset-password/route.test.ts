import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = 'reset-password-guard-otp-test-secret';
  return {
    rateLimit: vi.fn(),
    getClientIp: vi.fn(),
    profileFindFirst: vi.fn(),
    profileUpdate: vi.fn(),
    guardOtpFindUnique: vi.fn(),
    guardOtpUpdateMany: vi.fn(),
    guardOtpDeleteMany: vi.fn(),
    sessionDeleteMany: vi.fn(),
    transaction: vi.fn(),
    logAudit: vi.fn(),
    hash: vi.fn(),
    loggerError: vi.fn(),
  };
});

vi.mock('@/lib/rate-limit', () => ({
  ratelimit: { limit: mocks.rateLimit },
  getClientIp: mocks.getClientIp,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userVehicleProfile: {
      findFirst: mocks.profileFindFirst,
      update: mocks.profileUpdate,
    },
    guardOtpRequest: {
      findUnique: mocks.guardOtpFindUnique,
      updateMany: mocks.guardOtpUpdateMany,
      deleteMany: mocks.guardOtpDeleteMany,
    },
    session: { deleteMany: mocks.sessionDeleteMany },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }));
vi.mock('bcryptjs', () => ({ default: { hash: mocks.hash } }));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { POST } from './route';
import { hashGuardOtp } from '@/lib/guard-otp';

function resetRequest(body: Record<string, unknown>) {
  return new Request('http://localhost/api/auth/student/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/auth/student/reset-password', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue('203.0.113.5');
    mocks.rateLimit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
    mocks.profileFindFirst.mockResolvedValue({ id: 'student-1', rollNo: 'SVSU-1001' });
    mocks.guardOtpFindUnique.mockResolvedValue(null);
    mocks.guardOtpUpdateMany.mockResolvedValue({ count: 1 });
    mocks.guardOtpDeleteMany.mockResolvedValue({ count: 1 });
    mocks.profileUpdate.mockResolvedValue({});
    mocks.sessionDeleteMany.mockResolvedValue({ count: 2 });
    mocks.transaction.mockImplementation((cb) =>
      cb({
        guardOtpRequest: {
          updateMany: mocks.guardOtpUpdateMany,
          deleteMany: mocks.guardOtpDeleteMany,
        },
        userVehicleProfile: { update: mocks.profileUpdate },
        session: { deleteMany: mocks.sessionDeleteMany },
      })
    );
    mocks.hash.mockResolvedValue('hashed-new-pw');
  });

  it('rate-limits by both IP and normalized roll number', async () => {
    mocks.rateLimit
      .mockResolvedValueOnce({ success: true, reset: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, reset: Date.now() + 60_000 });

    const response = await POST(
      resetRequest({
        rollNo: ' SVSU-1001 ',
        vehicleNo: 'HR 26 AB 1234',
        otp: '123456',
        newPassword: 'StrongPass123!',
      })
    );

    expect(response.status).toBe(429);
    expect(mocks.rateLimit).toHaveBeenNthCalledWith(1, 'reset:203.0.113.5');
    expect(mocks.rateLimit).toHaveBeenNthCalledWith(2, 'reset:roll:svsu-1001');
    expect(mocks.profileFindFirst).not.toHaveBeenCalled();
  });

  it('enforces the unified 12-64 character password rule', async () => {
    const response = await POST(
      resetRequest({
        rollNo: 'SVSU-1001',
        vehicleNo: 'HR 26 AB 1234',
        otp: '123456',
        newPassword: 'Pass123!',
      })
    );

    expect(response.status).toBe(400);
    expect(mocks.profileFindFirst).not.toHaveBeenCalled();
  });

  it('rejects reset when guard has not approved the OTP yet', async () => {
    mocks.guardOtpFindUnique.mockResolvedValue({
      id: 'otp-1',
      rollNo: 'SVSU-1001',
      purpose: 'RESET_PASSWORD',
      status: 'PENDING',
      approvedByUserId: null,
      approvedAt: null,
      consumedAt: null,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      codeHash: hashGuardOtp('SVSU-1001', 'RESET_PASSWORD', '654321'),
    });

    const response = await POST(
      resetRequest({
        rollNo: 'SVSU-1001',
        vehicleNo: 'HR 26 AB 1234',
        otp: '654321',
        newPassword: 'StrongPass123!',
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.profileUpdate).not.toHaveBeenCalled();
  });

  it('resets password, revokes all sessions, and omits student name after guard approval', async () => {
    mocks.guardOtpFindUnique.mockResolvedValue({
      id: 'otp-1',
      rollNo: 'SVSU-1001',
      purpose: 'RESET_PASSWORD',
      status: 'APPROVED',
      approvedByUserId: 'guard-1',
      approvedAt: new Date(),
      consumedAt: null,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      codeHash: hashGuardOtp('SVSU-1001', 'RESET_PASSWORD', '654321'),
    });

    const response = await POST(
      resetRequest({
        rollNo: 'SVSU-1001',
        vehicleNo: 'HR 26 AB 1234',
        otp: '654321',
        newPassword: 'StrongPass123!',
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).not.toHaveProperty('name');
    expect(mocks.profileUpdate).toHaveBeenCalledWith({
      where: { id: 'student-1' },
      data: { password: 'hashed-new-pw' },
    });
    expect(mocks.sessionDeleteMany).toHaveBeenCalledWith({
      where: { profileId: 'student-1' },
    });
  });
});
