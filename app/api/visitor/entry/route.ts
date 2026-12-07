import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolvePhotoFields, uploadPhoto } from '@/lib/cloudinary';
import { sanitizeString } from '@/lib/sanitize';
import { verifyActiveSession } from '@/lib/auth';
import { BUILDING_MAP } from '@/lib/building-logic';

export async function POST(request: Request) {
  try {
    const { isValid, userId, role } = await verifyActiveSession(request);
    if (!isValid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (role !== 'GUARD' && role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, isAuthorized: true, buildingId: true },
    });
    if (!user || user.role !== role || (role === 'GUARD' && !user.isAuthorized)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (role === 'GUARD' && !user.buildingId) {
      return NextResponse.json({ error: 'Guard is not assigned to a building.' }, { status: 403 });
    }

    const body = await request.json();
    const { name: rawName, purpose: rawPurpose, contact: rawContact, photo, buildingId, vehicleNo, isHackathon } = body;

    const name = rawName ? sanitizeString(rawName) : rawName;
    const purpose = rawPurpose ? sanitizeString(rawPurpose) : rawPurpose;
    const contact = rawContact ? sanitizeString(rawContact) : rawContact;
    const requestedBuildingId = typeof buildingId === 'string' ? buildingId.trim() : '';

    if (!name || !purpose || !requestedBuildingId) {
      return NextResponse.json({ error: 'Missing mandatory fields' }, { status: 400 });
    }

    let building = await prisma.building.findFirst({
      where: { OR: [{ id: requestedBuildingId }, { code: requestedBuildingId }] },
    });
    if (!building) {
      const knownBuilding = BUILDING_MAP.find(
        (item) => item.code.toLowerCase() === requestedBuildingId.toLowerCase()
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
    if (role === 'GUARD' && building.id !== user.buildingId) {
      return NextResponse.json({ error: 'You can only register visitors for your assigned building.' }, { status: 403 });
    }

    let photoUrl = photo;
    if (photo?.startsWith('data:image')) {
      photoUrl = await uploadPhoto(photo, 'visitor');
    }

    const visitor = await prisma.$transaction(async (transaction) => {
      const createdVisitor = await transaction.visitorEntry.create({
        data: {
          name,
          purpose,
          contact,
          photo: photoUrl,
          buildingId: building.id,
          isHackathon: !!isHackathon,
        },
      });

      await transaction.entryRecord.create({
        data: {
          visitorId: createdVisitor.id,
          visitorName: name,
          visitorPurpose: purpose,
          visitorContact: contact,
          visitorPhoto: photoUrl,
          vehicleNo: vehicleNo || null,
          buildingId: building.id,
          isTemporary: true,
          entryTime: new Date(),
        },
      });

      return createdVisitor;
    });

    return NextResponse.json(await resolvePhotoFields(visitor));
  } catch (error) {
    logger.error('Visitor Entry Error:', error);
    return NextResponse.json({ error: 'Failed to register visitor' }, { status: 500 });
  }
}
