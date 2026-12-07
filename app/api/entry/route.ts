import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logToCSV } from '@/lib/csv';
import { resolvePhotoFields, resolveProfilePhotoFields, uploadPhoto } from '@/lib/cloudinary';
import { logAudit } from '@/lib/audit';
import { verifyActiveSession } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { sanitizeString } from '@/lib/sanitize';
import { QR_ALREADY_USED_ERROR, verifySecureQR } from '@/lib/qr';


export async function POST(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid) {
      return NextResponse.json({ error: 'Session expired or terminated. Please login again.' }, { status: 401 });
    }
    if (session.role !== 'GUARD' && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!session.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true, isAuthorized: true, buildingId: true },
    });
    if (!user || user.role !== session.role || (session.role === 'GUARD' && !user.isAuthorized)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (session.role === 'GUARD' && !user.buildingId) {
      return NextResponse.json({ error: 'Guard is not assigned to a building.' }, { status: 403 });
    }
    const guardBuildingId = user.buildingId;

    const body = await request.json();
    let { 
      profileId, 
      isTemporary, 
      visitorName: rawVisitorName, 
      visitorPurpose: rawVisitorPurpose, 
      visitorContact: rawVisitorContact, 
      visitorPhoto,
      vehicleNo,
      // Legacy fields from old form
      fullName: rawFullName,
      rollNo,
      faculty,
      course,
      semester,
      photoUrl,
      qrCodeString
    } = body;

    let verifiedQrVehicleNo: string | null = null;
    let verifiedQrNonce: string | null = null;
    if (qrCodeString) {
      const verified = verifySecureQR(qrCodeString);
      if (!verified.isValid) {
        return NextResponse.json({ error: verified.error }, { status: 400 });
      }
      profileId = verified.payload.p;
      verifiedQrVehicleNo = verified.payload.v;
      verifiedQrNonce = verified.payload.jti;
    }

    if (!isTemporary && profileId && !verifiedQrNonce) {
      return NextResponse.json({ error: 'A current student QR pass is required.' }, { status: 400 });
    }

    if (verifiedQrNonce) {
      const usedQr = await prisma.entryRecord.findUnique({
        where: { qrNonce: verifiedQrNonce },
        select: { id: true },
      });
      if (usedQr) {
        return NextResponse.json({ error: QR_ALREADY_USED_ERROR }, { status: 409 });
      }
    }

    const visitorName = rawVisitorName ? sanitizeString(rawVisitorName) : rawVisitorName;
    const visitorPurpose = rawVisitorPurpose ? sanitizeString(rawVisitorPurpose) : rawVisitorPurpose;
    const visitorContact = rawVisitorContact ? sanitizeString(rawVisitorContact) : rawVisitorContact;
    const fullName = rawFullName ? sanitizeString(rawFullName) : rawFullName;

    let trustedProfile = null;
    if (profileId) {
      const activeEntry = await prisma.entryRecord.findFirst({
        where: { profileId, exitTime: null }
      });
      if (activeEntry) {
        return NextResponse.json({ error: 'Student is already checked in' }, { status: 400 });
      }

      trustedProfile = await prisma.userVehicleProfile.findUnique({ where: { id: profileId } });
      if (!trustedProfile) return NextResponse.json({ error: 'Invalid profile' }, { status: 400 });
      if (verifiedQrVehicleNo && trustedProfile.vehicleNo !== verifiedQrVehicleNo) {
        return NextResponse.json({ error: 'Gate pass does not match the registered vehicle.' }, { status: 400 });
      }
    }

    let finalPhotoUrl = visitorPhoto || photoUrl;

    // Handle photo upload if provided as base64
    if (finalPhotoUrl && finalPhotoUrl.startsWith('data:image')) {
      try {
        finalPhotoUrl = await uploadPhoto(finalPhotoUrl, isTemporary ? 'visitor' : 'entry');
      } catch (uploadError) {
        logger.error('Cloudinary photo upload failed', { error: String(uploadError) });
        const message = uploadError instanceof Error ? uploadError.message : 'Check Cloudinary configuration and try again.';
        return NextResponse.json({ error: `Photo upload failed: ${message}` }, { status: 500 });
      }
    }

    const entry: any = await (prisma.entryRecord as any).create({

      data: {
        profileId: profileId || null,
        qrNonce: verifiedQrNonce,
        isTemporary: !!isTemporary,
        visitorName: visitorName || null,
        visitorPurpose: visitorPurpose || null,
        visitorContact: visitorContact || null,
        visitorPhoto: isTemporary ? finalPhotoUrl : null,
        vehicleNo: vehicleNo || null,
        // Legacy fields mapping
        // Legacy fields mapping (Override with trusted profile data if available)
        fullName: trustedProfile?.name || fullName || null,
        rollNo: trustedProfile?.rollNo || rollNo || null,
        faculty: trustedProfile?.faculty || faculty || null,
        course: trustedProfile?.course || course || null,
        semester: trustedProfile?.semester || semester || null,
        photoUrl: !isTemporary ? finalPhotoUrl : null,
        buildingId: guardBuildingId || null,
      },

      include: {
        profile: true
      }
    });

    // Log to CSV for permanent users/entries
    if (!isTemporary) {
      await logToCSV({
        type: 'ENTRY',
        fullName: entry.profile?.name || entry.fullName || 'N/A',
        rollNo: entry.profile?.rollNo || entry.rollNo || 'N/A',
        faculty: entry.profile?.faculty || entry.faculty || 'N/A',
        course: entry.profile?.course || entry.course || 'N/A',
        semester: entry.profile?.semester || entry.semester || 'N/A',
        vehicleNo: entry.profile?.vehicleNo || entry.vehicleNo || 'N/A',
        timestamp: entry.entryTime.toISOString(),
      });
    }

    // Audit Log
    await logAudit({
      action: isTemporary ? 'VISITOR_ADD' : 'ENTRY_AUTH',
      resource: `Vehicle: ${entry.vehicleNo || entry.profile?.vehicleNo}`,
      metadata: { entryId: entry.id, type: isTemporary ? 'visitor' : 'student' }
    });

    return NextResponse.json({
      message: 'Entry registered successfully',
      entry: {
        ...await resolvePhotoFields(entry),
        profile: entry.profile ? await resolveProfilePhotoFields(entry.profile) : null,
      },
    }, { status: 201 });
  } catch (error) {
    if (isQrNonceUniqueConflict(error)) {
      return NextResponse.json({ error: QR_ALREADY_USED_ERROR }, { status: 409 });
    }
    logger.error('Entry API failed', { error: String(error) });
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

function isQrNonceUniqueConflict(error: unknown): boolean {
  if (
    !error ||
    typeof error !== 'object' ||
    !('code' in error) ||
    error.code !== 'P2002' ||
    !('meta' in error) ||
    !error.meta ||
    typeof error.meta !== 'object' ||
    !('target' in error.meta)
  ) {
    return false;
  }

  const target = error.meta.target;
  return Array.isArray(target)
    ? target.includes('qrNonce')
    : typeof target === 'string' && target.includes('qrNonce');
}


