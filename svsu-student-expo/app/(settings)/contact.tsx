import React from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Mail, Send } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { theme } from '@/lib/theme';

const contactEmail = 'sumit005001@gmail.com';
const telegramUrl = 'https://t.me/sumicetn';

async function openContactLink(url: string, label: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to open', `No app or browser was available for ${label}.`);
  }
}

export default function ContactScreen() {
  const appVersion = Constants.expoConfig?.version || '1.0.0';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Contact Us</Text>
        <Text style={styles.version}>Mobile app v{appVersion}</Text>
        <Text style={styles.description}>
          Choose email or Telegram. For technical problems, use Report an Issue in Settings.
        </Text>

        <TouchableOpacity
          style={styles.action}
          onPress={() => openContactLink(`mailto:${contactEmail}`, 'email')}
          accessibilityRole="button"
        >
          <Mail size={22} color={theme.accent} />
          <View style={styles.actionCopy}>
            <Text style={styles.actionTitle}>Email</Text>
            <Text style={styles.actionDetail}>{contactEmail}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.action}
          onPress={() => openContactLink(telegramUrl, 'Telegram')}
          accessibilityRole="button"
        >
          <Send size={22} color="#38bdf8" />
          <View style={styles.actionCopy}>
            <Text style={styles.actionTitle}>Telegram</Text>
            <Text style={styles.actionDetail}>@sumicetn</Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.notice}>
          Do not send passwords, QR pass contents, or identity/vehicle document photos through email or Telegram.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 22 },
  title: { color: theme.text, fontSize: 24, fontWeight: '900' },
  version: { color: theme.textMuted, fontSize: 12, marginTop: 4, marginBottom: 16 },
  description: { color: theme.textSecondary, fontSize: 14, lineHeight: 21, marginBottom: 20 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: theme.cardSolid,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
  },
  actionCopy: { flex: 1 },
  actionTitle: { color: theme.text, fontSize: 15, fontWeight: '800' },
  actionDetail: { color: theme.textMuted, fontSize: 13, marginTop: 4 },
  notice: { color: theme.textMuted, fontSize: 12, lineHeight: 18, marginTop: 12 },
});
