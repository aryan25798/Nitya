import zlib from 'node:zlib';

const MAX_DECOMPRESSED_BYTES = 25 * 1024 * 1024; // 25 MB zip-bomb guard
const MAX_ROWS = 50_000;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]!;
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip illegal XML 1.0 control characters
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&');
}

function columnLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function indexToColumnLetters(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function neutralizeFormulaCell(val: string): string {
  if (/^[=+\-@\t\r]/.test(val)) return `'${val}`;
  return val;
}

/**
 * Minimal deterministic ZIP writer (DEFLATE method 8) using Node built-in zlib.
 */
function buildZip(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const crc = crc32(uncompressed);

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

/**
 * Safe ZIP reader with strict decompression size cap (zip-bomb defense).
 */
function readZipEntries(zipBuf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let totalDecompressed = 0;

  // Locate End of Central Directory (search backwards up to 65KB + 22)
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minOffset; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid XLSX archive: missing ZIP central directory');
  }

  const entryCount = zipBuf.readUInt16LE(eocdOffset + 10);
  let cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < entryCount; i++) {
    if (cdOffset + 46 > zipBuf.length || zipBuf.readUInt32LE(cdOffset) !== 0x02014b50) {
      throw new Error('Invalid XLSX archive: corrupted central directory');
    }
    const method = zipBuf.readUInt16LE(cdOffset + 10);
    const compSize = zipBuf.readUInt32LE(cdOffset + 20);
    const uncompSize = zipBuf.readUInt32LE(cdOffset + 24);
    const nameLen = zipBuf.readUInt16LE(cdOffset + 28);
    const extraLen = zipBuf.readUInt16LE(cdOffset + 30);
    const commentLen = zipBuf.readUInt16LE(cdOffset + 32);
    const localOffset = zipBuf.readUInt32LE(cdOffset + 42);

    const name = zipBuf.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (totalDecompressed + uncompSize > MAX_DECOMPRESSED_BYTES) {
      throw new Error('XLSX archive exceeds safe decompression limit (25 MB)');
    }

    if (localOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error('Invalid XLSX archive: corrupted local header');
    }
    const lNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const lExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const rawSlice = zipBuf.subarray(dataStart, dataStart + compSize);

    let data: Buffer;
    if (method === 0) {
      data = Buffer.from(rawSlice);
    } else if (method === 8) {
      data = zlib.inflateRawSync(rawSlice, { maxOutputLength: MAX_DECOMPRESSED_BYTES - totalDecompressed });
    } else {
      throw new Error(`Unsupported ZIP compression method: ${method}`);
    }

    totalDecompressed += data.length;
    entries.set(name, data);
  }

  return entries;
}

export function writeXlsxBuffer(rows: Record<string, unknown>[], sheetName = 'Export'): Buffer {
  const headerSet = new Set<string>();
  for (const r of rows) {
    for (const k of Object.keys(r)) {
      if (!FORBIDDEN_KEYS.has(k)) headerSet.add(k);
    }
  }
  const headers = Array.from(headerSet);

  const rowXml: string[] = [];
  const encodeRow = (rowNum: number, values: string[]) => {
    const cells = values.map((v, colIdx) => {
      const ref = `${indexToColumnLetters(colIdx)}${rowNum}`;
      return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(neutralizeFormulaCell(v))}</t></is></c>`;
    });
    return `<row r="${rowNum}">${cells.join('')}</row>`;
  };

  if (headers.length > 0) {
    rowXml.push(encodeRow(1, headers));
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const r = rows[rIdx]!;
      const vals = headers.map((h) => {
        const v = r[h];
        if (v === null || v === undefined) return '';
        return typeof v === 'object' ? JSON.stringify(v) : String(v);
      });
      rowXml.push(encodeRow(rIdx + 2, vals));
    }
  }

  const safeSheetName = escapeXml(sheetName.slice(0, 31) || 'Export');
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `</Types>`;

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbook =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${safeSheetName}" sheetId="1" r:id="rId1"/></sheets>` +
    `</workbook>`;

  const workbookRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `</Relationships>`;

  const sheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetData>${rowXml.join('')}</sheetData>` +
    `</worksheet>`;

  return buildZip([
    { name: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rootRels, 'utf8') },
    { name: 'xl/workbook.xml', data: Buffer.from(workbook, 'utf8') },
    { name: 'xl/_rels/workbook.xml.rels', data: Buffer.from(workbookRels, 'utf8') },
    { name: 'xl/worksheets/sheet1.xml', data: Buffer.from(sheetXml, 'utf8') },
  ]);
}

export function readXlsxBuffer(buf: Buffer): { headers: string[]; rows: Record<string, unknown>[] } {
  const entries = readZipEntries(buf);

  // Parse sharedStrings.xml if present
  const sharedStrings: string[] = [];
  const ssBuf = entries.get('xl/sharedStrings.xml');
  if (ssBuf) {
    const ssXml = ssBuf.toString('utf8');
    let siPos = 0;
    while (true) {
      const siStart = ssXml.indexOf('<si', siPos);
      if (siStart === -1) break;
      const siEnd = ssXml.indexOf('</si>', siStart);
      if (siEnd === -1) break;
      const block = ssXml.slice(siStart, siEnd);
      const tMatches: string[] = [];
      let tPos = 0;
      while (true) {
        const tOpen = block.indexOf('<t', tPos);
        if (tOpen === -1) break;
        const gt = block.indexOf('>', tOpen);
        const tClose = block.indexOf('</t>', gt);
        if (gt === -1 || tClose === -1) break;
        tMatches.push(unescapeXml(block.slice(gt + 1, tClose)));
        tPos = tClose + 4;
      }
      sharedStrings.push(tMatches.join(''));
      siPos = siEnd + 5;
    }
  }

  // Locate first worksheet
  const sheetBuf = entries.get('xl/worksheets/sheet1.xml') ??
    Array.from(entries.entries()).find(([k]) => k.startsWith('xl/worksheets/') && k.endsWith('.xml'))?.[1];
  if (!sheetBuf) {
    return { headers: [], rows: [] };
  }

  const xml = sheetBuf.toString('utf8');
  const grid: string[][] = [];
  let rowPos = 0;

  while (grid.length < MAX_ROWS) {
    const rStart = xml.indexOf('<row', rowPos);
    if (rStart === -1) break;
    const rEnd = xml.indexOf('</row>', rStart);
    if (rEnd === -1) break;
    const rBlock = xml.slice(rStart, rEnd);

    const cells: string[] = [];
    let cPos = 0;
    while (true) {
      const cStart = rBlock.indexOf('<c ', cPos);
      const cStartExact = cStart === -1 ? rBlock.indexOf('<c>', cPos) : cStart;
      if (cStartExact === -1) break;
      const cTagEnd = rBlock.indexOf('>', cStartExact);
      if (cTagEnd === -1) break;
      const isSelfClosing = rBlock[cTagEnd - 1] === '/';
      const cClose = isSelfClosing ? cTagEnd + 1 : rBlock.indexOf('</c>', cTagEnd);
      if (cClose === -1) break;

      const openTag = rBlock.slice(cStartExact, cTagEnd + 1);
      const inner = isSelfClosing ? '' : rBlock.slice(cTagEnd + 1, cClose);

      const refMatch = /r="([A-Z]+)\d+"/.exec(openTag);
      const colIdx = refMatch ? columnLettersToIndex(refMatch[1]!) : cells.length;
      const typeMatch = /t="([^"]+)"/.exec(openTag);
      const cellType = typeMatch ? typeMatch[1] : 'n';

      let val = '';
      if (cellType === 'inlineStr') {
        const tOpen = inner.indexOf('<t');
        if (tOpen !== -1) {
          const gt = inner.indexOf('>', tOpen);
          const tClose = inner.indexOf('</t>', gt);
          if (gt !== -1 && tClose !== -1) {
            val = unescapeXml(inner.slice(gt + 1, tClose));
          }
        }
      } else {
        const vOpen = inner.indexOf('<v>');
        const vClose = inner.indexOf('</v>');
        if (vOpen !== -1 && vClose !== -1) {
          const rawV = inner.slice(vOpen + 3, vClose);
          if (cellType === 's') {
            val = sharedStrings[Number(rawV)] ?? '';
          } else {
            val = unescapeXml(rawV);
          }
        }
      }

      cells[colIdx] = val;
      cPos = isSelfClosing ? cTagEnd + 1 : cClose + 4;
    }

    grid.push(cells);
    rowPos = rEnd + 6;
  }

  if (grid.length === 0) return { headers: [], rows: [] };
  const rawHeaders = (grid[0] ?? []).map((h) => String(h || '').trim());
  const headers = rawHeaders.filter((h) => h.length > 0 && !FORBIDDEN_KEYS.has(h));
  const rows: Record<string, unknown>[] = [];

  for (let i = 1; i < grid.length; i++) {
    const line = grid[i] ?? [];
    const obj: Record<string, unknown> = Object.create(null);
    let hasValue = false;
    for (let j = 0; j < rawHeaders.length; j++) {
      const h = rawHeaders[j];
      if (!h || FORBIDDEN_KEYS.has(h)) continue;
      const v = line[j] ?? '';
      if (v !== '') hasValue = true;
      obj[h] = v;
    }
    if (hasValue) rows.push(obj);
  }

  return { headers, rows };
}
