import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { resolveProfilePhotoFields } from '@/lib/cloudinary';
import { decryptGuardOtpCode } from '@/lib/guard-otp';
import { logAudit } from '@/lib/audit';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

async function requireGuardOrAdmin(request: Request) {
  const session = await verifyActiveSession(request);
  if (!session.isValid || !session.userId) {
    return { errorResponse: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (session.role !== 'GUARD' && session.role !== 'ADMIN') {
    return { errorResponse: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true, isAuthorized: true, username: true },
  });
  if (!user || user.role !== session.role || (user.role === 'GUARD' && !user.isAuthorized)) {
    return { errorResponse: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }

  return { user };
}

export async function GET(request: Request) {
  try {
    const auth = await requireGuardOrAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const now = new Date();
    const requests = await prisma.guardOtpRequest.findMany({
      where: {
        consumedAt: null,
        expiresAt: { gt: now },
        status: { in: ['PENDING', 'APPROVED', 'VERIFIED'] },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        profile: {
          select: {
            id: true,
            name: true,
            rollNo: true,
            vehicleNo: true,
            faculty: true,
            course: true,
            semester: true,
            email: true,
            profilePhoto: true,
            idCardFront: true,
            rcPhoto: true,
          },
        },
        approvedBy: {
          select: { username: true },
        },
      },
    });

    const items = await Promise.all(
      requests.map(async (item) => {
        const resolvedProfile = item.profile
          ? await resolveProfilePhotoFields(item.profile)
          : null;
        const isRevealed = item.status === 'APPROVED' || item.status === 'VERIFIED';

        return {
          id: item.id,
          purpose: item.purpose,
          rollNo: item.rollNo,
          studentName: resolvedProfile?.name || item.studentName,
          vehicleNo: resolvedProfile?.vehicleNo || item.vehicleNo,
          faculty: resolvedProfile?.faculty || item.faculty,
          course: resolvedProfile?.course || item.course,
          semester: resolvedProfile?.semester || item.semester,
          email: resolvedProfile?.email || item.email,
          selfiePhoto: resolvedProfile?.profilePhoto || item.selfiePhoto,
          idCardFront: resolvedProfile?.idCardFront || item.idCardFront,
          status: item.status,
          approvedBy: item.approvedBy?.username || null,
          approvedAt: item.approvedAt,
          expiresAt: item.expiresAt,
          createdAt: item.createdAt,
          otpCode: isRevealed ? decryptGuardOtpCode(item.encryptedCode) : null,
        };
      })
    );

    return NextResponse.json(
      { requests: items },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    logger.error('Guard OTP list failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: 'Unable to load OTP requests.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireGuardOrAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const requestId = typeof body?.requestId === 'string' ? body.requestId : '';
    const action = body?.action === 'APPROVE' || body?.action === 'REJECT' ? body.action : null;
    if (!requestId || !action) {
      return NextResponse.json({ error: 'requestId and action are required.' }, { status: 400 });
    }

    const existing = await prisma.guardOtpRequest.findUnique({ where: { id: requestId } });
    const now = new Date();
    if (!existing || existing.consumedAt || existing.expiresAt <= now) {
      return NextResponse.json({ error: 'OTP request not found or expired.' }, { status: 404 });
    }

    if (action === 'REJECT') {
      await prisma.guardOtpRequest.update({
        where: { id: existing.id },
        data: {
          status: 'REJECTED',
          approvedByUserId: auth.user.id,
          approvedAt: now,
        },
      });
      await logAudit({
        userId: auth.user.id,
        action: 'OTP_REJECTED',
        resource: `${existing.purpose}:${existing.rollNo}`,
      });
      return NextResponse.json({ status: 'REJECTED' });
    }

    if (existing.status === 'REJECTED') {
      return NextResponse.json(
        { error: 'Rejected request cannot be approved.' },
        { status: 400 }
      );
    }

    if (existing.status === 'PENDING') {
      const updated = await prisma.guardOtpRequest.updateMany({
        where: {
          id: existing.id,
          status: 'PENDING',
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          status: 'APPROVED',
          approvedByUserId: auth.user.id,
          approvedAt: now,
        },
      });
      if (updated.count !== 1) {
        return NextResponse.json(
          { error: 'OTP request could not be approved. Refresh and try again.' },
          { status: 409 }
        );
      }

      await logAudit({
        userId: auth.user.id,
        action: 'OTP_APPROVED',
        resource: `${existing.purpose}:${existing.rollNo}`,
      });
    }

    return NextResponse.json({
      status: existing.status === 'VERIFIED' ? 'VERIFIED' : 'APPROVED',
      otpCode: decryptGuardOtpCode(existing.encryptedCode),
      approvedAt: existing.approvedAt || now,
    });
  } catch (error) {
    logger.error('Guard OTP update failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: 'Unable to update OTP request.' }, { status: 500 });
  }
}
