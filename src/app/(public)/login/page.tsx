'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Flame, Loader2, MailCheck } from 'lucide-react';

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNext(searchParams.get('next'));
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(urlError ? OAUTH_ERRORS[urlError] || 'Sign-in could not be completed.' : null);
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
      {/* Left editorial sanctuary panel */}
      <section className="lg:col-span-6 space-y-6 order-2 lg:order-1">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-accent-gold/40 bg-bg-surface text-xs uppercase tracking-[0.18em] text-accent-sandalwood">
          <Flame className="w-3.5 h-3.5 text-accent-primary" />
          Personal Digital Sanctuary
        </div>
        <div className="space-y-3">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold leading-tight text-text-primary">
            Return quietly to your daily prayers and sacred study.
          </h1>
          <p className="font-serif text-base sm:text-lg text-text-secondary leading-relaxed max-w-xl">
            Read verified scriptures with traditional Devanagari typography, keep your Nitya routines and 108-bead
            Japamala in harmony, and consult your grounded AI Spiritual Companion on every page.
          </p>
        </div>

        <blockquote className="border-l-2 border-accent-gold/70 pl-4 py-1 space-y-1.5 max-w-lg">
          <p className="devanagari-text text-lg sm:text-xl text-text-primary">
            श्रद्धावान् लभते ज्ञानं तत्परः संयतेन्द्रियः।
          </p>
          <p className="text-xs sm:text-sm text-text-muted italic">
            One who is devoted, sincere, and self-disciplined attains true wisdom. — Bhagavad Gita 4.39
          </p>
        </blockquote>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 max-w-lg text-xs">
          <div className="rounded-xl border border-border-subtle bg-bg-elevated/80 p-3">
            <span className="block font-display text-base font-semibold text-text-primary">Verified Texts</span>
            <span className="text-text-muted">Authentic public-domain scriptures</span>
          </div>
          <div className="rounded-xl border border-border-subtle bg-bg-elevated/80 p-3">
            <span className="block font-display text-base font-semibold text-text-primary">Private Space</span>
            <span className="text-text-muted">Verified accounts only, zero ads</span>
          </div>
          <div className="rounded-xl border border-border-subtle bg-bg-elevated/80 p-3 col-span-2 sm:col-span-1">
            <span className="block font-display text-base font-semibold text-text-primary">Every Device</span>
            <span className="text-text-muted">Cloud-synced routines &amp; Japa</span>
          </div>
        </div>
      </section>

      {/* Right login card */}
      <section className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0 order-1 lg:order-2">
        <div className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">Sign in</h2>
            <p className="text-sm text-text-secondary">
              Enter your verified account to access NityaDham.
            </p>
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
            className="w-full h-11 rounded-xl border border-border-strong bg-bg-surface hover:bg-bg-page transition-colors flex items-center justify-center gap-2.5 text-sm font-medium text-text-primary"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </a>

          <div className="ornamental-divider text-xs uppercase tracking-[0.18em]">or email</div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-medium text-text-secondary">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 rounded-xl border border-border-subtle bg-bg-page text-sm text-text-primary placeholder:text-text-muted/70"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="login-password" className="block text-xs font-medium text-text-secondary">
                  Password
                </label>
                <Link
                  href="/reset-password"
                  className="text-xs text-accent-primary hover:underline underline-offset-2"
                >
                  Forgot password?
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
                  placeholder="Enter your password"
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-border-subtle bg-bg-page text-sm text-text-primary placeholder:text-text-muted/70"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-primary"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Signing in…' : 'Enter NityaDham'}
            </button>
          </form>

          <p className="text-center text-xs text-text-secondary pt-1">
            New to NityaDham?{' '}
            <Link href="/register" className="font-medium text-accent-primary hover:underline underline-offset-2">
              Create your verified account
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
