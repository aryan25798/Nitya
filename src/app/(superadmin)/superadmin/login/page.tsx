'use client';

import React, { useState } from 'react';
import { ShieldCheck, Lock } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import BrandMark from '@/components/ui/BrandMark';

export default function SuperadminLoginPage() {
  const { dict } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          ...(mfaRequired && totpCode ? { totpCode } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.mfaRequired) setMfaRequired(true);
        setError(data.error || 'Authentication failed');
        return;
      }
      window.location.assign('/superadmin');
    } catch {
      setError('Network error while authenticating');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-portal min-h-screen flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-5 right-5">
        <LanguageSelector variant="compact" dark syncCloud={false} ariaLabel={dict.common.languageLabel} />
      </div>

      <div className="w-full max-w-[440px] border border-[#2d2620] border-t-2 border-t-[#d4a853] bg-[#181411] p-8 sm:p-10 space-y-7 shadow-[0_36px_90px_-30px_rgba(0,0,0,0.85)] sanctuary-enter">
        <BrandMark label={dict.common.brand} tagline={dict.admin.controlCenter} variant="admin" />

        <div className="h-px bg-[#2d2620]" />

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
            <ShieldCheck className="w-3.5 h-3.5" /> Restricted Access
          </div>
          <h1 className="font-display text-4xl font-semibold text-[#f2eae0] tracking-tight leading-none">
            {dict.admin.loginTitle}
          </h1>
          <p className="text-xs text-[#9c8c79] leading-relaxed">{dict.admin.loginSubtitle}</p>
        </div>

        {error && (
          <div
            role="alert"
            className="border-l-2 border-[#c74732] bg-[#c74732]/12 px-4 py-2.5 text-xs text-[#f6cdc4]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <label htmlFor="admin-email" className="block text-[10px] uppercase tracking-[0.2em] font-medium text-[#b5a593]">
              {dict.admin.adminIdLabel}
            </label>
            <input
              id="admin-email"
              type="text"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin"
              className="w-full h-11 px-0 bg-transparent border-b border-[#463a30] focus:border-[#d4a853] text-sm text-[#f2eae0] placeholder:text-[#6f6050] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="admin-password" className="block text-[10px] uppercase tracking-[0.2em] font-medium text-[#b5a593]">
              {dict.admin.passwordLabel}
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full h-11 px-0 bg-transparent border-b border-[#463a30] focus:border-[#d4a853] text-sm text-[#f2eae0] placeholder:text-[#6f6050] focus:outline-none transition-colors"
            />
          </div>

          {mfaRequired && (
            <div className="space-y-1">
              <label htmlFor="admin-totp" className="block text-[10px] uppercase tracking-[0.2em] font-medium text-[#b5a593]">
                6-Digit MFA Code
              </label>
              <input
                id="admin-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                className="w-full h-11 px-0 bg-transparent border-b border-[#463a30] focus:border-[#d4a853] text-sm text-[#f2eae0] tracking-[0.3em] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-[#d4a853] hover:bg-[#e2b866] text-[#14110e] text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
          >
            <Lock className="w-4 h-4" />
            {loading ? 'Verifying…' : dict.admin.loginButton}
          </button>
        </form>

        <p className="text-[11px] text-center text-[#7c6d5d] pt-2 border-t border-[#2d2620]">
          Authorized personnel only • Role-Based Access Control enforced server-side.
        </p>
      </div>
    </div>
  );
}
