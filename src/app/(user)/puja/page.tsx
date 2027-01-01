import { getDb } from '@/lib/db/client';
import PujaDirectoryClient, { type PujaSummary } from '@/components/user/PujaDirectoryClient';

export const dynamic = 'force-dynamic';

export default async function PujaIndexPage() {
  let pujas: PujaSummary[] = [];

  try {
    const db = getDb();
    const res = await db.query<PujaSummary>(
      `SELECT slug, title, deity, duration_minutes, difficulty, overview
       FROM puja_guides WHERE publication_status = 'published' ORDER BY title ASC LIMIT 10`
    );
    pujas = res.rows;
  } catch {
    // ignore before seed
  }

  return <PujaDirectoryClient initialItems={pujas} />;
}
