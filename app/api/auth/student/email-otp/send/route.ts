import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp, ratelimit } from '@/lib/rate-limit';
import { normalizeStudentEmail } from '@/lib/email-validation';
import { hashStudentEmailOtp, isGmailApiConfigured, sendStudentEmailOtp } from '@/lib/student-email';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  try {
    if (!isGmailApiConfigured()) {
      return NextResponse.json({ error: 'Email verification is not configured yet.' }, { status: 503 });
    }

    const body = await request.json();
    const email = normalizeStudentEmail(body?.email);
    const rollNo = typeof body?.rollNo === 'string' ? body.rollNo.trim() : '';
    if (!email || rollNo.length < 5 || rollNo.length > 64) {
      return NextResponse.json({ error: 'Enter a valid email address and roll number.' }, { status: 400 });
    }

    const [ipLimit, emailLimit] = await Promise.all([
      ratelimit.limit(`student-email-otp-send:ip:${ip}`),
      ratelimit.limit(`student-email-otp-send:email:${email}`),
    ]);
    if (!ipLimit.success || !emailLimit.success) {
      return NextResponse.json({ error: 'Too many verification requests. Try again in 15 minutes.' }, { status: 429 });
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = hashStudentEmailOtp(email, rollNo, code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await prisma.studentEmailOtp.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    const challenge = await prisma.studentEmailOtp.upsert({
      where: { email },
      create: { email, rollNo, codeHash, expiresAt },
      update: {
        rollNo,
        codeHash,
        attempts: 0,
        expiresAt,
        verifiedAt: null,
        consumedAt: null,
      },
      select: { id: true },
    });

    try {
      await sendStudentEmailOtp(email, code);
    } catch (error) {
      await prisma.studentEmailOtp.deleteMany({
        where: { id: challenge.id, codeHash },
      });
      logger.error('Student email OTP delivery failed', {
        error: error instanceof Error ? error.name : 'Unknown SMTP error',
      });
      return NextResponse.json({ error: 'Could not send the verification email. Check the address and try again.' }, { status: 502 });
    }

    return NextResponse.json({ message: 'Verification code sent. It expires in 10 minutes.' });
  } catch (error) {
    logger.error('Student email OTP request failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: 'Could not start email verification. Please try again.' }, { status: 500 });
  }
}
