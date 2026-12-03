import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { validatePassword } from '@/lib/validation';

import { ratelimit, getClientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const { success } = await ratelimit.limit(`reset:${ip}`);
    if (!success) {
      return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const { rollNo, vehicleNo, newPassword } = await request.json();

    if (!rollNo || !vehicleNo || !newPassword) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }

    const passwordCheck = validatePassword(newPassword);
    if (!passwordCheck.valid) {
      return NextResponse.json({ error: passwordCheck.message }, { status: 400 });
    }

    // Verify student exists with matching rollNo AND vehicleNo
    const student = await prisma.userVehicleProfile.findFirst({
      where: {
        rollNo: rollNo.trim(),
        vehicleNo: { 
          equals: vehicleNo.trim().toUpperCase(), 
          mode: 'insensitive' 
        }
      }
    });

    if (!student) {
      return NextResponse.json({ 
        error: 'No profile found with this Roll No and Vehicle Number combination.' 
      }, { status: 404 });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.userVehicleProfile.update({
      where: { id: student.id },
      data: { password: hashedPassword }
    });

    return NextResponse.json({ 
      message: 'Password reset successfully!',
      name: student.name
    });
  } catch (error) {
    logger.error('Reset Password Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
