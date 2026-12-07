import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { generateSecureQR, SECURE_QR_TTL_MS } from '@/lib/qr';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid || session.role !== 'student' || !session.userId) {
      return NextResponse.json({ error: 'Student login required.' }, { status: 401 });
    }

    const profile = await prisma.userVehicleProfile.findUnique({
      where: { id: session.userId },
      select: { id: true, vehicleNo: true },
    });
    if (!profile) {
      return NextResponse.json({ error: 'Student profile not found.' }, { status: 404 });
    }

    const expiresAt = Date.now() + SECURE_QR_TTL_MS;
    const qr = generateSecureQR({ p: profile.id, v: profile.vehicleNo }, expiresAt);
    return NextResponse.json(
      { qr, expiresAt },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    logger.error('Student QR issuance failed', { error: String(error) });
    return NextResponse.json({ error: 'Unable to refresh your gate pass.' }, { status: 500 });
  }
}
