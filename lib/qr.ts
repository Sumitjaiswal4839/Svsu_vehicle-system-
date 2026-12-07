import crypto from 'crypto';
import { JWT_SECRET } from './jwt';

export const SECURE_QR_TTL_MS = 60 * 1000;
export const QR_ALREADY_USED_ERROR = 'This QR pass has already been used. Ask the student to refresh it.';

export interface SecureQRPayload {
  p: string;
  v: string;
  jti: string;
  iat: number;
  exp: number;
}

export function generateSecureQR(
  data: Omit<SecureQRPayload, 'iat' | 'exp' | 'jti'>,
  expiresAt = Date.now() + SECURE_QR_TTL_MS
): string {
  const issuedAt = Date.now();
  const payload = JSON.stringify({
    p: data.p,
    v: data.v,
    jti: crypto.randomUUID(),
    iat: issuedAt,
    exp: Math.min(expiresAt, issuedAt + SECURE_QR_TTL_MS),
  });
  const secretHex = Buffer.from(JWT_SECRET).toString('hex');
  const signature = crypto.createHmac('sha256', secretHex).update(payload).digest('hex');

  return Buffer.from(`${payload}.${signature}`).toString('base64');
}

export function verifySecureQR(
  encodedQR: string
): { isValid: true; payload: SecureQRPayload } | { isValid: false; error: string } {
  try {
    const decoded = Buffer.from(encodedQR, 'base64').toString('utf8');
    const lastDot = decoded.lastIndexOf('.');
    if (lastDot < 0) return { isValid: false, error: 'Malformed QR code' };

    const payloadStr = decoded.substring(0, lastDot);
    const signature = decoded.substring(lastDot + 1);
    if (!/^[a-f0-9]{64}$/i.test(signature)) {
      return { isValid: false, error: 'Malformed QR code' };
    }

    const secretHex = Buffer.from(JWT_SECRET).toString('hex');
    const expectedSig = crypto.createHmac('sha256', secretHex).update(payloadStr).digest('hex');
    const sigBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSig, 'hex');

    if (!crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      return { isValid: false, error: 'Invalid signature' };
    }

    const data = JSON.parse(payloadStr) as Partial<SecureQRPayload>;
    if (
      typeof data.p !== 'string' ||
      typeof data.v !== 'string' ||
      typeof data.jti !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.jti) ||
      typeof data.iat !== 'number' ||
      !Number.isSafeInteger(data.iat) ||
      typeof data.exp !== 'number' ||
      !Number.isSafeInteger(data.exp) ||
      data.exp <= data.iat ||
      data.exp - data.iat > SECURE_QR_TTL_MS
    ) {
      return { isValid: false, error: 'Malformed QR code' };
    }

    if (data.iat > Date.now() || Date.now() >= data.exp) {
      return { isValid: false, error: 'QR code has expired. Please refresh your pass.' };
    }

    return { isValid: true, payload: data as SecureQRPayload };
  } catch {
    return { isValid: false, error: 'Malformed QR code' };
  }
}
