import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  hashOtp: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    studentEmailOtp: {
      findUnique: mocks.findUnique,
      updateMany: mocks.updateMany,
    },
  },
}));
vi.mock('@/lib/rate-limit', () => ({
  getClientIp: () => '127.0.0.1',
  ratelimit: { limit: mocks.limit },
}));
vi.mock('@/lib/student-email', () => ({
  hashStudentEmailOtp: mocks.hashOtp,
}));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { POST } from './route';

function requestWithBody(body: unknown) {
  return new Request('http://localhost/api/auth/student/email-otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('/api/auth/student/email-otp/verify', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.limit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
    mocks.findUnique.mockResolvedValue({
      id: 'otp-1',
      email: 'student@example.com',
      rollNo: 'SVSU-2002',
      codeHash: 'a'.repeat(64),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      verifiedAt: null,
      consumedAt: null,
    });
    mocks.hashOtp.mockReturnValue('a'.repeat(64));
    mocks.updateMany.mockResolvedValue({ count: 1 });
  });

  it('marks the matching active code as verified', async () => {
    const response = await POST(requestWithBody({
      email: 'Student@Example.com',
      rollNo: 'SVSU-2002',
      code: '012345',
    }));

    expect(response.status).toBe(200);
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'otp-1',
        codeHash: 'a'.repeat(64),
      }),
      data: { verifiedAt: expect.any(Date) },
    }));
  });

  it('does not accept a code requested for a different roll number', async () => {
    const response = await POST(requestWithBody({
      email: 'student@example.com',
      rollNo: 'SVSU-9999',
      code: '012345',
    }));

    expect(response.status).toBe(400);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it('counts incorrect codes toward the attempt limit', async () => {
    mocks.hashOtp.mockReturnValue('b'.repeat(64));

    const response = await POST(requestWithBody({
      email: 'student@example.com',
      rollNo: 'SVSU-2002',
      code: '012345',
    }));

    expect(response.status).toBe(400);
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { attempts: { increment: 1 } },
    }));
  });
});
