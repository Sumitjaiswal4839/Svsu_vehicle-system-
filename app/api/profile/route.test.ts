import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  buildingUpsert: vi.fn(),
  profileFindUnique: vi.fn(),
  profileCreate: vi.fn(),
  profileUpdate: vi.fn(),
  guardOtpFindUnique: vi.fn(),
  guardOtpUpdateMany: vi.fn(),
  guardOtpDeleteMany: vi.fn(),
  transaction: vi.fn(),
  getAuthToken: vi.fn(),
  verifyActiveSession: vi.fn(),
  isExistingPhotoInput: vi.fn(),
  uploadPhoto: vi.fn(),
  deletePhoto: vi.fn(),
  resolveProfilePhotoFields: vi.fn(),
  hash: vi.fn(),
  loggerError: vi.fn(),
  rateLimit: vi.fn(),
  getClientIp: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    building: { upsert: mocks.buildingUpsert },
    userVehicleProfile: {
      findUnique: mocks.profileFindUnique,
      create: mocks.profileCreate,
      update: mocks.profileUpdate,
    },
    guardOtpRequest: {
      findUnique: mocks.guardOtpFindUnique,
      updateMany: mocks.guardOtpUpdateMany,
      deleteMany: mocks.guardOtpDeleteMany,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/auth', () => ({
  getAuthToken: mocks.getAuthToken,
  verifyActiveSession: mocks.verifyActiveSession,
}));
vi.mock('@/lib/cloudinary', () => ({
  deletePhoto: mocks.deletePhoto,
  isExistingPhotoInput: mocks.isExistingPhotoInput,
  resolvePhotoFields: vi.fn(async (value) => value),
  resolveProfilePhotoFields: mocks.resolveProfilePhotoFields,
  uploadPhoto: mocks.uploadPhoto,
}));
vi.mock('bcryptjs', () => ({ default: { hash: mocks.hash } }));
vi.mock('@/lib/qr', () => ({ generateSecureQR: vi.fn(() => 'secure-qr') }));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));
vi.mock('@/lib/sanitize', () => ({ sanitizeString: (value: string) => value.trim() }));
vi.mock('@/lib/rate-limit', () => ({
  ratelimit: { limit: mocks.rateLimit },
  getClientIp: mocks.getClientIp,
}));

import { POST } from './route';

const previousProfile = {
  id: 'student-1',
  name: 'Student',
  course: 'B.Tech Computer Science & Engineering',
  semester: '6th Sem',
  faculty: 'Skill Faculty of Engineering & Technology',
  rollNo: 'SVSU-1001',
  password: 'stored-hash',
  vehicleNo: 'HR 26 AB 1234',
  license: 'DL-12345',
  rcPhoto: 'stored-rc',
  idCardFront: 'stored-front',
  idCardBack: 'stored-back',
  profilePhoto: 'stored-profile',
  buildingId: 'old-building-id',
  email: null,
  emailVerifiedAt: null,
};

function requestWithProfile(payload: Record<string, unknown>) {
  return new Request('http://localhost/api/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

describe('/api/profile POST identity, guard OTP, and rate limiting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthToken.mockResolvedValue('student-session');
    mocks.verifyActiveSession.mockResolvedValue({
      isValid: true,
      role: 'student',
      userId: 'student-1',
    });
    mocks.profileFindUnique.mockResolvedValue(previousProfile);
    mocks.profileUpdate.mockResolvedValue(previousProfile);
    mocks.profileCreate.mockResolvedValue(previousProfile);
    mocks.buildingUpsert.mockResolvedValue({ id: 'server-building-2e' });
    mocks.guardOtpFindUnique.mockResolvedValue(null);
    mocks.guardOtpUpdateMany.mockResolvedValue({ count: 1 });
    mocks.guardOtpDeleteMany.mockResolvedValue({ count: 1 });
    mocks.transaction.mockImplementation((callback) =>
      callback({
        guardOtpRequest: {
          updateMany: mocks.guardOtpUpdateMany,
          deleteMany: mocks.guardOtpDeleteMany,
        },
        userVehicleProfile: {
          create: mocks.profileCreate,
          update: mocks.profileUpdate,
        },
      })
    );
    mocks.isExistingPhotoInput.mockReturnValue(true);
    mocks.resolveProfilePhotoFields.mockImplementation(async (value) => value);
    mocks.hash.mockResolvedValue('new-password-hash');
    mocks.getClientIp.mockReturnValue('203.0.113.10');
    mocks.rateLimit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
  });

  it('uses the session student id and server-derived building during profile updates', async () => {
    const response = await POST(requestWithProfile({
      name: 'Student',
      course: 'B.Tech Computer Science & Engineering',
      semester: '6th Sem',
      rollNo: 'SOMEONE-ELSE',
      password: '',
      vehicleNo: 'HR 26 AB 1234',
      license: 'DL-12345',
      faculty: 'Skill Faculty of Engineering & Technology',
      buildingId: 'Admin',
      rcPhoto: 'stored-rc',
      idCardFront: 'stored-front',
      idCardBack: 'stored-back',
      profilePhoto: 'stored-profile',
    }));

    expect(response.status).toBe(201);
    expect(mocks.profileFindUnique).toHaveBeenCalledWith({ where: { id: 'student-1' } });
    expect(mocks.profileUpdate).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'student-1' },
      data: expect.objectContaining({ buildingId: 'server-building-2e' }),
    }));
    expect(mocks.profileUpdate.mock.calls[0][0].data).not.toHaveProperty('rollNo');
  });

  it('registers with a guard-verified OTP even when email is omitted', async () => {
    mocks.getAuthToken.mockResolvedValue(null);
    mocks.profileFindUnique.mockResolvedValue(null);
    mocks.uploadPhoto.mockImplementation(async (_image, category) => `uploaded-${category}`);
    mocks.guardOtpFindUnique.mockResolvedValue({
      rollNo: 'SVSU-2002',
      purpose: 'REGISTER',
      status: 'VERIFIED',
      approvedByUserId: 'guard-1',
      verifiedAt: new Date(),
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const response = await POST(requestWithProfile({
      name: 'New Student',
      course: 'B.Tech Computer Science & Engineering',
      semester: '1st Sem',
      rollNo: 'SVSU-2002',
      password: 'StrongPass123!',
      vehicleNo: 'HR 26 AB 5678',
      faculty: 'Skill Faculty of Engineering & Technology',
      buildingId: 'Admin',
      rcPhoto: 'data:image/jpeg;base64,rc',
      idCardFront: 'data:image/jpeg;base64,front',
      idCardBack: 'data:image/jpeg;base64,back',
      profilePhoto: 'data:image/jpeg;base64,profile',
    }));

    expect(response.status).toBe(201);
    expect(mocks.profileCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        rollNo: 'SVSU-2002',
        buildingId: 'server-building-2e',
      }),
    });
    expect(mocks.guardOtpDeleteMany).toHaveBeenCalledWith({
      where: { rollNo: 'SVSU-2002', purpose: 'REGISTER' },
    });
  });

  it('rejects new registrations without a guard-verified OTP', async () => {
    mocks.getAuthToken.mockResolvedValue(null);
    mocks.profileFindUnique.mockResolvedValue(null);

    const response = await POST(requestWithProfile({
      name: 'New Student',
      course: 'B.Tech Computer Science & Engineering',
      semester: '1st Sem',
      rollNo: 'SVSU-2002',
      password: 'StrongPass123!',
      vehicleNo: 'HR 26 AB 5678',
      faculty: 'Skill Faculty of Engineering & Technology',
      rcPhoto: 'data:image/jpeg;base64,rc',
      idCardFront: 'data:image/jpeg;base64,front',
      idCardBack: 'data:image/jpeg;base64,back',
      profilePhoto: 'data:image/jpeg;base64,profile',
    }));

    expect(response.status).toBe(403);
    expect(mocks.profileCreate).not.toHaveBeenCalled();
    expect(mocks.uploadPhoto).not.toHaveBeenCalled();
  });

  it('rejects requests exceeding the registration IP rate limit', async () => {
    mocks.rateLimit.mockResolvedValueOnce({ success: false, reset: Date.now() + 60_000 });

    const response = await POST(requestWithProfile({ rollNo: 'SVSU-2002' }));

    expect(response.status).toBe(429);
    expect(mocks.rateLimit).toHaveBeenCalledWith('profile:203.0.113.10');
    expect(mocks.profileCreate).not.toHaveBeenCalled();
  });

  it('rejects weak passwords on registration', async () => {
    mocks.getAuthToken.mockResolvedValue(null);

    const response = await POST(requestWithProfile({
      name: 'New Student',
      course: 'B.Tech Computer Science & Engineering',
      semester: '1st Sem',
      rollNo: 'SVSU-2002',
      password: 'short',
      vehicleNo: 'HR 26 AB 5678',
      faculty: 'Skill Faculty of Engineering & Technology',
      rcPhoto: 'data:image/jpeg;base64,rc',
      idCardFront: 'data:image/jpeg;base64,front',
      idCardBack: 'data:image/jpeg;base64,back',
      profilePhoto: 'data:image/jpeg;base64,profile',
    }));

    expect(response.status).toBe(400);
    expect(mocks.profileCreate).not.toHaveBeenCalled();
  });
});
