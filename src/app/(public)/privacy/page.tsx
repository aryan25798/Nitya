import React from 'react';
import Link from 'next/link';

export default function PrivacyNoticePage() {
  const officerName =
    process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME ||
    'Grievance Officer (to be designated prior to commercial launch)';
  const officerEmail = process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER_EMAIL || 'privacy@nityadham.example';

  return (
    <div className="max-w-3xl mx-auto space-y-8 w-full">
      <header className="space-y-2 border-b border-border-subtle pb-5">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">
          Digital Personal Data Protection Act, 2023 (India)
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Privacy Notice</h1>
        <p className="text-xs text-text-muted">Effective Date: January 1, 2027 • Version 1.1</p>
      </header>

      <section className="space-y-3 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-2xl font-semibold text-text-primary">1. Purpose &amp; Data Collected</h2>
        <p>
          NityaDham requires a verified account (either Google Sign-In or email/password with email verification) before
          granting access to your personal Digital Pooja Ghar. We do not issue guest or anonymous accounts. We collect:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Account data:</strong> Verified email address, display name, sign-in provider, and (for email
            accounts) a salted <code>scrypt</code> password hash.
          </li>
          <li>
            <strong>Spiritual preferences:</strong> Preferred language, script, and city (for Panchang timings).
          </li>
          <li>
            <strong>Personal library:</strong> Saved playlists, routines, bookmarks, reading history, Japamala counts,
            and reminders.
          </li>
          <li>
            <strong>AI Companion history:</strong> Messages you send to the AI Companion and clean summaries (internal
            tool diagnostics remain strictly server-side with accidental secrets redacted).
          </li>
          <li>
            <strong>Security metadata:</strong> Hashed session tokens, IP address, and browser user-agent for abuse
            prevention.
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-2xl font-semibold text-text-primary">2. Cross-Border AI Processing</h2>
        <p>
          When you interact with the AI Spiritual Companion and an external language model provider is enabled by the
          administrator, your prompt and up to 12 recent messages of that conversation are transmitted over TLS to{' '}
          <strong>OpenAI</strong> and/or <strong>Google (Gemini)</strong> strictly to generate your response and invoke
          authorized platform tools. Do not submit sensitive personal, medical, or financial information in AI chats.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-2xl font-semibold text-text-primary">3. Cookies &amp; Offline Storage</h2>
        <p>
          We use strictly necessary <code>HttpOnly</code> session cookies only for authenticated sessions and Google
          OAuth CSRF state verification. We do <strong>not</strong> use advertising trackers or third-party marketing
          cookies. Static assets are cached for faster loading; private API responses are never cached in the service
          worker.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-2xl font-semibold text-text-primary">4. Your Rights as a Data Principal</h2>
        <p>
          Under the DPDP Act 2023, verified users may exercise their rights directly in{' '}
          <Link href="/settings" className="text-accent-primary underline">
            Profile &amp; Settings
          </Link>
          :
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Right to Access &amp; Portability:</strong> Download a complete JSON copy of your personal data (
            <code>GET /api/auth/export</code>).
          </li>
          <li>
            <strong>Right to Erasure &amp; Withdrawal of Consent:</strong> Permanently delete your account and
            associated records (<code>DELETE /api/auth/account</code>).
          </li>
          <li>
            <strong>Right to Correction:</strong> Update your profile preferences and routines at any time.
          </li>
          <li>
            <strong>Right to Grievance Redressal:</strong> Contact our Grievance Officer below for any privacy
            complaint.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-border-subtle bg-bg-elevated p-5 space-y-2 text-sm text-text-secondary">
        <h2 className="font-display text-xl font-semibold text-text-primary">5. Grievance Officer</h2>
        <p>
          <strong>Name:</strong> {officerName}
        </p>
        <p>
          <strong>Email:</strong> {officerEmail}
        </p>
        <p className="text-xs text-text-muted">
          Note: Before commercial market launch, please have qualified Indian legal counsel review and finalize this
          notice, designate your real Grievance Officer, and execute Data Processing Agreements with cloud/AI
          sub-processors.
        </p>
      </section>
    </div>
  );
}
