import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  findMany: vi.fn(),
  limit: vi.fn(),
  getClientIp: vi.fn(),
  verifyActiveSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: { issueReport: { create: mocks.create, findMany: mocks.findMany } },
}));
vi.mock('@/lib/rate-limit', () => ({
  ratelimit: { limit: mocks.limit },
  getClientIp: mocks.getClientIp,
}));
vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));

import { GET, POST } from './route';

describe('/api/issue-reports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue('127.0.0.1');
    mocks.limit.mockResolvedValue({ success: true });
    mocks.create.mockResolvedValue({ id: 'issue-1' });
    mocks.findMany.mockResolvedValue([{ id: 'issue-1' }]);
    mocks.verifyActiveSession.mockResolvedValue({ isValid: false });
  });

  it('stores a valid issue report without requiring an account', async () => {
    const response = await POST(
      new Request('http://localhost/api/issue-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'QR scanner freezes',
          description: 'The scanner stays on a blank screen after opening the camera.',
          contactEmail: 'student@example.edu',
          platform: 'PWA',
          appVersion: '0.1.0',
        }),
      })
    );

    expect(response.status).toBe(201);
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: 'QR scanner freezes',
        platform: 'PWA',
        contactEmail: 'student@example.edu',
      }),
      select: { id: true },
    });
  });

  it('rejects invalid report fields', async () => {
    const response = await POST(
      new Request('http://localhost/api/issue-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Bad', description: 'Too short', platform: 'UNKNOWN' }),
      })
    );

    expect(response.status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('rate limits repeated submissions', async () => {
    mocks.limit.mockResolvedValue({ success: false });

    const response = await POST(
      new Request('http://localhost/api/issue-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'QR scanner freezes',
          description: 'The scanner stays on a blank screen after opening the camera.',
          platform: 'PWA',
        }),
      })
    );

    expect(response.status).toBe(429);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('keeps report listing admin-only', async () => {
    const response = await GET(new Request('http://localhost/api/issue-reports'));

    expect(response.status).toBe(401);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it('lets admins read the latest issue reports', async () => {
    mocks.verifyActiveSession.mockResolvedValue({ isValid: true, role: 'ADMIN' });

    const response = await GET(new Request('http://localhost/api/issue-reports'));

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  });
});
