import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { username: true, role: true }
        }
      },
      take: 1000 // Limit for export performance
    });

    // Format logs for CSV
    const formattedLogs = logs.map(log => ({
      ID: log.id,
      Timestamp: log.createdAt,
      Action: log.action,
      User: log.user?.username || 'System',
      Role: log.user?.role || 'N/A',
      Resource: log.resource || 'N/A',
      IP_Address: log.ipAddress || 'N/A',
    }));

    return NextResponse.json(formattedLogs);
  } catch (error) {
    logger.error('Audit Log Fetch Error:', error);
    return NextResponse.json({ error: 'Failed to fetch logs' }, { status: 500 });
  }
}
