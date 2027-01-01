import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserSession } from '@/lib/security/session';
import { listNityaEntriesPaginated, reorderNityaEntries, saveNityaEntry } from '@/lib/nitya/entries';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ChapterSchema = z.object({
  number: z.number().int().min(1).max(200),
  title: z.string().min(1).max(200),
  originalText: z.string().max(24_000),
  transliteration: z.string().max(24_000).optional(),
  meaning: z.string().max(24_000).optional(),
  sourceUrl: z.string().url().optional(),
});

const CreateEntrySchema = z.object({
  title: z.string().max(200).optional(),
  collectionName: z.string().max(60).optional(),
  contentType: z.enum(['scripture', 'prayer', 'mantra', 'stuti', 'chapter', 'reflection']).optional(),
  scriptureSlug: z.string().max(120).optional(),
  originalText: z.string().max(120_000).optional(),
  transliteration: z.string().max(120_000).optional(),
  meaning: z.string().max(120_000).optional(),
  languageCode: z.string().max(12).optional(),
  sourceName: z.string().max(200).optional(),
  sourceUrl: z.string().url().optional(),
  attribution: z.string().max(500).optional(),
  verificationStatus: z
    .enum(['verified_scripture', 'verified_traditional_prayer', 'external_attributed', 'ai_composed', 'user_created'])
    .optional(),
  contentOrigin: z.enum(['archive', 'external_source', 'ai_composed', 'user_created']),
  chapterOrSection: z.string().max(160).optional(),
  chapters: z.array(ChapterSchema).max(30).optional(),
});

const ReorderSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1).max(200),
});

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const { page, pageSize } = parsePaginationParams(searchParams, {
    defaultPageSize: 10,
    maxPageSize: 100,
  });
  const res = await listNityaEntriesPaginated(user.userId, {
    q: searchParams.get('q') ?? undefined,
    contentOrigin: searchParams.get('origin') ?? undefined,
    contentType: searchParams.get('type') ?? undefined,
    languageCode: searchParams.get('language') ?? undefined,
    collectionName: searchParams.get('collection') ?? undefined,
    page,
    pageSize,
  });
  return NextResponse.json(buildPaginatedResponse(res), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = CreateEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid Nitya entry payload' }, { status: 400 });
  }
  const result = await saveNityaEntry(user.userId, parsed.data);
  if (result.error) {
    return NextResponse.json({ error: result.error, saved: false }, { status: 400 });
  }
  return NextResponse.json(result, { status: result.alreadyExists ? 200 : 201 });
}

export async function PATCH(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = ReorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'orderedIds UUID array is required' }, { status: 400 });
  }
  const res = await reorderNityaEntries(user.userId, parsed.data.orderedIds);
  if (!res.updated) {
    return NextResponse.json({ error: res.error || 'Could not reorder entries' }, { status: 404 });
  }
  return NextResponse.json(res);
}
