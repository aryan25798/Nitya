'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';
import LanguageSelector from '@/components/i18n/LanguageSelector';

export default function RegisterPage() {
  const { language, setLanguage, dict } = useLanguage();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    message: string;
    emailSent?: boolean;
    emailConfigured?: boolean;
    deliveryWarning?: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError(dict.auth.passwordMinError);
      return;
    }
    if (!consent) {
      setError(dict.auth.consentRequiredError);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          preferredLanguage: language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not create your account. Please check your details.');
        return;
      }
      setSuccess({
        message:
          data.message ||
          'Account created. Please check your email inbox and click the verification link before signing in.',
        emailSent: data.emailSent,
        emailConfigured: data.emailConfigured,
        deliveryWarning: data.deliveryWarning,
      });
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-md mx-auto w-full rounded-2xl border border-border-subtle bg-bg-elevated p-7 sm:p-8 shadow-sm text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-accent-gold/15 border border-accent-gold/40 mx-auto flex items-center justify-center text-accent-primary">
          <MailCheck className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
            {dict.auth.verifyTitle}
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed">{success.message}</p>
        </div>

        {(success.emailConfigured === false || (success.emailConfigured && success.emailSent === false)) && (
          <div className="rounded-xl border border-amber-700/30 bg-amber-500/10 p-3.5 text-xs text-text-secondary text-left flex gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {success.deliveryWarning
                ? success.deliveryWarning
                : 'Outgoing email delivery is not configured yet on this server. Your account remains inactive until verified.'}
            </span>
          </div>
        )}

        {success.emailSent && (
          <div className="rounded-xl border border-emerald-700/25 bg-emerald-700/10 p-3 text-xs text-emerald-900 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {email.trim()}
          </div>
        )}

        <div className="pt-2 flex flex-col gap-2.5">
          <Link
            href="/login"
            className="w-full h-11 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm flex items-center justify-center transition-colors"
          >
            {dict.auth.returnToSignIn}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto w-full rounded-2xl border border-border-subtle bg-bg-elevated p-6 sm:p-8 shadow-sm space-y-6">
      <div className="space-y-1.5">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">{dict.auth.registerEyebrow}</p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
          {dict.auth.registerTitle}
        </h1>
        <p className="text-sm text-text-secondary">
          {dict.auth.registerSubtitle}
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-text-secondary">{dict.auth.chooseLanguage}</p>
        <LanguageSelector
          variant="cards"
          value={language}
          onChange={(lang) => void setLanguage(lang, { syncCloud: false, syncAll: true })}
          ariaLabel={dict.auth.chooseLanguage}
        />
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

      <a
        href="/api/auth/google?next=/"
        className="w-full h-11 rounded-xl border border-border-strong bg-bg-surface hover:bg-bg-page transition-colors flex items-center justify-center gap-2.5 text-sm font-medium text-text-primary"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        {dict.auth.continueWithGoogle}
      </a>

      <div className="ornamental-divider text-xs uppercase tracking-[0.18em]">{dict.auth.orEmail}</div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reg-name" className="block text-xs font-medium text-text-secondary">
            {dict.auth.fullNameLabel}
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={dict.auth.fullNamePlaceholder}
            className="w-full h-11 px-3.5 rounded-xl border border-border-subtle bg-bg-page text-sm text-text-primary placeholder:text-text-muted/70"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="block text-xs font-medium text-text-secondary">
            {dict.auth.emailLabel}
          </label>
          <input
            id="reg-email"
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
          <label htmlFor="reg-password" className="block text-xs font-medium text-text-secondary">
            {dict.auth.newPasswordLabel}
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={dict.auth.newPasswordPlaceholder}
              className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-border-subtle bg-bg-page text-sm text-text-primary placeholder:text-text-muted/70"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? dict.auth.hidePassword : dict.auth.showPassword}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-primary"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 rounded border-border-strong accent-accent-primary"
          />
          <span>
            {dict.auth.consentPrefix}{' '}
            <Link href="/terms" className="text-accent-primary underline underline-offset-2">
              {dict.nav.terms}
            </Link>{' '}
            {dict.auth.consentAnd}{' '}
            <Link href="/privacy" className="text-accent-primary underline underline-offset-2">
              {dict.nav.privacy}
            </Link>
            .
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {loading ? dict.auth.creatingAccount : dict.auth.createVerifiedBtn}
        </button>
      </form>

      <p className="text-center text-xs text-text-secondary">
        {dict.auth.alreadyHaveAccount}{' '}
        <Link href="/login" className="font-medium text-accent-primary hover:underline underline-offset-2">
          {dict.auth.signIn}
        </Link>
      </p>
    </div>
  );
}
