import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  deleteMany: vi.fn(),
  upsert: vi.fn(),
  sendEmail: vi.fn(),
  isConfigured: vi.fn(),
  hashOtp: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    studentEmailOtp: {
      deleteMany: mocks.deleteMany,
      upsert: mocks.upsert,
    },
  },
}));
vi.mock('@/lib/rate-limit', () => ({
  getClientIp: () => '127.0.0.1',
  ratelimit: { limit: mocks.limit },
}));
vi.mock('@/lib/student-email', () => ({
  hashStudentEmailOtp: mocks.hashOtp,
  isGmailApiConfigured: mocks.isConfigured,
  sendStudentEmailOtp: mocks.sendEmail,
}));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { POST } from './route';

function requestWithBody(body: unknown) {
  return new Request('http://localhost/api/auth/student/email-otp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('/api/auth/student/email-otp/send', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isConfigured.mockReturnValue(true);
    mocks.limit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
    mocks.deleteMany.mockResolvedValue({ count: 0 });
    mocks.upsert.mockResolvedValue({ id: 'otp-1' });
    mocks.hashOtp.mockReturnValue('hashed-otp');
    mocks.sendEmail.mockResolvedValue(undefined);
  });

  it('sends and stores a normalized, expiring email verification challenge', async () => {
    const response = await POST(requestWithBody({
      email: ' New.Student@Example.com ',
      rollNo: 'SVSU-2002',
    }));

    expect(response.status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { email: 'new.student@example.com' },
      create: expect.objectContaining({
        email: 'new.student@example.com',
        rollNo: 'SVSU-2002',
        codeHash: 'hashed-otp',
        expiresAt: expect.any(Date),
      }),
    }));
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      'new.student@example.com',
      expect.stringMatching(/^\d{6}$/)
    );
  });

  it('rejects invalid addresses without creating a challenge', async () => {
    const response = await POST(requestWithBody({
      email: 'not-an-email',
      rollNo: 'SVSU-2002',
    }));

    expect(response.status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('does not send when the email rate limit is exceeded', async () => {
    mocks.limit
      .mockResolvedValueOnce({ success: true, reset: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, reset: Date.now() + 60_000 });

    const response = await POST(requestWithBody({
      email: 'student@example.com',
      rollNo: 'SVSU-2002',
    }));

    expect(response.status).toBe(429);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('removes the challenge and reports a delivery failure', async () => {
    mocks.sendEmail.mockRejectedValue(new Error('SMTP unavailable'));

    const response = await POST(requestWithBody({
      email: 'student@example.com',
      rollNo: 'SVSU-2002',
    }));

    expect(response.status).toBe(502);
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { id: 'otp-1', codeHash: 'hashed-otp' },
    });
  });
});
