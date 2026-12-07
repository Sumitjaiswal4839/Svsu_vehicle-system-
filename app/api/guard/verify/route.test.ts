import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verifyActiveSession: vi.fn(),
  userFindUnique: vi.fn(),
  entryFindUnique: vi.fn(),
  profileFindUnique: vi.fn(),
  verifySecureQR: vi.fn(),
  resolveProfilePhotoFields: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    entryRecord: { findUnique: mocks.entryFindUnique },
    userVehicleProfile: { findUnique: mocks.profileFindUnique },
  },
}));
vi.mock('@/lib/qr', () => ({
  QR_ALREADY_USED_ERROR: 'This QR pass has already been used.',
  verifySecureQR: mocks.verifySecureQR,
}));
vi.mock('@/lib/cloudinary', () => ({
  resolveProfilePhotoFields: mocks.resolveProfilePhotoFields,
}));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { GET } from './route';

describe('GET /api/guard/verify', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects students with 403', async () => {
    mocks.verifyActiveSession.mockResolvedValue({
      isValid: true,
      userId: 'student-1',
      role: 'student',
    });

    const response = await GET(new Request('http://localhost/api/guard/verify?qr=abc'));
    expect(response.status).toBe(403);
  });

  it('allows an authorized guard to verify a valid student QR pass', async () => {
    mocks.verifyActiveSession.mockResolvedValue({
      isValid: true,
      userId: 'guard-1',
      role: 'GUARD',
    });
    mocks.userFindUnique.mockResolvedValue({ role: 'GUARD', isAuthorized: true });
    mocks.verifySecureQR.mockReturnValue({
      isValid: true,
      payload: { p: 'student-1', v: 'HR 30 AB 1234', jti: 'nonce-1' },
    });
    mocks.entryFindUnique.mockResolvedValue(null);
    mocks.profileFindUnique.mockResolvedValue({
      id: 'student-1',
      name: 'Krishan',
      course: 'B. Tech',
      semester: '6',
      rollNo: '23ugbce09132',
      vehicleNo: 'HR 30 AB 1234',
      profilePhoto: null,
      faculty: 'SFET',
    });
    mocks.resolveProfilePhotoFields.mockImplementation(async (profile) => profile);

    const response = await GET(new Request('http://localhost/api/guard/verify?qr=valid-token'));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.rollNo).toBe('23ugbce09132');
  });
});
