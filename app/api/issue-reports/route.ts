import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyActiveSession } from '@/lib/auth';
import { getClientIp, ratelimit } from '@/lib/rate-limit';
import { sanitizeString } from '@/lib/sanitize';
import { logger } from '@/lib/logger';

const allowedPlatforms = new Set(['PWA', 'ANDROID', 'IOS']);

export async function POST(request: Request) {
  try {
    const { success } = await ratelimit.limit(`issue-report:${getClientIp(request)}`);
    if (!success) {
      return NextResponse.json({ error: 'Too many issue reports. Please try again later.' }, { status: 429 });
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid report details.' }, { status: 400 });
    }

    const { title: rawTitle, description: rawDescription, contactEmail: rawContactEmail, platform, appVersion } =
      body as Record<string, unknown>;

    if (
      typeof rawTitle !== 'string' ||
      typeof rawDescription !== 'string' ||
      typeof platform !== 'string' ||
      rawTitle.trim().length > 120 ||
      rawDescription.trim().length > 500 ||
      !allowedPlatforms.has(platform)
    ) {
      return NextResponse.json({ error: 'Enter a title and description (up to 500 characters) and a valid platform.' }, { status: 400 });
    }
    if (
      rawContactEmail !== undefined &&
      rawContactEmail !== null &&
      typeof rawContactEmail !== 'string'
    ) {
      return NextResponse.json({ error: 'Contact email must be text.' }, { status: 400 });
    }
    if (
      appVersion !== undefined &&
      appVersion !== null &&
      (typeof appVersion !== 'string' || appVersion.length > 40)
    ) {
      return NextResponse.json({ error: 'App version is invalid.' }, { status: 400 });
    }

    const title = sanitizeString(rawTitle);
    const description = sanitizeString(rawDescription);
    const contactEmail = typeof rawContactEmail === 'string' ? rawContactEmail.trim() : '';

    if (title.length < 5 || description.length < 10) {
      return NextResponse.json({ error: 'Title must be at least 5 characters and description at least 10.' }, { status: 400 });
    }
    if (contactEmail.length > 254 || (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))) {
      return NextResponse.json({ error: 'Enter a valid contact email or leave it blank.' }, { status: 400 });
    }

    const issue = await prisma.issueReport.create({
      data: {
        title,
        description,
        contactEmail: contactEmail || null,
        platform,
        appVersion: typeof appVersion === 'string' ? sanitizeString(appVersion).slice(0, 40) : null,
      },
      select: { id: true },
    });

    return NextResponse.json({ success: true, id: issue.id }, { status: 201 });
  } catch (error) {
    logger.error('Issue report submission failed:', error);
    return NextResponse.json({ error: 'Could not submit issue report.' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const session = await verifyActiveSession(request);
    if (!session.isValid || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const reports = await prisma.issueReport.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return NextResponse.json(reports);
  } catch (error) {
    logger.error('Issue report retrieval failed:', error);
    return NextResponse.json({ error: 'Could not load issue reports.' }, { status: 500 });
  }
}
