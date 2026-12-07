import Link from 'next/link';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { WEB_APP_VERSION } from '@/lib/app-version';

const contactEmail = 'sumit005001@gmail.com';
const telegramUrl = 'https://t.me/sumicetn';

export default function ContactUsPage() {
  return (
    <main className="min-h-screen bg-background text-foreground px-4 pt-24 pb-16 md:px-8">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>

        <div className="mb-8">
          <h1 className="text-3xl font-black md:text-4xl">Contact Us</h1>
          <p className="mt-2 text-sm text-neutral-500">Web app v{WEB_APP_VERSION}</p>
        </div>

        <p className="mb-6 text-sm leading-6 text-neutral-400">
          Choose email or Telegram to get in touch. For technical problems, you can also submit a report through the issue form.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <a
            href={`mailto:${contactEmail}`}
            className="flex min-h-40 flex-col justify-between rounded-2xl border border-border bg-card/70 p-6 transition-colors hover:border-accent/60"
          >
            <Mail className="h-6 w-6 text-accent" />
            <span>
              <span className="block font-bold">Email</span>
              <span className="mt-1 block break-all text-sm text-neutral-400">{contactEmail}</span>
            </span>
          </a>

          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-40 flex-col justify-between rounded-2xl border border-border bg-card/70 p-6 transition-colors hover:border-accent/60"
          >
            <Send className="h-6 w-6 text-sky-400" />
            <span>
              <span className="block font-bold">Telegram</span>
              <span className="mt-1 block text-sm text-neutral-400">@sumicetn</span>
            </span>
          </a>
        </div>

        <p className="mt-6 text-xs leading-5 text-neutral-500">
          Do not send passwords, QR pass contents, or identity/vehicle document photos through email or Telegram.
        </p>
        <Link href="/report-issue" className="mt-5 inline-block text-sm font-semibold text-accent hover:underline">
          Report a technical issue
        </Link>
      </div>
    </main>
  );
}
