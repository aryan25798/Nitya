'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';

function VerifyEmailInner() {
  const { dict } = useLanguage();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState<string>(
    token ? 'Verifying your email address…' : 'Missing verification token. Please use the link from your email.'
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
      method: 'GET',
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && data.ok) {
          setStatus('success');
          setMessage(data.message || 'Your email has been verified. You can now sign in to NityaDham.');
        } else {
          setStatus('error');
          setMessage(data.error || 'This verification link is invalid or has expired.');
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus('error');
        setMessage('Could not verify your email right now. Please try again.');
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="max-w-md mx-auto w-full rounded-2xl border border-border-subtle bg-bg-elevated p-7 sm:p-8 shadow-sm text-center space-y-5">
      {status === 'loading' && (
        <div className="w-12 h-12 rounded-full bg-bg-surface border border-border-subtle mx-auto flex items-center justify-center text-accent-gold">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      )}
      {status === 'success' && (
        <div className="w-12 h-12 rounded-full bg-emerald-700/15 border border-emerald-700/30 mx-auto flex items-center justify-center text-emerald-700">
          <CheckCircle2 className="w-6 h-6" />
        </div>
      )}
      {status === 'error' && (
        <div className="w-12 h-12 rounded-full bg-accent-primary/15 border border-accent-primary/30 mx-auto flex items-center justify-center text-accent-primary">
          <AlertCircle className="w-6 h-6" />
        </div>
      )}

      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
          {status === 'loading'
            ? dict.auth.verifyingEmail
            : status === 'success'
              ? dict.auth.emailVerified
              : dict.auth.verificationFailed}
        </h1>
        <p className="text-sm text-text-secondary leading-relaxed">{message}</p>
      </div>

      <Link
        href="/login"
        className="w-full h-11 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment font-medium text-sm flex items-center justify-center transition-colors"
      >
        {status === 'success' ? dict.auth.continueToSignIn : dict.auth.backToSignIn}
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-text-muted gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Checking verification link…
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
