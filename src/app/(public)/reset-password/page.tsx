'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';

function ResetPasswordInner() {
  const { dict } = useLanguage();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not process your request. Please try again.');
        return;
      }
      setSuccess(
        data.message ||
          'If an account exists for that email address, a password reset link has been sent.'
      );
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'This reset link is invalid or has expired.');
        return;
      }
      setSuccess(
        data.message ||
          'Your password has been updated and all previous sessions were signed out. You can sign in now.'
      );
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto w-full rounded-2xl border border-border-subtle bg-bg-elevated p-6 sm:p-8 shadow-sm space-y-6">
      <div className="space-y-1.5">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">{dict.auth.recoveryEyebrow}</p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
          {token ? dict.auth.chooseNewPasswordTitle : dict.auth.resetPasswordTitle}
        </h1>
        <p className="text-sm text-text-secondary">
          {token ? dict.auth.resetTokenDesc : dict.auth.resetRequestDesc}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-accent-primary/30 bg-accent-primary/10 p-3.5 text-sm text-text-primary flex gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-700/25 bg-emerald-700/10 p-3.5 text-sm text-emerald-900 flex gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {!success && !token && (
        <form onSubmit={handleRequestReset} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="block text-xs font-medium text-text-secondary">
              {dict.auth.emailLabel}
            </label>
            <input
              id="reset-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 rounded-xl border border-border-subtle bg-bg-page text-sm text-text-primary"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? dict.auth.sending : dict.auth.sendResetLink}
          </button>
        </form>
      )}

      {!success && token && (
        <form onSubmit={handleSetNewPassword} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-password" className="block text-xs font-medium text-text-secondary">
              New password (minimum 8 characters)
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-border-subtle bg-bg-page text-sm text-text-primary"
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

          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="block text-xs font-medium text-text-secondary">
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-border-subtle bg-bg-page text-sm text-text-primary"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      )}

      <p className="text-center text-xs text-text-secondary">
        <Link href="/login" className="font-medium text-accent-primary hover:underline underline-offset-2">
          {dict.auth.backToSignIn}
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-text-muted gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading password recovery…
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
