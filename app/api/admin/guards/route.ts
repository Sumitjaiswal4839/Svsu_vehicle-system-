import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import bcrypt from 'bcryptjs';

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
  try {
    const authError = await requireAdmin(request);
    if (authError) return authError;

    const guards = await (prisma as any).user.findMany({
      where: { role: 'GUARD' },
      select: {
        id: true,
        username: true,
        role: true,
        isAuthorized: true,
        buildingId: true
      }
    });

    return NextResponse.json(guards);
  } catch (error) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
  }
}

export async function PATCH(request: Request) {
  try {
    const authError = await requireAdmin(request);
    if (authError) return authError;

    const { guardId, isAuthorized, buildingId } = await request.json();
    
    const updated = await (prisma as any).user.update({
      where: { id: guardId },
      data: { 
        isAuthorized,
        buildingId: buildingId || undefined
      }
    });

    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: 'Operation failed' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authError = await requireAdmin(request);
    if (authError) return authError;

    const { username, password, buildingId } = await request.json();

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
    }

    const existing = await (prisma as any).user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    const newGuard = await (prisma as any).user.create({
      data: {
        username,
        password: hashedPassword,
        role: 'GUARD',
        isAuthorized: true, // Default to authorized if created by admin
        buildingId: buildingId || null
      }
    });

    return NextResponse.json(newGuard);
  } catch (error) {
    logger.error('Guard Creation Error:', error);
    return NextResponse.json({ error: 'Creation failed' }, { status: 500 });
  }
}
