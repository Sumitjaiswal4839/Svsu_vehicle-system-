import { NextResponse } from 'next/server';
import { prisma, globalForKeepAlive } from '@/lib/prisma';

// 5 minutes idle time before we ping the DB
const IDLE_TIME = 5 * 60 * 1000; 

export async function GET(request: Request) {
  try {
    const now = Date.now();
    const lastActivity = globalForKeepAlive.lastDbActivity || now;
    const idle = (now - lastActivity) > IDLE_TIME;

    let dbPinged = false;

    if (idle) {
      // No real user activity in the last 5 minutes.
      // Ping the DB to keep Supabase awake.
      await prisma.$queryRaw`SELECT 1`;
      dbPinged = true;
      // Note: prisma.$queryRaw itself will trigger the $allOperations 
      // extension and update globalForKeepAlive.lastDbActivity automatically!
    }

    return NextResponse.json({
      status: "ok",
      shouldKeepAlive: idle,
      realUserActive: !idle,
      dbPinged,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Keep-Alive DB ping failed:', error);
    return NextResponse.json(
      { status: "error", message: "Database keep-alive failed." },
      { status: 500 }
    );
  }
}
