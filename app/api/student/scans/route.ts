import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { BUILDING_MAP } from '@/lib/building-logic';
import { logger } from '@/lib/logger';

const MAIN_GATE = {
  code: 'MAIN GATE',
  name: 'Campus Main Gate (North)',
};

export async function POST(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid || session.role !== 'student' || !session.userId) {
      return NextResponse.json({ error: 'Student login required.' }, { status: 401 });
    }

    const body = await request.json();
    const action = typeof body.action === 'string' ? body.action.toUpperCase() : '';
    if (action !== 'ENTRY' && action !== 'EXIT') {
      return NextResponse.json({ error: 'Action must be ENTRY or EXIT.' }, { status: 400 });
    }

    const student = await prisma.userVehicleProfile.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        rollNo: true,
        faculty: true,
        course: true,
        semester: true,
        vehicleNo: true,
      },
    });
    if (!student) {
      return NextResponse.json({ error: 'Student profile not found.' }, { status: 404 });
    }

    if (action === 'ENTRY') {
      const code = typeof body.buildingCode === 'string' ? body.buildingCode.trim() : '';
      const knownBuilding =
        code.toLowerCase() === 'main gate' ||
        code.toLowerCase() === 'gate-1' ||
        code.toLowerCase() === 'gate 1'
          ? MAIN_GATE
          : BUILDING_MAP.find((item) => item.code.toLowerCase() === code.toLowerCase());
      if (!knownBuilding) {
        return NextResponse.json({ error: 'Scan a valid SVSU gate or building QR code.' }, { status: 400 });
      }

      const activeEntry = await prisma.entryRecord.findFirst({
        where: { profileId: student.id, exitTime: null },
        orderBy: { entryTime: 'desc' },
      });
      if (activeEntry) {
        return NextResponse.json(
          { error: 'You are already checked in. Scan an exit QR before entering again.' },
          { status: 409 }
        );
      }

      const building = await prisma.building.upsert({
        where: { code: knownBuilding.code },
        update: { name: knownBuilding.name },
        create: { code: knownBuilding.code, name: knownBuilding.name },
      });
      const entry = await prisma.entryRecord.create({
        data: {
          profileId: student.id,
          fullName: student.name,
          rollNo: student.rollNo,
          faculty: student.faculty,
          course: student.course,
          semester: student.semester,
          vehicleNo: student.vehicleNo,
          buildingId: building.id,
          isTemporary: false,
        },
        include: { building: true },
      });

      return NextResponse.json(
        { message: 'Entry registered successfully.', entry },
        { status: 201 }
      );
    }

    const activeEntry = await prisma.entryRecord.findFirst({
      where: { profileId: student.id, exitTime: null },
      orderBy: { entryTime: 'desc' },
      include: { building: true },
    });
    if (!activeEntry) {
      return NextResponse.json({ error: 'No active entry found to check out.' }, { status: 404 });
    }

    const entry = await prisma.entryRecord.update({
      where: { id: activeEntry.id },
      data: { exitTime: new Date() },
      include: { building: true },
    });

    return NextResponse.json({ message: 'Exit registered successfully.', entry });
  } catch (error) {
    logger.error('Student scan failed', { error: String(error) });
    return NextResponse.json({ error: 'Unable to record this scan.' }, { status: 500 });
  }
}
