'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronRight, Sparkles, X } from 'lucide-react';
import { CITY_PRESETS } from '@/lib/panchang/cities';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import { useLanguage } from '@/components/i18n/LanguageContext';

const ISHTA_OPTIONS = [
  'Hanuman',
  'Shiva',
  'Krishna',
  'Rama',
  'Durga',
  'Lakshmi',
  'Ganesha',
  'Surya',
  'Universal',
];

const STARTER_ROUTINES = [
  {
    id: 'pratah',
    label: 'Pratah (Morning)',
    desc: 'Gayatri Mantra & Hanuman Chalisa at 07:00',
    name: 'Morning Pratah Sadhana',
    scheduledTime: '07:00',
    steps: [
      { title: 'Gayatri Mantra', stepType: 'mantra', scriptureSlug: 'gayatri-mantra', durationMinutes: 3, position: 0 },
      { title: 'Hanuman Chalisa', stepType: 'scripture', scriptureSlug: 'hanuman-chalisa', durationMinutes: 8, position: 1 },
    ],
  },
  {
    id: 'sandhya',
    label: 'Sandhya (Evening)',
    desc: 'Om Jai Jagdish Hare & Lingashtakam at 19:00',
    name: 'Evening Sandhya Aarti',
    scheduledTime: '19:00',
    steps: [
      { title: 'Lingashtakam', stepType: 'stotram', scriptureSlug: 'lingashtakam', durationMinutes: 4, position: 0 },
      { title: 'Om Jai Jagdish Hare', stepType: 'aarti', scriptureSlug: 'om-jai-jagdish-hare', durationMinutes: 5, position: 1 },
    ],
  },
  {
    id: 'skip',
    label: 'I will set up later',
    desc: 'Keep your Nitya clear and explore freely',
    name: '',
    scheduledTime: '',
    steps: [],
  },
];

export default function OnboardingWizard({
  initialCity = 'New Delhi',
  initialTradition = 'purnimanta',
  initialIshta = null,
  onClose,
}: {
  initialCity?: string;
  initialTradition?: 'purnimanta' | 'amanta';
  initialIshta?: string | null;
  onClose: () => void;
}) {
  const { language, dict } = useLanguage();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [ishta, setIshta] = useState<string | null>(initialIshta);
  const [city, setCity] = useState(initialCity);
  const [tradition, setTradition] = useState<'purnimanta' | 'amanta'>(initialTradition);
  const [starter, setStarter] = useState('pratah');
  const [saving, setSaving] = useState(false);

  const finish = async (skip = false) => {
    setSaving(true);
    try {
      await fetch('/api/user/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferredLanguage: language,
          city: skip ? undefined : city,
          ishtaDevata: skip ? undefined : ishta,
          panchangTradition: skip ? undefined : tradition,
          onboardingCompleted: true,
        }),
      });
      if (!skip) {
        try {
          localStorage.setItem('nd_city', city);
          localStorage.setItem('nd_panchang_tradition', tradition);
        } catch {
          // ignore
        }
        const chosen = STARTER_ROUTINES.find((r) => r.id === starter);
        if (chosen && chosen.steps.length > 0) {
          await fetch('/api/nitya/routines', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: chosen.name,
              scheduleType: chosen.id === 'pratah' ? 'morning' : 'evening',
              scheduledTime: chosen.scheduledTime,
              steps: chosen.steps,
            }),
          }).catch(() => undefined);
        }
      }
      onClose();
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Personalize your sanctuary"
    >
      <div className="w-full sm:max-w-lg bg-bg-elevated border border-border-strong rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] safe-bottom">
        <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
          <div className="space-y-0.5">
            <p className="editorial-eyebrow flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-accent-gold" /> Step {step} of 3
            </p>
            <h2 className="font-display text-2xl font-semibold text-text-primary">
              Personalize Your Sanctuary
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void finish(true)}
            aria-label="Skip onboarding"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-text-muted hover:bg-bg-surface hover:text-text-primary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {step === 1 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="editorial-eyebrow">{dict.settings.uiLanguageLabel}</p>
                <LanguageSelector variant="cards" ariaLabel={dict.settings.uiLanguageLabel} />
              </div>
              <div className="space-y-2">
                <p className="editorial-eyebrow">Ishta Devata (Optional)</p>
                <div className="flex flex-wrap gap-2">
                  {ISHTA_OPTIONS.map((name) => {
                    const active = ishta === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setIshta(active ? null : name)}
                        className={`px-3.5 min-h-[40px] rounded-full border text-xs font-medium transition-colors ${
                          active
                            ? 'border-accent-primary bg-accent-primary text-parchment'
                            : 'border-border-subtle bg-bg-page text-text-secondary hover:border-accent-gold'
                        }`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <label className="block space-y-1.5">
                <span className="editorial-eyebrow block">Panchang City</span>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[44px] py-2 bg-transparent border-b border-border-strong text-base sm:text-sm text-text-primary focus:outline-none"
                >
                  {CITY_PRESETS.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.country})
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-2">
                <p className="editorial-eyebrow">Lunar Month Tradition</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {([
                    { id: 'purnimanta', label: 'Purnimanta', desc: 'North India (ends on Purnima)' },
                    { id: 'amanta', label: 'Amanta', desc: 'South & West (ends on Amavasya)' },
                  ] as const).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTradition(t.id)}
                      className={`text-left p-3.5 rounded-xl border min-h-[64px] transition-colors ${
                        tradition === t.id
                          ? 'border-accent-primary bg-accent-primary/10 text-text-primary'
                          : 'border-border-subtle bg-bg-page text-text-secondary hover:border-accent-gold'
                      }`}
                    >
                      <span className="block text-sm font-semibold">{t.label}</span>
                      <span className="block text-[11px] text-text-muted mt-0.5">{t.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <p className="editorial-eyebrow">Choose a Starter Daily Routine</p>
              {STARTER_ROUTINES.map((r) => {
                const active = starter === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setStarter(r.id)}
                    className={`w-full text-left p-4 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                      active
                        ? 'border-accent-primary bg-accent-primary/10'
                        : 'border-border-subtle bg-bg-page hover:border-accent-gold'
                    }`}
                  >
                    <div>
                      <span className="block text-sm font-semibold text-text-primary">{r.label}</span>
                      <span className="block text-xs text-text-muted mt-0.5">{r.desc}</span>
                    </div>
                    {active && <Check className="w-4 h-4 text-accent-primary shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-border-subtle flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => (step === 1 ? void finish(true) : setStep((step - 1) as 1 | 2))}
            className="text-xs font-medium text-text-muted hover:text-text-primary min-h-[40px] px-2"
          >
            {step === 1 ? 'Skip for now' : 'Back'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => (step < 3 ? setStep((step + 1) as 2 | 3) : void finish(false))}
            className="px-5 min-h-[44px] rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {step < 3 ? (
              <>
                Next <ChevronRight className="w-3.5 h-3.5" />
              </>
            ) : saving ? (
              'Saving…'
            ) : (
              'Enter Sanctuary'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
