import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify, SignJWT } from 'jose';

import { JWT_SECRET } from '@/lib/jwt';
export async function middleware(request: NextRequest) {
  const authToken = request.cookies.get('auth_token')?.value;
  const studentToken = request.cookies.get('student_token')?.value;
  const refreshToken = request.cookies.get('refresh_token')?.value;

  const { pathname } = request.nextUrl;

  // Handle CORS preflight for all /api routes
  if (request.method === 'OPTIONS' && pathname.startsWith('/api')) {
    const origin = request.headers.get('origin');
    const response = new NextResponse(null, { status: 200 });
    if (origin && (origin.includes('localhost') || origin.includes('192.168') || origin.includes('172.'))) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Credentials', 'true');
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie, X-Mobile-Client');
    }
    return response;
  }

  // Paths that require authentication
  const protectedPaths = ['/admin', '/otp-desk', '/entry', '/exit', '/api/entry', '/api/exit', '/api/dashboard', '/api/guard'];
  const isProtected = protectedPaths.some(path => pathname.startsWith(path));

  if (isProtected) {
    // If it's a student accessing entry/exit/dashboard, check student_token
    if (studentToken && (pathname.startsWith('/api/entry') || pathname.startsWith('/api/exit') || pathname.startsWith('/student'))) {
      try {
        await jwtVerify(studentToken, JWT_SECRET);
        return NextResponse.next();
      } catch (e) {
        // Token invalid, fall through to login redirect
      }
    }

    if (!authToken) {
      // ... (existing silent refresh logic)
      return NextResponse.redirect(new URL('/login', request.url));
    }

    try {
      await jwtVerify(authToken, JWT_SECRET);
      return NextResponse.next();
    } catch (error) {
      // If auth token expired, check refresh token
      if (refreshToken) {
         try {
           const { payload } = await jwtVerify(refreshToken, JWT_SECRET);
           const newAccessToken = await new SignJWT({ id: payload.id })
             .setProtectedHeader({ alg: 'HS256' })
             .setIssuedAt()
             .setExpirationTime('15m')
             .sign(JWT_SECRET);

           const response = NextResponse.next();
           response.cookies.set('auth_token', newAccessToken, {
             httpOnly: true,
             secure: process.env.NODE_ENV === 'production',
             sameSite: 'strict',
             maxAge: 15 * 60,
             path: '/',
           });
           return response;
         } catch (e) {}
      }

      if (pathname.startsWith('/api')) {
        return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  const response = NextResponse.next();

  // Add basic CORS headers for Expo web development
  if (pathname.startsWith('/api')) {
    const origin = request.headers.get('origin');
    if (origin && (origin.includes('localhost') || origin.includes('192.168') || origin.includes('172.'))) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Credentials', 'true');
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie, X-Mobile-Client');
    }
  }

  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/entry/:path*', '/exit/:path*', '/api/:path*'],
};
