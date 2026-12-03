'use client';

import { useEffect } from 'react';

export function SessionRefresher() {
  useEffect(() => {
    // Har 10 minute mein refresh token endpoint ko hit karein (Access token lifetime is 15 mins)
    const interval = setInterval(async () => {
      try {
        const res = await fetch('/api/auth/refresh', { method: 'POST' });
        if (!res.ok) {
          console.warn('Session refresh failed, user might need to re-login.');
        }
      } catch (err) {
        console.error('Network error during background refresh', err);
      }
    }, 10 * 60 * 1000); // 10 minutes

    return () => clearInterval(interval);
  }, []);

  return null;
}
