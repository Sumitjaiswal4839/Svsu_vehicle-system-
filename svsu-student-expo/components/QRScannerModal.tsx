import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { X, ScanLine, Zap } from 'lucide-react-native';
import { theme } from '@/lib/theme';
import { GATE_QR_ENTRY, GATE_QR_EXIT } from '@/lib/config';
import { TEST_MODE_AVAILABLE } from '@/lib/testMode';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (decodedText: string) => void;
}

export default function QRScannerModal({ isOpen, onClose, onScanSuccess }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const scannedRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      scannedRef.current = false;
      setScanned(false);
      if (!permission?.granted && permission?.canAskAgain !== false) {
        requestPermission();
      }
    }
  }, [isOpen, permission?.granted, permission?.canAskAgain, requestPermission]);

  if (!isOpen) return null;

  const handleScan = ({ data }: { data?: string }) => {
    const trimmed = typeof data === 'string' ? data.trim() : '';
    if (!trimmed || scannedRef.current) return;
    scannedRef.current = true;
    setScanned(true);
    onScanSuccess(trimmed);
  };

  const handleSimulate = (qrCode: string) => {
    if (scannedRef.current) return;
    scannedRef.current = true;
    setScanned(true);
    onScanSuccess(qrCode);
  };

  return (
    <Modal visible={isOpen} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanned ? undefined : handleScan}
          />
        ) : (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionText}>
              Camera permission is required to scan the gate QR code.
            </Text>
            <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
              <Text style={styles.permissionBtnText}>Grant Permission</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.overlay} pointerEvents="box-none">
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={22} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.title}>Scan Gate QR</Text>
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.frameWrap}>
            <View style={styles.frame} />
            <View style={styles.hintRow}>
              <ScanLine size={16} color={theme.accent} />
              <Text style={styles.hintText}>Point camera at the SVSU gate QR code</Text>
            </View>
          </View>

          {__DEV__ && TEST_MODE_AVAILABLE && (
            <View style={styles.testButtonsWrap} pointerEvents="auto">
              <Text style={styles.testHint}>DEVELOPER TEST BYPASS</Text>
              <View style={styles.testBtnRow}>
                <TouchableOpacity
                  style={styles.testScanBtn}
                  onPress={() => handleSimulate(GATE_QR_ENTRY)}
                >
                  <Zap size={14} color="#000" />
                  <Text style={styles.testScanBtnText}>Simulate Entry</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.testScanBtn, { backgroundColor: '#3b82f6' }]}
                  onPress={() => handleSimulate(GATE_QR_EXIT)}
                >
                  <Zap size={14} color="#fff" />
                  <Text style={[styles.testScanBtnText, { color: '#fff' }]}>Simulate Exit</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 14,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  frameWrap: {
    alignItems: 'center',
    marginBottom: 100,
    gap: 20,
  },
  frame: {
    width: 260,
    height: 260,
    borderWidth: 3,
    borderColor: theme.accent,
    borderRadius: 32,
    alignSelf: 'center',
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  hintText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 20,
  },
  permissionText: { color: '#fff', textAlign: 'center', fontSize: 14 },
  permissionBtn: {
    backgroundColor: theme.accent,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
  },
  permissionBtnText: { color: '#fff', fontWeight: '800' },
  testButtonsWrap: {
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  testHint: {
    color: '#eab308',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  testBtnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  testScanBtn: {
    flex: 1,
    backgroundColor: theme.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  testScanBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
});

