import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Clock, ShieldCheck, Download, MapPin } from 'lucide-react-native';
import { theme } from '@/lib/theme';
import { useProfile } from '@/lib/useProfile';
import { api, ApiError } from '@/lib/api';
import { isTestModeEnabled } from '@/lib/testMode';

type QRCodeRef = {
  toDataURL: (callback: (base64: string) => void) => void;
};

export default function MyQRScreen() {
  const { profile, loading } = useProfile();
  const [downloading, setDownloading] = useState(false);
  const qrRef = useRef<QRCodeRef | null>(null);
  const [testMode, setTestMode] = useState<boolean | null>(null);
  const [liveQrValue, setLiveQrValue] = useState('');
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [qrError, setQrError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const profileId = profile?.id;

  useEffect(() => {
    let active = true;
    isTestModeEnabled().then((enabled) => {
      if (active) setTestMode(enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!profileId || testMode !== false) return;

    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout>;
    const refreshQR = async () => {
      try {
        const result = await api.get<{ qr: string; expiresAt: number }>('/api/profile/qr');
        if (!result.qr || !Number.isFinite(result.expiresAt)) {
          throw new ApiError('The server returned an invalid gate pass.', 502);
        }
        if (!active) return;

        setLiveQrValue(result.qr);
        setQrExpiresAt(result.expiresAt);
        setRemainingSeconds(Math.max(0, Math.ceil((result.expiresAt - Date.now()) / 1000)));
        setQrError('');
        refreshTimer = setTimeout(
          refreshQR,
          Math.max(1000, result.expiresAt - Date.now() - 5000)
        );
      } catch (error) {
        if (!active) return;
        setQrError(error instanceof ApiError ? error.message : 'Unable to refresh your gate pass.');
        refreshTimer = setTimeout(refreshQR, 5000);
      }
    };

    refreshQR();
    return () => {
      active = false;
      clearTimeout(refreshTimer);
    };
  }, [profileId, testMode, retryCount]);

  useEffect(() => {
    if (qrExpiresAt === null) return;
    const timer = setInterval(() => {
      setRemainingSeconds(Math.max(0, Math.ceil((qrExpiresAt - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [qrExpiresAt]);

  const qrValue = testMode ? profile?.secureQR || '' : liveQrValue;
  const secondsRemaining =
    testMode || qrExpiresAt === null
      ? 0
      : remainingSeconds;
  const qrIsUsable = Boolean(qrValue) && (testMode === true || secondsRemaining > 0);

  const downloadQR = () => {
    if (!qrRef.current || !qrIsUsable) return;
    setDownloading(true);
    qrRef.current.toDataURL(async (base64: string) => {
      let fileUri: string | null = null;
      try {
        const cacheDirectory = FileSystem.cacheDirectory;
        if (!cacheDirectory) throw new Error('Temporary file storage is unavailable.');
        const randomSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        fileUri = `${cacheDirectory}GatePass_${randomSuffix}.png`;
        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri);
        } else {
          Alert.alert('Saved', 'Gate Pass QR prepared for sharing.');
        }
      } catch {
        Alert.alert('Error', 'Could not save the QR code.');
      } finally {
        if (fileUri) {
          await FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => {});
        }
        setDownloading(false);
      }
    });
  };

  if (loading || !profile) {
    return (
      <View style={styles.loadingScreen}>
        <ShieldCheck size={36} color={theme.accent} />
        <ActivityIndicator color={theme.accent} style={{ marginTop: 12 }} />
        <Text style={styles.loadingText}>Loading Gate Pass...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Digital Gate Pass Card - Eye-Friendly Sleek Obsidian Theme */}
        <View style={styles.qrCard}>
          <View style={styles.badgePill}>
            <ShieldCheck size={12} color="#60a5fa" />
            <Text style={styles.badgePillText}>Digital Gate Pass</Text>
          </View>

          <View style={styles.qrWrap}>
            {downloading ? (
              <ActivityIndicator color={theme.accent} />
            ) : qrIsUsable ? (
              <TouchableOpacity onPress={downloadQR} activeOpacity={0.85}>
                <QRCode value={qrValue} size={150} ecl="H" getRef={(ref) => (qrRef.current = ref)} />
              </TouchableOpacity>
            ) : qrError ? (
              <View style={styles.qrUnavailable}>
                <Text style={styles.qrErrorText}>{qrError}</Text>
                <TouchableOpacity onPress={() => setRetryCount((count) => count + 1)}>
                  <Text style={styles.retryText}>Tap to retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.qrUnavailable}>
                <ActivityIndicator color={theme.accent} />
                <Text style={styles.qrErrorText}>
                  {secondsRemaining === 0 && qrExpiresAt !== null
                    ? 'Refreshing expired pass...'
                    : 'Loading secure pass...'}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.qrName}>{profile.name}</Text>
          <Text style={styles.qrRoll}>{profile.rollNo}</Text>

          <View style={styles.statusRow}>
            <View style={styles.statusLeft}>
              <View style={styles.pulseDot} />
              <Text style={styles.statusText}>
                {testMode ? 'Demo QR • Not valid at gate' : 'Dynamic pass • 60 sec validity'}
              </Text>
            </View>
            <View style={styles.vehicleBadge}>
              <Text style={styles.vehicleBadgeText}>{profile.vehicleNo}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.downloadHint}
            onPress={downloadQR}
            disabled={downloading || !qrIsUsable}
            activeOpacity={0.7}
          >
            <Download size={12} color={theme.textMuted} />
            <Text style={styles.downloadHintText}>
              {testMode
                ? 'Test Mode QR is for preview only'
                : qrIsUsable
                  ? `Refreshes in ${secondsRemaining}s • saved copies expire`
                  : 'Waiting for a valid secure pass'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <MapPin size={14} color="#60a5fa" />
            </View>
            <Text style={styles.statLabel}>Last Location</Text>
            <Text style={styles.statValue} numberOfLines={1}>
              {profile.entries?.[0]
                ? (profile.entries[0].buildingCode || profile.entries[0].buildingName || 'Main Gate')
                : 'No visits'}
            </Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Clock size={14} color="#60a5fa" />
            </View>
            <Text style={styles.statLabel}>Total Entries</Text>
            <Text style={styles.statValue}>{profile.entries?.length ?? 0} visits</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  loadingScreen: { flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: theme.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginTop: 12 },
  scroll: { padding: 18, paddingTop: 30, paddingBottom: 30 },
  qrCard: {
    backgroundColor: '#141418',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 4,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 16,
  },
  badgePillText: {
    color: '#93c5fd',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  qrWrap: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  qrUnavailable: {
    width: 150,
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 8,
  },
  qrErrorText: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  retryText: {
    color: '#2563eb',
    fontSize: 11,
    fontWeight: '800',
  },
  qrName: {
    color: '#fafafa',
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  qrRoll: {
    color: '#a1a1aa',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 3,
    marginBottom: 14,
  },
  statusRow: {
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pulseDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.success },
  statusText: { color: '#a1a1aa', fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  vehicleBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  vehicleBadgeText: {
    color: '#60a5fa',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  downloadHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  downloadHintText: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  statCard: {
    flex: 1,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    gap: 5,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: { color: theme.textMuted, fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  statValue: { color: theme.text, fontSize: 12, fontWeight: '800' },
});
