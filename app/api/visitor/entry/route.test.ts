import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  buildingFindFirst: vi.fn(),
  buildingUpsert: vi.fn(),
  userFindUnique: vi.fn(),
  visitorCreate: vi.fn(),
  entryCreate: vi.fn(),
  transaction: vi.fn(),
  verifyActiveSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: mocks.userFindUnique,
    },
    building: {
      findFirst: mocks.buildingFindFirst,
      upsert: mocks.buildingUpsert,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/auth', () => ({ verifyActiveSession: mocks.verifyActiveSession }));
vi.mock('@/lib/cloudinary', () => ({
  uploadPhoto: vi.fn(),
  resolvePhotoFields: vi.fn(async (value) => value),
}));

import { POST } from './route';

describe('POST /api/visitor/entry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyActiveSession.mockResolvedValue({ isValid: true, userId: 'guard-1', role: 'GUARD' });
    mocks.userFindUnique.mockResolvedValue({
      role: 'GUARD',
      isAuthorized: true,
      buildingId: 'building-db-id',
    });
    mocks.buildingFindFirst.mockResolvedValue(null);
    mocks.buildingUpsert.mockResolvedValue({ id: 'building-db-id' });
    mocks.visitorCreate.mockResolvedValue({ id: 'visitor-1' });
    mocks.entryCreate.mockResolvedValue({ id: 'entry-1' });
    mocks.transaction.mockImplementation(async (operation) =>
      operation({
        visitorEntry: { create: mocks.visitorCreate },
        entryRecord: { create: mocks.entryCreate },
      })
    );
  });

  it('rejects student sessions before reading visitor data', async () => {
    mocks.verifyActiveSession.mockResolvedValue({ isValid: true, userId: 'student-1', role: 'student' });

    const response = await POST(
      new Request('http://localhost/api/visitor/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Visitor',
          purpose: 'Admission query',
          buildingId: '2E',
        }),
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('rejects a guard registering a visitor in a different building', async () => {
    mocks.userFindUnique.mockResolvedValue({
      role: 'GUARD',
      isAuthorized: true,
      buildingId: 'another-building',
    });

    const response = await POST(
      new Request('http://localhost/api/visitor/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Visitor',
          purpose: 'Admission query',
          buildingId: '2E',
        }),
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('resolves a building code to its database ID before creating both visitor records', async () => {
    const response = await POST(
      new Request('http://localhost/api/visitor/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Visitor',
          purpose: 'Admission query',
          buildingId: '2E',
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.buildingUpsert).toHaveBeenCalledWith({
      where: { code: '2E' },
      update: { name: 'Building 2 East' },
      create: { code: '2E', name: 'Building 2 East' },
    });
    expect(mocks.visitorCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ buildingId: 'building-db-id' }),
    });
    expect(mocks.entryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ buildingId: 'building-db-id' }),
    });
  });

  it('rejects unknown building identifiers without creating visitor records', async () => {
    const response = await POST(
      new Request('http://localhost/api/visitor/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Visitor',
          purpose: 'Admission query',
          buildingId: 'unknown-building',
        }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe('Select a valid campus building.');
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
