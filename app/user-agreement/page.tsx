import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';
import { WEB_APP_VERSION } from '@/lib/app-version';

export default function UserAgreementPage() {
  return (
    <main className="min-h-screen bg-background text-foreground p-4 md:p-8 pt-24 pb-16 font-sans">
      <div className="max-w-3xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline mb-8">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>

        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-accent/10 flex items-center justify-center text-accent">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-black">User Agreement</h1>
            <p className="text-neutral-500 text-sm mt-1">Last Updated: December 7, 2026 · Web app v{WEB_APP_VERSION}</p>
          </div>
        </div>

        <div className="space-y-8 bg-card/50 border border-border rounded-[2rem] p-6 md:p-10 backdrop-blur-xl">
          <p className="text-neutral-400 leading-relaxed text-sm">
            By registering for or using the SVSU Campus Control Center or student app, you agree to these user responsibilities. This agreement supplements the Terms and Conditions and university rules; it does not replace them.
          </p>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">1. Account and Information</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Use your own authorized account, keep your sign-in credentials private, and promptly report suspected account misuse. Submit accurate, current identity and vehicle information and update it when it changes. Do not register a vehicle or visitor on another person&apos;s behalf without authorization.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">2. Gate Pass and Campus Rules</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              A QR gate pass is personal and non-transferable. Do not copy, share, alter, replay, or attempt to bypass pass verification. A pass is subject to university approval, current system checks, physical identity verification, and instructions from campus security; it does not guarantee entry or parking.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">3. Permitted Use</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Use the service only for authorized campus access and related university tasks. Do not attempt to access another user&apos;s records, interfere with the service, submit fraudulent information, or use the system to harass, deceive, or disrupt others. Violations may result in access suspension and referral under university procedures.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">4. Availability and Support</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Network outages, device limitations, maintenance, or verification delays may affect availability. The app is not an emergency service. Use Report an Issue for technical problems and follow security personnel instructions if the service is unavailable at a gate.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">5. Information Handling</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              Information is handled as described in the Privacy Policy. Issue reports should contain only details needed to explain the problem; contact email is optional. Do not include passwords, full QR payloads, or unrelated personal information.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">6. Updates and Questions</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              This agreement may be updated as university procedures or the service change. Continued use after an update indicates acceptance of the revised agreement. For questions, contact SVSU through its official university channels.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-accent">7. In-Person Guard OTP &amp; Device Protections</h2>
            <p className="text-neutral-400 leading-relaxed text-sm">
              When requesting a registration or password-reset OTP, you must appear in person at the campus guard desk with your physical SVSU ID card. Never request an OTP for another user or share a guard-issued OTP. In the mobile app, digital identity and document screens block screenshots and screen recordings; do not attempt to bypass screen protection or share temporary signed document links. Temporary network drops will not log you out—only expired or revoked sessions require signing in again.
            </p>
          </section>

          <section className="border-t border-border pt-6">
            <h2 className="text-xl font-bold mb-3 text-accent">Related Documents</h2>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              <Link href="/terms" className="text-accent hover:underline">Terms and Conditions</Link>
              <Link href="/privacy" className="text-accent hover:underline">Privacy Policy</Link>
              <Link href="/report-issue" className="text-accent hover:underline">Report an Issue</Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
