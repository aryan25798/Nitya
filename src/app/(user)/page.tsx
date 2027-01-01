import Link from 'next/link';
import { BookOpen, Calendar, CircleDot, Compass, Flame, ListMusic, Sparkles, Sun } from 'lucide-react';
import { getDb } from '@/lib/db/client';
import { calculatePanchang } from '@/lib/panchang/calculator';

export const dynamic = 'force-dynamic';

export default async function UserHomePage() {
  const today = new Date().toISOString().slice(0, 10);
  const panchang = calculatePanchang({ date: today, city: 'New Delhi' });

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

  return (
    <div className="space-y-10">
      {/* Serene Sanctuary Hero */}
      <section className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 sm:p-10 shadow-sanctuary">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs uppercase tracking-[0.22em] text-accent-sandalwood font-medium">
              शुभ प्रभात • Digital Pooja Ghar
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-text-primary leading-tight">
              A quiet sanctuary for sacred reading, daily prayer, and mindful devotion.
            </h1>
            <p className="font-serif text-base sm:text-lg text-text-secondary max-w-2xl leading-relaxed">
              Explore verified public-domain scriptures with IAST transliteration and word-by-word meanings,
              maintain your daily Nitya routine offline, chant with a tactile 108-bead Japamala, and consult
              our source-grounded AI spiritual companion.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/library"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent-primary text-parchment text-sm font-medium hover:opacity-95 transition"
              >
                <BookOpen className="w-4 h-4" />
                Open Sacred Library
              </Link>
              <Link
                href="/japamala"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-border-subtle bg-bg-surface text-text-primary text-sm font-medium hover:border-accent-gold transition"
              >
                <CircleDot className="w-4 h-4 text-accent-saffron" />
                Start Japamala
              </Link>
              <Link
                href="/companion"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-border-subtle bg-bg-surface text-text-primary text-sm font-medium hover:border-accent-gold transition"
              >
                <Compass className="w-4 h-4 text-accent-gold" />
                Ask Companion
              </Link>
            </div>
          </div>

          {/* Today's Panchang Panel */}
          <div className="lg:col-span-5 rounded-xl border border-border-subtle bg-bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sun className="w-4 h-4 text-accent-saffron" />
                <h2 className="font-display text-lg font-semibold">Today&apos;s Panchang</h2>
              </div>
              <span className="text-xs text-text-muted">{panchang.city} • {panchang.date}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-2.5 rounded-lg bg-bg-elevated border border-border-subtle">
                <span className="block text-[11px] uppercase tracking-wider text-text-muted">Tithi</span>
                <span className="font-medium text-text-primary">{panchang.tithi}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-bg-elevated border border-border-subtle">
                <span className="block text-[11px] uppercase tracking-wider text-text-muted">Nakshatra</span>
                <span className="font-medium text-text-primary">{panchang.nakshatra}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-bg-elevated border border-border-subtle">
                <span className="block text-[11px] uppercase tracking-wider text-text-muted">Sunrise / Sunset</span>
                <span className="font-medium text-text-primary text-xs">{panchang.sunrise} / {panchang.sunset}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-bg-elevated border border-border-subtle">
                <span className="block text-[11px] uppercase tracking-wider text-text-muted">Rahu Kaal</span>
                <span className="font-medium text-text-primary text-xs">{panchang.rahuKaal}</span>
              </div>
            </div>
            <Link
              href="/panchang"
              className="block text-center text-xs font-medium text-accent-primary hover:underline pt-1"
            >
              View full Panchang & choose city →
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Spiritual Paths */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { href: '/nitya', title: 'My Nitya', desc: 'Pratah, Sandhya & daily routines', icon: ListMusic },
          { href: '/puja', title: 'Guided Pujas', desc: '7 verified vidhis with samagri', icon: Flame },
          { href: '/festivals', title: 'Festivals', desc: 'Ekadashi, Purnima & vrat calendar', icon: Sparkles },
          { href: '/cards', title: 'Verse Cards', desc: 'Create WhatsApp & Story art', icon: Calendar },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="p-4 rounded-xl border border-border-subtle bg-bg-elevated hover:border-accent-gold/70 transition flex flex-col gap-2"
            >
              <Icon className="w-5 h-5 text-accent-primary" />
              <h3 className="font-display text-lg font-semibold text-text-primary">{card.title}</h3>
              <p className="text-xs text-text-secondary">{card.desc}</p>
            </Link>
          );
        })}
      </section>

      {/* Featured Verified Scriptures */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
              Featured Sacred Texts
            </h2>
            <p className="text-sm text-text-secondary">
              Public-domain traditional texts with verified IAST transliteration and meanings.
            </p>
          </div>
          <Link href="/library" className="text-sm text-accent-primary font-medium hover:underline">
            View all →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {featured.map((item) => (
            <Link
              key={item.slug}
              href={`/reader/${item.slug}`}
              className="rounded-xl border border-border-subtle bg-bg-elevated p-5 hover:border-accent-gold transition flex flex-col gap-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--badge-bg)] text-[var(--badge-text)] font-medium">
                  {item.category.replace('_', ' ')}
                </span>
                <span className="text-text-muted">{item.duration_minutes} min • {item.original_language}</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-text-primary">{item.title}</h3>
              {item.subtitle && (
                <p className="text-xs text-text-secondary line-clamp-2">{item.subtitle}</p>
              )}
              <div className="pt-2 mt-auto flex items-center justify-between text-xs text-text-muted">
                <span>{item.deity || 'Universal'}</span>
                <span className="text-accent-primary font-medium">Read →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Upcoming Observances */}
      {upcomingFestivals.length > 0 && (
        <section className="rounded-xl border border-border-subtle bg-bg-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">Upcoming Festivals & Vrats</h2>
            <Link href="/festivals" className="text-sm text-accent-primary hover:underline">
              Full calendar →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {upcomingFestivals.map((f) => (
              <div key={f.slug} className="rounded-lg border border-border-subtle bg-bg-elevated p-4 space-y-1">
                <span className="text-xs font-medium text-accent-saffron">{f.festival_date}</span>
                <h3 className="font-display text-lg font-semibold">{f.name}</h3>
                <p className="text-xs text-text-muted">{f.tithi_name || f.category}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
