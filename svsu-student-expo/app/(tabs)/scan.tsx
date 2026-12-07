import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Camera, ScanLine, ShieldCheck, Zap, Navigation } from 'lucide-react-native';
import QRScannerModal from '@/components/QRScannerModal';
import SuccessTickModal from '@/components/SuccessTickModal';
import { api, ApiError } from '@/lib/api';
import { GATE_QR_ENTRY, GATE_QR_EXIT } from '@/lib/config';
import { sendLocalNotification } from '@/lib/notifications';
import { theme } from '@/lib/theme';
import { useProfile } from '@/lib/useProfile';
import { BUILDING_MAP } from '@/lib/buildingLogic';
import { TEST_MODE_AVAILABLE } from '@/lib/testMode';

type CustomBuildingInfo = {
  id: string;
  code: string;
  name: string;
  location?: string;
};

const EXTRA_SCAN_BUILDINGS: Record<string, { code: string; name: string }> = {
  MAIN_GATE: { code: 'MAIN GATE', name: 'Campus Main Gate (North)' },
  'MAIN GATE': { code: 'MAIN GATE', name: 'Campus Main Gate (North)' },
  'GATE-1': { code: 'MAIN GATE', name: 'Campus Main Gate (North)' },
  'GATE 1': { code: 'MAIN GATE', name: 'Campus Main Gate (North)' },
  SB01: { code: 'SB01', name: 'Skill Building 1' },
};

function extractCodeFromScannedPayload(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';

  // Support QR URLs like https://.../entry?qr=SVSU_GATE_ENTRY or ?code=...
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const paramCode =
        url.searchParams.get('qr') ||
        url.searchParams.get('code') ||
        url.searchParams.get('building');
      if (paramCode) return paramCode.trim();
    } catch {
      // Fall through to raw value
    }
  }

  // Support JSON payloads like {"code":"SVSU_GATE_ENTRY"}
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const jsonCode = parsed.code ?? parsed.qr ?? parsed.buildingCode;
      if (typeof jsonCode === 'string' && jsonCode.trim()) {
        return jsonCode.trim();
      }
    } catch {
      // Fall through to raw value
    }
  }

  return trimmed;
}

function isSignedStudentPassQr(value: string): boolean {
  return value.startsWith('eyJ') && value.length > 40;
}

export default function ScanScreen() {
  const { profile, loading, reload } = useProfile();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{
    visible: boolean;
    type: 'entry' | 'exit';
    timestamp?: string;
    locationName?: string;
  }>({
    visible: false,
    type: 'entry',
  });

  const handleScanSuccess = async (
    decodedText: string,
    customBuilding?: CustomBuildingInfo
  ) => {
    setScannerOpen(false);
    // Allow Android native Modal window to finish closing before presenting alerts or modals
    await new Promise((resolve) => setTimeout(resolve, 150));

    const normalizedText = extractCodeFromScannedPayload(decodedText);
    if (!normalizedText) {
      Alert.alert('Invalid QR Code', 'No readable data was found in this QR code.');
      return;
    }

    if (isSignedStudentPassQr(normalizedText)) {
      Alert.alert(
        'Student Pass QR Scanned',
        'This is your personal Student Gate Pass. Show it to the gate guard, or scan the Gate Entry / Exit QR sign.'
      );
      return;
    }

    // Resolve location and entry/exit type
    let isEntry = true;
    let buildingInfo = customBuilding;

    if (normalizedText.toLowerCase() === GATE_QR_EXIT.toLowerCase()) {
      isEntry = false;
    } else if (
      normalizedText.toLowerCase() === GATE_QR_ENTRY.toLowerCase() ||
      normalizedText.toLowerCase() === 'main gate'
    ) {
      isEntry = true;
      buildingInfo = buildingInfo || {
        id: 'Gate-1',
        code: 'MAIN GATE',
        name: 'Campus Main Gate (North)',
        location: 'Perimeter Vehicle & Security Checkpoint',
      };
    } else if (!buildingInfo) {
      const buildingCode = normalizedText.match(/^SVSU_BUILDING_(.+)$/i)?.[1]?.trim() || '';
      const mappedExtra = EXTRA_SCAN_BUILDINGS[buildingCode.toUpperCase()];
      const building =
        mappedExtra ||
        BUILDING_MAP.find((item) => item.code.toLowerCase() === buildingCode.toLowerCase());
      if (!building) {
        Alert.alert('Unrecognized QR code', 'Scan a valid SVSU gate or building QR code.');
        return;
      }
      buildingInfo = {
        id: building.code,
        code: building.code,
        name: building.name,
      };
    }

    setProcessing(true);
    try {
      const scanResponse = await api.post<{
        message?: string;
        entry?: { building?: { name?: string } | null };
      }>('/api/student/scans', {
        action: isEntry ? 'ENTRY' : 'EXIT',
        buildingCode: buildingInfo?.code || buildingInfo?.id,
      });

      const scanTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const resolvedLocation =
        scanResponse?.entry?.building?.name ||
        buildingInfo?.name ||
        (isEntry ? 'Campus Check-In' : 'Campus Check-Out');

      setSuccessInfo({
        visible: true,
        type: isEntry ? 'entry' : 'exit',
        timestamp: scanTime,
        locationName: resolvedLocation,
      });

      void sendLocalNotification(
        isEntry ? 'Campus Entry Verified' : 'Campus Exit Verified',
        `${resolvedLocation} • ${scanTime}`
      );

      // Refresh profile in the background so celebration & notification appear immediately
      void reload();
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Connection error occurred';
      Alert.alert('Scan Failed', message);
    } finally {
      setProcessing(false);
    }
  };

  const activeEntry = profile?.entries?.find((e) => !e.exitTime);
  const isCurrentlyInside = !!activeEntry;

  return (
    <View style={styles.container}>
      <QRScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />

      <SuccessTickModal
        visible={successInfo.visible}
        onClose={() => setSuccessInfo((s) => ({ ...s, visible: false }))}
        type={successInfo.type}
        studentName={profile?.name || 'Student'}
        rollNo={profile?.rollNo}
        vehicleNo={profile?.vehicleNo}
        timestamp={successInfo.timestamp}
        locationName={successInfo.locationName}
      />

      {processing && (
        <View style={styles.processingOverlay}>
          <ActivityIndicator color={theme.accent} size="large" />
          <Text style={styles.processingText}>Verifying Access Clearance...</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header Block */}
        <View style={styles.header}>
          <Text style={styles.headerSub}>SVSU CAMPUS ACCESS</Text>
          <Text style={styles.headerTitle}>Campus & Building Scanner</Text>
          <Text style={styles.scanNotice}>
            Scan QR at university gates, academic buildings, library or labs.
          </Text>
        </View>

        {/* Current Campus Presence Status Banner */}
        <View style={[styles.statusCard, isCurrentlyInside && styles.statusCardActive]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={[
                styles.statusIconWrap,
                { backgroundColor: isCurrentlyInside ? 'rgba(34,197,94,0.15)' : 'rgba(59,130,246,0.15)' },
              ]}
            >
              <Navigation size={18} color={isCurrentlyInside ? theme.success : '#3b82f6'} />
            </View>
            <View>
              <Text style={styles.statusLabel}>Current Location</Text>
              <Text style={styles.statusValue}>
                {isCurrentlyInside
                  ? `🟢 INSIDE • ${activeEntry?.buildingCode || activeEntry?.buildingName || 'Campus'}`
                  : '⚪ OUTSIDE CAMPUS'}
              </Text>
            </View>
          </View>
          <View style={styles.vehiclePill}>
            <Text style={styles.vehiclePillText}>{profile?.vehicleNo || 'No vehicle registered'}</Text>
          </View>
        </View>

        {/* Central Viewfinder Simulation Card */}
        <View style={styles.scannerBox}>
          <View style={styles.viewfinderFrame}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            <View style={styles.laserBeam} />

            <ScanLine size={44} color={theme.accent} style={{ opacity: 0.8 }} />
            <Text style={styles.frameHint}>Align with Gate or Building QR</Text>
          </View>

          {/* Compact Camera Button */}
          <TouchableOpacity
            style={styles.openCameraBtn}
            onPress={() => setScannerOpen(true)}
            activeOpacity={0.8}
          >
            <Camera size={18} color="#000" />
            <Text style={styles.openCameraText}>Open Camera Scanner</Text>
          </TouchableOpacity>
        </View>

        {__DEV__ && TEST_MODE_AVAILABLE && (
          <View style={styles.testSection}>
            <Text style={styles.testSectionTitle}>⚡ 1-Tap Simulation (Test Different Buildings)</Text>
            <View style={styles.testBtnGrid}>
              <TouchableOpacity
                style={styles.testBtn}
                onPress={() =>
                  handleScanSuccess('SVSU_BUILDING_2E', {
                    id: '2E',
                    code: '2E',
                    name: 'Building 2 East',
                    location: 'Engineering & Technology Wing',
                  })
                }
              >
                <Zap size={13} color="#000" />
                <Text style={styles.testBtnText}>🏢 Building 2E</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.testBtn}
                onPress={() =>
                  handleScanSuccess('SVSU_BUILDING_LIBRARY', {
                    id: 'Library',
                    code: 'LIBRARY',
                    name: 'Central Library',
                    location: 'Reading Hall A',
                  })
                }
              >
                <Zap size={13} color="#000" />
                <Text style={styles.testBtnText}>📚 Library</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.testBtn}
                onPress={() =>
                  handleScanSuccess('SVSU_GATE_ENTRY', {
                    id: 'Gate-1',
                    code: 'MAIN GATE',
                    name: 'Campus Main Gate (North)',
                    location: 'Sector 22 Perimeter Access',
                  })
                }
              >
                <Zap size={13} color="#000" />
                <Text style={styles.testBtnText}>🚪 Main Gate</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.testBtn, { backgroundColor: '#ef4444' }]}
                onPress={() => handleScanSuccess(GATE_QR_EXIT)}
              >
                <Zap size={13} color="#fff" />
                <Text style={[styles.testBtnText, { color: '#fff' }]}>🔴 Check-Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Security Info Card */}
        <View style={styles.infoCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} color={theme.accent} />
            <Text style={styles.infoTitle}>Multi-Facility Access System</Text>
          </View>
          <Text style={styles.infoText}>
            Every scan records your exact facility check-in and checkout in real time.
            View past records anytime in the History tab.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  scroll: { padding: 20, paddingTop: 40, paddingBottom: 40, gap: 20 },
  processingOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  processingText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 14,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  header: { gap: 2 },
  headerSub: {
    color: theme.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  headerTitle: {
    color: theme.text,
    fontSize: 18,
    fontWeight: '800',
  },
  statusCard: {
    backgroundColor: theme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusCardActive: {
    borderColor: 'rgba(34, 197, 94, 0.35)',
    backgroundColor: '#121914',
  },
  statusIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusLabel: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  statusValue: {
    color: theme.text,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  vehiclePill: {
    backgroundColor: theme.background,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  vehiclePillText: {
    color: theme.text,
    fontSize: 10,
    fontWeight: '700',
  },
  scannerBox: {
    backgroundColor: theme.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 18,
    alignItems: 'center',
    gap: 14,
  },
  viewfinderFrame: {
    width: 170,
    height: 170,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  laserBeam: {
    position: 'absolute',
    top: '48%',
    left: 16,
    right: 16,
    height: 2,
    backgroundColor: theme.accent,
    shadowColor: theme.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderColor: theme.accent,
  },
  cornerTL: { top: 10, left: 10, borderTopWidth: 2.5, borderLeftWidth: 2.5, borderTopLeftRadius: 5 },
  cornerTR: { top: 10, right: 10, borderTopWidth: 2.5, borderRightWidth: 2.5, borderTopRightRadius: 5 },
  cornerBL: { bottom: 10, left: 10, borderBottomWidth: 2.5, borderLeftWidth: 2.5, borderBottomLeftRadius: 5 },
  cornerBR: { bottom: 10, right: 10, borderBottomWidth: 2.5, borderRightWidth: 2.5, borderBottomRightRadius: 5 },
  frameHint: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 10,
  },
  openCameraBtn: {
    backgroundColor: theme.accent,
    paddingVertical: 11,
    paddingHorizontal: 22,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: theme.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  openCameraText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  scanNotice: {
    color: theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  testSection: {
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#eab30844',
    padding: 12,
    gap: 10,
  },
  testSectionTitle: {
    color: '#eab308',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  testBtnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  testBtn: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: theme.accent,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  testBtnText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  infoCard: {
    backgroundColor: theme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 14,
    gap: 8,
  },
  infoTitle: {
    color: theme.text,
    fontSize: 12,
    fontWeight: '800',
  },
  infoText: {
    color: theme.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },

});
