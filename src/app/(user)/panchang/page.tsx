'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Sun, Sunrise, Sunset } from 'lucide-react';
import { CITY_PRESETS } from '@/lib/panchang/cities';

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
  abhijitMuhurat: string;
  weekday: string;
  specialObservances: string[];
  sourceInfo: string;
  lastUpdated: string;
  isAdminOverride: boolean;
}

export default function PanchangPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [city, setCity] = useState('New Delhi');
  const [data, setData] = useState<PanchangData | null>(null);
  const [festivals, setFestivals] = useState<Array<{ slug: string; name: string; description: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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
  }, [date, city]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">Daily Panchang</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Vedic Astronomical Almanac</h1>
        <p className="text-sm text-text-secondary">
          Computed for your selected location and local timezone using Jean Meeus solar/lunar ephemeris and Lahiri Ayanamsa.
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
      </div>

      {loading || !data ? (
        <div className="h-64 rounded-2xl border border-border-subtle bg-bg-surface animate-pulse" />
      ) : (
        <div className="space-y-5">
          {data.specialObservances.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.specialObservances.map((obs) => (
                <span key={obs} className="px-3 py-1 rounded-full bg-accent-primary/10 border border-accent-primary/30 text-accent-primary text-xs font-medium">
                  {obs}
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Tithi', value: data.tithi, sub: data.paksha },
              { label: 'Nakshatra', value: data.nakshatra, sub: 'Lunar Mansion' },
              { label: 'Yoga', value: data.yoga, sub: 'Luni-Solar Combination' },
              { label: 'Karana', value: data.karana, sub: 'Half-Tithi' },
              { label: 'Rahu Kaal', value: data.rahuKaal, sub: 'Avoid new beginnings' },
              { label: 'Abhijit Muhurat', value: data.abhijitMuhurat, sub: 'Auspicious midday window' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-border-subtle bg-bg-elevated p-5 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-text-muted">{item.label}</span>
                <p className="font-display text-2xl font-semibold text-text-primary">{item.value}</p>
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
