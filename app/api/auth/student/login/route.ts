import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { SignJWT } from 'jose';
import { headers } from 'next/headers';
import { ratelimit, getClientIp } from '@/lib/rate-limit';
import { JWT_SECRET } from '@/lib/jwt';
import { logger } from '@/lib/logger';

export async function POST(request: Request) {
  try {
    const headersList = await headers();
    const ip = getClientIp(request);

    // Rate limiting — 5 attempts per 15 minutes per IP
    const { success, reset } = await ratelimit.limit(`student:${ip}`);
    if (!success) {
      const minutes = Math.max(1, Math.ceil((reset - Date.now()) / 60000));
      return NextResponse.json(
        { error: `Too many login attempts. Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.` },
        { status: 429 }
      );
    }

    const { rollNo, password } = await request.json();
    const cleanRollNo = typeof rollNo === 'string' ? rollNo.trim() : '';

    if (!cleanRollNo || typeof password !== 'string' || !password) {
      return NextResponse.json({ error: 'Roll number and password required' }, { status: 400 });
    }

    // Rate limiting — 5 attempts per 15 minutes per roll number
    const { success: rollSuccess, reset: rollReset } = await ratelimit.limit(
      `student:roll:${cleanRollNo.toLowerCase()}`
    );
    if (!rollSuccess) {
      const minutes = Math.max(1, Math.ceil((rollReset - Date.now()) / 60000));
      return NextResponse.json(
        { error: `Too many login attempts. Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.` },
        { status: 429 }
      );
    }

    // Find student by rollNo (case insensitive if possible, but prisma findUnique is strict)
    const student = await prisma.userVehicleProfile.findUnique({
      where: { rollNo: cleanRollNo }
    });

    if (!student) {
      return NextResponse.json({ error: 'Student profile not found.' }, { status: 404 });
    }

    const passwordMatch = await bcrypt.compare(password, student.password);
    if (!passwordMatch) {
      return NextResponse.json({ error: 'Invalid password. Please try again.' }, { status: 401 });
    }

    // Update last login timestamp
    await prisma.userVehicleProfile.update({
      where: { id: student.id },
      data: { lastLogin: new Date() }
    });

    // Create 5-day JWT token
    const token = await new SignJWT({ 
      id: student.id, 
      rollNo: student.rollNo, 
      role: 'student' 
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('5d')
      .sign(JWT_SECRET);

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const userAgent = headersList.get('user-agent') || 'Unknown';

    await prisma.session.create({
      data: {
        profileId: student.id,
        token,
        refreshTokenHash,
        ipAddress: ip,
        userAgent,
        expiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days
      },
    });

    const mobileClient = request.headers.get('x-mobile-client') === 'true';
    const response = NextResponse.json({ 
      message: 'Logged in successfully',
      ...(mobileClient ? { token } : {}),
      student: { name: student.name, rollNo: student.rollNo },
      redirectTo: '/student/dashboard'
    });

    // Enhanced cookie settings for better compatibility
    response.cookies.set('student_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax', // Relaxed for Expo app/web compatibility
      maxAge: 5 * 24 * 60 * 60, // 5 days
      path: '/',
    });

    return response;
  } catch (error) {
    logger.error('Student login failed', { error: String(error) });
    return NextResponse.json({ error: 'Login failed due to server error' }, { status: 500 });
  }
}
