import Link from 'next/link';
import { Clock, Flame } from 'lucide-react';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { getServerLanguage } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function PujaIndexPage() {
  const user = await getUserSession();
  const lang = await getServerLanguage(user?.preferredLanguage);
  const dict = getDictionary(lang);
  let pujas: Array<{
    slug: string;
    title: string;
    deity: string;
    duration_minutes: number;
    difficulty: string;
    overview: string;
  }> = [];

  try {
    const db = getDb();
    const res = await db.query(
      `SELECT slug, title, deity, duration_minutes, difficulty, overview
       FROM puja_guides WHERE publication_status = 'published' ORDER BY title ASC`
    );
    pujas = res.rows as typeof pujas;
  } catch {
    // ignore before seed
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">{dict.puja.eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">{dict.puja.title}</h1>
        <p className="text-sm text-text-secondary max-w-2xl">
          {dict.puja.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {pujas.map((p) => (
          <Link
            key={p.slug}
            href={`/puja/${p.slug}`}
            className="rounded-xl border border-border-subtle bg-bg-elevated p-5 hover:border-accent-gold transition flex flex-col gap-2.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 text-accent-primary font-medium">
                <Flame className="w-3.5 h-3.5" /> {p.deity}
              </span>
              <span className="inline-flex items-center gap-1 text-text-muted">
                <Clock className="w-3.5 h-3.5" /> {p.duration_minutes} min
              </span>
            </div>
            <h2 className="font-display text-xl font-semibold">{p.title}</h2>
            <p className="text-xs text-text-secondary font-serif line-clamp-3">{p.overview}</p>
            <span className="mt-auto pt-2 text-xs text-accent-primary font-medium capitalize">
              {p.difficulty} • {dict.puja.openGuide}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
