import React from 'react';
import Link from 'next/link';

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-8 w-full">
      <header className="space-y-2 border-b border-border-subtle pb-5">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">Terms &amp; Attribution</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Terms of Service</h1>
        <p className="text-xs text-text-muted">Effective Date: January 1, 2027 • Version 1.1</p>
      </header>

      <section className="space-y-3 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-2xl font-semibold text-text-primary">1. Authentic Sacred Content</h2>
        <p>
          Scriptures, stotrams, aartis, and puja guides published on NityaDham are curated from public-domain and verified
          traditional sources with source attribution metadata. Regional Panchang timings are astronomically calculated
          for informational and devotional guidance; please confirm auspicious muhurats for major family ceremonies with
          your local pandit or regional calendar.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-2xl font-semibold text-text-primary">2. AI Spiritual Companion Disclaimer</h2>
        <p>
          The AI Spiritual Companion uses verified database content through controlled backend tools to assist with
          search, explanations, and routines. AI-generated explanations are clearly distinguished from verified
          traditional translations and do not constitute formal religious, medical, legal, or financial advice.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-2xl font-semibold text-text-primary">3. Verified Account Use &amp; Privacy</h2>
        <p>
          Access to NityaDham requires a verified account. You agree not to abuse rate limits, attempt unauthorized
          access to administrative endpoints, or submit unlawful content. Your personal data is governed by our{' '}
          <Link href="/privacy" className="text-accent-primary underline">
            Privacy Notice
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
