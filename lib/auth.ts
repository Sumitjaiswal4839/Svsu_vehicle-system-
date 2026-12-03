import { prisma } from './prisma';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { JWT_SECRET } from './jwt';

export async function getAuthToken(request?: Request) {
  const authorization = request?.headers.get('authorization');
  const bearerToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (bearerToken) return bearerToken;

  const cookieStore = await cookies();
  return (
    cookieStore.get('auth_token')?.value ||
    cookieStore.get('student_token')?.value ||
    cookieStore.get('admin_token')?.value
  );
}

export async function verifyActiveSession(request?: Request) {
  const token = await getAuthToken(request);

  if (!token) return { isValid: false, error: 'No token' };

  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    
    // Check if session exists in DB
    const activeSession = await prisma.session.findUnique({
      where: { token }
    });

    if (!activeSession || activeSession.expiresAt <= new Date()) {
      return { isValid: false };
    }

    return { 
      isValid: true, 
      userId: payload.id as string, 
      role: payload.role as string 
    };
  } catch {
    return { isValid: false };
  }
}
