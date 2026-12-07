import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { logger } from '@/lib/logger';

export async function GET(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (session.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const [totalEntries, activeVehicles, totalStudents, pendingGuards, auditStats, buildingStats] = await Promise.all([

      prisma.entryRecord.count({
        where: { entryTime: { gte: new Date(new Date().setHours(0,0,0,0)) } }
      }),
      prisma.entryRecord.count({ where: { exitTime: null } }),
      prisma.userVehicleProfile.count(),
      prisma.user.count({ where: { role: 'GUARD', isAuthorized: false } }),
      prisma.auditLog.groupBy({
        by: ['action'],
        _count: { _all: true }
      }),
      prisma.entryRecord.groupBy({
        by: ['buildingId'],
        _count: { _all: true }
      })
    ]);


    // Fetch Top Active Guards
    const guardActivity = await prisma.auditLog.findMany({
      where: { action: 'ENTRY_AUTH' },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { username: true } } }
    });

    // Simple hourly peak analysis (last 24h)
    const logs = await prisma.entryRecord.findMany({
      where: { entryTime: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      select: { entryTime: true }
    });

    const hourlyStats = new Array(24).fill(0);
    logs.forEach(log => {
      const hour = new Date(log.entryTime).getHours();
      hourlyStats[hour]++;
    });

    return NextResponse.json({
      totalEntries,
      activeVehicles,
      totalStudents,
      pendingGuards,
      hourlyStats,
      auditStats,
      buildingStats,
      topGuards: guardActivity
    }, {
      headers: { 'Cache-Control': 'private, max-age=30' }
    });
  } catch (error) {
    logger.error('Stats API failed', { error: String(error) });
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 });
  }
}
