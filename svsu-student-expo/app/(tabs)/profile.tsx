import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  SafeAreaView,
  Dimensions,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';
import {
  ShieldCheck,
  Car,
  Settings,
  ChevronRight,
  Bell,
  GraduationCap,
  Layers,
  FileCheck,
  CheckCircle2,
  Maximize2,
  X,
  CreditCard,
  Building2,
  FileText,
  Sparkles,
} from 'lucide-react-native';
import { BUILDING_MAP } from '@/lib/buildingLogic';
import { theme } from '@/lib/theme';
import { useProfile } from '@/lib/useProfile';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface DocPreviewState {
  visible: boolean;
  title: string;
  uri: string;
  subtitle?: string;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, loading, error, reload } = useProfile();
  const [docModal, setDocModal] = useState<DocPreviewState>({
    visible: false,
    title: '',
    uri: '',
  });

  useFocusEffect(
    useCallback(() => {
      ScreenCapture.preventScreenCaptureAsync('svsu-profile-documents').catch(() => {});
      return () => {
        ScreenCapture.allowScreenCaptureAsync('svsu-profile-documents').catch(() => {});
      };
    }, [])
  );

  if (loading && !profile) {
    return (
      <View style={styles.loadingScreen}>
        <ShieldCheck size={36} color={theme.accent} />
        <ActivityIndicator color={theme.accent} style={{ marginTop: 12 }} />
        <Text style={styles.loadingText}>Loading Profile...</Text>
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.loadingScreen}>
        <ShieldCheck size={36} color={theme.accent} />
        <Text style={[styles.loadingText, { marginTop: 12, textAlign: 'center', paddingHorizontal: 24 }]}>
          {error || 'Unable to load profile. Check your internet connection.'}
        </Text>
        <TouchableOpacity
          style={{
            marginTop: 16,
            paddingHorizontal: 20,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: theme.accent,
          }}
          onPress={reload}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const buildingObj = BUILDING_MAP.find((b) => b.code === profile.buildingId);
  const buildingName = buildingObj ? buildingObj.name : profile.buildingId ? `Building ${profile.buildingId}` : 'Main Campus';

  const openDocumentPreview = (title: string, uri?: string | null, subtitle?: string) => {
    if (!uri) return;
    setDocModal({
      visible: true,
      title,
      uri,
      subtitle,
    });
  };

  return (
    <View style={styles.container}>
      {/* Document Lightbox / Full-Screen Zoom Modal */}
      <Modal
        visible={docModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setDocModal((prev) => ({ ...prev, visible: false }))}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView style={styles.modalHeader}>
            <View>
              <Text style={styles.modalDocTitle}>{docModal.title}</Text>
              {docModal.subtitle ? (
                <Text style={styles.modalDocSub}>{docModal.subtitle}</Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setDocModal((prev) => ({ ...prev, visible: false }))}
              activeOpacity={0.7}
            >
              <X size={20} color="#ffffff" />
            </TouchableOpacity>
          </SafeAreaView>

          <View style={styles.modalImageContainer}>
            {docModal.uri ? (
              <Image
                source={{ uri: docModal.uri }}
                style={styles.modalFullImage}
                resizeMode="contain"
              />
            ) : null}
          </View>
          <Text style={styles.modalFooterHint}>Verified SVSU Security Record</Text>
        </View>
      </Modal>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Top Bar with Notifications */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.topBarSub}>STUDENT PROFILE</Text>
            <Text style={styles.topBarTitle}>Digital Identity Card</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(settings)/notifications')}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <Bell size={18} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* 1. Official Digital Student Identity Card */}
        <View style={styles.idCardHero}>
          {/* Top Brand Stripe */}
          <View style={styles.heroTopStripe}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sparkles size={12} color="#60a5fa" />
              <Text style={styles.universityName}>SHRI VISHWAKARMA SKILL UNIVERSITY</Text>
            </View>
            <View style={styles.verifiedChip}>
              <View style={styles.pulseDot} />
              <Text style={styles.verifiedChipText}>ACTIVE</Text>
            </View>
          </View>

          {/* Photo & Main Identity Row */}
          <View style={styles.identityRow}>
            {/* Student Portrait Photo Frame */}
            <TouchableOpacity
              style={styles.avatarWrap}
              onPress={() =>
                openDocumentPreview(
                  'Student Profile Photo',
                  profile.profilePhoto,
                  profile.name
                )
              }
              activeOpacity={0.85}
            >
              <Image
                source={{
                  uri:
                    profile.profilePhoto ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
                }}
                style={styles.avatar}
              />
              <View style={styles.avatarBadge}>
                <CheckCircle2 size={13} color="#22c55e" />
              </View>
            </TouchableOpacity>

            {/* Name, Roll & Verification Details */}
            <View style={styles.identityInfo}>
              <Text style={styles.studentName} numberOfLines={2}>
                {profile.name}
              </Text>
              
              <View style={styles.rollNumberPill}>
                <Text style={styles.rollNumberLabel}>REG NO:</Text>
                <Text style={styles.rollNumberValue}>{profile.rollNo}</Text>
              </View>

              <Text style={styles.courseMini} numberOfLines={1}>
                {profile.course || 'Undergraduate Program'}
              </Text>
            </View>
          </View>

          {/* Bottom Quick Chips */}
          <View style={styles.heroChipsRow}>
            <View style={styles.heroChip}>
              <Text style={styles.heroChipLabel}>SEMESTER</Text>
              <Text style={styles.heroChipValue}>{profile.semester || '6th Sem'}</Text>
            </View>
            <View style={styles.heroChipDivider} />
            <View style={styles.heroChip}>
              <Text style={styles.heroChipLabel}>ASSIGNED BLOCK</Text>
              <Text style={styles.heroChipValue}>{profile.buildingId || '2E'}</Text>
            </View>
            <View style={styles.heroChipDivider} />
            <View style={styles.heroChip}>
              <Text style={styles.heroChipLabel}>GATE PASS</Text>
              <Text style={[styles.heroChipValue, { color: '#4ade80' }]}>CLEARED</Text>
            </View>
          </View>
        </View>

        {/* 2. Academic & Department Details Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconWrap, { backgroundColor: 'rgba(96, 165, 250, 0.15)' }]}>
              <GraduationCap size={15} color="#60a5fa" />
            </View>
            <Text style={styles.sectionTitle}>Academic & Enrollment Details</Text>
          </View>

          <View style={styles.detailsList}>
            <ProfileField
              label="Course & Specialization"
              value={profile.course || 'Not specified'}
              icon={<CreditCard size={13} color="#60a5fa" />}
            />

            <ProfileField
              label="Department / Faculty"
              value={profile.faculty || 'Skill Faculty of Engineering & Technology'}
              icon={<Layers size={13} color="#c084fc" />}
            />

            <ProfileField
              label="Assigned Campus Building"
              value={buildingName}
              badge={profile.buildingId ? `CODE: ${profile.buildingId}` : undefined}
              icon={<Building2 size={13} color="#34d399" />}
            />
          </View>
        </View>

        {/* 3. Registered Vehicle & Gate Pass Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconWrap, { backgroundColor: 'rgba(234, 179, 8, 0.15)' }]}>
              <Car size={15} color="#eab308" />
            </View>
            <Text style={styles.sectionTitle}>Vehicle & Parking Clearance</Text>
          </View>

          <View style={styles.vehicleSectionContent}>
            {/* Authentic Indian Number Plate Graphic */}
            <View style={styles.numberPlateBox}>
              <View style={styles.plateIndStripe}>
                <Text style={styles.plateIndText}>IND</Text>
              </View>
              <Text style={styles.plateNumberText}>
                {profile.vehicleNo || 'NO VEHICLE'}
              </Text>
            </View>

            <View style={styles.vehicleMetaGrid}>
              <View style={styles.vehicleMetaItem}>
                <Text style={styles.vehicleMetaLabel}>PARKING PASS</Text>
                <Text style={styles.vehicleMetaValue}>Campus Permitted</Text>
              </View>
              <View style={styles.vehicleMetaItem}>
                <Text style={styles.vehicleMetaLabel}>DRIVING LICENSE</Text>
                <Text style={styles.vehicleMetaValue}>
                  {profile.license || 'On-file with SVSU'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 4. Structured Document Vault (Photos / Verification Documents) */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconWrap, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
              <FileCheck size={15} color="#22c55e" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Verified Document Vault</Text>
              <Text style={styles.sectionSub}>Official records uploaded during student enrollment</Text>
            </View>
          </View>

          {/* 3-Document Grid: ID Front, ID Back, and Vehicle RC */}
          <View style={styles.docsGrid}>
            {/* ID Card Front */}
            <DocThumbnailCard
              title="Student ID Card"
              tag="FRONT"
              uri={profile.idCardFront}
              onPress={() =>
                openDocumentPreview(
                  'Student ID Card (Front)',
                  profile.idCardFront,
                  `Roll: ${profile.rollNo} • ${profile.name}`
                )
              }
            />

            {/* ID Card Back */}
            <DocThumbnailCard
              title="Student ID Card"
              tag="BACK"
              uri={profile.idCardBack}
              onPress={() =>
                openDocumentPreview(
                  'Student ID Card (Back)',
                  profile.idCardBack,
                  'Address & Emergency Contact'
                )
              }
            />

            {/* Vehicle RC Document */}
            <DocThumbnailCard
              title="Vehicle RC Document"
              tag="RC BOOK"
              uri={profile.rcPhoto}
              isWide
              onPress={() =>
                openDocumentPreview(
                  'Vehicle Registration Certificate (RC)',
                  profile.rcPhoto,
                  `Plate: ${profile.vehicleNo}`
                )
              }
            />
          </View>
        </View>

        {/* 5. Settings & Controls Link */}
        <TouchableOpacity
          style={styles.settingsRowBtn}
          onPress={() => router.push('/(settings)/settings')}
          activeOpacity={0.8}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.settingsIconCircle}>
              <Settings size={15} color={theme.accent} />
            </View>
            <View>
              <Text style={styles.settingsRowTitle}>Settings & Preferences</Text>
              <Text style={styles.settingsRowSub}>Account Data, Privacy & Developer Options</Text>
            </View>
          </View>
          <ChevronRight size={16} color={theme.textMuted} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

/**
 * Reusable field component with vertical stacking so values never truncate.
 */
function ProfileField({
  label,
  value,
  icon,
  badge,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  badge?: string;
}) {
  return (
    <View style={styles.fieldBox}>
      <View style={styles.fieldLabelRow}>
        <View style={styles.fieldIconCircle}>{icon}</View>
        <Text style={styles.fieldLabelText}>{label}</Text>
      </View>
      <View style={styles.fieldValueRow}>
        <Text style={styles.fieldValueText}>{value}</Text>
        {badge ? (
          <View style={styles.fieldBadge}>
            <Text style={styles.fieldBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Structured document thumbnail card with zoom action.
 */
function DocThumbnailCard({
  title,
  tag,
  uri,
  isWide,
  onPress,
}: {
  title: string;
  tag: string;
  uri?: string | null;
  isWide?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.docThumbCard, isWide && styles.docThumbCardWide]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.docImageWrapper}>
        {uri ? (
          <Image source={{ uri }} style={styles.docThumbnail} resizeMode="cover" />
        ) : (
          <View style={styles.docPlaceholder}>
            <FileText size={20} color={theme.textMuted} />
            <Text style={styles.docPlaceholderText}>No image</Text>
          </View>
        )}
        <View style={styles.docZoomOverlay}>
          <Maximize2 size={12} color="#ffffff" />
        </View>
        <View style={styles.docTagBadge}>
          <Text style={styles.docTagText}>{tag}</Text>
        </View>
      </View>
      <View style={styles.docMetaBottom}>
        <Text style={styles.docCardTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.docTapHint}>Tap to view full</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  loadingScreen: { flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: theme.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginTop: 12 },
  scroll: { padding: 16, paddingTop: 20, paddingBottom: 40, gap: 14 },

  // Top Bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  topBarSub: {
    color: theme.accent,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  topBarTitle: {
    color: theme.text,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: '#18181b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },

  // 1. Digital Student ID Card Hero
  idCardHero: {
    backgroundColor: '#141418',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 16,
    gap: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  heroTopStripe: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  universityName: {
    color: '#93c5fd',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pulseDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#22c55e',
  },
  verifiedChipText: {
    color: '#4ade80',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.6,
  },

  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(59, 130, 246, 0.4)',
    backgroundColor: '#18181b',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    backgroundColor: '#141418',
    borderRadius: 10,
    padding: 2,
  },
  identityInfo: {
    flex: 1,
    gap: 4,
  },
  studentName: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  rollNumberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  rollNumberLabel: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '800',
  },
  rollNumberValue: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  courseMini: {
    color: '#a1a1aa',
    fontSize: 11,
    fontWeight: '600',
  },

  heroChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  heroChip: {
    alignItems: 'center',
    gap: 2,
  },
  heroChipLabel: {
    color: theme.textMuted,
    fontSize: 8,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  heroChipValue: {
    color: '#fafafa',
    fontSize: 11,
    fontWeight: '800',
  },
  heroChipDivider: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },

  // 2 & 3. Section Cards
  sectionCard: {
    backgroundColor: '#141418',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 14,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  sectionIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    color: '#fafafa',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  sectionSub: {
    color: theme.textMuted,
    fontSize: 10,
    marginTop: 1,
  },

  // Fields List
  detailsList: {
    gap: 10,
  },
  fieldBox: {
    gap: 4,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fieldIconCircle: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabelText: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldValueRow: {
    paddingLeft: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    flexWrap: 'wrap',
  },
  fieldValueText: {
    color: '#fafafa',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    flex: 1,
  },
  fieldBadge: {
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  fieldBadgeText: {
    color: '#34d399',
    fontSize: 9,
    fontWeight: '800',
  },

  // Vehicle Section Content
  vehicleSectionContent: {
    gap: 12,
  },
  numberPlateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#d4d4d8',
    paddingVertical: 5,
    paddingHorizontal: 8,
    alignSelf: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  plateIndStripe: {
    backgroundColor: '#1d4ed8',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 3,
    marginRight: 8,
  },
  plateIndText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  plateNumberText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  vehicleMetaGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  vehicleMetaItem: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    gap: 2,
  },
  vehicleMetaLabel: {
    color: theme.textMuted,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  vehicleMetaValue: {
    color: '#fafafa',
    fontSize: 11,
    fontWeight: '700',
  },

  // 4. Document Grid & Thumbnails
  docsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  docThumbCard: {
    width: (SCREEN_WIDTH - 32 - 28 - 10) / 2, // 2-columns
    backgroundColor: '#18181b',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    overflow: 'hidden',
  },
  docThumbCardWide: {
    width: '100%',
  },
  docImageWrapper: {
    position: 'relative',
    width: '100%',
    height: 95,
    backgroundColor: '#0a0a0c',
  },
  docThumbnail: {
    width: '100%',
    height: '100%',
  },
  docPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  docPlaceholderText: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '600',
  },
  docZoomOverlay: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTagBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  docTagText: {
    color: '#93c5fd',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  docMetaBottom: {
    padding: 8,
    gap: 1,
  },
  docCardTitle: {
    color: '#fafafa',
    fontSize: 10,
    fontWeight: '800',
  },
  docTapHint: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '600',
  },

  // 5. Settings Link Row
  settingsRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 16,
    padding: 12,
  },
  settingsIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsRowTitle: {
    color: '#fafafa',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  settingsRowSub: {
    color: theme.textMuted,
    fontSize: 9,
    marginTop: 1,
  },

  // Full-Screen Lightbox Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
    justifyContent: 'space-between',
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingHorizontal: 8,
  },
  modalDocTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  modalDocSub: {
    color: '#a1a1aa',
    fontSize: 11,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  modalFullImage: {
    width: '100%',
    height: '100%',
  },
  modalFooterHint: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingBottom: 16,
  },
});
