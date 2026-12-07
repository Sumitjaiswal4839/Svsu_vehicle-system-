import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  process.env.JWT_SECRET = 'entry-qr-test-secret-that-is-only-used-in-tests';

  return {
    userFindUnique: vi.fn(),
    entryFindUnique: vi.fn(),
    entryFindFirst: vi.fn(),
    entryCreate: vi.fn(),
    profileFindUnique: vi.fn(),
    verifyActiveSession: vi.fn(),
    logToCSV: vi.fn(),
    uploadPhoto: vi.fn(),
    logAudit: vi.fn(),
  };
});

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    entryRecord: {
      findUnique: mocks.entryFindUnique,
      findFirst: mocks.entryFindFirst,
      create: mocks.entryCreate,
    },
    userVehicleProfile: { findUnique: mocks.profileFindUnique },
  },
}));
vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));
vi.mock('@/lib/csv', () => ({ logToCSV: mocks.logToCSV }));
vi.mock('@/lib/cloudinary', () => ({
  uploadPhoto: mocks.uploadPhoto,
  resolvePhotoFields: vi.fn(async (value) => value),
  resolveProfilePhotoFields: vi.fn(async (value) => value),
}));
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }));

import { POST } from './route';
import { generateSecureQR, QR_ALREADY_USED_ERROR } from '@/lib/qr';

describe('POST /api/entry QR replay protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyActiveSession.mockResolvedValue({ isValid: true, userId: 'guard-1', role: 'GUARD' });
    mocks.userFindUnique.mockResolvedValue({
      role: 'GUARD',
      isAuthorized: true,
      buildingId: 'building-1',
    });
    mocks.entryFindUnique.mockResolvedValue(null);
    mocks.entryFindFirst.mockResolvedValue(null);
    mocks.profileFindUnique.mockResolvedValue({
      id: 'student-1',
      vehicleNo: 'HR 26 AB 1234',
      name: 'Student',
    });
  });

  it('rejects student sessions before creating an entry', async () => {
    mocks.verifyActiveSession.mockResolvedValue({ isValid: true, userId: 'student-1', role: 'student' });

    const response = await POST(
      new Request('http://localhost/api/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isTemporary: true, visitorName: 'Test Visitor' }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
    expect(mocks.entryCreate).not.toHaveBeenCalled();
  });

  it('rejects a guard without an assigned building', async () => {
    mocks.userFindUnique.mockResolvedValue({
      role: 'GUARD',
      isAuthorized: true,
      buildingId: null,
    });

    const response = await POST(
      new Request('http://localhost/api/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrCodeString: generateSecureQR({ p: 'student-1', v: 'HR 26 AB 1234' }) }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Guard is not assigned to a building.');
    expect(mocks.entryCreate).not.toHaveBeenCalled();
  });

  it('rejects a QR nonce that has already authorized an entry', async () => {
    mocks.entryFindUnique.mockResolvedValueOnce({ id: 'existing-entry' });

    const response = await POST(
      new Request('http://localhost/api/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qrCodeString: generateSecureQR({ p: 'student-1', v: 'HR 26 AB 1234' }),
        }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe(QR_ALREADY_USED_ERROR);
    expect(mocks.entryCreate).not.toHaveBeenCalled();
  });

  it('rejects student profile entries that bypass the QR pass', async () => {
    const response = await POST(
      new Request('http://localhost/api/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: 'student-1' }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe('A current student QR pass is required.');
    expect(mocks.entryCreate).not.toHaveBeenCalled();
  });

  it('rejects a duplicate nonce when simultaneous requests race', async () => {
    const uniqueError = Object.assign(new Error('Unique constraint failed'), {
      code: 'P2002',
      meta: { target: ['qrNonce'] },
    });
    mocks.entryCreate.mockRejectedValueOnce(uniqueError);

    const response = await POST(
      new Request('http://localhost/api/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qrCodeString: generateSecureQR({ p: 'student-1', v: 'HR 26 AB 1234' }),
        }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe(QR_ALREADY_USED_ERROR);
  });
});
