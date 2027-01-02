'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { LANGUAGE_META, SUPPORTED_LANGUAGES, type AppLanguage } from '@/lib/i18n/types';
import { useLanguage } from './LanguageContext';

export default function LanguageSelector({
  variant = 'compact',
  value,
  onChange,
  ariaLabel = 'Select language',
  className = '',
  syncCloud = true,
  dark = false,
}: {
  variant?: 'compact' | 'cards';
  value?: AppLanguage;
  onChange?: (lang: AppLanguage) => void;
  ariaLabel?: string;
  className?: string;
  syncCloud?: boolean;
  dark?: boolean;
}) {
  const { language, setLanguage } = useLanguage();
  const active = value ?? language;

  const handleSelect = (next: AppLanguage) => {
    if (onChange) {
      onChange(next);
    } else {
      void setLanguage(next, { syncCloud, syncAll: true });
    }
  };

  if (variant === 'cards') {
    return (
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${className}`}
      >
        {SUPPORTED_LANGUAGES.map((code) => {
          const meta = LANGUAGE_META[code];
          const selected = active === code;
          return (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => handleSelect(code)}
              className={`text-left rounded-xl border px-3.5 py-3 min-h-[48px] transition-colors ${
                dark
                  ? selected
                    ? 'border-[#d4a853] bg-[#d4a853]/18 text-[#f5efe6] shadow-sm'
                    : 'border-white/15 bg-white/[0.04] hover:border-[#d4a853]/60 text-[#d6c8b6]'
                  : selected
                    ? 'border-accent-primary bg-accent-primary/10 text-text-primary shadow-sm'
                    : 'border-border-subtle bg-bg-page hover:border-accent-gold text-text-secondary'
              }`}
            >
              <span className={`block text-sm font-semibold leading-snug ${dark ? 'text-[#f5efe6]' : 'text-text-primary'}`}>
                {meta.displayLabel}
              </span>
              <span className={`block text-[11px] mt-0.5 leading-snug ${dark ? 'text-[#b9a894]' : 'text-text-muted'}`}>
                {meta.description}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 min-h-[40px] sm:min-h-[36px] ${
        dark
          ? 'border-slate-700 bg-slate-900 text-slate-200'
          : 'border-border-subtle bg-bg-surface/80 text-text-secondary'
      } ${className}`}
    >
      <Globe className={`w-3.5 h-3.5 shrink-0 ${dark ? 'text-amber-400' : 'text-accent-sandalwood'}`} aria-hidden="true" />
      <select
        aria-label={ariaLabel}
        data-testid="language-selector"
        value={active}
        onChange={(e) => handleSelect(e.target.value as AppLanguage)}
        className={`bg-transparent text-xs font-medium outline-none cursor-pointer pr-1 max-w-[108px] sm:max-w-none ${
          dark ? 'text-slate-100' : 'text-text-primary'
        }`}
      >
        {SUPPORTED_LANGUAGES.map((code) => (
          <option
            key={code}
            value={code}
            className={dark ? 'bg-slate-900 text-slate-100' : 'bg-bg-elevated text-text-primary'}
          >
            {LANGUAGE_META[code].displayLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
