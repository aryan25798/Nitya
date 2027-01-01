'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, LocateFixed, MapPin, Sun, Sunrise, Sunset } from 'lucide-react';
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

export default function PanchangPage() {
  const { dict } = useLanguage();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [city, setCity] = useState('New Delhi');
  const [tradition, setTradition] = useState<'purnimanta' | 'amanta'>('purnimanta');
  const [data, setData] = useState<PanchangData | null>(null);
  const [festivals, setFestivals] = useState<Array<{ slug: string; name: string; description: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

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
        const res = await fetch(`/api/panchang?date=${encodeURIComponent(date)}&city=${encodeURIComponent(city)}`);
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
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">{dict.panchang.eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">{dict.panchang.title}</h1>
        <p className="text-sm text-text-secondary">
          {dict.panchang.subtitle}
        </p>
      </div>

      <div className="rounded-xl border border-border-subtle bg-bg-elevated p-4 flex flex-wrap gap-3 items-center">
        <label className="flex items-center gap-2 text-xs text-text-muted">
          <MapPin className="w-4 h-4 text-accent-primary" />
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Select city"
            className="px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm text-text-primary"
          >
            {CITY_PRESETS.map((c) => (
              <option key={c.name} value={c.name}>{c.name} ({c.country})</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={detectNearestCity}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
        >
          <LocateFixed className="w-3.5 h-3.5 text-accent-primary" /> Detect City
        </button>
        <label className="flex items-center gap-2 text-xs text-text-muted">
          <Calendar className="w-4 h-4 text-accent-gold" />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Select date"
            className="px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm text-text-primary"
          />
        </label>
        <div className="inline-flex rounded-lg border border-border-subtle overflow-hidden text-xs ml-auto">
          <button
            type="button"
            onClick={() => setTradition('purnimanta')}
            className={`px-3 py-1.5 ${tradition === 'purnimanta' ? 'bg-accent-primary text-parchment font-medium' : 'bg-bg-surface text-text-secondary'}`}
          >
            Purnimanta
          </button>
          <button
            type="button"
            onClick={() => setTradition('amanta')}
            className={`px-3 py-1.5 ${tradition === 'amanta' ? 'bg-accent-primary text-parchment font-medium' : 'bg-bg-surface text-text-secondary'}`}
          >
            Amanta
          </button>
        </div>
      </div>

      {geoMsg && <p role="status" className="text-xs text-accent-sandalwood">{geoMsg}</p>}

      {loading || !data ? (
        <div className="h-64 rounded-2xl border border-border-subtle bg-bg-surface animate-pulse" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {monthLabel && (
              <span className="px-3 py-1 rounded-full bg-bg-surface border border-border-subtle text-xs font-medium">
                {monthLabel} ({tradition === 'amanta' ? 'Amanta' : 'Purnimanta'})
              </span>
            )}
            {data.specialObservances.map((obs) => (
              <span key={obs} className="px-3 py-1 rounded-full bg-accent-primary/10 border border-accent-primary/30 text-accent-primary text-xs font-medium">
                {obs}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Tithi', value: data.tithi, sub: data.paksha },
              { label: 'Nakshatra', value: data.nakshatra, sub: 'Lunar Mansion' },
              { label: 'Yoga', value: data.yoga, sub: 'Luni-Solar Combination' },
              { label: 'Karana', value: data.karana, sub: 'Half-Tithi' },
              { label: 'Brahma Muhurta', value: data.brahmaMuhurta || '—', sub: 'Auspicious dawn meditation' },
              { label: 'Abhijit Muhurat', value: data.abhijitMuhurat, sub: 'Auspicious midday window' },
              { label: 'Rahu Kaal', value: data.rahuKaal, sub: 'Avoid new beginnings' },
              { label: 'Gulika Kaal', value: data.gulikaKaal || '—', sub: 'Daily planetary period' },
              { label: 'Yamaganda', value: data.yamaganda || '—', sub: 'Avoid major launches' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-border-subtle bg-bg-elevated p-5 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-text-muted">{item.label}</span>
                <p className="font-display text-xl font-semibold text-text-primary">{item.value}</p>
                <p className="text-xs text-text-secondary">{item.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 flex items-center gap-4">
              <Sunrise className="w-6 h-6 text-accent-saffron" />
              <div>
                <span className="block text-xs text-text-muted">Sunrise ({data.timezone})</span>
                <span className="font-display text-2xl font-semibold">{data.sunrise}</span>
              </div>
            </div>
            <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 flex items-center gap-4">
              <Sunset className="w-6 h-6 text-accent-primary" />
              <div>
                <span className="block text-xs text-text-muted">Sunset ({data.timezone})</span>
                <span className="font-display text-2xl font-semibold">{data.sunset}</span>
              </div>
            </div>
          </div>

          {festivals.length > 0 && (
            <div className="rounded-xl border border-accent-gold/40 bg-bg-elevated p-5 space-y-2">
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <Sun className="w-4 h-4 text-accent-gold" /> Observances on {data.date}
              </h2>
              {festivals.map((f) => (
                <div key={f.slug} className="text-sm">
                  <strong className="text-text-primary">{f.name}:</strong>{' '}
                  <span className="text-text-secondary">{f.description}</span>
                </div>
              ))}
            </div>
          )}

          <footer className="text-xs text-text-muted border-t border-border-subtle pt-4 space-y-1">
            <p><strong>Calculation Source:</strong> {data.sourceInfo} {data.isAdminOverride ? '(Admin-verified override)' : ''}</p>
            <p><strong>Weekday:</strong> {data.weekday} • <strong>Updated:</strong> {new Date(data.lastUpdated).toLocaleString()}</p>
          </footer>
        </div>
      )}
    </div>
  );
}
