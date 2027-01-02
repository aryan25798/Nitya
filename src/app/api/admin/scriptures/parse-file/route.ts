import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/security/rbac';

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_EXT = new Set(['txt', 'md', 'json']);

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120);
}

function hasExecutableSignature(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  // Reject MZ (PE/EXE), ELF, Mach-O, ZIP/JAR binary uploads on prayer text parser
  if (buf[0] === 0x4d && buf[1] === 0x5a) return true;
  if (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true;
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return true;
  return false;
}

export async function POST(req: Request) {
  const auth = await requireAdmin('scriptures.create');
  if (!auth.ok) return auth.response;

  const contentType = req.headers.get('content-type') || '';
  let rawText = '';
  let filename = 'prayer.txt';

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'No prayer file attached (expected form field "file").' }, { status: 400 });
      }
      if (file.size === 0) {
        return NextResponse.json({ error: 'Uploaded file is empty.' }, { status: 400 });
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: 'Uploaded file exceeds the 2 MB limit.' }, { status: 400 });
      }
      filename = sanitizeFilename(file.name || 'prayer.txt');
      const ext = filename.split('.').pop()?.toLowerCase() || '';
      if (!ALLOWED_EXT.has(ext)) {
        return NextResponse.json(
          { error: 'Unsupported file type. Upload a UTF-8 .txt, .md, or .json prayer file.' },
          { status: 400 }
        );
      }
      const buf = Buffer.from(await file.arrayBuffer());
      if (hasExecutableSignature(buf)) {
        return NextResponse.json({ error: 'Binary or executable content rejected.' }, { status: 400 });
      }
      rawText = buf.toString('utf8').replace(/^\uFEFF/, '');
    } else {
      const json = (await req.json().catch(() => null)) as { filename?: string; content?: string } | null;
      if (!json?.content || typeof json.content !== 'string') {
        return NextResponse.json({ error: 'Missing file content.' }, { status: 400 });
      }
      if (Buffer.byteLength(json.content, 'utf8') > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: 'Uploaded content exceeds the 2 MB limit.' }, { status: 400 });
      }
      filename = sanitizeFilename(json.filename || 'prayer.txt');
      rawText = json.content.replace(/^\uFEFF/, '');
    }
  } catch {
    return NextResponse.json({ error: 'Failed to read uploaded prayer file.' }, { status: 400 });
  }

  const ext = filename.split('.').pop()?.toLowerCase() || 'txt';
  if (ext === 'json') {
    try {
      const data = JSON.parse(rawText) as Record<string, unknown>;
      const title = typeof data.title === 'string' ? data.title.trim() : filename.replace(/\.[^.]+$/, '');
      const verses = Array.isArray(data.verses)
        ? data.verses.map((v, idx) => {
            const obj = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
            return {
              verseNumber: Number.isInteger(obj.verseNumber) ? Number(obj.verseNumber) : idx + 1,
              sectionTitle: typeof obj.sectionTitle === 'string' ? obj.sectionTitle : undefined,
              originalText: String(obj.originalText || obj.original_text || '').trim(),
              iast: typeof obj.iast === 'string' ? obj.iast : undefined,
              meaningEn: typeof obj.meaningEn === 'string' ? obj.meaningEn : typeof obj.meaning_en === 'string' ? obj.meaning_en : undefined,
              meaningHi: typeof obj.meaningHi === 'string' ? obj.meaningHi : typeof obj.meaning_hi === 'string' ? obj.meaning_hi : undefined,
              meaningHinglish: typeof obj.meaningHinglish === 'string' ? obj.meaningHinglish : typeof obj.meaning_hinglish === 'string' ? obj.meaning_hinglish : undefined,
              meaningSa: typeof obj.meaningSa === 'string' ? obj.meaningSa : typeof obj.meaning_sa === 'string' ? obj.meaning_sa : undefined,
            };
          }).filter((v) => v.originalText.length > 0)
        : [];
      return NextResponse.json({
        ok: true,
        filename,
        title,
        category: typeof data.category === 'string' ? data.category : undefined,
        deity: typeof data.deity === 'string' ? data.deity : undefined,
        originalLanguage: typeof data.originalLanguage === 'string' ? data.originalLanguage : undefined,
        summary: typeof data.summary === 'string' ? data.summary : undefined,
        verses,
        originalText: verses.map((v) => v.originalText).join('\n\n'),
      });
    } catch {
      return NextResponse.json({ error: 'Invalid JSON prayer file.' }, { status: 400 });
    }
  }

  // Plain text / Markdown prayer file
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  const blocks = cleaned.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const titleFromHeading = blocks[0]?.startsWith('#') ? blocks[0].replace(/^#+\s*/, '').trim() : '';
  const bodyBlocks = titleFromHeading ? blocks.slice(1) : blocks;

  return NextResponse.json({
    ok: true,
    filename,
    title: titleFromHeading || filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
    verses: bodyBlocks.map((b, idx) => ({
      verseNumber: idx + 1,
      originalText: b,
    })),
    originalText: bodyBlocks.join('\n\n'),
  });
}
