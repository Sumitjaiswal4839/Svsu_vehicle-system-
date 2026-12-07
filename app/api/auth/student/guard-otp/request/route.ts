import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp, ipBurstRatelimit, ratelimit } from '@/lib/rate-limit';
import { normalizeStudentEmail } from '@/lib/email-validation';
import { sanitizeString } from '@/lib/sanitize';
import { formatVehicleNumber, isValidVehicleNumber } from '@/lib/validation';
import {
  encryptGuardOtpCode,
  GUARD_OTP_TTL_MS,
  hashGuardOtp,
  isGuardOtpPurpose,
  sanitizePreviewPhoto,
} from '@/lib/guard-otp';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  try {
    const body = await request.json();
    const purpose = body?.purpose;
    const rollNo = typeof body?.rollNo === 'string' ? body.rollNo.trim() : '';
    const vehicleNo = typeof body?.vehicleNo === 'string' ? body.vehicleNo.trim() : '';

    if (!isGuardOtpPurpose(purpose) || rollNo.length < 5 || rollNo.length > 64) {
      return NextResponse.json(
        { error: 'Valid verification purpose and roll number are required.' },
        { status: 400 }
      );
    }

    const [ipLimit, rollLimit] = await Promise.all([
      ipBurstRatelimit.limit(`guard-otp-req:ip:${ip}`),
      ratelimit.limit(`guard-otp-req:roll:${rollNo.toLowerCase()}`),
    ]);
    if (!ipLimit.success || !rollLimit.success) {
      return NextResponse.json(
        { error: 'Too many OTP requests. Please try again in 15 minutes.' },
        { status: 429 }
      );
    }

    if (!vehicleNo || !isValidVehicleNumber(vehicleNo)) {
      return NextResponse.json(
        { error: 'Enter a valid vehicle number (e.g. HR 26 AB 1234).' },
        { status: 400 }
      );
    }

    const formattedVehicleNo = formatVehicleNumber(vehicleNo);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + GUARD_OTP_TTL_MS);

    await prisma.guardOtpRequest.deleteMany({
      where: { expiresAt: { lt: now } },
    });

    if (purpose === 'REGISTER') {
      const studentName = typeof body?.name === 'string' ? sanitizeString(body.name) : '';
      const faculty = typeof body?.faculty === 'string' ? sanitizeString(body.faculty) : null;
      const course = typeof body?.course === 'string' ? sanitizeString(body.course) : null;
      const semester = typeof body?.semester === 'string' ? sanitizeString(body.semester) : null;
      const rawEmail = typeof body?.email === 'string' ? body.email.trim() : '';
      const cleanEmail = rawEmail ? normalizeStudentEmail(rawEmail) : null;

      if (rawEmail && !cleanEmail) {
        return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
      }
      if (!studentName) {
        return NextResponse.json(
          { error: 'Full name is required before requesting guard verification.' },
          { status: 400 }
        );
      }

      const existingProfile = await prisma.userVehicleProfile.findUnique({
        where: { rollNo },
        select: { id: true },
      });
      if (existingProfile) {
        return NextResponse.json(
          { error: 'Roll Number already registered. Please login instead.' },
          { status: 409 }
        );
      }

      const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
      const codeHash = hashGuardOtp(rollNo, 'REGISTER', code);
      const encryptedCode = encryptGuardOtpCode(code);
      const selfiePhoto = sanitizePreviewPhoto(body?.selfiePhoto);
      const idCardFront = sanitizePreviewPhoto(body?.idCardFront);

      await prisma.guardOtpRequest.upsert({
        where: { rollNo_purpose: { rollNo, purpose: 'REGISTER' } },
        create: {
          rollNo,
          purpose: 'REGISTER',
          email: cleanEmail,
          studentName,
          vehicleNo: formattedVehicleNo,
          faculty,
          course,
          semester,
          selfiePhoto,
          idCardFront,
          codeHash,
          encryptedCode,
          status: 'PENDING',
          expiresAt,
        },
        update: {
          email: cleanEmail,
          studentName,
          vehicleNo: formattedVehicleNo,
          faculty,
          course,
          semester,
          selfiePhoto,
          idCardFront,
          codeHash,
          encryptedCode,
          attempts: 0,
          status: 'PENDING',
          approvedByUserId: null,
          approvedAt: null,
          verifiedAt: null,
          consumedAt: null,
          expiresAt,
        },
      });

      return NextResponse.json({
        message:
          'Verification request sent to the campus guard desk. Show your physical ID card to a guard to receive your 6-digit OTP.',
      });
    }

    // RESET_PASSWORD: do not reveal whether the rollNo + vehicleNo pair exists
    const student = await prisma.userVehicleProfile.findFirst({
      where: {
        rollNo,
        OR: [
          { vehicleNo: { equals: vehicleNo.toUpperCase(), mode: 'insensitive' } },
          { vehicleNo: { equals: formattedVehicleNo, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        rollNo: true,
        name: true,
        email: true,
        vehicleNo: true,
        faculty: true,
        course: true,
        semester: true,
      },
    });

    if (student) {
      const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
      const codeHash = hashGuardOtp(student.rollNo, 'RESET_PASSWORD', code);
      const encryptedCode = encryptGuardOtpCode(code);

      await prisma.guardOtpRequest.upsert({
        where: { rollNo_purpose: { rollNo: student.rollNo, purpose: 'RESET_PASSWORD' } },
        create: {
          rollNo: student.rollNo,
          purpose: 'RESET_PASSWORD',
          email: student.email,
          studentName: student.name,
          vehicleNo: student.vehicleNo,
          faculty: student.faculty,
          course: student.course,
          semester: student.semester,
          profileId: student.id,
          codeHash,
          encryptedCode,
          status: 'PENDING',
          expiresAt,
        },
        update: {
          email: student.email,
          studentName: student.name,
          vehicleNo: student.vehicleNo,
          faculty: student.faculty,
          course: student.course,
          semester: student.semester,
          profileId: student.id,
          codeHash,
          encryptedCode,
          attempts: 0,
          status: 'PENDING',
          approvedByUserId: null,
          approvedAt: null,
          verifiedAt: null,
          consumedAt: null,
          expiresAt,
        },
      });
    }

    return NextResponse.json({
      message:
        'If your details match a registered profile, a request has been sent to the campus guard desk. Show your physical ID card to a guard to receive your 6-digit OTP.',
    });
  } catch (error) {
    logger.error('Guard OTP request failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: 'Could not submit guard verification request. Please try again.' },
      { status: 500 }
    );
  }
}
