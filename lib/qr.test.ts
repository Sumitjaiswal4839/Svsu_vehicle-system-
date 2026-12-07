import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.JWT_SECRET = 'qr-test-secret-that-is-only-used-in-tests';
});

import { generateSecureQR, SECURE_QR_TTL_MS, verifySecureQR } from './qr';

const NOW = new Date('2026-12-03T12:00:00.000Z');

describe('secure student QR codes', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates a signed pass that expires after 60 seconds', () => {
    const qr = generateSecureQR({ p: 'student-123', v: 'HR 26 AB 1234' });

    expect(verifySecureQR(qr)).toMatchObject({
      isValid: true,
      payload: {
        p: 'student-123',
        v: 'HR 26 AB 1234',
        exp: NOW.getTime() + SECURE_QR_TTL_MS,
      },
    });
    expect(verifySecureQR(qr)).toMatchObject({
      isValid: true,
      payload: { jti: expect.stringMatching(/^[0-9a-f-]{36}$/i) },
    });

    vi.advanceTimersByTime(SECURE_QR_TTL_MS);
    expect(verifySecureQR(qr)).toMatchObject({
      isValid: false,
      error: 'QR code has expired. Please refresh your pass.',
    });
  });

  it('issues each pass with a unique one-time identifier', () => {
    const first = verifySecureQR(generateSecureQR({ p: 'student-123', v: 'HR 26 AB 1234' }));
    const second = verifySecureQR(generateSecureQR({ p: 'student-123', v: 'HR 26 AB 1234' }));

    expect(first.isValid).toBe(true);
    expect(second.isValid).toBe(true);
    if (first.isValid && second.isValid) {
      expect(first.payload.jti).not.toBe(second.payload.jti);
    }
  });

  it('rejects a pass whose signed payload has been changed', () => {
    const qr = generateSecureQR({ p: 'student-123', v: 'HR 26 AB 1234' });
    const decoded = Buffer.from(qr, 'base64').toString('utf8');
    const tampered = Buffer.from(decoded.replace('student-123', 'student-456')).toString('base64');

    expect(verifySecureQR(tampered)).toMatchObject({
      isValid: false,
      error: 'Invalid signature',
    });
  });

  it('rejects legacy passes without an issuance time', () => {
    const payload = JSON.stringify({
      p: 'student-123',
      v: 'HR 26 AB 1234',
      exp: NOW.getTime() + SECURE_QR_TTL_MS,
    });
    const secretHex = Buffer.from(process.env.JWT_SECRET!).toString('hex');
    const signature = crypto.createHmac('sha256', secretHex).update(payload).digest('hex');
    const legacyQr = Buffer.from(`${payload}.${signature}`).toString('base64');

    expect(verifySecureQR(legacyQr)).toMatchObject({
      isValid: false,
      error: 'Malformed QR code',
    });
  });
});
