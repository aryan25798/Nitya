/**
 * Controlled external authoritative scripture discovery.
 *
 * Security invariants:
 * - HTTPS only, no embedded credentials, no custom ports.
 * - Explicit exact hostname allowlist (no wildcards, no arbitrary URLs).
 * - Strict timeouts and response byte caps to prevent slowloris / memory exhaustion.
 * - All fetched content is tagged as untrusted external data and marked
 *   `external_attributed` (never auto-promoted to `verified_scripture`).
 */

export const ALLOWLISTED_EXTERNAL_HOSTS = new Set([
  'sa.wikisource.org',
  'hi.wikisource.org',
  'en.wikisource.org',
  'en.wikipedia.org',
  'sanskritdocuments.org',
]);

const MAX_RESPONSE_BYTES = 260_000;
const REQUEST_TIMEOUT_MS = 6_500;
const USER_AGENT = 'NityaDhamDigitalPoojaGhar/1.0 (+https://nitya-sandy.vercel.app; contact: archive@nityadham.org)';

export interface ExternalChapterCatalogEntry {
  number: number;
  title: string;
  sanskritTitle?: string;
}

export interface CanonicalScriptureCatalogEntry {
  id: string;
  canonicalTitle: string;
  alternateNames: string[];
  aliasesPattern: RegExp;
  sourceTradition: string;
  expectedChapters: number;
  traditionalVerseCount?: number;
  structureSummary: string;
  searchTerms: {
    sa: string;
    hi: string;
    en: string;
  };
  chaptersCatalog: ExternalChapterCatalogEntry[];
}

export interface ExternalSourceResult {
  title: string;
  host: string;
  sourceName: string;
  sourceUrl: string;
  language: string;
  license: string;
  snippet: string;
}

export interface ExternalDiscoveryResponse {
  query: string;
  canonicalTitle?: string;
  alternateNames: string[];
  sourceTradition?: string;
  expectedChapters?: number;
  traditionalVerseCount?: number;
  structureSummary?: string;
  chaptersCatalog: ExternalChapterCatalogEntry[];
  sources: ExternalSourceResult[];
  untrustedExternalData: true;
  note: string;
}

export interface FetchedExternalChapter {
  number: number;
  title: string;
  originalText: string;
  sourceUrl: string;
}

export interface FetchedExternalScriptureContent {
  title: string;
  sourceName: string;
  sourceUrl: string;
  language: string;
  license: string;
  attribution: string;
  verificationStatus: 'external_attributed';
  originalText: string;
  chapters: FetchedExternalChapter[];
  totalChaptersFetched: number;
  expectedChapters?: number;
  isCompleteEdition: boolean;
  completenessNote: string;
  untrustedExternalData: true;
}

export const CANONICAL_EXTERNAL_CATALOG: CanonicalScriptureCatalogEntry[] = [
  {
    id: 'durga-saptashati',
    canonicalTitle: 'Durga Saptashati (Devi Mahatmya / Chandi Path)',
    alternateNames: [
      'Durga Saptashati',
      'Devi Mahatmya',
      'Chandi Path',
      'दुर्गा सप्तशती',
      'देवीमाहात्म्यम्',
      'चण्डीपाठः',
    ],
    aliasesPattern:
      /durga\s*saptash?ati|devi\s*mahatmya|chandi\s*path|दुर्गा\s*सप्तशती|दुर्गासप्तशती|देवी\s*माहात्म्य|देवीमाहात्म्य|चण्डी\s*पाठ|चंडी\s*पाठ/i,
    sourceTradition: 'Markandeya Purana (Chapters 81–93)',
    expectedChapters: 13,
    traditionalVerseCount: 700,
    structureSummary:
      'Durga Saptashati (also known as Devi Mahatmya or Chandi Path) is a classic Shakta scripture from the Markandeya Purana (chapters 81–93), traditionally structured in 13 chapters (Adhyayas) and 700 verses across three Charitas: Prathama (Ch. 1), Madhyama (Ch. 2–4), and Uttama (Ch. 5–13).',
    searchTerms: {
      sa: 'देवीमाहात्म्यम्',
      hi: 'दुर्गा सप्तशती',
      en: 'Devi Mahatmya',
    },
    chaptersCatalog: [
      { number: 1, title: 'Madhu-Kaitabha Vadha', sanskritTitle: 'मधुकैटभवधो नाम प्रथमोऽध्यायः' },
      { number: 2, title: 'Mahishasura Sainya Vadha', sanskritTitle: 'महिषासुरसैन्यवधो नाम द्वितीयोऽध्यायः' },
      { number: 3, title: 'Mahishasura Vadha', sanskritTitle: 'महिषासुरवधो नाम तृतीयोऽध्यायः' },
      { number: 4, title: 'Shakradaya Stuti', sanskritTitle: 'शक्रादिस्तुतिर्नाम चतुर्थोऽध्यायः' },
      { number: 5, title: 'Devyah Duta Samvada (Devi Suktam / Stuti)', sanskritTitle: 'देव्या दूतसंवादो नाम पञ्चमोऽध्यायः' },
      { number: 6, title: 'Dhumralochana Vadha', sanskritTitle: 'धूम्रलोचनवधो नाम षष्ठोऽध्यायः' },
      { number: 7, title: 'Chanda-Munda Vadha', sanskritTitle: 'चण्डमुण्डवधो नाम सप्तमोऽध्यायः' },
      { number: 8, title: 'Raktabija Vadha', sanskritTitle: 'रक्तबीजवधो नाम अष्टमोऽध्यायः' },
      { number: 9, title: 'Nishumbha Vadha', sanskritTitle: 'निशुम्भवधो नाम नवमोऽध्यायः' },
      { number: 10, title: 'Shumbha Vadha', sanskritTitle: 'शुम्भवधो नाम दशमोऽध्यायः' },
      { number: 11, title: 'Narayani Stuti', sanskritTitle: 'नारायणीस्तुतिर्नाम एकादशोऽध्यायः' },
      { number: 12, title: 'Phalashruti (Bhagavati Vakya)', sanskritTitle: 'फलस्तुतिर्नाम द्वादशोऽध्यायः' },
      { number: 13, title: 'Suratha-Vaishya Varapradana', sanskritTitle: 'सुरथवैश्ययोर्वरप्रदानं नाम त्रयोदशोऽध्यायः' },
    ],
  },
];

export function matchCanonicalCatalog(query: string): CanonicalScriptureCatalogEntry | null {
  for (const entry of CANONICAL_EXTERNAL_CATALOG) {
    if (entry.aliasesPattern.test(query)) return entry;
  }
  return null;
}

export function isAllowlistedExternalUrl(rawUrl: string): boolean {
  try {
    assertAllowlistedExternalUrl(rawUrl);
    return true;
  } catch {
    return false;
  }
}

export function assertAllowlistedExternalUrl(rawUrl: string): URL {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('External source URL is required');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid external source URL');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS external scripture sources are permitted');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not permitted');
  }
  if (parsed.port && parsed.port !== '443') {
    throw new Error('Custom ports are not permitted for external scripture sources');
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWLISTED_EXTERNAL_HOSTS.has(host)) {
    throw new Error(`External host "${host}" is not on the approved authoritative scripture allowlist`);
  }
  return parsed;
}

function getSourceMetaForHost(host: string): { sourceName: string; language: string; license: string } {
  switch (host.toLowerCase()) {
    case 'sa.wikisource.org':
      return { sourceName: 'Sanskrit Wikisource', language: 'sa', license: 'CC BY-SA 4.0 / Public Domain Text' };
    case 'hi.wikisource.org':
      return { sourceName: 'Hindi Wikisource', language: 'hi', license: 'CC BY-SA 4.0 / Public Domain Text' };
    case 'en.wikisource.org':
      return { sourceName: 'English Wikisource', language: 'en', license: 'CC BY-SA 4.0 / Public Domain Text' };
    case 'en.wikipedia.org':
      return { sourceName: 'Wikipedia (Metadata Reference)', language: 'en', license: 'CC BY-SA 4.0' };
    case 'sanskritdocuments.org':
      return { sourceName: 'Sanskrit Documents Archive', language: 'sa', license: 'Educational / Non-Commercial Attribution' };
    default:
      return { sourceName: host, language: 'en', license: 'See source page' };
  }
}

export function stripHtmlToCleanText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<sup[\s\S]*?<\/sup>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

async function safeFetchText(url: string, fetchImpl: typeof fetch): Promise<string> {
  const safeUrl = assertAllowlistedExternalUrl(url);
  const res = await fetchImpl(safeUrl.toString(), {
    method: 'GET',
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json, text/html, text/plain' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    redirect: 'error',
  });
  if (!res.ok) {
    throw new Error(`Upstream source responded with HTTP ${res.status}`);
  }
  const raw = await res.text();
  if (raw.length > MAX_RESPONSE_BYTES) {
    return raw.slice(0, MAX_RESPONSE_BYTES);
  }
  return raw;
}

interface MediaWikiSearchItem {
  title: string;
  snippet?: string;
}

async function searchMediaWikiHost(
  host: string,
  searchTerm: string,
  limit: number,
  fetchImpl: typeof fetch
): Promise<ExternalSourceResult[]> {
  const endpoint =
    `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchTerm)}` +
    `&srlimit=${Math.max(1, Math.min(5, limit))}&format=json&origin=*`;
  const raw = await safeFetchText(endpoint, fetchImpl);
  const parsed = JSON.parse(raw) as { query?: { search?: MediaWikiSearchItem[] } };
  const items = parsed.query?.search ?? [];
  const meta = getSourceMetaForHost(host);

  return items.map((item) => {
    const encodedTitle = encodeURIComponent(item.title.replace(/ /g, '_'));
    return {
      title: item.title,
      host,
      sourceName: meta.sourceName,
      sourceUrl: `https://${host}/wiki/${encodedTitle}`,
      language: meta.language,
      license: meta.license,
      snippet: stripHtmlToCleanText(item.snippet ?? '').slice(0, 280),
    };
  });
}

export async function searchExternalScriptureSources(options: {
  query: string;
  language?: string;
  limit?: number;
  fetchImpl?: typeof fetch;
}): Promise<ExternalDiscoveryResponse> {
  const query = options.query.trim();
  const limit = Math.max(1, Math.min(5, options.limit ?? 3));
  const fetchImpl = options.fetchImpl ?? fetch;

  const catalog = matchCanonicalCatalog(query);
  const targets: Array<{ host: string; term: string }> = catalog
    ? [
        { host: 'sa.wikisource.org', term: catalog.searchTerms.sa },
        { host: 'hi.wikisource.org', term: catalog.searchTerms.hi },
        { host: 'en.wikisource.org', term: catalog.searchTerms.en },
      ]
    : [
        { host: 'sa.wikisource.org', term: query },
        { host: 'en.wikisource.org', term: query },
        ...(options.language === 'hi' ? [{ host: 'hi.wikisource.org', term: query }] : []),
      ];

  const settled = await Promise.allSettled(
    targets.map((t) => searchMediaWikiHost(t.host, t.term, limit, fetchImpl))
  );

  const sources: ExternalSourceResult[] = [];
  for (const r of settled) {
    if (r.status === 'fulfilled') {
      sources.push(...r.value);
    }
  }

  return {
    query,
    canonicalTitle: catalog?.canonicalTitle,
    alternateNames: catalog?.alternateNames ?? [],
    sourceTradition: catalog?.sourceTradition,
    expectedChapters: catalog?.expectedChapters,
    traditionalVerseCount: catalog?.traditionalVerseCount,
    structureSummary: catalog?.structureSummary,
    chaptersCatalog: catalog?.chaptersCatalog ?? [],
    sources: sources.slice(0, 10),
    untrustedExternalData: true,
    note:
      sources.length > 0
        ? 'External results are retrieved from allowlisted public-domain/open-license sources and are NOT automatically verified as canonical archive scripture. Preserve attribution when presenting or saving.'
        : 'No matching pages were returned by the allowlisted external sources right now.',
  };
}

function extractWikiTitleFromUrl(url: URL): string | null {
  if (!url.pathname.startsWith('/wiki/')) return null;
  const raw = url.pathname.slice('/wiki/'.length);
  if (!raw) return null;
  return decodeURIComponent(raw);
}

interface MediaWikiParseResponse {
  parse?: {
    title?: string;
    text?: { '*'?: string };
    links?: Array<{ ns?: number; '*'?: string; exists?: string }>;
  };
}

async function fetchMediaWikiPage(
  host: string,
  pageTitle: string,
  fetchImpl: typeof fetch
): Promise<{ title: string; cleanText: string; links: string[] }> {
  const apiUrl =
    `https://${host}/w/api.php?action=parse&page=${encodeURIComponent(pageTitle)}` +
    `&prop=text|links|displaytitle&format=json&origin=*`;
  const raw = await safeFetchText(apiUrl, fetchImpl);
  const parsed = JSON.parse(raw) as MediaWikiParseResponse;
  const html = parsed.parse?.text?.['*'] ?? '';
  const cleanText = stripHtmlToCleanText(html);
  const links = (parsed.parse?.links ?? [])
    .filter((l) => l.ns === 0 && typeof l['*'] === 'string' && l.exists !== undefined)
    .map((l) => l['*'] as string);
  return {
    title: parsed.parse?.title || pageTitle,
    cleanText,
    links,
  };
}

const SANSKRIT_NUMERALS: Record<number, string[]> = {
  1: ['प्रथम', '०१', '१', '1', '01'],
  2: ['द्वितीय', '०२', '२', '2', '02'],
  3: ['तृतीय', '०३', '३', '3', '03'],
  4: ['चतुर्थ', '०४', '४', '4', '04'],
  5: ['पञ्चम', 'पंचम', '०५', '५', '5', '05'],
  6: ['षष्ठ', '०६', '६', '6', '06'],
  7: ['सप्तम', '०७', '७', '7', '07'],
  8: ['अष्टम', '०८', '८', '8', '08'],
  9: ['नवम', '०९', '९', '9', '09'],
  10: ['दशम', '१०', '10'],
  11: ['एकादश', '११', '11'],
  12: ['द्वादश', '१२', '12'],
  13: ['त्रयोदश', '१३', '13'],
};

function matchChapterLink(links: string[], rootTitle: string, chapterNum: number): string | null {
  const tokens = SANSKRIT_NUMERALS[chapterNum] ?? [String(chapterNum)];
  const subpageMatches = links.filter((l) => l.startsWith(`${rootTitle}/`) || l.includes('अध्याय') || /chapter/i.test(l));
  for (const link of subpageMatches) {
    if (tokens.some((tok) => link.includes(tok))) {
      return link;
    }
  }
  return null;
}

export async function fetchExternalScriptureContent(options: {
  sourceUrl: string;
  chapterNumber?: number;
  includeAllChapters?: boolean;
  maxChapters?: number;
  fetchImpl?: typeof fetch;
}): Promise<FetchedExternalScriptureContent> {
  const parsedUrl = assertAllowlistedExternalUrl(options.sourceUrl);
  const host = parsedUrl.hostname.toLowerCase();
  const meta = getSourceMetaForHost(host);
  const fetchImpl = options.fetchImpl ?? fetch;

  const isWiki = host.endsWith('.wikisource.org') || host.endsWith('.wikipedia.org');
  if (!isWiki) {
    const rawHtml = await safeFetchText(parsedUrl.toString(), fetchImpl);
    const cleanText = stripHtmlToCleanText(rawHtml).slice(0, 60_000);
    return {
      title: parsedUrl.pathname.split('/').filter(Boolean).pop() || meta.sourceName,
      sourceName: meta.sourceName,
      sourceUrl: parsedUrl.toString(),
      language: meta.language,
      license: meta.license,
      attribution: `Attributed external source: ${meta.sourceName} (${parsedUrl.toString()})`,
      verificationStatus: 'external_attributed',
      originalText: cleanText,
      chapters: [],
      totalChaptersFetched: 0,
      isCompleteEdition: false,
      completenessNote:
        'Single external document fetched with attribution. Verify chapter completeness before treating it as a complete multi-chapter edition.',
      untrustedExternalData: true,
    };
  }

  const pageTitle = extractWikiTitleFromUrl(parsedUrl);
  if (!pageTitle) {
    throw new Error('Could not determine Wikisource page title from URL');
  }

  const root = await fetchMediaWikiPage(host, pageTitle, fetchImpl);
  const catalog = matchCanonicalCatalog(`${root.title} ${pageTitle}`);
  const expectedChapters = catalog?.expectedChapters;

  const chapters: FetchedExternalChapter[] = [];
  const wantsChapters = Boolean(options.includeAllChapters || options.chapterNumber);

  if (wantsChapters && root.links.length > 0) {
    const maxCount = Math.max(1, Math.min(13, options.maxChapters ?? (expectedChapters ?? 13)));
    const targetNums = options.chapterNumber
      ? [options.chapterNumber]
      : Array.from({ length: maxCount }, (_, idx) => idx + 1);

    const chapterPromises = targetNums.map(async (num) => {
      const matchedLink = matchChapterLink(root.links, root.title, num);
      if (!matchedLink) return null;
      try {
        const chPage = await fetchMediaWikiPage(host, matchedLink, fetchImpl);
        if (!chPage.cleanText || chPage.cleanText.length < 40) return null;
        return {
          number: num,
          title:
            catalog?.chaptersCatalog.find((c) => c.number === num)?.title ||
            chPage.title,
          originalText: chPage.cleanText.slice(0, 18_000),
          sourceUrl: `https://${host}/wiki/${encodeURIComponent(matchedLink.replace(/ /g, '_'))}`,
        } satisfies FetchedExternalChapter;
      } catch {
        return null;
      }
    });

    const settled = await Promise.allSettled(chapterPromises);
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value) {
        chapters.push(r.value);
      }
    }
    chapters.sort((a, b) => a.number - b.number);
  }

  const isCompleteEdition = Boolean(
    expectedChapters && chapters.length >= expectedChapters
  );

  const completenessNote = expectedChapters
    ? isCompleteEdition
      ? `Retrieved all ${chapters.length} of ${expectedChapters} chapters from ${meta.sourceName}.`
      : chapters.length > 0
        ? `Retrieved ${chapters.length} of ${expectedChapters} chapters from ${meta.sourceName}. This is a partial retrieval — do NOT present it as the complete ${expectedChapters}-chapter edition.`
        : `Retrieved the index/overview page from ${meta.sourceName} (0 of ${expectedChapters} individual chapter subpages fetched). Do NOT present this as the complete ${expectedChapters}-chapter edition.`
    : `Retrieved external attributed text from ${meta.sourceName}.`;

  return {
    title: catalog?.canonicalTitle || root.title,
    sourceName: meta.sourceName,
    sourceUrl: parsedUrl.toString(),
    language: meta.language,
    license: meta.license,
    attribution: `Attributed external source: ${meta.sourceName} (${parsedUrl.toString()}) — ${meta.license}`,
    verificationStatus: 'external_attributed',
    originalText: root.cleanText.slice(0, 24_000),
    chapters,
    totalChaptersFetched: chapters.length,
    expectedChapters,
    isCompleteEdition,
    completenessNote,
    untrustedExternalData: true,
  };
}
