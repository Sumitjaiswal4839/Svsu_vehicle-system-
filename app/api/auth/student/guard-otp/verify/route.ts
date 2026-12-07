import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp, ipBurstRatelimit, ratelimit } from '@/lib/rate-limit';
import {
  GUARD_OTP_MAX_ATTEMPTS,
  isGuardOtpPurpose,
  verifyGuardOtpHash,
} from '@/lib/guard-otp';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  try {
    const body = await request.json();
    const purpose = body?.purpose;
    const rollNo = typeof body?.rollNo === 'string' ? body.rollNo.trim() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';

    if (!isGuardOtpPurpose(purpose) || rollNo.length < 5 || rollNo.length > 64 || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: 'Enter your roll number and the six-digit guard OTP.' },
        { status: 400 }
      );
    }

    const [ipLimit, rollLimit] = await Promise.all([
      ipBurstRatelimit.limit(`guard-otp-verify:ip:${ip}`),
      ratelimit.limit(`guard-otp-verify:roll:${rollNo.toLowerCase()}`),
    ]);
    if (!ipLimit.success || !rollLimit.success) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Try again in 15 minutes.' },
        { status: 429 }
      );
    }

    const challenge = await prisma.guardOtpRequest.findUnique({
      where: { rollNo_purpose: { rollNo, purpose } },
    });
    const now = new Date();

    if (
      !challenge ||
      challenge.consumedAt ||
      challenge.expiresAt <= now ||
      challenge.attempts >= GUARD_OTP_MAX_ATTEMPTS
    ) {
      return NextResponse.json(
        { error: 'The verification code is invalid or expired. Request a new code.' },
        { status: 400 }
      );
    }

    if (challenge.status === 'REJECTED') {
      return NextResponse.json(
        { error: 'Verification was rejected by campus security. Please visit the guard desk.' },
        { status: 403 }
      );
    }

    if (challenge.status === 'PENDING' || !challenge.approvedByUserId || !challenge.approvedAt) {
      return NextResponse.json(
        { error: 'Ask a campus guard to verify your identity and reveal your OTP first.' },
        { status: 403 }
      );
    }

    if (!verifyGuardOtpHash(rollNo, purpose, code, challenge.codeHash)) {
      await prisma.guardOtpRequest.updateMany({
        where: {
          id: challenge.id,
          codeHash: challenge.codeHash,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: GUARD_OTP_MAX_ATTEMPTS },
        },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json(
        { error: 'The OTP is incorrect. Check with the guard and try again.' },
        { status: 400 }
      );
    }

    if (challenge.status === 'APPROVED') {
      const updated = await prisma.guardOtpRequest.updateMany({
        where: {
          id: challenge.id,
          codeHash: challenge.codeHash,
          status: 'APPROVED',
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: GUARD_OTP_MAX_ATTEMPTS },
        },
        data: { status: 'VERIFIED', verifiedAt: now },
      });
      if (updated.count !== 1) {
        return NextResponse.json(
          { error: 'The verification code is invalid or expired. Request a new code.' },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({
      verified: true,
      message: 'Guard verification confirmed.',
    });
  } catch (error) {
    logger.error('Guard OTP verification failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: 'Could not verify the OTP. Please try again.' },
      { status: 500 }
    );
  }
}
