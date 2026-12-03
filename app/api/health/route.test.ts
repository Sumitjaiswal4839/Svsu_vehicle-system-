// Runtime validation coverage for the database health endpoint.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));

vi.mock('@/lib/prisma', () => ({
  prisma: { $queryRaw: queryRaw },
}));

import { GET } from './route';

describe('GET /api/health', () => {
  beforeEach(() => {
    queryRaw.mockReset();
  });

  it('reports the database as connected when the query succeeds', async () => {
    queryRaw.mockResolvedValueOnce(undefined);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ status: 'ok', database: 'connected' });
  });

  it('reports the database as disconnected when the query fails', async () => {
    queryRaw.mockRejectedValueOnce(new Error('database unavailable'));

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ status: 'error', database: 'disconnected' });
  });
});
