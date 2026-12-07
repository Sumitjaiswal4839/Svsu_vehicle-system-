import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, KeyRound, Shield, CheckCircle2, Eye, EyeOff } from 'lucide-react-native';
import FormField from '@/components/FormField';
import { isValidVehicleNumber, formatVehicleNumber, validatePassword } from '@/lib/validation';
import PrimaryButton from '@/components/PrimaryButton';
import { api, ApiError } from '@/lib/api';
import { theme } from '@/lib/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<'request' | 'reset' | 'success'>('request');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [rollNo, setRollNo] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleRequestOtp = async () => {
    const cleanRoll = rollNo.trim();
    const cleanVehicle = vehicleNo.trim();
    if (cleanRoll.length < 5) {
      Alert.alert('Roll number required', 'Enter your valid roll number.');
      return;
    }
    if (!isValidVehicleNumber(cleanVehicle)) {
      Alert.alert('Invalid vehicle number', 'Use format: HR 26 AB 1234');
      return;
    }

    setLoading(true);
    try {
      const formattedVehicle = formatVehicleNumber(cleanVehicle);
      setVehicleNo(formattedVehicle);
      await api.post('/api/auth/student/guard-otp/request', {
        purpose: 'RESET_PASSWORD',
        rollNo: cleanRoll,
        vehicleNo: formattedVehicle,
      });
      setOtp('');
      setStep('reset');
      Alert.alert(
        'Request Sent to Guard Desk',
        'Visit the campus guard desk with your physical ID card. Once the guard verifies you, enter the 6-digit OTP here.'
      );
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Connection error';
      Alert.alert('Request failed', message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!/^\d{6}$/.test(otp.trim())) {
      Alert.alert('OTP Required', 'Enter the 6-digit OTP verified by the campus guard.');
      return;
    }
    if (!newPassword || !confirmPassword) {
      Alert.alert('Missing info', 'Please enter and confirm your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match!');
      return;
    }
    const pwdValidation = validatePassword(newPassword);
    if (!pwdValidation.valid) {
      Alert.alert('Weak password', pwdValidation.message);
      return;
    }

    setLoading(true);
    try {
      await api.post('/api/auth/student/reset-password', {
        rollNo: rollNo.trim(),
        vehicleNo: formatVehicleNumber(vehicleNo),
        otp: otp.trim(),
        newPassword,
      });
      setStep('success');
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Connection error';
      Alert.alert('Reset failed', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backRow} onPress={() => router.replace('/login')}>
          <ArrowLeft size={16} color={theme.textMuted} />
          <Text style={styles.backText}>Back to Login</Text>
        </TouchableOpacity>

        {step === 'request' && (
          <View style={styles.card}>
            <View style={styles.headerBlock}>
              <View style={[styles.iconBadge, { backgroundColor: 'rgba(249,115,22,0.15)', borderColor: 'rgba(249,115,22,0.3)' }]}>
                <KeyRound size={32} color="#fb923c" />
              </View>
              <Text style={styles.title}>Forgot Password?</Text>
              <Text style={styles.subtitle}>
                Submit a password reset request and verify your identity at the campus guard desk.
              </Text>
            </View>

            <View style={styles.infoBadge}>
              <Shield size={18} color="#60a5fa" />
              <Text style={styles.infoBadgeText}>
                For security, the 6-digit OTP appears only on the Guard Verification Desk after the
                guard checks your photo and physical ID card.
              </Text>
            </View>

            <View style={{ gap: 18 }}>
              <FormField
                label="Roll Number"
                value={rollNo}
                onChangeText={setRollNo}
                placeholder="2100..."
                autoCapitalize="none"
              />
              <FormField
                label="Vehicle Number"
                value={vehicleNo}
                onChangeText={setVehicleNo}
                placeholder="HR 26 AB 1234"
                autoCapitalize="characters"
              />

              <PrimaryButton title="Request Guard OTP" onPress={handleRequestOtp} loading={loading} />
            </View>
          </View>
        )}

        {step === 'reset' && (
          <View style={styles.card}>
            <View style={styles.headerBlock}>
              <View style={[styles.iconBadge, { backgroundColor: 'rgba(249,115,22,0.15)', borderColor: 'rgba(249,115,22,0.3)' }]}>
                <KeyRound size={32} color="#fb923c" />
              </View>
              <Text style={styles.title}>Enter Guard OTP</Text>
              <Text style={styles.subtitle}>
                Show your ID card to the campus guard, get the 6-digit OTP, and set a new password.
              </Text>
            </View>

            <View style={styles.infoBadge}>
              <Shield size={18} color="#60a5fa" />
              <Text style={styles.infoBadgeText}>
                Roll No: {rollNo.trim()} • Vehicle: {formatVehicleNumber(vehicleNo)}. The OTP works
                only after the guard approves your request.
              </Text>
            </View>

            <View style={{ gap: 18 }}>
              <FormField
                label="6-Digit Guard OTP"
                value={otp}
                onChangeText={(value) => setOtp(value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                keyboardType="number-pad"
                maxLength={6}
              />

              <FormField
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="••••••••••••"
                secureTextEntry={!showPassword}
                rightElement={
                  <TouchableOpacity onPress={() => setShowPassword((s) => !s)}>
                    {showPassword ? (
                      <EyeOff size={16} color={theme.textMuted} />
                    ) : (
                      <Eye size={16} color={theme.textMuted} />
                    )}
                  </TouchableOpacity>
                }
              />

              <FormField
                label="Confirm New Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="••••••••••••"
                secureTextEntry={!showConfirm}
                rightElement={
                  <TouchableOpacity onPress={() => setShowConfirm((s) => !s)}>
                    {showConfirm ? (
                      <EyeOff size={16} color={theme.textMuted} />
                    ) : (
                      <Eye size={16} color={theme.textMuted} />
                    )}
                  </TouchableOpacity>
                }
              />

              <PrimaryButton title="Verify & Reset Password" onPress={handleSubmit} loading={loading} />
              <PrimaryButton
                title="Change Details / Resend Request"
                variant="secondary"
                onPress={() => setStep('request')}
              />
            </View>
          </View>
        )}

        {step === 'success' && (
          <View style={[styles.card, { alignItems: 'center' }]}>
            <View style={styles.successBadge}>
              <CheckCircle2 size={40} color={theme.success} />
            </View>
            <Text style={styles.title}>Password Reset!</Text>
            <Text style={styles.subtitle}>
              Your password has been updated and previous sessions were signed out. Please log in
              with your new password.
            </Text>
            <PrimaryButton
              title="Go to Login"
              onPress={() => router.replace('/login')}
              style={{ marginTop: 24, width: '100%' }}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: 24, paddingTop: 60, paddingBottom: 40 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 24 },
  backText: { color: theme.textMuted, fontSize: 13, fontWeight: '600' },
  card: {
    flex: 1,
  },
  headerBlock: { alignItems: 'center', marginBottom: 24, gap: 8 },
  iconBadge: {
    padding: 16,
    backgroundColor: theme.accentSoft,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 6,
  },
  title: { color: theme.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: theme.textMuted, fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 18 },
  infoBadge: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(59,130,246,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.2)',
    borderRadius: 18,
    padding: 14,
    marginBottom: 22,
  },
  infoBadgeText: { color: '#bfdbfe', fontSize: 11, flex: 1, lineHeight: 16 },
  successBadge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
});
