'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';

interface SearchInputProps {
  value: string;
  onChange: (debouncedValue: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  debounceMs?: number;
  loading?: boolean;
  variant?: 'sanctuary' | 'admin';
  className?: string;
}

export default function SearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  debounceMs = 280,
  loading = false,
  variant = 'sanctuary',
  className = '',
}: SearchInputProps) {
  const { dict } = useLanguage();
  const [local, setLocal] = useState(value);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  useEffect(() => {
    if (local === value) return;
    const timer = setTimeout(() => onChange(local), debounceMs);
    return () => clearTimeout(timer);
  }, [local, value, debounceMs, onChange]);

  const isAdmin = variant === 'admin';

  return (
    <div className={`relative ${className}`}>
      {loading ? (
        <Loader2
          className={`w-4 h-4 animate-spin absolute left-0 top-1/2 -translate-y-1/2 ${
            isAdmin ? 'text-[#d4a853]' : 'text-accent-gold'
          }`}
        />
      ) : (
        <Search
          className={`w-4 h-4 absolute left-0 top-1/2 -translate-y-1/2 ${
            isAdmin ? 'text-[#877867]' : 'text-text-muted'
          }`}
        />
      )}
      <input
        type="search"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && local) {
            e.preventDefault();
            setLocal('');
            onChange('');
          }
        }}
        placeholder={placeholder ?? dict.common.search}
        aria-label={ariaLabel ?? placeholder ?? dict.common.search}
        className={
          isAdmin
            ? 'w-full pl-6 pr-7 py-2 bg-transparent border-b border-[#3a3027] focus:border-[#d4a853] text-xs text-[#f2eae0] placeholder:text-[#7f7060] focus:outline-none transition-colors'
            : 'w-full pl-7 pr-7 py-2.5 bg-transparent border-b-2 border-border-strong focus:border-accent-primary text-sm text-text-primary placeholder:text-text-muted/75 focus:outline-none transition-colors'
        }
      />
      {local && (
        <button
          type="button"
          onClick={() => {
            setLocal('');
            onChange('');
          }}
          aria-label={dict.search.clear}
          className={`absolute right-0 top-1/2 -translate-y-1/2 p-1 transition-colors ${
            isAdmin ? 'text-[#877867] hover:text-[#f2eae0]' : 'text-text-muted hover:text-text-primary'
          }`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
