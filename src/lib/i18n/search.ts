/**
 * Multilingual search normalization across Hindi (Devanagari), Sanskrit (Devanagari),
 * Hinglish (Roman mixed), and English. Strips conversational search verbs and maps
 * common Indic terms & spelling variants to canonical indexed tokens so parameterized
 * SQL ILIKE / JSONB alias queries match naturally without external search infra costs.
 */

const STRIP_VERBS = new Set([
  'खोजें',
  'खोजो',
  'खोज',
  'ढूंढें',
  'ढूंढो',
  'दिखाओ',
  'दिखाएं',
  'बताओ',
  'बताएं',
  'समझाओ',
  'समझाइए',
  'अन्वेषय',
  'दर्शय',
  'व्याख्याहि',
  'कथय',
  'पठ',
  'search',
  'karo',
  'karen',
  'dikhao',
  'batao',
  'samjhao',
  'samjhaiye',
  'find',
  'show',
  'me',
  'the',
  'please',
  'ka',
  'ki',
  'ke',
  'ko',
  'mein',
  'in',
  'with',
  'meaning',
  'arth',
  'अर्थ',
  'अर्थं',
  'संस्कृतेन',
  'हिंदी',
  'हिन्दी',
  'hindi',
  'hinglish',
  'english',
  'sanskrit',
  'संस्कृत',
]);

const TERM_EXPANSIONS: Array<[RegExp, string[]]> = [
  [/हनुमच्चालीसा|हनुमान\s*चालीसा|हनुमानचालीसा/i, ['hanuman', 'chalisa']],
  [/हनुमान|बजरंग|मारुति|hanuma+n|bajrang|maruti/i, ['hanuman']],
  [/चालीसा|chalis+a/i, ['chalisa']],
  [/गायत्री|gayath?ri/i, ['gayatri']],
  [/महामृत्युञ्जय|महामृत्युंजय|मृत्युञ्जय|मृत्युंजय|mahamri?tyu?njay/i, ['mahamrityunjaya', 'shiva']],
  [/लिङ्गाष्टकम्|लिंगाष्टकम|लिंगाष्टकम्|lingasht?ak/i, ['lingashtakam', 'shiva']],
  [/शिव|शंकर|भोले|mahadev|shiv(?!a)|shiva|shankar/i, ['shiva']],
  [/गणेश|गणपति|विघ्नहर्ता|ganesh|ganesha|ganpati|vinayak/i, ['ganesh']],
  [/गीता|भगवद्गीता|भगवदगीता|gita|geeta|bhagav?ad/i, ['gita']],
  [/लक्ष्मी|महालाक्ष्मी|श्रीसूक्त|श्री\s*सूक्त|laxmi|lakshmi|shri\s*suktam|sri\s*suktam/i, ['lakshmi', 'shri']],
  [/जगदीश|विष्णु|jagdish|vishnu/i, ['jagdish', 'vishnu']],
  [/रामरक्षा|राम\s*रक्षा|ram\s*raksha/i, ['ram', 'raksha']],
  [/राम|श्रीराम|ram(?!a)|rama/i, ['ram']],
  [/कृष्ण|कान्हा|krishn+a|kanha/i, ['krishna']],
  [/एकादशी|ekadash?i/i, ['ekadashi']],
  [/रुद्राभिषेक|rudrabhishe+k|rudra/i, ['rudrabhishek', 'shiva']],
  [/सत्यनारायण|satyanarayan/i, ['satyanarayan']],
  [/आरती|aar?ti/i, ['aarti']],
  [/स्तोत्र|स्तोत्रम्|stotram|stotra/i, ['stotram']],
  [/मन्त्र|मंत्र|mantra/i, ['mantra']],
  [/सूक्त|सूक्तम्|suktam|sukta/i, ['suktam']],
  [/पूजा|विधि|puja|pooja|vidhi/i, ['puja']],
  [/शिवरात्रि|महाशिवरात्रि|shivratri/i, ['shivratri']],
  [/दीपावली|दिवाली|diwali|deepawali/i, ['diwali']],
  [/नवरात्रि|navratri/i, ['navratri']],
  [/दुर्गा\s*सप्तशती|दुर्गासप्तशती|देवी\s*माहात्म्य|देवीमाहात्म्यम्?|चण्डी\s*पाठ|चंडी\s*पाठ|durga\s*saptash?ati|devi\s*mahatmya|chandi\s*path/i, ['durga', 'saptashati', 'devi', 'mahatmya', 'chandi']],
  [/दुर्गा|durga/i, ['durga']],
  [/सप्तशती|saptash?ati/i, ['saptashati']],
  [/देवी|माहात्म्य|devi|mahatmya/i, ['devi', 'mahatmya']],
  [/चण्डी|चंडी|chandi/i, ['chandi']],
  [/विष्णु\s*सहस्रनाम|vishnu\s*sahasrana+m/i, ['vishnu', 'sahasranama']],
  [/सुन्दरकाण्ड|सुंदरकांड|sundar\s*ka+nd/i, ['sundarkand', 'ram']],
  [/ललिता\s*सहस्रनाम|lalita\s*sahasrana+m/i, ['lalita', 'sahasranama']],
];

export interface NormalizedSearchQuery {
  original: string;
  cleaned: string;
  terms: string[];
  folded: string;
}

/**
 * Normalizes IAST / Roman diacritics (āīūṛśṣṇṭḍṁḥñ) into plain ASCII so queries
 * like "karmanyevadhikaraste" or "shantakaram" match diacritic transliterations.
 */
export function foldIndicTransliteration(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[̃’']/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeMultilingualQuery(raw: string): NormalizedSearchQuery {
  const original = raw.trim();
  if (!original) return { original: '', cleaned: '', terms: [], folded: '' };

  const expanded = new Set<string>();
  for (const [pattern, mapped] of TERM_EXPANSIONS) {
    if (pattern.test(original)) {
      for (const m of mapped) expanded.add(m);
    }
  }

  const tokens = original
    .replace(/[।॥?,!.;:"'()[\]{}]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !STRIP_VERBS.has(t.toLowerCase()) && !STRIP_VERBS.has(t));

  for (const tok of tokens) {
    expanded.add(tok);
    const f = foldIndicTransliteration(tok);
    if (f && f !== tok.toLowerCase()) expanded.add(f);
  }

  const terms = Array.from(expanded).slice(0, 6);
  const cleaned = tokens.join(' ').trim() || terms[0] || original;
  const folded = foldIndicTransliteration(cleaned);
  return { original, cleaned, terms, folded };
}
