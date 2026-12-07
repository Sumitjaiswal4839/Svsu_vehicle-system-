import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { JWT_SECRET } from '@/lib/jwt';

export const GUARD_OTP_TTL_MS = 10 * 60 * 1000;
export const GUARD_OTP_MAX_ATTEMPTS = 5;

export type GuardOtpPurpose = 'REGISTER' | 'RESET_PASSWORD';

export function isGuardOtpPurpose(value: unknown): value is GuardOtpPurpose {
  return value === 'REGISTER' || value === 'RESET_PASSWORD';
}

function getOtpAesKey(): Buffer {
  return createHash('sha256').update(Buffer.from(JWT_SECRET)).update(':guard-otp-aes').digest();
}

export function hashGuardOtp(rollNo: string, purpose: GuardOtpPurpose, code: string): string {
  return createHmac('sha256', JWT_SECRET)
    .update(`${rollNo.trim().toUpperCase()}\0${purpose}\0${code.trim()}`)
    .digest('hex');
}

export function verifyGuardOtpHash(
  rollNo: string,
  purpose: GuardOtpPurpose,
  code: string,
  expectedHash: string
): boolean {
  const actualHash = hashGuardOtp(rollNo, purpose, code);
  const actualBuffer = Buffer.from(actualHash, 'hex');
  const expectedBuffer = Buffer.from(expectedHash, 'hex');
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

export function encryptGuardOtpCode(code: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getOtpAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptGuardOtpCode(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted OTP payload.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = createDecipheriv(
    'aes-256-gcm',
    getOtpAesKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function sanitizePreviewPhoto(value: unknown, maxLength = 900_000): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}
