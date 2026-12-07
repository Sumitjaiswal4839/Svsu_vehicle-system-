import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { QR_ALREADY_USED_ERROR, verifySecureQR } from '@/lib/qr';
import { resolveProfilePhotoFields } from '@/lib/cloudinary';

export async function GET(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');
    const rollNo = searchParams.get('rollNo');
    const qr = searchParams.get('qr');
    let qrVehicleNo: string | null = null;

    if (qr) {
      const verified = verifySecureQR(qr);
      if (!verified.isValid) {
        return NextResponse.json({ error: verified.error }, { status: 400 });
      }
      id = verified.payload.p;
      qrVehicleNo = verified.payload.v;

      const usedQr = await prisma.entryRecord.findUnique({
        where: { qrNonce: verified.payload.jti },
        select: { id: true },
      });
      if (usedQr) {
        return NextResponse.json({ error: QR_ALREADY_USED_ERROR }, { status: 409 });
      }
    }

    if (!id && !rollNo) {
      return NextResponse.json({ error: 'Profile ID, Roll Number, or QR is required' }, { status: 400 });
    }

    const profile = await prisma.userVehicleProfile.findUnique({
      where: id ? { id } : { rollNo: rollNo! },
      select: {
        id: true,
        name: true,
        course: true,
        semester: true,
        rollNo: true,
        vehicleNo: true,
        profilePhoto: true,
        faculty: true
      }
    });

    if (!profile) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }
    if (qrVehicleNo && profile.vehicleNo !== qrVehicleNo) {
      return NextResponse.json({ error: 'Invalid student gate pass.' }, { status: 400 });
    }

    return NextResponse.json(await resolveProfilePhotoFields(profile), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    logger.error('Verify API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
