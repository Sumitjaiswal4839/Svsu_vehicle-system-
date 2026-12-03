'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function DashboardAutoRefresh({ intervalMs = 15000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => {
      // Next.js router refresh fetches server components/data anew without full page reload
      router.refresh();
    }, intervalMs);

    return () => clearInterval(timer);
  }, [router, intervalMs]);

  return null;
}
