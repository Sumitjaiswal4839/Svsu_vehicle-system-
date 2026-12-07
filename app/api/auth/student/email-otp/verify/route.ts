import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp, ratelimit } from '@/lib/rate-limit';
import { normalizeStudentEmail } from '@/lib/email-validation';
import { hashStudentEmailOtp } from '@/lib/student-email';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

const MAX_ATTEMPTS = 5;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  try {
    const body = await request.json();
    const email = normalizeStudentEmail(body?.email);
    const rollNo = typeof body?.rollNo === 'string' ? body.rollNo.trim() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!email || rollNo.length < 5 || rollNo.length > 64 || !/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: 'Enter the email, roll number, and six-digit code.' }, { status: 400 });
    }

    const [ipLimit, emailLimit] = await Promise.all([
      ratelimit.limit(`student-email-otp-verify:ip:${ip}`),
      ratelimit.limit(`student-email-otp-verify:email:${email}`),
    ]);
    if (!ipLimit.success || !emailLimit.success) {
      return NextResponse.json({ error: 'Too many verification attempts. Try again in 15 minutes.' }, { status: 429 });
    }

    const challenge = await prisma.studentEmailOtp.findUnique({ where: { email } });
    const now = new Date();
    if (
      !challenge ||
      challenge.rollNo !== rollNo ||
      challenge.expiresAt <= now ||
      challenge.consumedAt ||
      challenge.attempts >= MAX_ATTEMPTS
    ) {
      return NextResponse.json({ error: 'The code is invalid or expired. Request a new code.' }, { status: 400 });
    }

    const expectedHash = hashStudentEmailOtp(email, rollNo, code);
    const expectedBuffer = Buffer.from(challenge.codeHash, 'hex');
    const actualBuffer = Buffer.from(expectedHash, 'hex');
    const matches =
      expectedBuffer.length === actualBuffer.length &&
      timingSafeEqual(expectedBuffer, actualBuffer);

    if (!matches) {
      await prisma.studentEmailOtp.updateMany({
        where: {
          id: challenge.id,
          codeHash: challenge.codeHash,
          verifiedAt: null,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: MAX_ATTEMPTS },
        },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json({ error: 'The code is incorrect. Check it and try again.' }, { status: 400 });
    }

    const verified = await prisma.studentEmailOtp.updateMany({
      where: {
        id: challenge.id,
        codeHash: challenge.codeHash,
        verifiedAt: null,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: MAX_ATTEMPTS },
      },
      data: { verifiedAt: now },
    });
    if (verified.count !== 1 && !challenge.verifiedAt) {
      return NextResponse.json({ error: 'The code is invalid or expired. Request a new code.' }, { status: 400 });
    }

    return NextResponse.json({ verified: true, message: 'Email verified.' });
  } catch (error) {
    logger.error('Student email OTP verification failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: 'Could not verify the email. Please try again.' }, { status: 500 });
  }
}
