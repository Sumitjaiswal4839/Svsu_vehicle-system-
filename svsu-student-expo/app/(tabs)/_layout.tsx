import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Tabs, useRouter } from 'expo-router';
import { QrCode, History, User, Zap, ScanLine } from 'lucide-react-native';
import { isTestModeEnabled } from '@/lib/testMode';
import { getAccessToken, getSessionActive } from '@/lib/auth';
import { theme } from '@/lib/theme';

export default function TabsLayout() {
  const router = useRouter();
  const [inTestMode, setInTestMode] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const testEnabled = await isTestModeEnabled();
      if (!active) return;
      setInTestMode(testEnabled);
      if (testEnabled) {
        setIsAuthorized(true);
        setAuthChecked(true);
        return;
      }

      const [sessionActive, token] = await Promise.all([
        getSessionActive(),
        getAccessToken(),
      ]);
      if (!active) return;

      if (sessionActive && token) {
        setIsAuthorized(true);
      } else {
        setIsAuthorized(false);
        router.replace('/login');
      }
      setAuthChecked(true);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  if (!authChecked || !isAuthorized) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {inTestMode && (
        <SafeAreaView style={styles.safeTop}>
          <TouchableOpacity
            style={styles.testBanner}
            onPress={() => router.push('/(settings)/settings')}
            activeOpacity={0.8}
          >
            <Zap size={12} color="#000" />
            <Text style={styles.testBannerText}>⚡ TEST MODE ACTIVE • TAP FOR CONTROLS</Text>
          </TouchableOpacity>
        </SafeAreaView>
      )}
      <Tabs
        screenOptions={{

          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.card,
            borderTopColor: theme.border,
            height: 64,
            paddingBottom: 10,
            paddingTop: 8,
          },
          tabBarActiveTintColor: theme.accent,
          tabBarInactiveTintColor: theme.textMuted,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '700',
          },
        }}
      >
        <Tabs.Screen
          name="scan"
          options={{
            title: 'Scan QR',
            tabBarIcon: ({ color, size }) => (
              <ScanLine size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="index"
          options={{
            title: 'My QR',
            tabBarIcon: ({ color, size }) => (
              <QrCode size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: 'History',
            tabBarIcon: ({ color, size }) => (
              <History size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <User size={size} color={color} />
            ),
          }}
        />
      </Tabs>
    </View>
  );
}


const styles = StyleSheet.create({
  safeTop: {
    backgroundColor: '#eab308',
  },
  testBanner: {
    backgroundColor: '#eab308',
    paddingVertical: 5,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  testBannerText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});

