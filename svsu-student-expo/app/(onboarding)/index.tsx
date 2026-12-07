import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Zap } from 'lucide-react-native';
import { theme } from '@/lib/theme';
import { bypassAuthForTestMode } from '@/lib/auth';
import { TEST_MODE_AVAILABLE } from '@/lib/testMode';

export default function WelcomeScreen() {
  const router = useRouter();

  const handleSkipToTestMode = async () => {
    await bypassAuthForTestMode();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Quick Test Mode Bypass Header */}
      {__DEV__ && TEST_MODE_AVAILABLE && <View style={styles.topBar}>
        <TouchableOpacity style={styles.skipBypassBtn} onPress={handleSkipToTestMode}>
          <Zap size={14} color="#000" />
          <Text style={styles.skipBypassText}>Test Mode Bypass</Text>
        </TouchableOpacity>
      </View>}

      <View style={styles.content}>
        <Text style={styles.title}>SVSU</Text>
        <Text style={styles.subtitle}>STUDENT</Text>
        <Text style={styles.subtitle}>CAMPUS</Text>
        <Text style={styles.subtitle}>Entry /EXIT</Text>
      </View>
      <TouchableOpacity 
        style={styles.nextButton}
        onPress={() => router.push('/(onboarding)/permission')}
      >
        <Text style={styles.nextText}>NEXT</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 10,
    alignItems: 'flex-end',
  },
  skipBypassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  skipBypassText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  content: {

    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 48,
    fontWeight: '900',
    color: theme.text,
    letterSpacing: 2,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 32,
    fontWeight: '700',
    color: theme.textMuted,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  nextButton: {
    position: 'absolute',
    bottom: 40,
    right: 30,
    padding: 15,
  },
  nextText: {
    color: theme.text,
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});
