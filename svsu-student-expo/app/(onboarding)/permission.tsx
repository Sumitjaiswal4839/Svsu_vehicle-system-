import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Camera, Bell, CheckCircle2, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { useCameraPermissions } from 'expo-camera';
import { requestNotificationPermission } from '@/lib/notifications';
import { theme } from '@/lib/theme';

export default function PermissionScreen() {
  const router = useRouter();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [requesting, setRequesting] = useState(false);

  const handleAllowPermissions = async () => {
    setRequesting(true);
    try {
      // 1. Request Notification Permission safely
      await requestNotificationPermission();
    } catch {
      // ignore
    }

    try {
      // 2. Request Camera Permission
      if (!cameraPermission?.granted) {
        await requestCameraPermission();
      }
    } catch {
      // ignore
    }

    setRequesting(false);
    router.push('/(onboarding)/logo');
  };

  const handleSkip = () => {
    router.push('/(onboarding)/logo');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.badgeWrap}>
          <ShieldCheck size={32} color={theme.accent} />
        </View>

        <Text style={styles.title}>Device Permissions</Text>
        <Text style={styles.subtitle}>
          To provide instant gate pass validation and vehicle check-ins, SVSU requires the following permissions:
        </Text>

        <View style={styles.permissionsList}>
          {/* Notification Permission Card */}
          <View style={styles.permissionCard}>
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
              <Bell size={20} color="#38bdf8" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.permissionItemTitle}>Push Notifications</Text>
              <Text style={styles.permissionItemDesc}>
                Real-time security clearance, gate entry verification & campus alerts.
              </Text>
            </View>
          </View>

          {/* Camera Permission Card */}
          <View style={styles.permissionCard}>
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
              <Camera size={20} color="#22c55e" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.permissionItemTitle}>Camera Access</Text>
              <Text style={styles.permissionItemDesc}>
                Quick optical scanning of official gate & building QR access codes.
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.allowButton}
          onPress={handleAllowPermissions}
          disabled={requesting}
          activeOpacity={0.8}
        >
          {requesting ? (
            <ActivityIndicator color="#000000" size="small" />
          ) : (
            <>
              <Text style={styles.allowButtonText}>Allow Notifications & Camera</Text>
              <ArrowRight size={16} color="#000000" />
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipButton} onPress={handleSkip} activeOpacity={0.7}>
          <Text style={styles.skipButtonText}>Skip for Now</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
    justifyContent: 'space-between',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 50,
  },
  badgeWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: theme.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: theme.textMuted,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 24,
  },
  permissionsList: {
    gap: 12,
  },
  permissionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#141418',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionItemTitle: {
    color: '#fafafa',
    fontSize: 13,
    fontWeight: '700',
  },
  permissionItemDesc: {
    color: '#a1a1aa',
    fontSize: 11,
    lineHeight: 16,
  },

  footer: {
    paddingHorizontal: 24,
    paddingBottom: 36,
    gap: 12,
  },
  allowButton: {
    backgroundColor: theme.accent,
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: theme.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  allowButtonText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  skipButton: {
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipButtonText: {
    color: theme.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
});
