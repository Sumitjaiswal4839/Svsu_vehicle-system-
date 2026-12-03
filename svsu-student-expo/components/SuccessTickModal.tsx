import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Vibration,
  Platform,
} from 'react-native';
import { Check, ShieldCheck, Car, Clock, User, ArrowRight, MapPin } from 'lucide-react-native';
import { theme } from '@/lib/theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  type: 'entry' | 'exit';
  studentName?: string;
  rollNo?: string;
  vehicleNo?: string;
  timestamp?: string;
  locationName?: string;
}

export default function SuccessTickModal({
  visible,
  onClose,
  type,
  studentName = 'Student',
  rollNo = '',
  vehicleNo = '',
  timestamp,
  locationName,
}: Props) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const checkScaleAnim = useRef(new Animated.Value(0)).current;
  const ripple1 = useRef(new Animated.Value(0)).current;
  const ripple2 = useRef(new Animated.Value(0)).current;
  const cardSlideAnim = useRef(new Animated.Value(40)).current;
  const cardFadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // Haptic feedback (like Google Pay / Paytm payment success vibration)
      try {
        if (Platform.OS !== 'web') {
          Vibration.vibrate([0, 60, 40, 80]);
        }
      } catch {
        // ignore
      }

      // Reset values
      scaleAnim.setValue(0);
      checkScaleAnim.setValue(0);
      ripple1.setValue(0);
      ripple2.setValue(0);
      cardSlideAnim.setValue(40);
      cardFadeAnim.setValue(0);

      // Animation sequence:
      // 1. Circle pops with spring bounce
      // 2. Ripple rings expand
      // 3. Checkmark pops inside
      // 4. Details card slides up
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 4,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.parallel([
          Animated.spring(checkScaleAnim, {
            toValue: 1,
            friction: 5,
            tension: 80,
            useNativeDriver: true,
          }),
          Animated.timing(ripple1, {
            toValue: 1,
            duration: 800,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ripple2, {
            toValue: 1,
            duration: 1000,
            delay: 150,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(cardSlideAnim, {
              toValue: 0,
              duration: 350,
              easing: Easing.out(Easing.back(1.5)),
              useNativeDriver: true,
            }),
            Animated.timing(cardFadeAnim, {
              toValue: 1,
              duration: 300,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]).start();
    }
  }, [visible]);

  if (!visible) return null;

  const isEntry = type === 'entry';
  const displayTime =
    timestamp ||
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      ', ' +
      new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  // Ripple transforms
  const ripple1Scale = ripple1.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.2],
  });
  const ripple1Opacity = ripple1.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.6, 0.3, 0],
  });

  const ripple2Scale = ripple2.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.8],
  });
  const ripple2Opacity = ripple2.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.4, 0.2, 0],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.contentWrap}>
          {/* Paytm / GPay Success Circle with animated ripples */}
          <View style={styles.circleContainer}>
            {/* Outer animated ripple 2 */}
            <Animated.View
              style={[
                styles.rippleRing,
                {
                  transform: [{ scale: ripple2Scale }],
                  opacity: ripple2Opacity,
                  borderColor: isEntry ? '#22c55e' : '#3b82f6',
                },
              ]}
            />
            {/* Outer animated ripple 1 */}
            <Animated.View
              style={[
                styles.rippleRing,
                {
                  transform: [{ scale: ripple1Scale }],
                  opacity: ripple1Opacity,
                  borderColor: isEntry ? '#22c55e' : '#3b82f6',
                },
              ]}
            />

            {/* Main bouncing green/blue tick circle */}
            <Animated.View
              style={[
                styles.mainCircle,
                {
                  backgroundColor: isEntry ? '#16a34a' : '#2563eb',
                  transform: [{ scale: scaleAnim }],
                  shadowColor: isEntry ? '#22c55e' : '#3b82f6',
                },
              ]}
            >
              <Animated.View style={{ transform: [{ scale: checkScaleAnim }] }}>
                <Check size={42} color="#ffffff" strokeWidth={3.5} />
              </Animated.View>
            </Animated.View>
          </View>

          {/* Title & Subtitle */}
          <View style={styles.textBlock}>
            <Text style={styles.successTitle}>
              {isEntry ? 'Campus Entry Verified!' : 'Campus Exit Verified!'}
            </Text>
            <View style={styles.verifiedRow}>
              <ShieldCheck size={14} color={isEntry ? '#4ade80' : '#60a5fa'} />
              <Text style={styles.verifiedSubtitle}>
                {isEntry ? 'Gate Access Granted • Welcome to SVSU' : 'Gate Exit Registered • Safe Journey'}
              </Text>
            </View>
          </View>

          {/* Slide-in receipt card */}
          <Animated.View
            style={[
              styles.receiptCard,
              {
                opacity: cardFadeAnim,
                transform: [{ translateY: cardSlideAnim }],
              },
            ]}
          >
            <View style={styles.receiptRow}>
              <View style={styles.receiptLabelCol}>
                <User size={13} color={theme.textMuted} />
                <Text style={styles.receiptLabel}>Student</Text>
              </View>
              <Text style={styles.receiptValue}>{studentName}</Text>
            </View>

            {locationName ? (
              <View style={styles.receiptRow}>
                <View style={styles.receiptLabelCol}>
                  <MapPin size={13} color="#60a5fa" />
                  <Text style={styles.receiptLabel}>Location</Text>
                </View>
                <Text style={styles.receiptValue}>{locationName}</Text>
              </View>
            ) : null}

            {rollNo ? (
              <View style={styles.receiptRow}>
                <View style={styles.receiptLabelCol}>
                  <ShieldCheck size={13} color={theme.textMuted} />
                  <Text style={styles.receiptLabel}>Roll Number</Text>
                </View>
                <Text style={styles.receiptValue}>{rollNo}</Text>
              </View>
            ) : null}

            {vehicleNo ? (
              <View style={styles.receiptRow}>
                <View style={styles.receiptLabelCol}>
                  <Car size={13} color={theme.textMuted} />
                  <Text style={styles.receiptLabel}>Vehicle</Text>
                </View>
                <View style={styles.vehicleBadge}>
                  <Text style={styles.vehicleBadgeText}>{vehicleNo}</Text>
                </View>
              </View>
            ) : null}

            <View style={[styles.receiptRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
              <View style={styles.receiptLabelCol}>
                <Clock size={13} color={theme.textMuted} />
                <Text style={styles.receiptLabel}>Time & Date</Text>
              </View>
              <Text style={styles.receiptValueSmall}>{displayTime}</Text>
            </View>
          </Animated.View>

          {/* Done Button */}
          <TouchableOpacity style={styles.doneBtn} onPress={onClose} activeOpacity={0.85}>
            <Text style={styles.doneBtnText}>Done</Text>
            <ArrowRight size={15} color="#000" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 8, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  contentWrap: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  circleContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  rippleRing: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 2.5,
  },
  mainCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
    elevation: 12,
  },
  textBlock: {
    alignItems: 'center',
    marginBottom: 18,
    gap: 6,
  },
  successTitle: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
  },
  verifiedSubtitle: {
    color: theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  receiptCard: {
    width: '100%',
    backgroundColor: '#18181b',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 14,
    gap: 10,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  receiptLabelCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  receiptLabel: {
    color: theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  receiptValue: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  receiptValueSmall: {
    color: '#d4d4d8',
    fontSize: 11,
    fontWeight: '600',
  },
  vehicleBadge: {
    backgroundColor: theme.accentSoft,
    borderWidth: 1,
    borderColor: theme.accent + '66',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  vehicleBadgeText: {
    color: theme.accent,
    fontSize: 11,
    fontWeight: '800',
  },
  doneBtn: {
    width: '100%',
    backgroundColor: theme.accent,
    paddingVertical: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: theme.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  doneBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
