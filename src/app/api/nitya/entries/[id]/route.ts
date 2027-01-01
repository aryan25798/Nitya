import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserSession } from '@/lib/security/session';
import { getNityaEntry, removeNityaEntry, updateNityaEntry } from '@/lib/nitya/entries';

const UpdateEntrySchema = z.object({
  title: z.string().min(1).max(200).optional(),
  collectionName: z.string().min(1).max(60).optional(),
  contentType: z.enum(['scripture', 'prayer', 'mantra', 'stuti', 'chapter', 'reflection']).optional(),
  originalText: z.string().max(120_000).optional(),
  transliteration: z.string().max(120_000).optional(),
  meaning: z.string().max(120_000).optional(),
  languageCode: z.string().max(12).optional(),
  chapterOrSection: z.string().max(160).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { id } = await context.params;
  const entry = await getNityaEntry(user.userId, id);
  if (!entry) return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
  return NextResponse.json({ entry });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = UpdateEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid update payload' }, { status: 400 });
  }
  const res = await updateNityaEntry(user.userId, id, parsed.data);
  if (!res.updated) {
    const status = res.error?.includes('cannot be modified') ? 403 : 404;
    return NextResponse.json({ error: res.error || 'Could not update entry' }, { status });
  }
  return NextResponse.json(res);
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { id } = await context.params;
  const res = await removeNityaEntry(user.userId, { entryId: id });
  if (!res.removed) {
    return NextResponse.json({ error: res.error || 'Entry not found' }, { status: 404 });
  }
  return NextResponse.json(res);
}
