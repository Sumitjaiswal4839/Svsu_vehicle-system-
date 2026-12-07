import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { theme } from '@/lib/theme';

export default function PrivacyScreen() {
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Privacy Policy</Text>
        <Text style={styles.date}>Last Updated: December 7, 2026</Text>

        <View style={styles.section}>
          <Text style={styles.heading}>1. Data Collection</Text>
          <Text style={styles.paragraph}>
            When you register for the SVSU Vehicle Control Center, we collect your email address to verify your account, along with your Name, Roll Number, Course, Semester, Vehicle Number, and Faculty. We also securely collect and store image uploads of your Vehicle RC, Student ID (Front and Back), and your Profile Photo.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>2. Use of Information</Text>
          <Text style={styles.paragraph}>
            The information collected is used exclusively for verifying your identity and authorizing your vehicle's entry and exit at the university campus gates. 
          </Text>
          <Text style={styles.paragraph}>
            Entry and exit logs are recorded and maintained to ensure campus security, manage parking availability, and investigate any incidents if they occur.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>3. Data Storage & Security</Text>
          <Text style={styles.paragraph}>
            Your data is stored using the cloud database and file-storage services configured for the deployment. Uploaded documents are intended for access by authorized university administration and security personnel. Actual access depends on production database, bucket, and account policies, which SVSU must verify. Safeguards are used, but no online service can guarantee absolute security.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>4. Data Sharing</Text>
          <Text style={styles.paragraph}>
            We do not sell personal data or share it with third-party advertisers. Information may be accessed by university administration and campus security for legitimate operations, or disclosed to authorities where required by law or university policy.
          </Text>
          <Text style={styles.paragraph}>
            Hosting, database, file-storage, email-delivery, and security providers configured for the deployment may process information to operate the service. Email verification messages are sent through the Gmail account configured by the service operator. Access is limited to what is needed for those services and university operations.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>5. Account Deletion</Text>
          <Text style={styles.paragraph}>
            You may request deletion of your account and associated data from Settings under "Delete Account Data". Deletion may remove gate pass history and revoke parking access; records that the university must retain for security or other obligations may be handled under its record policy.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>6. Issue Reports and Technical Information</Text>
          <Text style={styles.paragraph}>
            An issue report includes its title, description, platform, and app version. A contact email is optional and is used only if follow-up is needed. Hosting and security services may process technical request information, such as an IP address, to operate the service and reduce abuse. Do not include passwords, QR pass contents, or unnecessary sensitive information in a report.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>7. App Permissions and Notifications</Text>
          <Text style={styles.paragraph}>
            Camera and photo-library access is used for the verification, profile, and QR-saving features you choose to use. A device push token may be processed when notifications are enabled. You can manage app permissions in your device settings; turning off a permission may limit the related feature.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>8. Retention and Privacy Requests</Text>
          <Text style={styles.paragraph}>
            Information is retained according to university record-keeping and campus-security requirements. The app does not publish a fixed retention period. For questions, correction requests, or privacy concerns, contact SVSU through its official university channels.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>9. Policy Updates</Text>
          <Text style={styles.paragraph}>
            This policy may be updated when university procedures or app features change. The latest version will be available from the app settings and the web PWA.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>10. Guard OTP Verification, Signed Media &amp; Device Privacy</Text>
          <Text style={styles.paragraph}>
            Email is optional during registration. Registration and password recovery use 10-minute Guard OTP requests encrypted at rest and displayed only to authorized guards or administrators after in-person verification of your details and photos; guard approvals, rejections, and password resets are audit-logged. Vehicle RC, ID card, and profile photos are stored privately and served via 5-minute signed URLs, and document screens block screenshots and screen recording. The app uses only camera and image permissions (no microphone, video, or audio permissions), requires HTTPS in production builds, and deletes temporary shared QR image files after sharing.
          </Text>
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
});
