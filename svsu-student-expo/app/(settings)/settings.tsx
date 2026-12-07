import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import {
  ChevronRight,
  LogOut,
  Trash2,
  FileText,
  Shield,
  HelpCircle,
  Edit3,
  MessageSquare,
  Bug,
  Mail,
  Zap,
  RefreshCcw,
  Navigation,
  Bell,
} from 'lucide-react-native';
import { api, ApiError } from '@/lib/api';
import { setSessionActive } from '@/lib/auth';
import {
  isTestModeEnabled,
  setTestMode,
  toggleCampusPresence,
  resetMockData,
  getMockStudentProfile,
  TEST_MODE_AVAILABLE,
} from '@/lib/testMode';
import { theme } from '@/lib/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const [testMode, setTestModeState] = useState(false);
  const [isInsideCampus, setIsInsideCampus] = useState(true);

  useEffect(() => {
    let active = true;
    const initializeTestMode = async () => {
      const available = await isTestModeEnabled();
      if (!active) return;
      setTestModeState(available);
      if (!available) return;

      const profile = await getMockStudentProfile();
      if (active) {
        setIsInsideCampus(profile.entries?.some((entry) => !entry.exitTime) ?? false);
      }
    };
    void initializeTestMode();
    return () => {
      active = false;
    };
  }, []);

  const handleToggleTestMode = async (value: boolean) => {
    await setTestMode(value);
    setTestModeState(value);
    Alert.alert(
      value ? 'Test Mode Enabled' : 'Live Mode Enabled',
      value
        ? 'App is now in offline mock mode. All tabs and forms are previewable.'
        : 'App will now connect to the real backend server.'
    );
  };

  const handleToggleCampusStatus = async () => {
    const inside = await toggleCampusPresence();
    setIsInsideCampus(inside);
    Alert.alert(
      'Status Switched',
      inside ? 'Simulated: Vehicle is now INSIDE campus.' : 'Simulated: Vehicle has EXITED campus.'
    );
  };

  const handleResetTestData = async () => {
    await resetMockData();
    setIsInsideCampus(true);
    Alert.alert('Data Reset', 'Mock student profile and gate entries reset to defaults.');
  };

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // ignore
    }
    await setSessionActive(false);
    router.replace('/login');
  };

  const handleDeleteAccount = async () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your profile and all entry records. This cannot be undone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.del('/api/profile');
              await setSessionActive(false);
              Alert.alert('Deleted', 'Account deleted successfully');
              router.replace('/login');
            } catch (e) {
              const message = e instanceof ApiError ? e.message : 'Failed to delete account';
              Alert.alert('Error', message);
            }
          }
        }
      ]
    );
  };

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      
      {/* Developer / Test Mode Control Section */}
      {__DEV__ && TEST_MODE_AVAILABLE && <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Developer & Test Mode</Text>
          <View style={[styles.statusBadge, { backgroundColor: testMode ? '#eab308' : '#71717a' }]}>
            <Text style={styles.statusBadgeText}>{testMode ? 'BYPASS ACTIVE' : 'LIVE API'}</Text>
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Zap size={18} color={testMode ? theme.accent : theme.textMuted} />
            <View>
              <Text style={styles.rowLabel}>Test Mode Bypass</Text>
              <Text style={styles.rowSub}>Offline mock data for instant preview</Text>
            </View>
          </View>
          <Switch
            value={testMode}
            onValueChange={handleToggleTestMode}
            trackColor={{ false: '#27272a', true: theme.accent }}
            thumbColor={testMode ? '#000' : '#a1a1aa'}
          />
        </View>

        {testMode && (
          <>
            <TouchableOpacity style={styles.row} onPress={handleToggleCampusStatus}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Navigation size={18} color="#3b82f6" />
                <View>
                  <Text style={styles.rowLabel}>Toggle Vehicle Presence</Text>
                  <Text style={styles.rowSub}>
                    Current: {isInsideCampus ? '🟢 Inside Campus' : '⚪ Outside Campus'}
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color={theme.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.row} onPress={handleResetTestData}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <RefreshCcw size={18} color={theme.accent} />
                <View>
                  <Text style={styles.rowLabel}>Reset Mock Data</Text>
                  <Text style={styles.rowSub}>Restore default student info & entries</Text>
                </View>
              </View>
              <ChevronRight size={18} color={theme.textMuted} />
            </TouchableOpacity>
          </>
        )}
      </View>}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account & Preferences</Text>
        <SettingRow 
          icon={<Bell size={18} color="#38bdf8" />} 
          label="Notifications & Device Alerts" 
          onPress={() => router.push('/(settings)/notifications')} 
        />
        <SettingRow 
          icon={<Edit3 size={18} color={theme.textMuted} />} 
          label="Edit Profile Details" 
          onPress={() => router.push('/register?edit=true')} 
        />
        <SettingRow 
          icon={<Bug size={18} color={theme.textMuted} />}
          label="Report an Issue"
          onPress={() => router.push('/(settings)/issue-report')}
        />
        <SettingRow
          icon={<MessageSquare size={18} color={theme.textMuted} />} 
          label="Send Feedback" 
          onPress={() => router.push('/(settings)/feedback')} 
        />
        <SettingRow
          icon={<Mail size={18} color={theme.textMuted} />}
          label="Contact Us"
          onPress={() => router.push('/(settings)/contact')}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Legal & Info</Text>
        <SettingRow 
          icon={<FileText size={18} color={theme.textMuted} />} 
          label="Terms & Conditions" 
          onPress={() => router.push('/(settings)/terms')} 
        />
        <SettingRow 
          icon={<Shield size={18} color={theme.textMuted} />} 
          label="Privacy Policy" 
          onPress={() => router.push('/(settings)/privacy')} 
        />
        <SettingRow 
          icon={<FileText size={18} color={theme.textMuted} />}
          label="User Agreement"
          onPress={() => router.push('/(settings)/user-agreement')}
        />
        <SettingRow
          icon={<HelpCircle size={18} color={theme.textMuted} />} 
          label="FAQ" 
          onPress={() => router.push('/(settings)/faq')} 
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Danger Zone</Text>
        <TouchableOpacity style={styles.dangerRow} onPress={handleLogout}>
          <LogOut size={18} color={theme.danger} />
          <Text style={styles.dangerText}>Sign Out Account</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dangerRow} onPress={handleDeleteAccount}>
          <Trash2 size={18} color={theme.danger} />
          <Text style={styles.dangerText}>Delete Account Data</Text>
        </TouchableOpacity>
      </View>


      <View style={styles.footer}>
        <Text style={styles.footerText}>SVSU Campus Center</Text>
        <Text style={styles.versionText}>Mobile app version {appVersion}</Text>
      </View>


    </ScrollView>
  );
}

function SettingRow({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {icon}
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <ChevronRight size={18} color={theme.border} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  scroll: { padding: 20, paddingTop: 10, paddingBottom: 40 },
  section: {
    backgroundColor: theme.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 8,
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 8,
  },
  statusBadgeText: {
    color: '#000',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sectionTitle: {
    color: theme.textMuted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: 12,
    marginTop: 12,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  rowLabel: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    color: theme.textMuted,
    fontSize: 11,
    marginTop: 2,
  },

  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  dangerText: {
    color: theme.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  footer: {
    alignItems: 'center',
    marginTop: 40,
  },
  footerText: {
    color: theme.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  versionText: {
    color: theme.textMuted,
    fontSize: 11,
    marginTop: 4,
    opacity: 0.6,
  },
});
