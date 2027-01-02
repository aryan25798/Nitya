'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';
import { GoogleBrandMark } from '@/components/ui/BrandLogos';

const OAUTH_ERRORS: Record<string, string> = {
  google_not_configured:
    'Google Sign-In is not configured on this server yet. Please sign in with your verified email and password.',
  google_denied: 'Google sign-in was cancelled. Please try again whenever you are ready.',
  invalid_state: 'Your sign-in session expired for security. Please try Google Sign-In again.',
  google_exchange_failed: 'Could not verify your Google account right now. Please try again.',
  google_unverified_email: 'Your Google account email must be verified before signing in.',
  account_suspended: 'This account has been suspended. Please contact support.',
};

function sanitizeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/superadmin')) return '/';
  return raw;
}

function LoginForm() {
  const { dict } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNext(searchParams.get('next'));
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError ? OAUTH_ERRORS[urlError] || 'Sign-in could not be completed.' : null
  );
  const [emailUnverified, setEmailUnverified] = useState(false);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailUnverified(false);
    setResendState('idle');
    setResendMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.emailUnverified) {
          setEmailUnverified(true);
        }
        setError(data.error || 'Invalid email or password.');
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('Unable to reach the server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setResendState('error');
      setResendMsg('Enter your email address above first.');
      return;
    }
    setResendState('sending');
    setResendMsg(null);
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResendState('error');
        setResendMsg(data.error || 'Could not send verification email right now.');
        return;
      }
      setResendState('sent');
      setResendMsg(data.message || 'If the account is unverified, a new verification link has been sent.');
    } catch {
      setResendState('error');
      setResendMsg('Network error. Please try again.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 w-full sm:rounded-2xl overflow-hidden sm:border border-border-subtle sm:shadow-[0_28px_80px_-34px_rgba(24,19,16,0.35)]">
      {/* Left Sculptural Temple Stone Sanctuary Panel */}
      <section className="lg:col-span-7 sanctuary-slab p-6 sm:p-12 lg:p-14 flex flex-col justify-between gap-8 sm:gap-10 order-2 lg:order-1">
        <div className="space-y-6">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
            <span aria-hidden="true" className="w-6 h-px bg-[#d4a853]/70" />
            <span>{dict.auth.heroBadge}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.08] tracking-[-0.01em] text-[#f5efe6] max-w-xl">
            {dict.auth.heroTitle}
          </h1>
          <p className="font-serif text-base sm:text-lg text-[#c7b8a5] leading-relaxed max-w-xl">
            {dict.auth.heroSubtitle}
          </p>
        </div>

        <div className="space-y-8">
          <blockquote className="border-l border-[#d4a853]/60 pl-5 py-1 space-y-2 max-w-lg">
            <p className="devanagari-text text-xl sm:text-2xl text-[#f5efe6]">
              {dict.auth.gitaQuote}
            </p>
            <p className="text-xs sm:text-sm text-[#b9a894] italic font-serif">
              {dict.auth.gitaTranslation}
            </p>
          </blockquote>

          {/* Quiet Horizontal Trust Ledger (zero boxed 3-card row) */}
          <div className="pt-6 border-t border-white/12 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
            <div className="space-y-1">
              <span className="block font-display text-base font-semibold text-[#f5efe6]">
                {dict.auth.pillarVerifiedTitle}
              </span>
              <span className="text-[#a89885] leading-relaxed">{dict.auth.pillarVerifiedDesc}</span>
            </div>
            <div className="space-y-1">
              <span className="block font-display text-base font-semibold text-[#f5efe6]">
                {dict.auth.pillarPrivateTitle}
              </span>
              <span className="text-[#a89885] leading-relaxed">{dict.auth.pillarPrivateDesc}</span>
            </div>
            <div className="space-y-1">
              <span className="block font-display text-base font-semibold text-[#f5efe6]">
                {dict.auth.pillarSyncTitle}
              </span>
              <span className="text-[#a89885] leading-relaxed">{dict.auth.pillarSyncDesc}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Right Warm Ivory Editorial Sign-In Surface */}
      <section className="lg:col-span-5 bg-bg-elevated px-5 py-8 sm:p-10 lg:p-12 flex flex-col justify-center order-1 lg:order-2">
        <div className="w-full max-w-sm mx-auto space-y-6">
          <div className="space-y-1.5">
            <p className="editorial-eyebrow">{dict.common.tagline}</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary">
              {dict.auth.signIn}
            </h2>
            <p className="text-sm text-text-secondary">{dict.auth.loginSubtitle}</p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-accent-primary/30 bg-accent-primary/10 p-3.5 text-sm text-text-primary flex gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
              <div className="space-y-2 min-w-0">
                <p>{error}</p>
                {emailUnverified && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resendState === 'sending'}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-primary underline underline-offset-2 disabled:opacity-60"
                    >
                      <MailCheck className="w-3.5 h-3.5" />
                      {resendState === 'sending' ? 'Sending link…' : 'Resend verification email'}
                    </button>
                    {resendMsg && (
                      <p className={`text-xs ${resendState === 'sent' ? 'text-emerald-800' : 'text-accent-primary'}`}>
                        {resendMsg}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {resendState === 'sent' && !error && resendMsg && (
            <div className="rounded-xl border border-emerald-700/25 bg-emerald-700/10 p-3 text-xs text-emerald-900 flex gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{resendMsg}</span>
            </div>
          )}

          <a
            href={`/api/auth/google?next=${encodeURIComponent(nextPath)}`}
            className="w-full h-11 rounded-full border border-border-strong bg-white hover:bg-[#f8f6f2] transition-colors flex items-center justify-center gap-2.5 text-sm font-medium text-[#211b17]"
          >
            <GoogleBrandMark className="w-4 h-4 shrink-0" />
            {dict.auth.continueWithGoogle}
          </a>

          <div className="ornamental-divider text-[10px] uppercase tracking-[0.22em]">{dict.auth.orEmail}</div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label htmlFor="login-email" className="block text-[11px] uppercase tracking-[0.16em] font-medium text-text-muted">
                {dict.auth.emailLabel}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-12 sm:h-11 px-0 bg-transparent border-b border-border-strong focus:border-accent-primary focus:outline-none text-base sm:text-sm text-text-primary placeholder:text-text-muted/65 transition-colors"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="login-password" className="block text-[11px] uppercase tracking-[0.16em] font-medium text-text-muted">
                  {dict.auth.passwordLabel}
                </label>
                <Link
                  href="/reset-password"
                  className="text-xs text-accent-primary hover:underline underline-offset-2"
                >
                  {dict.auth.forgotPassword}
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={dict.auth.passwordPlaceholder}
                  className="w-full h-11 pl-0 pr-10 bg-transparent border-b border-border-strong focus:border-accent-primary focus:outline-none text-sm text-text-primary placeholder:text-text-muted/65 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? dict.auth.hidePassword : dict.auth.showPassword}
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-primary"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? dict.auth.signingIn : dict.auth.enterApp}
            </button>
          </form>

          <p className="text-center text-xs text-text-secondary pt-2">
            {dict.auth.newHere}{' '}
            <Link href="/register" className="font-medium text-accent-primary hover:underline underline-offset-2">
              {dict.auth.createVerifiedLink}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-text-muted gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading sanctuary sign-in…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
