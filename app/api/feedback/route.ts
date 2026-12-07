import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { ratelimit, getClientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const { success } = await ratelimit.limit(`feedback:${ip}`);
    if (!success) {
      return NextResponse.json({ error: 'Too many feedback requests. Please try later.' }, { status: 429 });
    }

    const { rollNo: bodyRollNo, name: bodyName, rating, comment, source } = await request.json();

    if (!rating || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Valid rating (1-5) is required' }, { status: 400 });
    }

    let resolvedRollNo: string | null = typeof bodyRollNo === 'string' && bodyRollNo.trim() ? bodyRollNo.trim() : null;
    let resolvedName: string | null = typeof bodyName === 'string' && bodyName.trim() ? bodyName.trim() : null;

    const session = await verifyActiveSession(request);
    if (session.isValid && session.role === 'student' && session.userId) {
      const student = await prisma.userVehicleProfile.findUnique({
        where: { id: session.userId },
        select: { rollNo: true, name: true },
      });
      if (student) {
        resolvedRollNo = student.rollNo;
        resolvedName = student.name;
      }
    }

    const feedback = await prisma.feedback.create({
      data: {
        rollNo: resolvedRollNo,
        name: resolvedName,
        rating,
        comment: typeof comment === 'string' ? comment : null,
        source: source || 'WEB'
      }
    });

    return NextResponse.json(feedback, { status: 201 });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { isValid, role } = await verifyActiveSession(request);
    if (!isValid) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const feedbacks = await prisma.feedback.findMany({
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(feedbacks);
  } catch (error) {
    console.error('Error fetching feedbacks:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
