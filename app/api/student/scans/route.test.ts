import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verifyActiveSession: vi.fn(),
  rateLimit: vi.fn(),
  profileFindUnique: vi.fn(),
  entryFindFirst: vi.fn(),
  entryCreate: vi.fn(),
  buildingUpsert: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));
vi.mock('@/lib/rate-limit', () => ({ ratelimit: { limit: mocks.rateLimit } }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userVehicleProfile: { findUnique: mocks.profileFindUnique },
    entryRecord: { findFirst: mocks.entryFindFirst, create: mocks.entryCreate },
    building: { upsert: mocks.buildingUpsert },
  },
}));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { POST } from './route';

describe('POST /api/student/scans', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyActiveSession.mockResolvedValue({
      isValid: true,
      userId: 'student-1',
      role: 'student',
    });
    mocks.rateLimit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
  });

  it('rejects requests exceeding the per-student rate limit', async () => {
    mocks.rateLimit.mockResolvedValueOnce({ success: false, reset: Date.now() + 60_000 });

    const response = await POST(
      new Request('http://localhost/api/student/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ENTRY', buildingCode: 'MAIN GATE' }),
      })
    );

    expect(response.status).toBe(429);
    expect(mocks.rateLimit).toHaveBeenCalledWith('student-scan:student-1');
    expect(mocks.profileFindUnique).not.toHaveBeenCalled();
  });

  it('records an ENTRY scan at MAIN GATE for a logged-in student', async () => {
    mocks.profileFindUnique.mockResolvedValueOnce({
      id: 'student-1',
      name: 'Krishan',
      rollNo: '23ugbce09132',
      faculty: 'SFET',
      course: 'B. Tech',
      semester: '6',
      vehicleNo: 'HR 30 AB 1234',
    });
    mocks.entryFindFirst.mockResolvedValueOnce(null);
    mocks.buildingUpsert.mockResolvedValueOnce({
      id: 'b-main',
      code: 'MAIN GATE',
      name: 'Campus Main Gate (North)',
    });
    mocks.entryCreate.mockResolvedValueOnce({
      id: 'entry-1',
      building: { id: 'b-main', code: 'MAIN GATE', name: 'Campus Main Gate (North)' },
    });

    const response = await POST(
      new Request('http://localhost/api/student/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ENTRY', buildingCode: 'MAIN GATE' }),
      })
    );

    expect(response.status).toBe(201);
    expect(mocks.entryCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          profileId: 'student-1',
          buildingId: 'b-main',
          isTemporary: false,
        }),
      })
    );
  });
});
