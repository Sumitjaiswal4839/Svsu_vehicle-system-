import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  deletePhoto,
  isExistingPhotoInput,
  resolvePhotoFields,
  resolveProfilePhotoFields,
  uploadPhoto,
} from '@/lib/cloudinary';
import bcrypt from 'bcryptjs';
import { generateSecureQR } from '@/lib/qr';
import { logger } from '@/lib/logger';
import { sanitizeString } from '@/lib/sanitize';
import { getAuthToken, verifyActiveSession } from '@/lib/auth';
import { BUILDING_MAP, getAutoBuilding } from '@/lib/building-logic';
import { normalizeStudentEmail } from '@/lib/email-validation';
import { getClientIp, ratelimit } from '@/lib/rate-limit';
import { validatePassword } from '@/lib/validation';

function withoutPassword<T extends { password: string; emailVerifiedAt?: Date | null }>(
  record: T
): Omit<T, 'password' | 'emailVerifiedAt'> & { emailVerified: boolean } {
  const { password, emailVerifiedAt, ...safeRecord } = record;
  void password;
  return { ...safeRecord, emailVerified: Boolean(emailVerifiedAt) };
}

class GuardVerificationRequiredError extends Error {
  constructor() {
    super('Guard OTP verification is required or has expired.');
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const { success } = await ratelimit.limit(`profile:${ip}`);
    if (!success) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const {
      name: rawName,
      course: rawCourse,
      semester: rawSemester,
      rollNo,
      email: rawEmail,
      password,
      vehicleNo,
      license: rawLicense,
      faculty: rawFaculty,
      rcPhoto,
      idCardFront,
      idCardBack,
      profilePhoto,
    } = body;

    const name = typeof rawName === 'string' ? sanitizeString(rawName) : '';
    const course = typeof rawCourse === 'string' ? sanitizeString(rawCourse) : '';
    const semester = typeof rawSemester === 'string' ? sanitizeString(rawSemester) : '';
    const faculty = typeof rawFaculty === 'string' ? sanitizeString(rawFaculty) : '';
    const license = typeof rawLicense === 'string' ? sanitizeString(rawLicense) : '';
    const hasPassword = typeof password === 'string' && password.length > 0;
    const cleanRollNo = typeof rollNo === 'string' ? rollNo.trim() : '';
    const cleanVehicleNo = typeof vehicleNo === 'string' ? vehicleNo.trim() : '';
    const submittedEmail = typeof rawEmail === 'string' ? rawEmail.trim() : '';
    const cleanEmail = submittedEmail ? normalizeStudentEmail(submittedEmail) : null;

    if (submittedEmail && !cleanEmail) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    let currentStudentId: string | null = null;
    if (await getAuthToken(request)) {
      const session = await verifyActiveSession(request);
      if (!session.isValid || session.role !== 'student' || !session.userId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      currentStudentId = session.userId;
    }

    if (
      !name ||
      !course ||
      !semester ||
      !cleanVehicleNo ||
      !rcPhoto ||
      !idCardFront ||
      !idCardBack ||
      !faculty ||
      !profilePhoto ||
      (!currentStudentId && !cleanRollNo)
    ) {
      return NextResponse.json(
        { error: 'Missing mandatory fields. Ensure all photos are captured and profile information is complete.' },
        { status: 400 }
      );
    }

    if (!currentStudentId && !hasPassword) {
      return NextResponse.json({ error: 'Password is required for registration.' }, { status: 400 });
    }
    if (hasPassword) {
      const passwordCheck = validatePassword(password);
      if (!passwordCheck.valid) {
        return NextResponse.json({ error: passwordCheck.message }, { status: 400 });
      }
    }
    const hashedPassword = hasPassword ? await bcrypt.hash(password, 10) : undefined;

    const buildingCode = getAutoBuilding(faculty, course);
    const knownBuilding = BUILDING_MAP.find((item) => item.code === buildingCode);
    if (!knownBuilding) {
      logger.error('Profile building assignment failed', { buildingCode });
      return NextResponse.json({ error: 'Unable to assign a campus building.' }, { status: 500 });
    }
    const building = await prisma.building.upsert({
      where: { code: knownBuilding.code },
      update: { name: knownBuilding.name },
      create: { code: knownBuilding.code, name: knownBuilding.name },
    });

    const existing = currentStudentId
      ? await prisma.userVehicleProfile.findUnique({ where: { id: currentStudentId } })
      : await prisma.userVehicleProfile.findUnique({ where: { rollNo: cleanRollNo } });

    if (currentStudentId && !existing) {
      return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
    }
    if (!currentStudentId && existing) {
      return NextResponse.json({
        error: 'Roll Number already registered. Please login instead.'
      }, { status: 409 });
    }

    if (!currentStudentId) {
      const guardVerification = await prisma.guardOtpRequest.findUnique({
        where: { rollNo_purpose: { rollNo: cleanRollNo, purpose: 'REGISTER' } },
      });
      if (
        !guardVerification ||
        guardVerification.status !== 'VERIFIED' ||
        !guardVerification.approvedByUserId ||
        !guardVerification.verifiedAt ||
        guardVerification.consumedAt ||
        guardVerification.expiresAt <= new Date()
      ) {
        return NextResponse.json(
          { error: 'Verify your identity at the campus guard desk with the 6-digit OTP before saving registration.' },
          { status: 403 }
        );
      }
    }

    const photoInputs = [
      { value: rcPhoto, category: 'rc' },
      { value: idCardFront, category: 'id-front' },
      { value: idCardBack, category: 'id-back' },
      { value: profilePhoto, category: 'profile' },
    ];
    const previousPhotos = existing
      ? [existing.rcPhoto, existing.idCardFront, existing.idCardBack, existing.profilePhoto]
      : [];
    let rcPhotoUrl: string;
    let idFrontUrl: string;
    let idBackUrl: string;
    let profilePhotoUrl: string;
    let newlyUploadedUrls: string[] = [];
    try {
      const uploadResults = await Promise.allSettled(
        photoInputs.map(({ value, category }, index) => {
          if (typeof value !== 'string') {
            return Promise.reject(new Error('Each photo must be supplied as an image.'));
          }
          if (value.startsWith('data:image')) return uploadPhoto(value, category);

          const previousPhoto = previousPhotos[index];
          if (previousPhoto && isExistingPhotoInput(value, previousPhoto)) {
            return Promise.resolve(previousPhoto);
          }
          return Promise.reject(new Error('Replace each photo using a newly captured image.'));
        })
      );
      const failedUpload = uploadResults.find((result) => result.status === 'rejected');
      if (failedUpload?.status === 'rejected') {
        const successfulUploads = uploadResults.flatMap((result, index) =>
          result.status === 'fulfilled' &&
          typeof photoInputs[index].value === 'string' &&
          photoInputs[index].value.startsWith('data:image')
            ? [result.value]
            : []
        );
        await Promise.all(successfulUploads.map(deletePhoto));
        throw failedUpload.reason;
      }

      const uploadedPhotos = uploadResults.map((result) => {
        if (result.status === 'rejected') throw result.reason;
        return result.value;
      });
      [rcPhotoUrl, idFrontUrl, idBackUrl, profilePhotoUrl] = uploadedPhotos;
      newlyUploadedUrls = uploadedPhotos.filter(
        (url, index): url is string =>
          typeof url === 'string' &&
          typeof photoInputs[index].value === 'string' &&
          photoInputs[index].value.startsWith('data:image')
      );
    } catch (uploadError: unknown) {
      logger.error('Cloudinary photo upload failed', { error: String(uploadError) });
      const message = uploadError instanceof Error ? uploadError.message : 'Check Cloudinary configuration and try again.';
      return NextResponse.json({ error: `Photo upload failed: ${message}` }, { status: 500 });
    }

    const profileData = {
      name,
      course,
      semester,
      vehicleNo: cleanVehicleNo,
      license,
      faculty,
      buildingId: building.id,
      rcPhoto: rcPhotoUrl,
      idCardFront: idFrontUrl,
      idCardBack: idBackUrl,
      profilePhoto: profilePhotoUrl,
      ...(cleanEmail ? { email: cleanEmail } : {}),
    };
    let profile;
    try {
      profile = await prisma.$transaction(async (transaction) => {
        if (!currentStudentId) {
          const claimed = await transaction.guardOtpRequest.updateMany({
            where: {
              rollNo: cleanRollNo,
              purpose: 'REGISTER',
              status: 'VERIFIED',
              approvedByUserId: { not: null },
              verifiedAt: { not: null },
              consumedAt: null,
              expiresAt: { gt: new Date() },
            },
            data: { consumedAt: new Date(), status: 'CONSUMED' },
          });
          if (claimed.count !== 1) {
            throw new GuardVerificationRequiredError();
          }
        }
        let savedProfile;
        if (currentStudentId) {
          savedProfile = await transaction.userVehicleProfile.update({
            where: { id: currentStudentId },
            data: {
              ...profileData,
              ...(hashedPassword ? { password: hashedPassword } : {}),
            },
          });
        } else {
          if (!hashedPassword) {
            throw new Error('Password is required for registration.');
          }
          savedProfile = await transaction.userVehicleProfile.create({
            data: {
              ...profileData,
              rollNo: cleanRollNo,
              password: hashedPassword,
            },
          });
        }
        if (!currentStudentId) {
          await transaction.guardOtpRequest.deleteMany({
            where: { rollNo: cleanRollNo, purpose: 'REGISTER' },
          });
        }
        return savedProfile;
      });
    } catch (error) {
      await Promise.all(newlyUploadedUrls.map(deletePhoto));
      if (error instanceof GuardVerificationRequiredError) {
        return NextResponse.json(
          { error: 'Verify your identity at the campus guard desk with the 6-digit OTP before saving registration.' },
          { status: 403 }
        );
      }
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
        return NextResponse.json(
          { error: 'Email or roll number is already registered.' },
          { status: 409 }
        );
      }
      throw error;
    }

    if (currentStudentId && existing) {
      const newPhotoUrls = [rcPhotoUrl, idFrontUrl, idBackUrl, profilePhotoUrl];
      const previousPhotoUrls = [
        existing.rcPhoto,
        existing.idCardFront,
        existing.idCardBack,
        existing.profilePhoto,
      ];
      await Promise.all(
        previousPhotoUrls
          .filter((url): url is string => !!url && !newPhotoUrls.includes(url))
          .map(deletePhoto)
      );
    }

    const safeProfile = withoutPassword(profile);
    return NextResponse.json({
      message: 'Success',
      profile: await resolveProfilePhotoFields(safeProfile),
    }, { status: 201 });
  } catch (error: unknown) {
    logger.error('Profile API critical error', { error: String(error) });
    return NextResponse.json({ 
      error: 'Database error. Ensure your connection is stable and try again.' 
    }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { isValid, userId, role } = await verifyActiveSession(request);
    if (!isValid || role !== 'student' || !userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.userVehicleProfile.findUnique({
      where: { id: userId },
      include: {
        entries: {
          orderBy: { entryTime: 'desc' },
          include: { building: true },
        }
      }
    });

    if (!profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const secureQR = generateSecureQR({ p: profile.id, v: profile.vehicleNo });
    const safeProfile = await resolveProfilePhotoFields(withoutPassword(profile));
    return NextResponse.json({
      ...safeProfile,
      entries: await Promise.all(profile.entries.map(async (entry) => ({
          ...await resolvePhotoFields(entry),
          buildingCode: entry.building?.code || null,
          buildingName: entry.building?.name || null,
          type: entry.building?.code.toLowerCase().includes('gate') ? 'gate' : 'building',
        }))),
      secureQR,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    logger.error('Profile fetch failed', { error: String(error) });
    return NextResponse.json({ error: 'Session expired. Please login again.' }, { status: 401 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { isValid, userId, role } = await verifyActiveSession(request);
    if (!isValid || role !== 'student' || !userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get the student profile before deleting
    const profile = await prisma.userVehicleProfile.findUnique({
      where: { id: userId }
    });

    if (profile) {
      if (profile.rcPhoto) await deletePhoto(profile.rcPhoto);
      if (profile.idCardFront) await deletePhoto(profile.idCardFront);
      if (profile.idCardBack) await deletePhoto(profile.idCardBack);
      if (profile.profilePhoto) await deletePhoto(profile.profilePhoto);
    }

    // Delete all entry records for this student
    await prisma.entryRecord.deleteMany({
      where: { profileId: userId },
    });

    await prisma.session.deleteMany({ where: { profileId: userId } });
    // Delete the student profile
    await prisma.userVehicleProfile.delete({
      where: { id: userId },
    });

    // Clear the student_token cookie
    const response = NextResponse.json({ message: 'Account deleted successfully' });
    response.cookies.set('student_token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 0,
      path: '/',
    });

    return response;
  } catch (error) {
    logger.error('Account deletion failed', { error: String(error) });
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 });
  }
}
