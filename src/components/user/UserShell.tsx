'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  ChevronDown,
  CircleDot,
  Compass,
  Flame,
  Home,
  ListMusic,
  LogOut,
  Menu,
  Moon,
  Palette,
  Settings,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { CompanionProvider } from './CompanionContext';
import GlobalCompanion from './GlobalCompanion';
import OnboardingWizard from './OnboardingWizard';
import { useLanguage } from '@/components/i18n/LanguageContext';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import BrandMark from '@/components/ui/BrandMark';
import GlobalSearch from '@/components/user/GlobalSearch';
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
  city?: string;
  ishtaDevata?: string | null;
  panchangTradition?: 'purnimanta' | 'amanta';
  onboardingCompleted?: boolean;
}

export default function UserShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const { dict, hydrateFromUser } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<'day' | 'evening'>('day');
  const [seniorMode, setSeniorMode] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(user.onboardingCompleted === false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const primaryNav = [
    { href: '/', label: dict.nav.home, icon: Home, match: (p: string) => p === '/' },
    { href: '/library', label: dict.nav.shortLibrary, icon: BookOpen, match: (p: string) => p.startsWith('/library') || p.startsWith('/reader') },
    { href: '/nitya', label: dict.nav.nitya, icon: ListMusic, match: (p: string) => p.startsWith('/nitya') },
    { href: '/japamala', label: dict.nav.japamala, icon: CircleDot, match: (p: string) => p.startsWith('/japamala') },
    { href: '/panchang', label: dict.nav.panchang, icon: Calendar, match: (p: string) => p.startsWith('/panchang') },
    { href: '/puja', label: dict.nav.puja, icon: Flame, match: (p: string) => p.startsWith('/puja') },
    { href: '/festivals', label: dict.nav.festivals, icon: Sparkles, match: (p: string) => p.startsWith('/festivals') },
    { href: '/cards', label: dict.nav.cards, icon: Palette, match: (p: string) => p.startsWith('/cards') },
  ];

  const drawerGroups = [
    {
      label: dict.nav.shortNitya,
      items: [
        { href: '/', label: dict.nav.home, icon: Home },
        { href: '/nitya', label: dict.nav.nitya, icon: ListMusic },
        { href: '/japamala', label: dict.nav.japamala, icon: CircleDot },
      ],
    },
    {
      label: dict.nav.shortLibrary,
      items: [
        { href: '/library', label: dict.nav.library, icon: BookOpen },
        { href: '/panchang', label: dict.nav.panchang, icon: Calendar },
        { href: '/festivals', label: dict.nav.festivals, icon: Sparkles },
        { href: '/puja', label: dict.nav.puja, icon: Flame },
        { href: '/cards', label: dict.nav.cards, icon: Palette },
      ],
    },
    {
      label: dict.companion.title,
      items: [
        { href: '/companion', label: dict.nav.companion, icon: Compass },
        { href: '/settings', label: dict.nav.settings, icon: Settings },
      ],
    },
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

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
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
  const isCompanionPage = pathname === '/companion' || pathname.startsWith('/companion/');

  return (
    <CompanionProvider>
      <div
        className={`pooja-paper-bg flex flex-col text-text-primary ${
          isCompanionPage ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
        }`}
      >
        {isOffline && (
          <div
            role="status"
            className="bg-accent-maroon text-parchment text-xs px-4 py-1.5 flex items-center justify-center gap-2"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            {dict.common.offlineBanner}
          </div>
        )}

        {/* Sticky Editorial Masthead — Mobile-First Decluttered Top App Bar */}
        <header className="sticky top-0 z-40 shrink-0 border-b border-border-subtle/85 bg-bg-page/94 backdrop-blur-md safe-top">
          <div className="w-full max-w-[1440px] mx-auto h-14 sm:h-[68px] px-3 sm:px-5 lg:px-8 flex items-center justify-between gap-2 sm:gap-3">
            {/* Left: Menu trigger (below lg) + Pure Typographic BrandMark */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label={dict.nav.openMenu}
                className="lg:hidden p-2 -ml-1 rounded-full text-text-secondary hover:text-text-primary hover:bg-bg-surface transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <Link href="/" className="min-w-0 focus-visible:outline-offset-4">
                <span className="2xl:hidden">
                  <BrandMark label={dict.common.brand} tagline="" />
                </span>
                <span className="hidden 2xl:inline-flex">
                  <BrandMark label={dict.common.brand} tagline={dict.common.tagline} />
                </span>
              </Link>
            </div>

            {/* Center: Calm Editorial Horizontal Navigation (Laptop lg+ / 1024px+) */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-4 xl:gap-6 2xl:gap-7 h-full"
            >
              {primaryNav.map((item) => {
                const active = item.match(pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative h-full inline-flex items-center text-[13px] tracking-[0.02em] whitespace-nowrap transition-colors ${
                      active
                        ? 'text-text-primary font-semibold'
                        : 'text-text-secondary hover:text-text-primary font-normal'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 inset-x-0 h-[2px] bg-accent-primary"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Minimal Utility Cluster + Profile Popover */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <GlobalSearch />
              <div className="hidden md:block">
                <LanguageSelector variant="compact" ariaLabel={dict.common.languageLabel} />
              </div>
              <button
                type="button"
                onClick={toggleSeniorMode}
                aria-label={dict.nav.seniorMode}
                title={dict.nav.seniorMode}
                className={`hidden sm:inline-flex items-center justify-center px-2.5 py-1.5 rounded-full border text-xs font-semibold transition-colors min-h-[36px] min-w-[36px] ${
                  seniorMode
                    ? 'bg-accent-primary text-parchment border-accent-primary'
                    : 'border-border-subtle/90 bg-transparent text-text-secondary hover:border-accent-gold hover:text-text-primary'
                }`}
              >
                A+
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'day' ? dict.nav.eveningMode : dict.nav.dayMode}
                title={theme === 'day' ? dict.nav.eveningMode : dict.nav.dayMode}
                className="hidden sm:flex p-2 rounded-full border border-border-subtle/90 bg-transparent text-text-secondary hover:border-accent-gold hover:text-text-primary transition-colors min-h-[36px] min-w-[36px] items-center justify-center"
              >
                {theme === 'day' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-accent-gold" />}
              </button>

              {/* Profile Dropdown */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  aria-label="Open account menu"
                  className="inline-flex items-center justify-center gap-1.5 p-1 sm:pr-2.5 min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 sm:h-9 rounded-full border border-border-subtle/90 bg-bg-elevated/80 hover:border-accent-gold transition-colors"
                >
                  <span className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-bg-surface border border-border-strong/60 flex items-center justify-center text-xs font-display font-semibold text-text-primary">
                    {initial}
                  </span>
                  <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-text-muted" />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-xl border border-border-subtle bg-bg-elevated shadow-panel p-2 z-50 sanctuary-enter"
                  >
                    <div className="px-3 py-2.5 border-b border-border-subtle/80">
                      <p className="text-sm font-medium text-text-primary truncate">{user.displayName}</p>
                      <p className="text-[11px] text-text-muted truncate">{user.email}</p>
                    </div>
                    <div className="py-1 space-y-0.5 text-sm">
                      <Link
                        href="/companion"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-lg text-text-secondary hover:bg-bg-surface hover:text-text-primary"
                      >
                        <Compass className="w-4 h-4 text-accent-gold" />
                        {dict.nav.companion}
                      </Link>
                      <Link
                        href="/settings"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-lg text-text-secondary hover:bg-bg-surface hover:text-text-primary"
                      >
                        <Settings className="w-4 h-4 text-accent-sandalwood" />
                        {dict.nav.settings}
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleTheme}
                        className="sm:hidden w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-lg text-text-secondary hover:bg-bg-surface hover:text-text-primary text-left"
                      >
                        {theme === 'day' ? <Moon className="w-4 h-4 text-accent-sandalwood" /> : <Sun className="w-4 h-4 text-accent-gold" />}
                        {theme === 'day' ? dict.nav.eveningMode : dict.nav.dayMode}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleSeniorMode}
                        className="sm:hidden w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-lg text-text-secondary hover:bg-bg-surface hover:text-text-primary text-left"
                      >
                        <span className="w-4 text-center text-xs font-bold text-accent-sandalwood">A+</span>
                        {dict.nav.seniorMode} {seniorMode ? '✓' : ''}
                      </button>
                    </div>
                    <div className="pt-1 border-t border-border-subtle/80">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-lg text-sm text-accent-primary hover:bg-bg-surface text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        {dict.common.signOut}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Full-Width Editorial Content Canvas (or Full-Viewport Flex Lock on /companion) */}
        <main
          className={
            isCompanionPage
              ? 'flex-1 min-h-0 w-full overflow-hidden'
              : 'flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-12 py-5 sm:py-8 lg:py-10 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-16 sanctuary-enter'
          }
        >
          {children}
        </main>

        {/* Quiet Editorial Colophon Footer */}
        {!isCompanionPage && (
        <footer className="hidden lg:block border-t border-border-subtle/80 bg-bg-surface/35 py-9">
          <div className="max-w-[1380px] mx-auto px-12 flex flex-wrap items-center justify-between gap-6 text-xs text-text-muted">
            <div className="flex items-center gap-4">
              <span className="font-display text-lg text-text-primary">{dict.common.brand}</span>
              <span aria-hidden="true" className="h-3.5 w-px bg-border-strong/70" />
              <span>{dict.common.footerNote}</span>
            </div>
            <div className="flex items-center gap-6">
              <Link href="/library" className="hover:text-text-primary transition-colors">{dict.nav.library}</Link>
              <Link href="/panchang" className="hover:text-text-primary transition-colors">{dict.nav.panchang}</Link>
              <Link href="/puja" className="hover:text-text-primary transition-colors">{dict.nav.puja}</Link>
              <Link href="/cards" className="hover:text-text-primary transition-colors">{dict.nav.cards}</Link>
              <Link href="/privacy" className="hover:text-text-primary transition-colors">{dict.nav.privacy}</Link>
              <Link href="/terms" className="hover:text-text-primary transition-colors">{dict.nav.terms}</Link>
            </div>
          </div>
        </footer>
        )}

        {/* Editorial Sanctuary Index Drawer (Mobile / Tablet) */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#120e0b]/60 backdrop-blur-[2px]"
              onClick={() => setDrawerOpen(false)}
            />
            <aside
              aria-label="Sanctuary navigation index"
              className="relative w-80 max-w-[86vw] bg-bg-page border-r border-border-subtle px-5 py-5 safe-top safe-bottom flex flex-col gap-5 z-10 overflow-y-auto shadow-panel"
            >
              <div className="flex items-center justify-between pb-4 border-b border-border-subtle">
                <BrandMark label={dict.common.brand} tagline="" />
                <button
                  type="button"
                  aria-label={dict.nav.closeMenu}
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-bg-surface text-text-secondary"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 md:hidden">
                <LanguageSelector variant="compact" className="w-full justify-between" ariaLabel={dict.common.languageLabel} />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="min-h-[44px] px-3 rounded-full border border-border-subtle bg-bg-surface/60 text-xs font-medium text-text-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    {theme === 'day' ? <Moon className="w-3.5 h-3.5 text-accent-sandalwood shrink-0" /> : <Sun className="w-3.5 h-3.5 text-accent-gold shrink-0" />}
                    {theme === 'day' ? 'Evening' : 'Day'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleSeniorMode}
                    className={`min-h-[44px] px-3 rounded-full border text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      seniorMode
                        ? 'bg-accent-primary text-parchment border-accent-primary'
                        : 'border-border-subtle bg-bg-surface/60 text-text-primary'
                    }`}
                  >
                    <span className="font-bold">A+</span>
                    Large Text
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-6 flex-1">
                {drawerGroups.map((group) => (
                  <div key={group.label} className="space-y-1.5">
                    <p className="editorial-eyebrow px-2 pb-1">{group.label}</p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.href === '/'
                          ? pathname === '/'
                          : pathname.startsWith(item.href) ||
                            (item.href === '/library' && pathname.startsWith('/reader'));
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setDrawerOpen(false)}
                          className={`flex items-center gap-3 px-2.5 py-2.5 border-l-2 text-sm min-h-[44px] transition-colors ${
                            active
                              ? 'border-accent-primary text-text-primary font-semibold bg-bg-surface/65'
                              : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-bg-surface/40'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0 text-accent-sandalwood" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-border-subtle space-y-3">
                <div className="text-xs">
                  <p className="font-medium text-text-primary truncate">{user.displayName}</p>
                  <p className="text-text-muted truncate">{user.email}</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-text-muted">
                  <Link href="/privacy" onClick={() => setDrawerOpen(false)} className="hover:text-text-primary">
                    {dict.nav.privacy}
                  </Link>
                  <Link href="/terms" onClick={() => setDrawerOpen(false)} className="hover:text-text-primary">
                    {dict.nav.terms}
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 py-2 text-sm text-accent-primary font-medium text-left"
                >
                  <LogOut className="w-4 h-4" />
                  {dict.common.signOut}
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Edge-to-Edge Native Frosted Bottom Navigation Bar (hidden on /companion for mobile keyboard space) */}
        {!isCompanionPage && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border-subtle/90 bg-bg-elevated/95 backdrop-blur-lg safe-bottom"
          >
            <div className="grid grid-cols-5 h-[58px]">
              {mobileBottom.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href) ||
                      (item.href === '/library' && pathname.startsWith('/reader'));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] tracking-[0.01em] min-h-[48px] transition-colors ${
                      active ? 'text-accent-primary font-semibold' : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 w-7 h-[2px] rounded-full bg-accent-primary"
                      />
                    )}
                    <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.2 : 1.75} />
                    <span className="truncate max-w-[62px]">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        {/* Single Global AI Spiritual Companion instance */}
        <GlobalCompanion />

        {/* Calm First-Run Sanctuary Onboarding Wizard (shown only when onboardingCompleted === false) */}
        {showOnboarding && (
          <OnboardingWizard
            initialCity={user.city || 'New Delhi'}
            initialTradition={user.panchangTradition || 'purnimanta'}
            initialIshta={user.ishtaDevata ?? null}
            onClose={() => setShowOnboarding(false)}
          />
        )}
      </div>
    </CompanionProvider>
  );
}
