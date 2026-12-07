import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { resolvePhotoFields, resolveProfilePhotoFields } from '@/lib/cloudinary';

// Security Check: Ensure only ADMIN can access management APIs
async function requireAdmin(request: Request) {
  const session = await verifyActiveSession(request);
  if (!session.isValid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  return null;
}

export async function GET(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type'); // 'students' or 'sessions'
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '50', 10);
  const skip = (page - 1) * limit;

  try {
    if (type === 'students') {
      const [students, total] = await Promise.all([
        prisma.userVehicleProfile.findMany({
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            rollNo: true,
            name: true,
            vehicleNo: true,
            faculty: true,
            course: true,
            semester: true,
            rcPhoto: true,
            idCardFront: true,
            idCardBack: true,
            profilePhoto: true,
            createdAt: true,
            entries: {
              take: 5,
              orderBy: { entryTime: 'desc' }
            }
          }
        }),
        prisma.userVehicleProfile.count()
      ]);
      return NextResponse.json({
        data: await Promise.all(students.map(async (student) => ({
          ...await resolveProfilePhotoFields(student),
          entries: await Promise.all(student.entries.map(resolvePhotoFields)),
        }))),
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    if (type === 'sessions') {
      const sessions = await prisma.session.findMany({
        where: {
          expiresAt: { gt: new Date() }
        },
        include: {
          user: {
            select: {
              username: true,
              role: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      return NextResponse.json(sessions);
    }

    return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { sessionId } = await request.json();
    if (!sessionId) return NextResponse.json({ error: 'Session ID required' }, { status: 400 });

    await prisma.session.delete({
      where: { id: sessionId }
    });

    return NextResponse.json({ message: 'Session terminated successfully' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to terminate session' }, { status: 500 });
  }
}
