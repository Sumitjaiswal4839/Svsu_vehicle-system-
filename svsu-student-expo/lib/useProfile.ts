import { useState, useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, ApiError } from './api';
import { setSessionActive } from './auth';
import { isTestModeEnabled, getMockStudentProfile } from './testMode';
import type { StudentProfile } from './types';

let cachedProfile: StudentProfile | null = null;

export function useProfile() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(cachedProfile);
  const [loading, setLoading] = useState(!cachedProfile);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const inTest = await isTestModeEnabled();
      if (inTest) {
        const mock = await getMockStudentProfile();
        cachedProfile = mock;
        setProfile(mock);
        return;
      }

      const data = await api.get<StudentProfile>('/api/profile');
      cachedProfile = data;
      setProfile(data);
    } catch (e) {
      const inTest = await isTestModeEnabled();
      if (inTest) {
        const mock = await getMockStudentProfile();
        cachedProfile = mock;
        setProfile(mock);
        return;
      }

      if (e instanceof ApiError && e.status === 401) {
        cachedProfile = null;
        await setSessionActive(false);
        router.replace('/login');
        return;
      }

      setError(e instanceof Error ? e.message : 'Unable to refresh profile.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  return { profile, loading, error, reload: loadProfile };
}
