import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { uploadPhoto, deletePhoto } from '@/lib/supabase';
import bcrypt from 'bcryptjs';
import { generateSecureQR } from '@/lib/qr';
import { logger } from '@/lib/logger';
import { sanitizeString } from '@/lib/sanitize';
import { getAuthToken, verifyActiveSession } from '@/lib/auth';
import { BUILDING_MAP } from '@/lib/building-logic';

function withoutPassword<T extends { password: string }>(record: T): Omit<T, 'password'> {
  const { password, ...safeRecord } = record;
  void password;
  return safeRecord;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { 
      name: rawName, 
      course: rawCourse, 
      semester, 
      rollNo, 
      password,
      vehicleNo, 
      license, 
      faculty: rawFaculty,
      rcPhoto,
      idCardFront,
      idCardBack,
      profilePhoto,
      buildingId
    } = body;

    const name = rawName ? sanitizeString(rawName) : rawName;
    const course = rawCourse ? sanitizeString(rawCourse) : rawCourse;
    const faculty = rawFaculty ? sanitizeString(rawFaculty) : rawFaculty;
    
    // Trim crucial identifiers to prevent login mismatches (mobile keyboards often add trailing spaces)
    const cleanRollNo = typeof rollNo === 'string' ? rollNo.trim() : rollNo;
    const cleanVehicleNo = typeof vehicleNo === 'string' ? vehicleNo.trim() : vehicleNo;

    // Validation
    if (!name || !cleanRollNo || !cleanVehicleNo || !rcPhoto || !idCardFront || !idCardBack || !faculty || !profilePhoto || !buildingId) {
      return NextResponse.json({ error: 'Missing mandatory fields. Ensure all photos are captured and building is selected.' }, { status: 400 });
    }


    let rcPhotoUrl = rcPhoto;
    let idFrontUrl = idCardFront;
    let idBackUrl = idCardBack;
    let profilePhotoUrl = profilePhoto;

    // Handle photo uploads with better error reporting
    try {
      if (rcPhoto?.startsWith('data:image')) {
        rcPhotoUrl = await uploadPhoto(rcPhoto, `rc-${rollNo}-${Date.now()}`);
      }
      if (idCardFront?.startsWith('data:image')) {
        idFrontUrl = await uploadPhoto(idCardFront, `id-front-${rollNo}-${Date.now()}`);
      }
      if (idCardBack?.startsWith('data:image')) {
        idBackUrl = await uploadPhoto(idCardBack, `id-back-${rollNo}-${Date.now()}`);
      }
      if (profilePhoto?.startsWith('data:image')) {
        profilePhotoUrl = await uploadPhoto(profilePhoto, `profile-${rollNo}-${Date.now()}`);
      }
    } catch (uploadError: unknown) {
      logger.error('Supabase upload failed', { error: String(uploadError) });
      const msg = uploadError instanceof Error ? uploadError.message : 'Check if "vehicle-photos" bucket exists in Supabase';
      return NextResponse.json({ 
        error: `Photo Upload Failed: ${msg}` 
      }, { status: 500 });
    }

    let currentStudentId: string | null = null;
    if (await getAuthToken(request)) {
      const session = await verifyActiveSession(request);
      if (!session.isValid || session.role !== 'student' || !session.userId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      currentStudentId = session.userId;
    }

    if (!currentStudentId && !password) {
      return NextResponse.json({ error: 'Password is required for registration.' }, { status: 400 });
    }
    const hashedPassword =
      typeof password === 'string' && password.length > 0
        ? await bcrypt.hash(password, 10)
        : undefined;

    const buildingCode = typeof buildingId === 'string' ? buildingId.trim() : '';
    let building = await prisma.building.findFirst({
      where: { OR: [{ id: buildingCode }, { code: buildingCode }] },
    });
    if (!building) {
      const knownBuilding = BUILDING_MAP.find(
        (item) => item.code.toLowerCase() === buildingCode.toLowerCase()
      );
      if (knownBuilding) {
        building = await prisma.building.upsert({
          where: { code: knownBuilding.code },
          update: { name: knownBuilding.name },
          create: { code: knownBuilding.code, name: knownBuilding.name },
        });
      }
    }
    if (!building) {
      return NextResponse.json({ error: 'Select a valid campus building.' }, { status: 400 });
    }

    // Check for collisions
    const existing = await prisma.userVehicleProfile.findUnique({
      where: { rollNo: cleanRollNo }
    });

    if (currentStudentId && (!existing || existing.id !== currentStudentId)) {
      return NextResponse.json({ error: 'You may only update your own student profile.' }, { status: 403 });
    }
    if (!currentStudentId && existing) {
      return NextResponse.json({ 
        error: 'Roll Number already registered. Please login instead.' 
      }, { status: 409 });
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
    };
    let profile;
    if (currentStudentId) {
      profile = await prisma.userVehicleProfile.update({
        where: { id: currentStudentId },
        data: {
          ...profileData,
          ...(hashedPassword ? { password: hashedPassword } : {}),
        },
      });
    } else {
      if (!hashedPassword) {
        return NextResponse.json({ error: 'Password is required for registration.' }, { status: 400 });
      }
      profile = await prisma.userVehicleProfile.create({
        data: {
          ...profileData,
          rollNo: cleanRollNo,
          password: hashedPassword,
        },
      });
    }

    const safeProfile = withoutPassword(profile);
    return NextResponse.json({ message: 'Success', profile: safeProfile }, { status: 201 });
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
    const safeProfile = withoutPassword(profile);
    return NextResponse.json({
      ...safeProfile,
      entries: profile.entries.map((entry) => ({
        ...entry,
        buildingCode: entry.building?.code || null,
        buildingName: entry.building?.name || null,
        type: entry.building?.code.toLowerCase().includes('gate') ? 'gate' : 'building',
      })),
      secureQR,
    });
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
