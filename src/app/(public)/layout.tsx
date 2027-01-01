'use client';

import React from 'react';
import Link from 'next/link';
import { Flame } from 'lucide-react';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import { useLanguage } from '@/components/i18n/LanguageContext';

export default function PublicSanctuaryLayout({ children }: { children: React.ReactNode }) {
  const { dict } = useLanguage();
  return (
    <div className="pooja-paper-bg min-h-screen flex flex-col text-text-primary">
      <header className="w-full border-b border-border-subtle/80 bg-bg-page/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/login" className="flex items-center gap-2 shrink-0 min-w-0">
            <span className="w-9 h-9 rounded-full border border-accent-gold/60 bg-bg-elevated flex items-center justify-center text-accent-primary shadow-sm shrink-0">
              <Flame className="w-4 h-4" />
            </span>
            <div className="leading-tight min-w-0">
              <span className="block font-display text-lg sm:text-xl font-semibold tracking-wide text-text-primary truncate">
                {dict.common.brand}
              </span>
              <span className="hidden sm:block text-[10px] uppercase tracking-[0.2em] text-text-muted truncate">
                {dict.common.tagline}
              </span>
            </div>
          </Link>

          <nav aria-label="Account navigation" className="flex items-center gap-1.5 sm:gap-2.5 text-xs sm:text-sm shrink-0">
            <LanguageSelector variant="compact" syncCloud={false} ariaLabel={dict.common.languageLabel} />
            <Link
              href="/login"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-full text-text-secondary hover:text-text-primary hover:bg-bg-surface transition-colors whitespace-nowrap"
            >
              {dict.auth.signIn}
            </Link>
            <Link
              href="/register"
              className="px-3 sm:px-4 py-1.5 rounded-full bg-accent-primary text-parchment font-medium hover:bg-accent-primary-hover transition-colors whitespace-nowrap"
            >
              {dict.auth.createAccount}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center">
        {children}
      </main>

      <footer className="border-t border-border-subtle/80 bg-bg-surface/60 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted">
          <p>
            <span className="font-display text-sm text-text-primary mr-2">{dict.common.brand}</span>
            {dict.common.footerNote}
          </p>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-text-primary transition-colors">
              {dict.nav.privacy}
            </Link>
            <Link href="/terms" className="hover:text-text-primary transition-colors">
              {dict.nav.terms}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
