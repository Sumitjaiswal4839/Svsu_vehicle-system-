import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { JWT_SECRET } from '@/lib/jwt';

// Security Check: Ensure only ADMIN can access management APIs
async function verifyAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload.role === 'ADMIN';
  } catch (e) {
    return false;
  }
}

export async function GET(request: Request) {
  if (!await verifyAdmin()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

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
        data: students,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      });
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
  if (!await verifyAdmin()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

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
