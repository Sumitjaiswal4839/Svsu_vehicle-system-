import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  rateLimit: vi.fn(),
  getClientIp: vi.fn(),
  verifyActiveSession: vi.fn(),
  profileFindUnique: vi.fn(),
  feedbackCreate: vi.fn(),
}));

vi.mock('@/lib/rate-limit', () => ({
  ratelimit: { limit: mocks.rateLimit },
  getClientIp: mocks.getClientIp,
}));
vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userVehicleProfile: { findUnique: mocks.profileFindUnique },
    feedback: { create: mocks.feedbackCreate },
  },
}));

import { POST } from './route';

describe('POST /api/feedback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue('203.0.113.20');
    mocks.rateLimit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
    mocks.feedbackCreate.mockImplementation(async ({ data }) => data);
  });

  it('derives rollNo and name from the authenticated student session rather than request body', async () => {
    mocks.verifyActiveSession.mockResolvedValue({
      isValid: true,
      userId: 'student-1',
      role: 'student',
    });
    mocks.profileFindUnique.mockResolvedValue({
      rollNo: 'SVSU-2026',
      name: 'Verified Student',
    });

    const response = await POST(
      new Request('http://localhost/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: 5,
          comment: 'Great app',
          rollNo: 'SPOOFED-999',
          source: 'APP',
        }),
      })
    );

    expect(response.status).toBe(201);
    expect(mocks.feedbackCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        rollNo: 'SVSU-2026',
        name: 'Verified Student',
        rating: 5,
      }),
    });
  });
});
