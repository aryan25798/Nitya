'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import { GoogleBrandMark } from '@/components/ui/BrandLogos';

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
      <div className="max-w-md mx-auto w-full rounded-2xl border border-border-subtle bg-bg-elevated p-8 sm:p-10 text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-accent-gold/15 border border-accent-gold/40 mx-auto flex items-center justify-center text-accent-primary">
          <MailCheck className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-semibold text-text-primary">{dict.auth.verifyTitle}</h1>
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

        <Link
          href="/login"
          className="w-full h-11 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm flex items-center justify-center transition-colors"
        >
          {dict.auth.returnToSignIn}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 w-full sm:rounded-2xl overflow-hidden sm:border border-border-subtle sm:shadow-[0_28px_80px_-34px_rgba(24,19,16,0.35)]">
      <section className="lg:col-span-5 sanctuary-slab p-6 sm:p-12 flex flex-col justify-between gap-8 order-2 lg:order-1">
        <div className="space-y-5">
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
            {dict.auth.registerEyebrow}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#f5efe6] leading-tight">
            Begin a quiet daily practice with verified sacred texts.
          </h2>
          <p className="font-serif text-sm sm:text-base text-[#c4b5a2] leading-relaxed">
            Your routines, 108-bead Japamala, saved verses, and multilingual preferences synchronize privately across devices.
          </p>
        </div>

        <div className="space-y-3 pt-6 border-t border-white/12">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d4a853] font-medium">
            {dict.auth.chooseLanguage}
          </p>
          <LanguageSelector
            variant="cards"
            dark
            value={language}
            onChange={(lang) => void setLanguage(lang, { syncCloud: false, syncAll: true })}
            ariaLabel={dict.auth.chooseLanguage}
          />
        </div>
      </section>

      <section className="lg:col-span-7 bg-bg-elevated px-5 py-8 sm:p-10 lg:p-12 flex flex-col justify-center order-1 lg:order-2">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary">
              {dict.auth.registerTitle}
            </h1>
            <p className="text-sm text-text-secondary">{dict.auth.registerSubtitle}</p>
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
            className="w-full h-11 rounded-full border border-border-strong bg-white hover:bg-[#f8f6f2] transition-colors flex items-center justify-center gap-2.5 text-sm font-medium text-[#211b17]"
          >
            <GoogleBrandMark className="w-4 h-4 shrink-0" />
            {dict.auth.continueWithGoogle}
          </a>

          <div className="ornamental-divider text-[10px] uppercase tracking-[0.22em]">{dict.auth.orEmail}</div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="reg-name" className="block text-[11px] uppercase tracking-[0.16em] font-medium text-text-muted">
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
                className="w-full h-11 px-0 bg-transparent border-b border-border-strong focus:border-accent-primary focus:outline-none text-sm text-text-primary placeholder:text-text-muted/65"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-email" className="block text-[11px] uppercase tracking-[0.16em] font-medium text-text-muted">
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
                className="w-full h-11 px-0 bg-transparent border-b border-border-strong focus:border-accent-primary focus:outline-none text-sm text-text-primary placeholder:text-text-muted/65"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-password" className="block text-[11px] uppercase tracking-[0.16em] font-medium text-text-muted">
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
                  className="w-full h-11 pl-0 pr-10 bg-transparent border-b border-border-strong focus:border-accent-primary focus:outline-none text-sm text-text-primary placeholder:text-text-muted/65"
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

            <label className="flex items-start gap-2.5 text-xs text-text-secondary cursor-pointer pt-1">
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
              className="w-full h-11 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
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
      </section>
    </div>
  );
}
