import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logToCSV } from '@/lib/csv';
import { logAudit } from '@/lib/audit';
import { verifyActiveSession } from '@/lib/auth';
import { logger } from '@/lib/logger';

export async function POST(request: Request) {
  try {
    // Verify Session (Force Logout Check)
    const { isValid, userId, role } = await verifyActiveSession();
    if (!isValid) {
      return NextResponse.json({ error: 'Session expired or terminated. Please login again.' }, { status: 401 });
    }

    const { vehicleNo, profileId, entryId } = await request.json();

    if (!vehicleNo && !profileId && !entryId) {
      return NextResponse.json({ error: 'Identification is required' }, { status: 400 });
    }

    let guard: any = null;
    let buildingFilter = {};

    if (role !== 'ADMIN') {
      guard = await prisma.user.findUnique({ where: { id: userId } });
      
      if (!guard || !guard.buildingId) {
        return NextResponse.json(
          { error: 'Guard is not assigned to any building. Cannot process exit.' }, 
          { status: 403 }
        );
      }
      buildingFilter = { buildingId: guard.buildingId };
    }

    // Find the latest active entry
    const record: any = await prisma.entryRecord.findFirst({
      where: {
        OR: [
          { id: entryId },
          { vehicleNo: vehicleNo || undefined },
          { profileId: profileId || undefined }
        ],
        exitTime: null,
        ...buildingFilter,
      },
      orderBy: {
        entryTime: 'desc',
      },
      include: {
        profile: true
      }
    });


    if (!record) {
      return NextResponse.json({ error: 'No active entry found' }, { status: 404 });
    }

    if (record.isTemporary) {
      // CRITICAL FIX: Delete karne se pehle audit log record karein
      await logAudit({
        action: 'VISITOR_EXIT',
        userId: userId,
        resource: `Visitor exited and record cleaned up: ${record.id}`,
        metadata: { role }
      });

      // PERMANENTLY DELETE temporary visitor data on exit
      if (record.visitorId) {
        await (prisma as any).visitorEntry.delete({ where: { id: record.visitorId } }).catch(() => {});
      }

      
      await prisma.entryRecord.delete({
        where: { id: record.id }
      });


      return NextResponse.json({
        message: 'Visitor exit registered and data cleared',
        isTemporary: true
      });
    }

    // Audit Log for permanent users
    await logAudit({
      action: 'EXIT_AUTH',
      resource: `Vehicle: ${record.vehicleNo || record.profile?.vehicleNo}`,
      metadata: { recordId: record.id }
    });

    // Mark permanent user as exited
    const updatedRecord = await prisma.entryRecord.update({
      where: { id: record.id },
      data: { exitTime: new Date() },
    });

    // Log to CSV for permanent users
    if (record.profile) {
      await logToCSV({
        type: 'EXIT',
        fullName: record.profile.name,
        rollNo: record.profile.rollNo,
        faculty: record.profile.course,
        course: record.profile.course,
        semester: record.profile.semester,
        vehicleNo: record.profile.vehicleNo,
        timestamp: updatedRecord.exitTime!.toISOString(),
      });
    }

    return NextResponse.json({
      message: 'Exit registered successfully',
      fullName: record.profile?.name || record.visitorName,
      vehicleNo: record.vehicleNo,
      exitTime: updatedRecord.exitTime,
    });
  } catch (error) {
    logger.error('Exit API failed', { error: String(error) });
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

