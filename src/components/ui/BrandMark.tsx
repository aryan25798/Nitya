'use client';

import React from 'react';
import { BRAND_CONFIG } from '@/config/brand';

export default function BrandMark({
  label,
  tagline,
  variant = 'sanctuary',
  compact = false,
  className = '',
}: {
  label?: string;
  tagline?: string;
  variant?: 'sanctuary' | 'admin';
  compact?: boolean;
  className?: string;
}) {
  const displayTitle = label || BRAND_CONFIG.name;
  const displayTagline = tagline ?? BRAND_CONFIG.tagline;

  if (BRAND_CONFIG.customLogoUrl) {
    return (
      <img
        src={BRAND_CONFIG.customLogoUrl}
        alt={BRAND_CONFIG.name}
        className={`h-8 w-auto object-contain ${className}`}
      />
    );
  }

  const titleClasses = variant === 'admin' ? 'text-[#f2eae0]' : 'text-text-primary';
  const taglineClasses = variant === 'admin' ? 'text-[#a69684]' : 'text-text-muted';
  const ruleClasses = variant === 'admin' ? 'bg-[#d4a853]/55' : 'bg-accent-gold/60';
  const monogramText = variant === 'admin' ? 'text-[#d4a853]' : 'text-text-primary';

  if (compact) {
    return (
      <span
        aria-label={displayTitle}
        className={`inline-flex flex-col items-center justify-center leading-none shrink-0 ${className}`}
      >
        <span className={`font-display text-2xl font-semibold tracking-tight ${monogramText}`}>
          {displayTitle.charAt(0)}
        </span>
        <span aria-hidden="true" className={`w-4 h-[1.5px] mt-0.5 ${ruleClasses}`} />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-3 min-w-0 ${className}`}>
      <span
        className={`font-display text-[1.45rem] sm:text-[1.55rem] font-semibold tracking-[-0.015em] leading-none whitespace-nowrap ${titleClasses}`}
      >
        {displayTitle}
      </span>
      {displayTagline && (
        <>
          <span aria-hidden="true" className={`h-4 w-px shrink-0 ${ruleClasses}`} />
          <span
            className={`text-[10px] uppercase tracking-[0.22em] font-medium whitespace-nowrap truncate ${taglineClasses}`}
          >
            {displayTagline}
          </span>
        </>
      )}
    </span>
  );
}
