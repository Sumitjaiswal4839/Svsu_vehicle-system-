import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = 'guard-otp-desk-test-secret-value';
  return {
    verifyActiveSession: vi.fn(),
    userFindUnique: vi.fn(),
    guardOtpFindMany: vi.fn(),
    guardOtpFindUnique: vi.fn(),
    guardOtpUpdateMany: vi.fn(),
    guardOtpUpdate: vi.fn(),
    resolveProfilePhotoFields: vi.fn(),
    logAudit: vi.fn(),
    loggerError: vi.fn(),
  };
});

vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    guardOtpRequest: {
      findMany: mocks.guardOtpFindMany,
      findUnique: mocks.guardOtpFindUnique,
      updateMany: mocks.guardOtpUpdateMany,
      update: mocks.guardOtpUpdate,
    },
  },
}));
vi.mock('@/lib/cloudinary', () => ({
  resolveProfilePhotoFields: mocks.resolveProfilePhotoFields,
}));
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { GET, PATCH } from './route';
import { encryptGuardOtpCode, hashGuardOtp } from '@/lib/guard-otp';

describe('/api/guard/otp-requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyActiveSession.mockResolvedValue({
      isValid: true,
      userId: 'guard-1',
      role: 'GUARD',
    });
    mocks.userFindUnique.mockResolvedValue({
      id: 'guard-1',
      role: 'GUARD',
      isAuthorized: true,
      username: 'GateGuard1',
    });
    mocks.resolveProfilePhotoFields.mockImplementation(async (profile) => ({
      ...profile,
      profilePhoto: 'https://signed.example/selfie.jpg',
      idCardFront: 'https://signed.example/id.jpg',
    }));
  });

  it('rejects students from accessing the guard OTP desk', async () => {
    mocks.verifyActiveSession.mockResolvedValue({
      isValid: true,
      userId: 'student-1',
      role: 'student',
    });

    const response = await GET(new Request('http://localhost/api/guard/otp-requests'));
    expect(response.status).toBe(403);
  });

  it('hides otpCode while PENDING and reveals it once APPROVED', async () => {
    const encrypted = encryptGuardOtpCode('482910');
    mocks.guardOtpFindMany.mockResolvedValue([
      {
        id: 'req-pending',
        purpose: 'RESET_PASSWORD',
        rollNo: 'SVSU-1001',
        studentName: 'Student One',
        vehicleNo: 'HR 26 AB 1234',
        faculty: 'Engineering',
        course: 'B.Tech',
        semester: '6th',
        email: null,
        selfiePhoto: null,
        idCardFront: null,
        status: 'PENDING',
        approvedBy: null,
        approvedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        createdAt: new Date(),
        encryptedCode: encrypted,
        profile: {
          id: 'p1',
          name: 'Student One',
          rollNo: 'SVSU-1001',
          vehicleNo: 'HR 26 AB 1234',
          faculty: 'Engineering',
          course: 'B.Tech',
          semester: '6th',
          email: null,
          profilePhoto: 'raw-selfie',
          idCardFront: 'raw-id',
          rcPhoto: 'raw-rc',
        },
      },
      {
        id: 'req-approved',
        purpose: 'REGISTER',
        rollNo: 'SVSU-1002',
        studentName: 'Student Two',
        vehicleNo: 'HR 26 CD 5678',
        faculty: 'Engineering',
        course: 'B.Tech',
        semester: '1st',
        email: null,
        selfiePhoto: 'data:image/jpeg;base64,abc',
        idCardFront: 'data:image/jpeg;base64,def',
        status: 'APPROVED',
        approvedBy: { username: 'GateGuard1' },
        approvedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
        createdAt: new Date(),
        encryptedCode: encrypted,
        profile: null,
      },
    ]);

    const response = await GET(new Request('http://localhost/api/guard/otp-requests'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.requests[0].otpCode).toBeNull();
    expect(body.requests[0].selfiePhoto).toBe('https://signed.example/selfie.jpg');
    expect(body.requests[1].otpCode).toBe('482910');
  });

  it('reveals and audits the OTP when guard approves a pending request', async () => {
    const encrypted = encryptGuardOtpCode('918273');
    mocks.guardOtpFindUnique.mockResolvedValue({
      id: 'req-1',
      purpose: 'RESET_PASSWORD',
      rollNo: 'SVSU-1001',
      status: 'PENDING',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      encryptedCode: encrypted,
      codeHash: hashGuardOtp('SVSU-1001', 'RESET_PASSWORD', '918273'),
      approvedAt: null,
    });
    mocks.guardOtpUpdateMany.mockResolvedValue({ count: 1 });

    const response = await PATCH(
      new Request('http://localhost/api/guard/otp-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: 'req-1', action: 'APPROVE' }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('APPROVED');
    expect(body.otpCode).toBe('918273');
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'OTP_APPROVED', userId: 'guard-1' })
    );
  });
});
