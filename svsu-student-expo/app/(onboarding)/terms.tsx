import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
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
        <Text style={styles.title}>terms and condition</Text>
        <ScrollView style={styles.scrollArea}>
          <Text style={styles.termsText}>
            By using this application, you agree to abide by the university's rules and regulations for campus entry and exit. 
            {"\n\n"}
            1. Keep your QR code safe.
            {"\n"}
            2. Do not share your account.
            {"\n"}
            3. Obey the security personnel at all times.
          </Text>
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
