import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { QR_ALREADY_USED_ERROR, verifySecureQR } from '@/lib/qr';
import { resolveProfilePhotoFields } from '@/lib/cloudinary';
import { logger } from '@/lib/logger';

export async function GET(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid || !session.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.role !== 'GUARD' && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Guard or admin access required' }, { status: 403 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true, isAuthorized: true },
    });
    if (!user || user.role !== session.role || (user.role === 'GUARD' && !user.isAuthorized)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const qr = searchParams.get('qr');
    if (!qr) {
      return NextResponse.json({ error: 'Student QR pass is required' }, { status: 400 });
    }

    const verified = verifySecureQR(qr);
    if (!verified.isValid) {
      return NextResponse.json({ error: verified.error }, { status: 400 });
    }

    const usedQr = await prisma.entryRecord.findUnique({
      where: { qrNonce: verified.payload.jti },
      select: { id: true },
    });
    if (usedQr) {
      return NextResponse.json({ error: QR_ALREADY_USED_ERROR }, { status: 409 });
    }

    const profile = await prisma.userVehicleProfile.findUnique({
      where: { id: verified.payload.p },
      select: {
        id: true,
        name: true,
        course: true,
        semester: true,
        rollNo: true,
        vehicleNo: true,
        profilePhoto: true,
        faculty: true,
      },
    });
    if (!profile) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }
    if (profile.vehicleNo !== verified.payload.v) {
      return NextResponse.json({ error: 'Invalid student gate pass.' }, { status: 400 });
    }

    return NextResponse.json(await resolveProfilePhotoFields(profile), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    logger.error('Guard QR Verify API Error:', { error: String(error) });
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
