import { readXlsxBuffer } from './xlsx-codec';

export type ImportFileFormat = 'csv' | 'json' | 'xlsx';

export interface ParsedImportRow {
  rowIndex: number;
  raw: Record<string, unknown>;
  mapped: Record<string, unknown>;
  errors: string[];
  isDuplicate: boolean;
}

export interface ImportValidationResult {
  format: ImportFileFormat;
  detectedHeaders: string[];
  totalRows: number;
  validRows: ParsedImportRow[];
  invalidRows: ParsedImportRow[];
  duplicateRows: ParsedImportRow[];
}

const MAX_IMPORT_BYTES = 10 * 1024 * 1024; // 10 MB

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * RFC 4180-compliant CSV parser that preserves quoted multi-line Devanagari/Sanskrit
 * verses and escaped double-quotes without shattering records on embedded newlines.
 */
export function parseCsvRecords(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) records.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) records.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) records.push(row);
  }

  return records;
}

export function parseRawImportData(
  format: ImportFileFormat,
  content: string | Buffer
): { headers: string[]; rows: Record<string, unknown>[] } {
  const byteLen = typeof content === 'string' ? Buffer.byteLength(content, 'utf8') : content.byteLength;
  if (byteLen > MAX_IMPORT_BYTES) {
    throw new Error(`Import file exceeds maximum size of ${MAX_IMPORT_BYTES / (1024 * 1024)} MB`);
  }

  if (format === 'json') {
    const text = (typeof content === 'string' ? content : content.toString('utf8')).replace(/^\uFEFF/, '');
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const rows = arr.filter((r) => r && typeof r === 'object') as Record<string, unknown>[];
    const headerSet = new Set<string>();
    for (const r of rows) {
      for (const k of Object.keys(r)) headerSet.add(k);
    }
    return { headers: Array.from(headerSet), rows };
  }

  if (format === 'csv') {
    const text = (typeof content === 'string' ? content : content.toString('utf8')).replace(/^\uFEFF/, '');
    const records = parseCsvRecords(text);
    if (records.length === 0) return { headers: [], rows: [] };
    const headers = records[0]!;
    const rows: Record<string, unknown>[] = [];
    for (let i = 1; i < records.length; i++) {
      const vals = records[i]!;
      const obj: Record<string, unknown> = {};
      for (let j = 0; j < headers.length; j++) {
        obj[headers[j]!] = vals[j] ?? '';
      }
      rows.push(obj);
    }
    return { headers, rows };
  }

  // XLSX (zero-dependency safe OOXML reader with zip-bomb & prototype-pollution defenses)
  const buf = typeof content === 'string' ? Buffer.from(content, 'base64') : content;
  return readXlsxBuffer(buf);
}

const VALID_SCRIPTURE_CATEGORIES = new Set([
  'chalisa', 'stotram', 'suktam', 'aarti', 'mantra', 'upanishads',
  'bhagavad_gita', 'ramayana', 'mahabharata', 'vrat_katha', 'puja_vidhi',
  'festival', 'other',
]);

const VALID_PUB_STATUSES = new Set(['draft', 'published', 'archived']);
const VALID_VERIF_STATUSES = new Set([
  'draft', 'pending_review', 'verified', 'published', 'archived', 'rejected',
]);

export function validateScriptureImportRows(
  headers: string[],
  rows: Record<string, unknown>[],
  columnMapping: Record<string, string> = {},
  existingSlugs: Set<string> = new Set(),
  format: ImportFileFormat = 'csv'
): ImportValidationResult {
  const seenSlugs = new Set<string>();
  const validRows: ParsedImportRow[] = [];
  const invalidRows: ParsedImportRow[] = [];
  const duplicateRows: ParsedImportRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i]!;
    const mapped: Record<string, unknown> = {};
    for (const [targetField, sourceCol] of Object.entries(columnMapping)) {
      if (sourceCol && sourceCol in raw) mapped[targetField] = raw[sourceCol];
    }
    const get = (field: string) => {
      if (mapped[field] !== undefined && mapped[field] !== '') return String(mapped[field]).trim();
      if (raw[field] !== undefined && raw[field] !== '') return String(raw[field]).trim();
      return '';
    };

    const title = get('title');
    const rawSlug = get('slug');
    const slug = rawSlug.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    const category = get('category').toLowerCase() || 'other';
    const originalLanguage = get('original_language') || get('language') || 'Sanskrit';
    const deity = get('deity');
    const summary = get('summary');
    const subtitle = get('subtitle');
    const copyrightInfo = get('copyright_info') || 'Public Domain / Traditional Heritage';
    const rawDuration = Number(get('duration_minutes'));
    const durationMinutes = Number.isFinite(rawDuration) && rawDuration >= 1 && rawDuration <= 300 ? Math.floor(rawDuration) : 5;
    const rawPub = get('publication_status').toLowerCase();
    const publicationStatus = rawPub && VALID_PUB_STATUSES.has(rawPub) ? rawPub : 'draft';
    const rawVerif = get('verification_status').toLowerCase();
    const verificationStatus = rawVerif && VALID_VERIF_STATUSES.has(rawVerif) ? rawVerif : publicationStatus === 'published' ? 'published' : 'draft';

    // Preserve full prayer text & multilingual fields instead of silently discarding them!
    const originalText = get('original_text') || get('originalText');
    const transliteration = get('transliteration') || get('iast');
    const meaningEn = get('meaning_en') || get('meaningEn');
    const meaningHi = get('meaning_hi') || get('meaningHi');
    const meaningHinglish = get('meaning_hinglish') || get('meaningHinglish');
    const meaningSa = get('meaning_sa') || get('meaningSa');
    const verses = Array.isArray(raw.verses) ? raw.verses : undefined;

    const normalized: Record<string, unknown> = {
      slug,
      title,
      category,
      original_language: originalLanguage,
      deity: deity || null,
      summary: summary || null,
      subtitle: subtitle || null,
      copyright_info: copyrightInfo,
      duration_minutes: durationMinutes,
      publication_status: publicationStatus,
      verification_status: verificationStatus,
      original_text: originalText || null,
      transliteration: transliteration || null,
      meaning_en: meaningEn || null,
      meaning_hi: meaningHi || null,
      meaning_hinglish: meaningHinglish || null,
      meaning_sa: meaningSa || null,
      ...(verses ? { verses } : {}),
    };

    const errors: string[] = [];
    if (!title) errors.push('Missing required field: title');
    if (!slug) errors.push('Missing required field: slug');
    if (slug && !/^[a-z0-9-]+$/.test(slug)) errors.push('Invalid slug format');
    if (!VALID_SCRIPTURE_CATEGORIES.has(category)) errors.push(`Invalid category: ${category}`);
    if (rawPub && !VALID_PUB_STATUSES.has(rawPub)) errors.push(`Invalid publication_status: ${rawPub}`);

    const isDuplicate = Boolean(slug && (seenSlugs.has(slug) || existingSlugs.has(slug)));
    if (slug) seenSlugs.add(slug);

    const parsedRow: ParsedImportRow = {
      rowIndex: i + 1,
      raw,
      mapped: normalized,
      errors,
      isDuplicate,
    };

    if (errors.length > 0) {
      invalidRows.push(parsedRow);
    } else if (isDuplicate) {
      duplicateRows.push(parsedRow);
    } else {
      validRows.push(parsedRow);
    }
  }

  return {
    format,
    detectedHeaders: headers,
    totalRows: rows.length,
    validRows,
    invalidRows,
    duplicateRows,
  };
}
