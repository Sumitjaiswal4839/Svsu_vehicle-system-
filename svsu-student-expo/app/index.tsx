import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { ShieldCheck, Zap } from 'lucide-react-native';
import { api, ApiError } from '@/lib/api';
import {
  setSessionActive,
  getSessionActive,
  getAccessToken,
  getOnboardingCompleted,
  bypassAuthForTestMode,
} from '@/lib/auth';
import { isTestModeEnabled, TEST_MODE_AVAILABLE } from '@/lib/testMode';
import { theme } from '@/lib/theme';

export default function SplashGate() {
  const router = useRouter();
  const [showManualBypass, setShowManualBypass] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowManualBypass(true), 1200);

    const check = async () => {
      try {
        const inTest = await isTestModeEnabled();
        if (inTest) {
          await bypassAuthForTestMode();
          router.replace('/(tabs)');
          return;
        }

        const mRes = await api.get('/api/maintenance');
        if (mRes?.maintenanceMode) {
          router.replace('/maintenance');
          return;
        }

        const onboarded = await getOnboardingCompleted();
        if (!onboarded) {
          router.replace('/(onboarding)');
          return;
        }

        await api.get('/api/profile');
        await setSessionActive(true);
        router.replace('/(tabs)');
      } catch (e) {
        const inTest = await isTestModeEnabled();
        if (inTest) {
          await bypassAuthForTestMode();
          router.replace('/(tabs)');
        } else if (e instanceof ApiError && e.status === 401) {
          await setSessionActive(false);
          router.replace('/login');
        } else {
          const [hasSession, hasToken] = await Promise.all([
            getSessionActive(),
            getAccessToken(),
          ]);
          if (hasSession && hasToken) {
            router.replace('/(tabs)');
          } else {
            router.replace('/login');
          }
        }
      }
    };

    check();
    return () => clearTimeout(timer);
  }, [router]);

  const handleInstantBypass = async () => {
    await bypassAuthForTestMode();
    router.replace('/(tabs)');
  };

  return (
    <View style={styles.container}>
      <ShieldCheck size={56} color={theme.accent} />
      <ActivityIndicator color={theme.accent} style={{ marginTop: 20 }} />
      <Text style={styles.text}>Verifying Security Access...</Text>

      {__DEV__ && TEST_MODE_AVAILABLE && showManualBypass && (
        <TouchableOpacity style={styles.bypassBtn} onPress={handleInstantBypass}>
          <Zap size={16} color="#000" />
          <Text style={styles.bypassBtnText}>Tap to Skip / Test Mode Bypass</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 20,
  },
  text: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginTop: 16,
  },
  bypassBtn: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  bypassBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

