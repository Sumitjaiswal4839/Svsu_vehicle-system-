import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { theme } from '@/lib/theme';
import { setOnboardingCompleted } from '@/lib/auth';

export default function TermsScreen() {
  const router = useRouter();

  const handleFinishOnboarding = async () => {
    await setOnboardingCompleted(true);
    router.replace('/login'); // After onboarding, go to login
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Terms and User Agreement</Text>
        <ScrollView style={styles.scrollArea}>
          <Text style={styles.termsText}>
            By using this application, you agree to abide by the university's rules and regulations for campus entry and exit. 
            {"\n\n"}
            1. Keep your QR code safe.
            {"\n"}
            2. Do not share your account.
            {"\n"}
            3. Obey the security personnel at all times.
            {"\n\n"}
            4. Use only your own approved, non-transferable QR pass. Do not copy, alter, replay, or share it.
            {"\n"}
            5. Keep your identity and vehicle information accurate and up to date.
            {"\n"}
            6. Gate access depends on university approval and current security checks. The app may be unavailable during network or maintenance issues.
            {"\n"}
            7. Registration and password resets require in-person verification at the campus guard desk with your physical ID card. Document screens block screenshots to protect your records.
            {"\n\n"}
            These terms work together with the full User Agreement and Privacy Policy. Do not include passwords or QR pass contents in an issue report.
          </Text>
          <Link href="/(settings)/user-agreement" style={styles.link}>Read the full User Agreement</Link>
          <Link href="/(settings)/privacy" style={styles.link}>Read the Privacy Policy</Link>
        </ScrollView>
      </View>
      <TouchableOpacity 
        style={styles.nextButton}
        onPress={handleFinishOnboarding}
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
  content: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.text,
    marginBottom: 20,
    textTransform: 'lowercase', // Matching the sketch text style
  },
  scrollArea: {
    flex: 1,
    marginBottom: 100, // Space for the next button
  },
  termsText: {
    fontSize: 16,
    color: theme.textMuted,
    lineHeight: 24,
  },
  link: {
    color: theme.accent,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 16,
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
