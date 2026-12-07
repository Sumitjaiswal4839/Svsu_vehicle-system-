import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import Toast from 'react-native-toast-message';
import { api, ApiError } from '@/lib/api';
import { theme } from '@/lib/theme';

export default function IssueReportScreen() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const appVersion = Constants.expoConfig?.version || '1.0.0';

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const result = await api.post<{
        success?: boolean;
        testMode?: boolean;
        message?: string;
      }>('/api/issue-reports', {
        title,
        description,
        contactEmail,
        platform: Platform.OS === 'ios' ? 'IOS' : Platform.OS === 'android' ? 'ANDROID' : 'PWA',
        appVersion,
      });

      if (result.testMode) {
        Toast.show({ type: 'info', text1: 'Test Mode', text2: result.message });
        return;
      }

      Toast.show({ type: 'success', text1: 'Issue submitted', text2: 'The SVSU team can review your report.' });
      setTitle('');
      setDescription('');
      setContactEmail('');
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Could not submit issue report.';
      Toast.show({ type: 'error', text1: 'Submission failed', text2: message });
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = title.trim().length >= 5 && description.trim().length >= 10;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Report an issue</Text>
          <Text style={styles.version}>Mobile app v{appVersion}</Text>
          <Text style={styles.help}>
            Tell us what happened and what you expected. Do not include passwords, QR pass contents, or other sensitive information.
          </Text>

          <Text style={styles.label}>Issue title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            maxLength={120}
            placeholder="For example: QR scanner does not open"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
            accessibilityLabel="Issue title"
          />

          <View style={styles.descriptionHeader}>
            <Text style={styles.label}>Description</Text>
            <Text style={styles.counter}>{description.length}/500</Text>
          </View>
          <TextInput
            value={description}
            onChangeText={setDescription}
            maxLength={500}
            multiline
            textAlignVertical="top"
            placeholder="Steps to reproduce, what you saw, and what you expected"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, styles.descriptionInput]}
            accessibilityLabel="Issue description"
          />

          <Text style={styles.label}>Contact email (optional)</Text>
          <TextInput
            value={contactEmail}
            onChangeText={setContactEmail}
            maxLength={254}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Only if you want a follow-up"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
            accessibilityLabel="Optional contact email"
          />

          <TouchableOpacity
            onPress={handleSubmit}
            disabled={!canSubmit || submitting}
            style={[styles.submit, (!canSubmit || submitting) && styles.disabled]}
            accessibilityRole="button"
          >
            <Text style={styles.submitText}>{submitting ? 'Submitting…' : 'Submit issue report'}</Text>
          </TouchableOpacity>
          <Text style={styles.privacy}>
            Reports and the optional contact email are stored for university support follow-up.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 22, paddingBottom: 48 },
  title: { color: theme.text, fontSize: 24, fontWeight: '900' },
  version: { color: theme.textMuted, fontSize: 12, marginTop: 4, marginBottom: 18 },
  help: { color: theme.textSecondary, fontSize: 14, lineHeight: 21, marginBottom: 24 },
  label: { color: theme.textSecondary, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  input: {
    backgroundColor: theme.cardSolid,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 14,
    padding: 14,
    color: theme.text,
    fontSize: 15,
    marginBottom: 20,
  },
  descriptionHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  counter: { color: theme.textMuted, fontSize: 12, marginBottom: 8 },
  descriptionInput: { minHeight: 150, marginBottom: 20 },
  submit: {
    alignItems: 'center',
    backgroundColor: theme.accent,
    borderRadius: 14,
    padding: 16,
    marginTop: 4,
  },
  disabled: { opacity: 0.5 },
  submitText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  privacy: { color: theme.textMuted, fontSize: 12, lineHeight: 18, marginTop: 14 },
});
