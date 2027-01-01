'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  Flame,
  Home,
  LogOut,
  Moon,
  Settings,
  Sparkles,
  Sun,
  WifiOff,
  Compass,
  ListMusic,
  CircleDot,
  Menu,
  X,
} from 'lucide-react';
import { CompanionProvider } from './CompanionContext';
import GlobalCompanion from './GlobalCompanion';
import { useLanguage } from '@/components/i18n/LanguageContext';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import type { AppLanguage } from '@/lib/i18n/types';

export interface ShellUser {
  userId: string;
  email: string;
  displayName: string;
  authProvider: string;
  avatarUrl?: string | null;
  preferredLanguage?: AppLanguage;
  aiLanguage?: AppLanguage;
  translationLanguage?: AppLanguage;
}

export default function UserShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const { dict, hydrateFromUser } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<'day' | 'evening'>('day');
  const [seniorMode, setSeniorMode] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const navItems = [
    { href: '/', label: dict.nav.home, icon: Home },
    { href: '/library', label: dict.nav.library, icon: BookOpen },
    { href: '/nitya', label: dict.nav.nitya, icon: ListMusic },
    { href: '/japamala', label: dict.nav.japamala, icon: CircleDot },
    { href: '/panchang', label: dict.nav.panchang, icon: Calendar },
    { href: '/festivals', label: dict.nav.festivals, icon: Sparkles },
    { href: '/puja', label: dict.nav.puja, icon: Flame },
    { href: '/companion', label: dict.nav.companion, icon: Compass },
  ];

  const mobileBottom = [
    { href: '/', label: dict.nav.home, icon: Home },
    { href: '/library', label: dict.nav.shortLibrary, icon: BookOpen },
    { href: '/japamala', label: dict.nav.shortJapa, icon: CircleDot },
    { href: '/panchang', label: dict.nav.panchang, icon: Calendar },
    { href: '/nitya', label: dict.nav.shortNitya, icon: ListMusic },
  ];

  useEffect(() => {
    hydrateFromUser({
      preferredLanguage: user.preferredLanguage,
      aiLanguage: user.aiLanguage,
      translationLanguage: user.translationLanguage,
    });
  }, [hydrateFromUser, user.preferredLanguage, user.aiLanguage, user.translationLanguage]);

  useEffect(() => {
    const saved = localStorage.getItem('nd_theme');
    if (saved === 'evening' || saved === 'day') {
      setTheme(saved);
      document.documentElement.setAttribute('data-theme', saved);
    }
    const savedSenior = localStorage.getItem('nd_senior_mode');
    if (savedSenior === 'true') {
      setSeniorMode(true);
      document.documentElement.setAttribute('data-mode', 'senior');
    }
    setIsOffline(!navigator.onLine);
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  const toggleTheme = () => {
    const next = theme === 'day' ? 'evening' : 'day';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('nd_theme', next);
  };

  const toggleSeniorMode = () => {
    const next = !seniorMode;
    setSeniorMode(next);
    if (next) document.documentElement.setAttribute('data-mode', 'senior');
    else document.documentElement.removeAttribute('data-mode');
    localStorage.setItem('nd_senior_mode', String(next));
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  };

  const initial = (user.displayName || user.email || 'D').trim().charAt(0).toUpperCase();

  return (
    <CompanionProvider>
      <div className="pooja-paper-bg min-h-screen flex flex-col">
        {isOffline && (
          <div
            role="status"
            className="bg-amber-900/90 text-amber-50 text-xs px-4 py-1.5 flex items-center justify-center gap-2"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            {dict.common.offlineBanner}
          </div>
        )}

        {/* Desktop & Mobile Top Header */}
        <header className="sticky top-0 z-40 border-b border-border-subtle bg-bg-page/95 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
            <Link href="/" className="flex items-center gap-2 shrink-0 min-w-0">
              <span className="w-9 h-9 rounded-full border border-accent-gold/50 bg-bg-surface flex items-center justify-center text-accent-primary shadow-sm shrink-0">
                <Flame className="w-4 h-4" />
              </span>
              <div className="leading-tight min-w-0">
                <span className="block font-display text-lg sm:text-xl font-semibold tracking-wide text-text-primary truncate">
                  {dict.common.brand}
                </span>
                <span className="hidden sm:block text-[10px] uppercase tracking-[0.18em] text-text-muted truncate">
                  {dict.common.tagline}
                </span>
              </div>
            </Link>

            <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-0.5 min-w-0">
              {navItems.map((item) => {
                const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-2.5 py-1.5 rounded-full text-sm transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-accent-primary text-parchment font-medium'
                        : 'text-text-secondary hover:bg-bg-surface hover:text-text-primary'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <div className="hidden sm:block">
                <LanguageSelector variant="compact" ariaLabel={dict.common.languageLabel} />
              </div>
              <button
                type="button"
                onClick={toggleSeniorMode}
                aria-label={dict.nav.seniorMode}
                title={dict.nav.seniorMode}
                className={`px-2 py-1.5 rounded-full border text-xs font-semibold transition-colors min-h-[36px] min-w-[36px] ${
                  seniorMode
                    ? 'bg-accent-primary text-parchment border-accent-primary'
                    : 'border-border-subtle text-text-secondary hover:bg-bg-surface'
                }`}
              >
                A+
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'day' ? 'evening' : 'day'} mode`}
                className="p-2 rounded-full border border-border-subtle text-text-secondary hover:bg-bg-surface transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                {theme === 'day' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-accent-gold" />}
              </button>
              <Link
                href="/settings"
                aria-label="Profile and Settings"
                title={user.displayName}
                className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border transition-colors min-h-[36px] ${
                  pathname.startsWith('/settings')
                    ? 'bg-accent-primary text-parchment border-accent-primary'
                    : 'border-border-subtle bg-bg-surface/70 text-text-secondary hover:bg-bg-surface'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-accent-gold/25 border border-accent-gold/40 flex items-center justify-center text-[11px] font-semibold text-text-primary">
                  {initial}
                </span>
                <span className="hidden sm:inline text-xs font-medium max-w-[96px] truncate">
                  {user.displayName}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Sign out"
                title="Sign out"
                className="hidden sm:flex p-2 rounded-full border border-border-subtle text-text-secondary hover:bg-bg-surface transition-colors min-h-[36px] min-w-[36px] items-center justify-center"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="xl:hidden p-2 rounded-full border border-border-subtle text-text-secondary hover:bg-bg-surface min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Mobile/Tablet slide-over drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 xl:hidden flex">
            <div className="fixed inset-0 bg-stone/50" onClick={() => setDrawerOpen(false)} />
            <aside className="relative w-72 max-w-[82vw] bg-bg-elevated border-r border-border-subtle p-5 flex flex-col gap-4 z-10 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="font-display text-xl font-semibold">NityaDham</span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-full hover:bg-bg-surface"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="rounded-xl border border-border-subtle bg-bg-surface/70 px-3 py-2.5 text-xs">
                <p className="font-medium text-text-primary truncate">{user.displayName}</p>
                <p className="text-text-muted truncate">{user.email}</p>
              </div>
              <div className="sm:hidden">
                <LanguageSelector variant="compact" className="w-full justify-between" ariaLabel={dict.common.languageLabel} />
              </div>
              <div className="flex flex-col gap-1 flex-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${
                        active ? 'bg-accent-primary text-parchment font-medium' : 'text-text-secondary hover:bg-bg-surface'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </Link>
                  );
                })}
                <Link
                  href="/cards"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-text-secondary hover:bg-bg-surface"
                >
                  <Sparkles className="w-4 h-4" />
                  {dict.nav.cards}
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-text-secondary hover:bg-bg-surface"
                >
                  <Settings className="w-4 h-4" />
                  {dict.nav.settings}
                </Link>
                <div className="pt-2 mt-2 border-t border-border-subtle flex flex-col gap-1">
                  <Link
                    href="/privacy"
                    onClick={() => setDrawerOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-text-muted hover:bg-bg-surface"
                  >
                    {dict.nav.privacy}
                  </Link>
                  <Link
                    href="/terms"
                    onClick={() => setDrawerOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-text-muted hover:bg-bg-surface"
                  >
                    {dict.nav.terms}
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="mt-2 flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-accent-primary hover:bg-bg-surface text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    {dict.common.signOut}
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12">
          {children}
        </main>

        {/* Serene Footer */}
        <footer className="hidden lg:block border-t border-border-subtle bg-bg-surface/60 py-8">
          <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-text-muted">
            <div>
              <span className="font-display text-base text-text-primary mr-2">{dict.common.brand}</span>
              {dict.common.footerNote}
            </div>
            <div className="flex items-center gap-5">
              <Link href="/library" className="hover:text-text-primary">{dict.nav.library}</Link>
              <Link href="/panchang" className="hover:text-text-primary">{dict.nav.panchang}</Link>
              <Link href="/puja" className="hover:text-text-primary">{dict.nav.puja}</Link>
              <Link href="/cards" className="hover:text-text-primary">{dict.nav.cards}</Link>
              <Link href="/privacy" className="hover:text-text-primary">{dict.nav.privacy}</Link>
              <Link href="/terms" className="hover:text-text-primary">{dict.nav.terms}</Link>
            </div>
          </div>
        </footer>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border-subtle bg-bg-elevated/95 backdrop-blur-sm grid grid-cols-5 h-16"
        >
          {mobileBottom.map((item) => {
            const Icon = item.icon;
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
                  active ? 'text-accent-primary font-medium' : 'text-text-muted'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Single Global AI Spiritual Companion instance */}
        <GlobalCompanion />
      </div>
    </CompanionProvider>
  );
}
