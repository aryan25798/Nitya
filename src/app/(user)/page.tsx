import Link from 'next/link';
import { ArrowUpRight, BookOpen, Sun } from 'lucide-react';
import { getDb } from '@/lib/db/client';
import { calculatePanchang } from '@/lib/panchang/calculator';
import { CITY_PRESETS } from '@/lib/panchang/cities';
import { getUserSession } from '@/lib/security/session';
import { getServerLanguage } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n';
import PraharHomeStrip from '@/components/user/PraharHomeStrip';

export const dynamic = 'force-dynamic';

export default async function UserHomePage() {
  const user = await getUserSession();
  const lang = await getServerLanguage(user?.preferredLanguage);
  const dict = getDictionary(lang);
  const today = new Date().toISOString().slice(0, 10);
  const savedCityName = user?.city || 'New Delhi';
  const preset =
    CITY_PRESETS.find((c) => c.name.toLowerCase() === savedCityName.toLowerCase()) ||
    CITY_PRESETS[0]!;
  const panchang = calculatePanchang({
    date: today,
    city: preset.name,
    latitude: preset.latitude,
    longitude: preset.longitude,
    timezone: preset.timezone,
  });

  let featured: Array<{
    slug: string;
    title: string;
    subtitle: string | null;
    category: string;
    deity: string | null;
    duration_minutes: number;
    original_language: string;
  }> = [];
  let upcomingFestivals: Array<{
    slug: string;
    name: string;
    festival_date: string;
    category: string;
    tithi_name: string | null;
  }> = [];

  try {
    const db = getDb();
    const [fRes, festRes] = await Promise.all([
      db.query(
        `SELECT slug, title, subtitle, category, deity, duration_minutes, original_language
         FROM scriptures WHERE publication_status = 'published' AND is_featured = TRUE
         ORDER BY title ASC LIMIT 6`
      ),
      db.query(
        `SELECT slug, name, festival_date, category, tithi_name
         FROM festivals WHERE publication_status = 'published' AND festival_date >= $1
         ORDER BY festival_date ASC LIMIT 4`,
        [today]
      ),
    ]);
    featured = fRes.rows as typeof featured;
    upcomingFestivals = festRes.rows as typeof upcomingFestivals;
  } catch {
    // Graceful render before initial DB seed
  }

  const spotlight = featured[0];
  const restFeatured = featured.slice(1);

  return (
    <div className="space-y-10 sm:space-y-16 lg:space-y-20">
      {/* BAND 1 — Asymmetric Editorial Opening (Zero Boxed Hero Card) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-12 items-center pt-1 sm:pt-2">
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          <PraharHomeStrip />
          <h1 className="font-display text-[2.1rem] leading-[1.08] sm:text-5xl lg:text-[4.15rem] font-semibold text-text-primary sm:leading-[1.04] tracking-[-0.02em]">
            {dict.home.heroTitle}
          </h1>
          <p className="font-serif text-[15px] sm:text-lg text-text-secondary max-w-xl leading-relaxed">
            {dict.home.heroSubtitle}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1 sm:pt-2">
            <Link
              href="/library"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment text-sm font-medium transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              {dict.home.openLibrary}
            </Link>
            <Link
              href="/japamala"
              className="min-h-[40px] inline-flex items-center text-sm font-medium text-text-primary border-b border-border-strong hover:border-accent-primary pb-0.5 transition-colors"
            >
              {dict.home.startJapamala}
            </Link>
            <Link
              href="/companion"
              className="min-h-[40px] inline-flex items-center text-sm font-medium text-text-secondary hover:text-accent-primary border-b border-transparent hover:border-accent-gold pb-0.5 transition-colors"
            >
              {dict.home.askCompanion}
            </Link>
          </div>
        </div>

        {/* Sculptural Deep Temple-Stone Panchang Almanac Plate */}
        <aside className="lg:col-span-5 sanctuary-slab rounded-2xl p-5 sm:p-7 space-y-4 sm:space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/12">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#d4a853] font-medium">
                <Sun className="w-3.5 h-3.5" />
                {dict.home.todaysPanchang}
              </div>
              <p className="text-xs text-[#a89885]">
                {panchang.city} • {panchang.date}
              </p>
            </div>
            <Link
              href="/panchang"
              aria-label={dict.home.fullPanchangLink}
              className="p-2 rounded-full border border-white/15 text-[#d4a853] hover:bg-white/10 transition-colors"
            >
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
            <div className="space-y-1">
              <dt className="text-[10px] uppercase tracking-[0.2em] text-[#9e8e7c]">{dict.home.tithi}</dt>
              <dd className="font-display text-xl font-semibold text-[#f5efe6] leading-tight">
                {panchang.tithi}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[10px] uppercase tracking-[0.2em] text-[#9e8e7c]">{dict.home.nakshatra}</dt>
              <dd className="font-display text-xl font-semibold text-[#f5efe6] leading-tight">
                {panchang.nakshatra}
              </dd>
            </div>
            <div className="space-y-1 pt-4 border-t border-white/10">
              <dt className="text-[10px] uppercase tracking-[0.2em] text-[#9e8e7c]">{dict.home.sunriseSunset}</dt>
              <dd className="text-xs font-medium text-[#e7dccd] tabular-nums">
                {panchang.sunrise} / {panchang.sunset}
              </dd>
            </div>
            <div className="space-y-1 pt-4 border-t border-white/10">
              <dt className="text-[10px] uppercase tracking-[0.2em] text-[#9e8e7c]">{dict.home.rahuKaal}</dt>
              <dd className="text-xs font-medium text-[#e09142] tabular-nums">{panchang.rahuKaal}</dd>
            </div>
          </dl>

          <Link
            href="/panchang"
            className="block pt-2 text-[11px] uppercase tracking-[0.2em] text-[#d4a853] hover:text-[#f0c975] transition-colors"
          >
            {dict.home.fullPanchangLink}
          </Link>
        </aside>
      </section>

      {/* BAND 2 — Numbered Architectural Index Strip (2x2 on mobile, 4-col on desktop) */}
      <section
        aria-label="Core sanctuary practices"
        className="border-y border-border-subtle grid grid-cols-2 lg:grid-cols-4"
      >
        {[
          { num: '01', href: '/nitya', title: dict.home.quickNityaTitle, desc: dict.home.quickNityaDesc },
          { num: '02', href: '/puja', title: dict.home.quickPujaTitle, desc: dict.home.quickPujaDesc },
          { num: '03', href: '/festivals', title: dict.home.quickFestivalsTitle, desc: dict.home.quickFestivalsDesc },
          { num: '04', href: '/cards', title: dict.home.quickCardsTitle, desc: dict.home.quickCardsDesc },
        ].map((item, idx) => (
          <Link
            key={item.href}
            href={item.href}
            className={`group p-4 sm:py-6 sm:px-6 lg:first:pl-0 lg:last:pr-0 flex flex-col gap-1.5 sm:gap-2 hover:bg-bg-surface/40 transition-colors border-border-subtle ${
              idx % 2 === 1 ? 'border-l' : ''
            } ${idx >= 2 ? 'border-t lg:border-t-0' : ''} ${
              idx > 0 ? 'lg:border-l' : 'lg:border-l-0'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-accent-gold tracking-wider">{item.num}</span>
              <ArrowUpRight className="w-4 h-4 text-text-muted group-hover:text-accent-primary transition-colors shrink-0" />
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-semibold text-text-primary leading-tight">{item.title}</h2>
            <p className="text-[11px] sm:text-xs text-text-secondary leading-relaxed line-clamp-2 sm:line-clamp-none">{item.desc}</p>
          </Link>
        ))}
      </section>

      {/* BAND 3 — Asymmetric Magazine Spread for Featured Sacred Texts */}
      <section className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-4">
          <div className="space-y-1">
            <p className="editorial-eyebrow">Curated Archive</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary">
              {dict.home.featuredTitle}
            </h2>
          </div>
          <Link
            href="/library"
            className="text-xs uppercase tracking-[0.2em] font-medium text-accent-primary hover:underline underline-offset-4"
          >
            {dict.common.viewAll} →
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Spotlight Folio — Flush Editorial Plate (No Rounded Box Border) */}
          {spotlight && (
            <Link
              href={`/reader/${spotlight.slug}`}
              className="lg:col-span-5 group bg-bg-surface/65 border-l-2 border-accent-primary hover:bg-bg-surface transition-colors p-7 sm:p-9 space-y-5"
            >
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-accent-sandalwood">
                <span>{spotlight.category.replace('_', ' ')}</span>
                <span>{spotlight.duration_minutes} {dict.common.minutes}</span>
              </div>
              <h3 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary group-hover:text-accent-primary transition-colors leading-tight">
                {spotlight.title}
              </h3>
              {spotlight.subtitle && (
                <p className="font-serif text-sm sm:text-base text-text-secondary leading-relaxed">
                  {spotlight.subtitle}
                </p>
              )}
              <div className="pt-6 border-t border-border-subtle flex items-center justify-between text-xs">
                <span className="text-text-muted">
                  {spotlight.deity || 'Universal'} • {spotlight.original_language}
                </span>
                <span className="font-medium text-accent-primary">{dict.common.read} →</span>
              </div>
            </Link>
          )}

          {/* Hairline-Ruled Editorial Catalog List */}
          <div className="lg:col-span-7 divide-y divide-border-subtle border-y border-border-subtle">
            {restFeatured.map((item, idx) => (
              <Link
                key={item.slug}
                href={`/reader/${item.slug}`}
                className="group py-5 flex items-baseline justify-between gap-4 hover:bg-bg-surface/40 px-2 -mx-2 transition-colors"
              >
                <div className="flex items-baseline gap-4 min-w-0">
                  <span className="font-mono text-[11px] text-accent-gold shrink-0">
                    {String(idx + 2).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl font-semibold text-text-primary group-hover:text-accent-primary transition-colors truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-text-muted mt-0.5 truncate">
                      {item.category.replace('_', ' ')} • {item.deity || 'Universal'} • {item.original_language}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span className="hidden sm:inline text-text-muted tabular-nums">
                    {item.duration_minutes} {dict.common.minutes}
                  </span>
                  <span className="text-accent-primary font-medium">{dict.common.read} →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 4 — Upcoming Observances Editorial Calendar Strip */}
      {upcomingFestivals.length > 0 && (
        <section className="space-y-6 pt-2">
          <div className="flex items-end justify-between border-b border-border-subtle pb-4">
            <div className="space-y-1">
              <p className="editorial-eyebrow">Lunar Almanac</p>
              <h2 className="font-display text-3xl font-semibold text-text-primary">
                {dict.home.upcomingFestivals}
              </h2>
            </div>
            <Link
              href="/festivals"
              className="text-xs uppercase tracking-[0.2em] font-medium text-accent-primary hover:underline underline-offset-4"
            >
              {dict.home.fullCalendar}
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {upcomingFestivals.map((f) => {
              const dt = new Date(`${f.festival_date}T00:00:00`);
              const day = Number.isNaN(dt.getTime()) ? f.festival_date : String(dt.getDate()).padStart(2, '0');
              const month = Number.isNaN(dt.getTime())
                ? ''
                : dt.toLocaleString('en-US', { month: 'short' }).toUpperCase();
              return (
                <Link
                  key={f.slug}
                  href="/festivals"
                  className="group border-t-2 border-border-strong hover:border-accent-primary pt-4 space-y-1.5 transition-colors"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-4xl font-semibold text-text-primary tabular-nums leading-none">
                      {day}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent-gold">
                      {month}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-text-primary group-hover:text-accent-primary transition-colors">
                    {f.name}
                  </h3>
                  <p className="text-xs text-text-muted">{f.tithi_name || f.category}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
