'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bug, Send } from 'lucide-react';
import { toast } from 'sonner';
import { WEB_APP_VERSION } from '@/lib/app-version';

export default function ReportIssuePage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const response = await fetch('/api/issue-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          contactEmail,
          platform: 'PWA',
          appVersion: WEB_APP_VERSION,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        toast.error(result.error || 'Could not submit issue report.');
        return;
      }

      toast.success('Issue report submitted for the SVSU team to review.');
      setTitle('');
      setDescription('');
      setContactEmail('');
    } catch {
      toast.error('Network error. Please try again when you are online.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground px-4 pt-24 pb-16 md:px-8">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>

        <div className="mb-8 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            <Bug className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-black">Report an issue</h1>
            <p className="mt-1 text-sm text-neutral-500">PWA version {WEB_APP_VERSION}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-border bg-card/70 p-6 md:p-8">
          <p className="text-sm leading-6 text-neutral-400">
            Describe what happened and what you expected. Do not include passwords, QR pass contents, or other sensitive information.
          </p>

          <label className="block space-y-2 text-sm font-semibold">
            <span>Issue title</span>
            <input
              required
              minLength={5}
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-accent"
              placeholder="For example: QR scanner does not open"
            />
          </label>

          <label className="block space-y-2 text-sm font-semibold">
            <span>Description</span>
            <textarea
              required
              minLength={10}
              maxLength={500}
              rows={6}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-accent"
              placeholder="Steps to reproduce, what you saw, and what you expected"
            />
            <span className="block text-right text-xs font-normal text-neutral-500">{description.length}/500</span>
          </label>

          <label className="block space-y-2 text-sm font-semibold">
            <span>Contact email <span className="font-normal text-neutral-500">(optional)</span></span>
            <input
              type="email"
              maxLength={254}
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-accent"
              placeholder="Only if you want a follow-up"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Sending…' : 'Submit issue report'}
          </button>
          <p className="text-xs leading-5 text-neutral-500">
            Issue reports and the optional contact email are stored for university support follow-up. See the{' '}
            <Link href="/privacy" className="text-accent hover:underline">Privacy Policy</Link>.
            {' '}You can also <Link href="/contact-us" className="text-accent hover:underline">contact us</Link>.
          </p>
        </form>
      </div>
    </main>
  );
}
