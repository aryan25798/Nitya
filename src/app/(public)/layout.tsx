'use client';

import React from 'react';
import Link from 'next/link';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import { useLanguage } from '@/components/i18n/LanguageContext';
import BrandMark from '@/components/ui/BrandMark';

export default function PublicSanctuaryLayout({ children }: { children: React.ReactNode }) {
  const { dict } = useLanguage();
  return (
    <div className="pooja-paper-bg min-h-screen flex flex-col text-text-primary">
      <header className="w-full border-b border-border-subtle/80 bg-bg-page/92 backdrop-blur-md safe-top">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link href="/login" className="shrink-0 min-w-0">
            <span className="sm:hidden">
              <BrandMark label={dict.common.brand} compact />
            </span>
            <span className="hidden sm:inline-flex">
              <BrandMark label={dict.common.brand} tagline={dict.common.tagline} />
            </span>
          </Link>

          <nav aria-label="Account navigation" className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm shrink-0">
            <div className="shrink-0">
              <LanguageSelector variant="compact" syncCloud={false} ariaLabel={dict.common.languageLabel} />
            </div>
            <Link
              href="/login"
              className="hidden sm:inline-flex px-3 py-1.5 text-text-secondary hover:text-text-primary transition-colors whitespace-nowrap"
            >
              {dict.auth.signIn}
            </Link>
            <Link
              href="/register"
              className="hidden sm:inline-flex px-4 py-1.5 rounded-full bg-accent-primary text-parchment font-medium hover:bg-accent-primary-hover transition-colors whitespace-nowrap"
            >
              {dict.auth.createAccount}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-0 sm:px-6 lg:px-10 py-0 sm:py-8 lg:py-12 flex flex-col justify-center sanctuary-enter">
        {children}
      </main>

      <footer className="border-t border-border-subtle/80 bg-bg-surface/35 py-5 sm:py-6 safe-bottom">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted">
          <p className="flex items-center gap-3">
            <span className="font-display text-base text-text-primary">{dict.common.brand}</span>
            <span aria-hidden="true" className="h-3 w-px bg-border-strong/70 hidden sm:inline-block" />
            <span>{dict.common.footerNote}</span>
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
