import { writeXlsxBuffer } from './xlsx-codec';

export type ExportFormat = 'csv' | 'json' | 'xlsx';

const SENSITIVE_KEYS = new Set(['password_hash', 'mfa_secret', 'token_hash', 'api_key']);

export function scrubSensitiveFields(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map((row) => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) continue;
      clean[k] = v;
    }
    return clean;
  });
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = typeof val === 'object' ? JSON.stringify(val) : String(val);
  // Neutralize CSV formula injection (CWE-1236)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeExport(
  rows: Record<string, unknown>[],
  format: ExportFormat
): { data: string; contentType: string; extension: string } {
  const safeRows = scrubSensitiveFields(rows);

  if (format === 'json') {
    return {
      data: JSON.stringify(safeRows, null, 2),
      contentType: 'application/json; charset=utf-8',
      extension: 'json',
    };
  }

  if (format === 'csv') {
    const headerSet = new Set<string>();
    for (const r of safeRows) {
      for (const k of Object.keys(r)) headerSet.add(k);
    }
    const headers = Array.from(headerSet);
    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const r of safeRows) {
      lines.push(headers.map((h) => escapeCsvCell(r[h])).join(','));
    }
    return {
      data: lines.join('\n'),
      contentType: 'text/csv; charset=utf-8',
      extension: 'csv',
    };
  }

  // XLSX encoded as base64 string using zero-dependency safe OOXML writer
  const buf = writeXlsxBuffer(safeRows, 'Export');
  return {
    data: buf.toString('base64'),
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx',
  };
}
