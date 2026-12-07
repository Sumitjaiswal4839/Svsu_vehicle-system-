import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { formatVehicleNumber, validatePassword } from '@/lib/validation';
import { ratelimit, getClientIp } from '@/lib/rate-limit';
import { GUARD_OTP_MAX_ATTEMPTS, verifyGuardOtpHash } from '@/lib/guard-otp';
import { logAudit } from '@/lib/audit';

class GuardResetOtpError extends Error {}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const { success } = await ratelimit.limit(`reset:${ip}`);
    if (!success) {
      return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const { rollNo, vehicleNo, otp, newPassword } = await request.json();
    const cleanRollNo = typeof rollNo === 'string' ? rollNo.trim() : '';
    const cleanVehicleNo = typeof vehicleNo === 'string' ? vehicleNo.trim() : '';
    const cleanOtp = typeof otp === 'string' ? otp.trim() : '';

    if (
      !cleanRollNo ||
      !cleanVehicleNo ||
      !/^\d{6}$/.test(cleanOtp) ||
      typeof newPassword !== 'string' ||
      !newPassword
    ) {
      return NextResponse.json(
        { error: 'Roll number, vehicle number, 6-digit guard OTP, and new password are required.' },
        { status: 400 }
      );
    }

    const { success: rollLimitSuccess } = await ratelimit.limit(
      `reset:roll:${cleanRollNo.toLowerCase()}`
    );
    if (!rollLimitSuccess) {
      return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const passwordCheck = validatePassword(newPassword);
    if (!passwordCheck.valid) {
      return NextResponse.json({ error: passwordCheck.message }, { status: 400 });
    }

    const formattedVehicleNo = formatVehicleNumber(cleanVehicleNo);
    const student = await prisma.userVehicleProfile.findFirst({
      where: {
        rollNo: cleanRollNo,
        OR: [
          { vehicleNo: { equals: cleanVehicleNo.toUpperCase(), mode: 'insensitive' } },
          { vehicleNo: { equals: formattedVehicleNo, mode: 'insensitive' } },
        ],
      },
      select: { id: true, rollNo: true },
    });

    if (!student) {
      return NextResponse.json(
        { error: 'Invalid details or guard verification code.' },
        { status: 400 }
      );
    }

    const now = new Date();
    const challenge = await prisma.guardOtpRequest.findUnique({
      where: { rollNo_purpose: { rollNo: student.rollNo, purpose: 'RESET_PASSWORD' } },
    });

    if (
      !challenge ||
      challenge.consumedAt ||
      challenge.expiresAt <= now ||
      challenge.attempts >= GUARD_OTP_MAX_ATTEMPTS
    ) {
      return NextResponse.json(
        { error: 'Invalid details or guard verification code.' },
        { status: 400 }
      );
    }

    if (challenge.status === 'REJECTED') {
      return NextResponse.json(
        { error: 'Verification request was rejected at the guard desk.' },
        { status: 403 }
      );
    }

    if (
      (challenge.status !== 'APPROVED' && challenge.status !== 'VERIFIED') ||
      !challenge.approvedByUserId ||
      !challenge.approvedAt
    ) {
      return NextResponse.json(
        { error: 'Ask a campus guard to verify your identity and reveal your OTP first.' },
        { status: 403 }
      );
    }

    if (!verifyGuardOtpHash(student.rollNo, 'RESET_PASSWORD', cleanOtp, challenge.codeHash)) {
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
        { error: 'Invalid details or guard verification code.' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.guardOtpRequest.updateMany({
        where: {
          id: challenge.id,
          codeHash: challenge.codeHash,
          status: { in: ['APPROVED', 'VERIFIED'] },
          approvedByUserId: { not: null },
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: GUARD_OTP_MAX_ATTEMPTS },
        },
        data: { consumedAt: now, status: 'CONSUMED' },
      });
      if (claimed.count !== 1) {
        throw new GuardResetOtpError('OTP could not be consumed.');
      }

      await tx.userVehicleProfile.update({
        where: { id: student.id },
        data: { password: hashedPassword },
      });

      await tx.session.deleteMany({
        where: { profileId: student.id },
      });

      await tx.guardOtpRequest.deleteMany({
        where: { rollNo: student.rollNo, purpose: 'RESET_PASSWORD' },
      });
    });

    await logAudit({
      userId: challenge.approvedByUserId,
      action: 'STUDENT_PASSWORD_RESET',
      resource: `RollNo:${student.rollNo}`,
    });

    return NextResponse.json({
      message: 'Password reset successfully. Please log in with your new password.',
    });
  } catch (error) {
    if (error instanceof GuardResetOtpError) {
      return NextResponse.json(
        { error: 'Invalid details or guard verification code.' },
        { status: 400 }
      );
    }
    logger.error('Reset Password Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
