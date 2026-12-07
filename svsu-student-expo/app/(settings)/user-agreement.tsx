import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { theme } from '@/lib/theme';

const sections = [
  {
    title: '1. Account and Information',
    body: 'Use only your own authorized account, keep your sign-in credentials private, and report suspected account misuse. Submit accurate identity and vehicle information and update it when it changes.',
  },
  {
    title: '2. Gate Pass and Campus Rules',
    body: 'Your QR gate pass is personal and non-transferable. Do not copy, share, alter, replay, or attempt to bypass pass verification. Entry is subject to university approval, current system checks, physical identity verification, and instructions from campus security; a pass does not guarantee entry or parking.',
  },
  {
    title: '3. Permitted Use',
    body: 'Use the service only for authorized campus access and related university tasks. Do not access another user’s records, interfere with the service, submit fraudulent information, or use the system to harass, deceive, or disrupt others. Violations may result in access suspension under university procedures.',
  },
  {
    title: '4. Availability and Support',
    body: 'Network outages, device limitations, maintenance, or verification delays may affect availability. The app is not an emergency service. Use Report an Issue for technical problems and follow security personnel instructions if the service is unavailable at a gate.',
  },
  {
    title: '5. Information Handling',
    body: 'Information is handled as described in the Privacy Policy. Issue reports should contain only details needed to explain the problem; contact email is optional. Do not include passwords, QR payloads, or unrelated personal information.',
  },
  {
    title: '6. Updates and Questions',
    body: 'This agreement may be updated as university procedures or app features change. For questions, contact SVSU through its official university channels.',
  },
  {
    title: '7. Guard Desk OTP & Screen Protection',
    body: 'Appear in person at the campus guard desk with your physical SVSU ID card for registration or password-reset OTP verification, and never share a guard-issued OTP. Document and digital ID screens restrict screenshots and screen recording—do not attempt to bypass screen protection. Temporary network interruptions will not log you out; only expired or revoked sessions require signing in again.',
  },
];

export default function UserAgreementScreen() {
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>User Agreement</Text>
        <Text style={styles.date}>Last Updated: December 7, 2026</Text>
        <Text style={styles.paragraph}>
          By registering for or using the SVSU Campus Control Center or student app, you agree to these user responsibilities. This agreement supplements the Terms and Conditions and university rules; it does not replace them.
        </Text>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.heading}>{section.title}</Text>
            <Text style={styles.paragraph}>{section.body}</Text>
          </View>
        ))}
        <View style={styles.section}>
          <Text style={styles.heading}>Related Documents</Text>
          <Link href="/(settings)/terms" style={styles.link}>Terms and Conditions</Link>
          <Link href="/(settings)/privacy" style={styles.link}>Privacy Policy</Link>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  scroll: { padding: 24, paddingBottom: 60 },
  title: { color: theme.text, fontSize: 22, fontWeight: '900', marginBottom: 6 },
  date: { color: theme.textMuted, fontSize: 12, marginBottom: 24 },
  section: { marginBottom: 24 },
  heading: { color: theme.text, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  paragraph: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 22, marginBottom: 12 },
  link: { color: theme.accent, fontSize: 14, fontWeight: '700', marginBottom: 12 },
});
