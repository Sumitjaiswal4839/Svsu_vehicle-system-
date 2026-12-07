import Link from 'next/link';
import { ArrowLeft, Shield } from 'lucide-react';
import { WEB_APP_VERSION } from '@/lib/app-version';

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background text-foreground p-4 md:p-8 pt-24 pb-16 font-sans">
      <div className="max-w-3xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline mb-8">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>

        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-accent/10 flex items-center justify-center text-accent">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-black">Privacy Policy</h1>
            <p className="text-neutral-500 text-sm mt-1">Last Updated: December 7, 2026 · Web app v{WEB_APP_VERSION}</p>
          </div>
        </div>

        <div className="space-y-8 bg-card/50 border border-border rounded-[2rem] p-6 md:p-10 backdrop-blur-xl">
          <p className="text-neutral-400 leading-relaxed text-sm">
            This policy explains how the SVSU Campus Control Center and student app handle information for campus vehicle registration, gate access, and support. The university should review and approve this policy and the production storage settings before public release.
          </p>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">1. Information We Collect</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Depending on the feature you use, information may include your name, roll number, email address used for student account verification, course, semester, faculty, vehicle number, contact details, vehicle registration certificate images, student ID images, and profile photo. Visitor registration may include a visitor&apos;s name, purpose, contact details, and photo. Gate entry/exit records and approval status are also recorded.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">2. How Information Is Used</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Information is used to verify email ownership and vehicle details, manage student accounts, approval and campus gate access, maintain entry/exit records, support campus security, and investigate reported incidents. A device push token may be processed when notifications are enabled.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">3. Issue Reports and Technical Information</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              If you report an issue, the report title, description, platform, and app version are stored so administrators can investigate. A contact email is optional. Hosting and security services may process technical request information, such as an IP address, to operate the service and reduce abuse. Do not include passwords, QR contents, or unnecessary sensitive information in a report.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">4. Storage, Access, and Security</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Data is stored using the cloud database and file-storage services configured for the deployment. Uploaded documents are intended for access by authorized university administration and security personnel. Actual access depends on production bucket, database, and account policies, which SVSU must verify. Reasonable safeguards are used, but no online service can guarantee absolute security.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">5. Sharing</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Personal information is not sold to advertisers. Email verification messages are sent through the Gmail account configured by the service operator. Information may also be processed by infrastructure providers needed to operate the Platform and disclosed to university personnel with a legitimate operational need, or to authorities where required by law or university policy.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">6. Retention and Account Requests</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Information is retained according to university record-keeping and campus-security requirements. The application does not publish a fixed retention period. Students can request account deletion through the app&apos;s account settings; deletion may remove gate-pass history and is subject to applicable university record obligations.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">7. Your Choices and Contact</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Provide only accurate information needed for the service and keep your credentials private. For questions, correction/deletion requests, or concerns about information handling, contact SVSU through its official university channels.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">8. Guard Verification Desk, Signed Media &amp; Device Protections</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Email addresses are optional for student registration. Registration and password-reset verification uses short-lived (10-minute) Guard OTP requests whose codes are stored encrypted at rest and revealed only to authorized guards or administrators after in-person review of your details and photos; guard approvals, rejections, and password resets are recorded in security audit logs. Student RC, ID card, and profile photos are stored as authenticated private Cloudinary assets delivered via 5-minute signed URLs, and mobile document screens enable screenshot/recording protection. The mobile app uses only camera and image permissions, enforces HTTPS in production, and deletes temporary shared QR image files immediately after sharing.
            </p>
          </section>

          <section className="border-t border-border pt-6">
            <h2 className="text-xl font-bold mb-3 text-accent">Related Documents</h2>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              <Link href="/terms" className="text-accent hover:underline">Terms and Conditions</Link>
              <Link href="/user-agreement" className="text-accent hover:underline">User Agreement</Link>
              <Link href="/report-issue" className="text-accent hover:underline">Report an Issue</Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
