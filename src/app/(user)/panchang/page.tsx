'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronDown, LocateFixed, MapPin, Sun, Sunrise, Sunset } from 'lucide-react';
import { CITY_PRESETS } from '@/lib/panchang/cities';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';

interface PanchangData {
  date: string;
  city: string;
  timezone: string;
  tithi: string;
  paksha: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  sunrise: string;
  sunset: string;
  rahuKaal: string;
  gulikaKaal?: string;
  yamaganda?: string;
  brahmaMuhurta?: string;
  abhijitMuhurat: string;
  amantaMonth?: string;
  purnimantaMonth?: string;
  weekday: string;
  specialObservances: string[];
  sourceInfo: string;
  lastUpdated: string;
  isAdminOverride: boolean;
}

function buildWeekDays(centerIso: string): Array<{ iso: string; dayNum: string; dayShort: string; monthShort: string }> {
  const base = new Date(`${centerIso}T00:00:00`);
  if (Number.isNaN(base.getTime())) return [];
  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(base);
    d.setDate(base.getDate() + (idx - 3));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return {
      iso: `${y}-${m}-${day}`,
      dayNum: day,
      dayShort: d.toLocaleString('en-US', { weekday: 'short' }).toUpperCase(),
      monthShort: d.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
    };
  });
}

export default function PanchangPage() {
  const { dict } = useLanguage();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [city, setCity] = useState('New Delhi');
  const [tradition, setTradition] = useState<'purnimanta' | 'amanta'>('purnimanta');
  const [data, setData] = useState<PanchangData | null>(null);
  const [festivals, setFestivals] = useState<Array<{ slug: string; name: string; description: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const weekDays = useMemo(() => buildWeekDays(date), [date]);

  useCompanionPageContext({
    page: 'panchang',
    panchangDate: date,
    panchangCity: city,
    tithi: data?.tithi,
    nakshatra: data?.nakshatra,
  });

  useEffect(() => {
    try {
      const savedCity = localStorage.getItem('nd_city');
      const savedTrad = localStorage.getItem('nd_panchang_tradition');
      if (savedCity && CITY_PRESETS.some((c) => c.name === savedCity)) setCity(savedCity);
      if (savedTrad === 'amanta' || savedTrad === 'purnimanta') setTradition(savedTrad);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('nd_city', city);
      localStorage.setItem('nd_panchang_tradition', tradition);
    } catch {
      // ignore
    }
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/panchang?date=${encodeURIComponent(date)}&city=${encodeURIComponent(city)}`
        );
        const json = await res.json();
        setData(json.panchang);
        setFestivals(json.festivals ?? []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [date, city, tradition]);

  const detectNearestCity = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMsg('Geolocation is unavailable on this browser.');
      return;
    }
    setGeoMsg('Detecting location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        let best = CITY_PRESETS[0]!;
        let bestDist = Infinity;
        for (const c of CITY_PRESETS) {
          const d = Math.hypot(c.latitude - latitude, c.longitude - longitude);
          if (d < bestDist) {
            bestDist = d;
            best = c;
          }
        }
        setCity(best.name);
        setGeoMsg(`Selected nearest city: ${best.name}`);
        setTimeout(() => setGeoMsg(null), 3500);
      },
      () => {
        setGeoMsg('Location permission declined. Please select a city manually.');
        setTimeout(() => setGeoMsg(null), 3500);
      }
    );
  };

  const monthLabel = tradition === 'amanta' ? data?.amantaMonth : data?.purnimantaMonth;

  return (
    <div className="space-y-9 pb-16">
      {/* Almanac Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-border-subtle pb-6">
        <div className="space-y-2">
          <p className="editorial-eyebrow">{dict.panchang.eyebrow}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
            {dict.panchang.title}
          </h1>
          <p className="text-sm sm:text-base text-text-secondary font-serif">
            {dict.panchang.subtitle}
          </p>
        </div>

        {/* Clean Horizontal Controls */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 border-b border-border-strong pb-1.5">
            <MapPin className="w-3.5 h-3.5 text-accent-primary" />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Select city"
              className="bg-transparent text-sm text-text-primary focus:outline-none"
            >
              {CITY_PRESETS.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.country})
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={detectNearestCity}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-subtle hover:border-accent-gold transition-colors"
          >
            <LocateFixed className="w-3.5 h-3.5 text-accent-primary" /> Detect
          </button>
          <label className="inline-flex items-center gap-1.5 border-b border-border-strong pb-1.5">
            <Calendar className="w-3.5 h-3.5 text-accent-gold" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Select date"
              className="bg-transparent text-sm text-text-primary focus:outline-none"
            />
          </label>
          <div className="inline-flex rounded-full border border-border-subtle overflow-hidden">
            {(['purnimanta', 'amanta'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTradition(t)}
                className={`px-3 py-1.5 capitalize transition-colors ${
                  tradition === t
                    ? 'bg-accent-primary text-parchment font-medium'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive 7-Day Lunar Week Strip (Scroll-snappable on mobile, 7-col grid on sm+) */}
      {weekDays.length > 0 && (
        <nav
          aria-label="Select day of week"
          className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory sm:grid sm:grid-cols-7 border-b border-border-subtle divide-x divide-border-subtle/50 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {weekDays.map((d) => {
            const active = d.iso === date;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setDate(d.iso)}
                className={`relative snap-center shrink-0 min-w-[56px] sm:min-w-0 min-h-[60px] py-3 px-2 sm:px-1 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-text-primary bg-bg-surface/65'
                    : 'text-text-muted hover:text-text-primary hover:bg-bg-surface/30'
                }`}
              >
                <span className="text-[10px] tracking-[0.14em] font-mono">{d.dayShort}</span>
                <span className="font-display text-xl sm:text-2xl font-semibold tabular-nums leading-tight">
                  {d.dayNum}
                </span>
                <span className="hidden sm:block text-[9px] tracking-[0.16em] text-accent-gold font-mono">
                  {d.monthShort}
                </span>
                {active && (
                  <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] bg-accent-primary" />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {geoMsg && (
        <p role="status" className="text-xs text-accent-sandalwood">
          {geoMsg}
        </p>
      )}

      {loading || !data ? (
        <div className="h-72 rounded-2xl bg-bg-surface animate-pulse" />
      ) : (
        <div className="space-y-10">
          {/* Sculptural Solar & Lunar Broadsheet Header Slab */}
          <section className="sanctuary-slab rounded-2xl p-7 sm:p-10 space-y-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/12 pb-6">
              <div className="space-y-1.5">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#d4a853]">
                  {data.weekday} • {data.city} ({data.timezone})
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#f5efe6]">
                  {data.tithi}
                </h2>
                <p className="text-sm text-[#c4b49f]">
                  {data.paksha}
                  {monthLabel ? ` • ${monthLabel} (${tradition === 'amanta' ? 'Amanta' : 'Purnimanta'})` : ''}
                </p>
              </div>
              {data.specialObservances.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {data.specialObservances.map((obs) => (
                    <span
                      key={obs}
                      className="px-3 py-1 rounded-full border border-[#d4a853]/45 text-[#e8c67e] text-xs font-medium"
                    >
                      {obs}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Solar Horizon Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 items-center">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <Sunrise className="w-5 h-5 sm:w-6 sm:h-6 text-[#e09142] shrink-0" />
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-[#9e8e7c]">
                    Sunrise
                  </span>
                  <span className="font-display text-xl sm:text-3xl font-semibold text-[#f5efe6] tabular-nums">
                    {data.sunrise}
                  </span>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#e09142]" />
                <span className="flex-1 h-px bg-gradient-to-r from-[#e09142]/70 via-[#d4a853]/40 to-[#c74732]/70" />
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#b4a490]">
                  {data.nakshatra}
                </span>
                <span className="flex-1 h-px bg-gradient-to-r from-[#c74732]/70 via-[#d4a853]/40 to-[#e09142]/70" />
                <span className="w-2 h-2 rounded-full bg-[#e06d3d]" />
              </div>
              <div className="flex items-center gap-2.5 sm:gap-3 justify-end">
                <Sunset className="w-5 h-5 sm:w-6 sm:h-6 text-[#e06d3d] shrink-0" />
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-[#9e8e7c]">
                    Sunset
                  </span>
                  <span className="font-display text-xl sm:text-3xl font-semibold text-[#f5efe6] tabular-nums">
                    {data.sunset}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 2-Column Almanac Broadsheet Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14">
            <section className="space-y-4">
              <h2 className="editorial-eyebrow pb-2 border-b border-border-subtle">
                Pancha-Anga Elements
              </h2>
              <dl className="divide-y divide-border-subtle">
                {[
                  { label: 'Tithi', value: data.tithi, sub: data.paksha },
                  { label: 'Nakshatra', value: data.nakshatra, sub: 'Lunar Mansion' },
                  { label: 'Yoga', value: data.yoga, sub: 'Luni-Solar Combination' },
                  { label: 'Karana', value: data.karana, sub: 'Half-Tithi' },
                ].map((row) => (
                  <div key={row.label} className="py-4 flex items-baseline justify-between gap-4">
                    <div>
                      <dt className="text-sm font-medium text-text-primary">{row.label}</dt>
                      <p className="text-xs text-text-muted">{row.sub}</p>
                    </div>
                    <dd className="font-display text-2xl font-semibold text-text-primary text-right">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="space-y-4">
              <h2 className="editorial-eyebrow pb-2 border-b border-border-subtle">
                Auspicious &amp; Cautionary Timings
              </h2>
              <dl className="divide-y divide-border-subtle">
                {[
                  { label: 'Brahma Muhurta', value: data.brahmaMuhurta || '—', sub: 'Dawn meditation window', good: true },
                  { label: 'Abhijit Muhurat', value: data.abhijitMuhurat, sub: 'Auspicious midday period', good: true },
                  { label: 'Rahu Kaal', value: data.rahuKaal, sub: 'Avoid new beginnings', good: false },
                  { label: 'Gulika Kaal', value: data.gulikaKaal || '—', sub: 'Daily planetary period', good: false },
                  { label: 'Yamaganda', value: data.yamaganda || '—', sub: 'Avoid major launches', good: false },
                ].map((row) => (
                  <div key={row.label} className="py-4 flex items-baseline justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          row.good ? 'bg-emerald-600' : 'bg-accent-primary'
                        }`}
                      />
                      <div>
                        <dt className="text-sm font-medium text-text-primary">{row.label}</dt>
                        <p className="text-xs text-text-muted">{row.sub}</p>
                      </div>
                    </div>
                    <dd className="font-mono text-sm font-medium text-text-primary tabular-nums text-right">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          {festivals.length > 0 && (
            <section className="border-t border-accent-gold/45 pt-6 space-y-3">
              <h2 className="font-display text-2xl font-semibold flex items-center gap-2 text-text-primary">
                <Sun className="w-4 h-4 text-accent-gold" /> Observances on {data.date}
              </h2>
              <div className="space-y-2">
                {festivals.map((f) => (
                  <p key={f.slug} className="text-sm text-text-secondary font-serif">
                    <strong className="text-text-primary font-display text-lg mr-2">{f.name}</strong>
                    {f.description}
                  </p>
                ))}
              </div>
            </section>
          )}

          {/* Expandable Calculation Provenance */}
          <details className="border-t border-border-subtle pt-4 group text-xs text-text-muted">
            <summary className="list-none flex items-center justify-between cursor-pointer py-1 hover:text-text-primary transition-colors">
              <span className="uppercase tracking-[0.2em] font-medium">
                Calculation Source &amp; Astronomical Notes
              </span>
              <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="pt-3 space-y-1 max-w-2xl leading-relaxed">
              <p>
                <strong className="text-text-primary">Source:</strong> {data.sourceInfo}{' '}
                {data.isAdminOverride ? '(Admin-verified override)' : ''}
              </p>
              <p>
                <strong className="text-text-primary">Tradition:</strong>{' '}
                {tradition === 'amanta'
                  ? 'Amanta (lunar month ends on Amavasya)'
                  : 'Purnimanta (lunar month ends on Purnima)'}
              </p>
              <p>
                <strong className="text-text-primary">Last updated:</strong>{' '}
                {new Date(data.lastUpdated).toLocaleString()}
              </p>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
