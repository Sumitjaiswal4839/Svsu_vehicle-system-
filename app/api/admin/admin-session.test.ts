import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verifyActiveSession: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
    userVehicleProfile: { findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn() },
    entryRecord: { count: vi.fn(), groupBy: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
    auditLog: { groupBy: vi.fn(), findMany: vi.fn() },
    session: { findMany: vi.fn(), delete: vi.fn() },
  },
}));
vi.mock('@/lib/cloudinary', () => ({
  resolvePhotoFields: vi.fn(),
  resolveProfilePhotoFields: vi.fn(),
}));
vi.mock('@/lib/qr', () => ({
  QR_ALREADY_USED_ERROR: 'used',
  verifySecureQR: vi.fn(),
}));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }));

import { GET as getGuards, PATCH as patchGuards, POST as postGuards } from './guards/route';
import { GET as getManagement, DELETE as deleteManagement } from './management/route';
import { GET as getStats } from './stats/route';
import { GET as getVerify } from './verify/route';
import { GET as getAuditLogs } from './audit-logs/route';

const adminEndpoints: Array<{ name: string; call: (req: Request) => Promise<Response> }> = [
  { name: 'GET /api/admin/guards', call: getGuards },
  {
    name: 'PATCH /api/admin/guards',
    call: (req) => patchGuards(new Request(req.url, { method: 'PATCH', body: '{}' })),
  },
  {
    name: 'POST /api/admin/guards',
    call: (req) => postGuards(new Request(req.url, { method: 'POST', body: '{}' })),
  },
  { name: 'GET /api/admin/management', call: getManagement },
  {
    name: 'DELETE /api/admin/management',
    call: (req) => deleteManagement(new Request(req.url, { method: 'DELETE', body: '{}' })),
  },
  { name: 'GET /api/admin/stats', call: getStats },
  { name: 'GET /api/admin/verify', call: getVerify },
  { name: 'GET /api/admin/audit-logs', call: getAuditLogs },
];

describe('Admin routes use verifyActiveSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(adminEndpoints)('$name rejects revoked or invalid sessions with 401', async ({ call }) => {
    mocks.verifyActiveSession.mockResolvedValue({ isValid: false });

    const response = await call(new Request('http://localhost/api/admin/test'));

    expect(response.status).toBe(401);
    expect(mocks.verifyActiveSession).toHaveBeenCalledTimes(1);
  });

  it.each(adminEndpoints)('$name rejects non-ADMIN sessions with 403', async ({ call }) => {
    mocks.verifyActiveSession.mockResolvedValue({ isValid: true, userId: 'guard-1', role: 'GUARD' });

    const response = await call(new Request('http://localhost/api/admin/test'));

    expect(response.status).toBe(403);
    expect(mocks.verifyActiveSession).toHaveBeenCalledTimes(1);
  });
});
