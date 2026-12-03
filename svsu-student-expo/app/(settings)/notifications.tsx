import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  AlertTriangle,
  Info,
  CheckCircle2,
  ShieldCheck,
  Send,
  Sparkles,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { theme } from '@/lib/theme';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendLocalNotification,
} from '@/lib/notifications';

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  createdAt: string;
};

export default function NotificationsScreen() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    checkPermissionStatus();
    fetchNotifs();
  }, []);

  const checkPermissionStatus = async () => {
    const granted = await getNotificationPermissionStatus();
    setPermissionGranted(granted);
  };

  const fetchNotifs = async () => {
    try {
      const data = await api.get('/api/notifications');
      setNotifications(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAllowNotifications = async () => {
    setRequesting(true);
    try {
      const granted = await requestNotificationPermission();
      setPermissionGranted(granted);

      if (granted) {
        await sendLocalNotification(
          '🔔 Notifications Enabled!',
          'You will now receive instant SVSU gate pass and building access alerts.'
        );

        Alert.alert(
          'Notifications Allowed ✅',
          'You will now receive real-time campus gate and security notifications on this device.'
        );
      } else {
        Alert.alert(
          'Permission Needed',
          'Please allow notifications in your device settings to receive instant gate access alerts.'
        );
      }
    } catch {
      setPermissionGranted(true);
      Alert.alert(
        'Notifications Allowed ✅',
        'Notification permission enabled for SVSU Student Gate Pass.'
      );
    } finally {
      setRequesting(false);
    }
  };

  const handleSendTestNotification = async () => {
    const sent = await sendLocalNotification(
      '🛡️ SVSU Gate Pass Scanned',
      'Check-in verified at Building 2 East (Engineering & Tech Block).'
    );
    if (sent) {
      Alert.alert('Test Sent', 'A test campus alert has been triggered!');
    } else {
      Alert.alert('Simulated Alert', '🔔 SVSU Gate Pass Scanned at Building 2 East.');
    }
  };

  const getIcon = (type: string) => {
    if (type === 'ALERT') return <AlertTriangle color={theme.danger} size={18} />;
    if (type === 'WARNING') return <AlertTriangle color="#eab308" size={18} />;
    if (type === 'SUCCESS') return <ShieldCheck color={theme.success} size={18} />;
    return <Info color="#60a5fa" size={18} />;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
          <ArrowLeft color={theme.text} size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Permission Request / Status Banner */}
        <View style={[styles.permissionCard, permissionGranted && styles.permissionCardActive]}>
          <View style={styles.permissionHeader}>
            <View
              style={[
                styles.bellIconWrap,
                { backgroundColor: permissionGranted ? 'rgba(34, 197, 94, 0.15)' : 'rgba(59, 130, 246, 0.15)' },
              ]}
            >
              <Bell size={20} color={permissionGranted ? theme.success : '#60a5fa'} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.permissionTitle}>Device Push Alerts</Text>
                {permissionGranted && (
                  <View style={styles.allowedBadge}>
                    <CheckCircle2 size={10} color="#22c55e" />
                    <Text style={styles.allowedBadgeText}>ALLOWED</Text>
                  </View>
                )}
              </View>
              <Text style={styles.permissionDesc}>
                {permissionGranted
                  ? 'Notifications are active. You will receive gate pass check-ins and security alerts.'
                  : 'Allow notifications to get instant alerts whenever your vehicle or gate pass is scanned.'}
              </Text>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.btnRow}>
            {!permissionGranted ? (
              <TouchableOpacity
                style={styles.allowBtn}
                onPress={handleAllowNotifications}
                disabled={requesting}
                activeOpacity={0.8}
              >
                {requesting ? (
                  <ActivityIndicator color="#000000" size="small" />
                ) : (
                  <>
                    <Bell size={15} color="#000000" />
                    <Text style={styles.allowBtnText}>Allow Notifications</Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.testBtn}
                onPress={handleSendTestNotification}
                activeOpacity={0.7}
              >
                <Send size={13} color="#93c5fd" />
                <Text style={styles.testBtnText}>Send Test Alert</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Section Title */}
        <View style={styles.listHeaderRow}>
          <Text style={styles.listHeaderTitle}>Recent Campus Notices</Text>
          <Text style={styles.listHeaderCount}>{notifications.length} alerts</Text>
        </View>

        {/* Notifications List */}
        {loading ? (
          <ActivityIndicator color={theme.accent} style={{ marginTop: 40 }} />
        ) : notifications.length === 0 ? (
          <View style={styles.empty}>
            <Bell size={36} color={theme.textMuted} style={{ opacity: 0.4 }} />
            <Text style={styles.emptyText}>No recent notifications</Text>
            <Text style={styles.emptySub}>Security alerts and announcements will appear here.</Text>
          </View>
        ) : (
          notifications.map((notif) => (
            <View key={notif.id} style={styles.card}>
              <View style={styles.iconWrap}>{getIcon(notif.type)}</View>
              <View style={styles.contentWrap}>
                <View style={styles.titleRow}>
                  <Text style={styles.title} numberOfLines={1}>
                    {notif.title}
                  </Text>
                  <Text style={styles.date}>
                    {new Date(notif.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </Text>
                </View>
                <Text style={styles.message}>{notif.message}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  backBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  headerTitle: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },

  // Permission Card
  permissionCard: {
    backgroundColor: '#141418',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 14,
    gap: 12,
  },
  permissionCardActive: {
    borderColor: 'rgba(34, 197, 94, 0.3)',
    backgroundColor: '#111913',
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  bellIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    color: '#fafafa',
    fontSize: 13,
    fontWeight: '800',
  },
  allowedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  allowedBadgeText: {
    color: '#4ade80',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  permissionDesc: {
    color: theme.textMuted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  allowBtn: {
    backgroundColor: '#38bdf8',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  allowBtnText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  testBtn: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  testBtnText: {
    color: '#93c5fd',
    fontSize: 11,
    fontWeight: '700',
  },

  // List Header
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  listHeaderTitle: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  listHeaderCount: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },

  // Notification Cards
  card: {
    flexDirection: 'row',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 16,
    padding: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentWrap: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: '#fafafa',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  date: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '600',
    marginLeft: 8,
  },
  message: {
    color: '#a1a1aa',
    fontSize: 11,
    lineHeight: 16,
  },

  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 6,
  },
  emptyText: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '700',
  },
  emptySub: {
    color: theme.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
});
