import {unzipSync, strFromU8} from 'fflate';
import {CORE_ALLOWED_CODES, CORE_RU_CODES} from '../config/translations';
import {db} from '../db/dexieDb';
import {SEED_MAP} from '../data/seedVerses';
import {BibleVerseItem, BollsDictEntry, BollsTranslationMeta, VerseCoord} from '../types';
import {detectTextDirection, parseBollsVerseHtml} from '../utils/htmlParser';
import {normalizeLexiconDivineNames} from '../components/reader/LexiconEntryCard';
import {
  chapterKey,
  loadOfflineBible,
  NativeConcordanceStats,
  NativeSearchScope,
  packCoord,
  searchNativeBible,
  searchNativeStrongsConcordance,
} from './offlineBibleEngine';

const BOLLS_BASE = 'https://bolls.life';

/** Safari-safe fetch timeout (works even on older iOS Safari < 16.4 without AbortSignal.timeout) */
async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8500
): Promise<Response> {
  if (typeof AbortController === 'undefined') {
    return fetch(url, init);
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {...init, signal: controller.signal});
  } finally {
    window.clearTimeout(timer);
  }
}

interface RawBollsVerse {
  pk?: number;
  book?: number;
  chapter?: number;
  verse: number;
  text: string;
}

export const ALLOWED_RU_CODES = CORE_RU_CODES;
export const ALLOWED_BIBLE_CODES = CORE_ALLOWED_CODES;

// Curated Bible catalog: 3 Russian + 4 English (BSB, NIV, ESV, NJB1985) + 和合本 / 新译本 (ZH)
export const FALLBACK_TRANSLATIONS: BollsTranslationMeta[] = [
  {short_name: 'BTI', full_name: 'Библия под редакцией Кулакова (БТИ)', language: 'Russian', updated: 0, dir: 'ltr'},
  {short_name: 'SYNOD', full_name: 'Синодальный перевод', language: 'Russian', updated: 0, dir: 'ltr'},
  {short_name: 'NRT', full_name: 'Новый русский перевод (НРП)', language: 'Russian', updated: 0, dir: 'ltr'},
  {short_name: 'BSB', full_name: 'Berean Standard Bible (BSB)', language: 'English', updated: 0, dir: 'ltr'},
  {short_name: 'NIV', full_name: 'New International Version (NIV)', language: 'English', updated: 0, dir: 'ltr'},
  {short_name: 'ESV', full_name: 'English Standard Version (ESV)', language: 'English', updated: 0, dir: 'ltr'},
  {short_name: 'NJB1985', full_name: 'New Jerusalem Bible (NJB1985)', language: 'English', updated: 0, dir: 'ltr'},
  {short_name: 'CUV', full_name: '和合本', language: 'Chinese', updated: 0, dir: 'ltr'},
  {short_name: 'CNV', full_name: '新译本', language: 'Chinese', updated: 0, dir: 'ltr'},
];

export function normalizeNjbDivineNames(text: string): string {
  if (!text) return text;
  return text
    .replace(/\b(?:YHWH|JHWH|Jehovah)\b/g, 'Yahweh')
    .replace(/\b(?:the\s+)?LORD\s+(?:GOD|God)\b/g, 'Yahweh God')
    .replace(/\b(?:the\s+)?Lord\s+(?:GOD|God)\b/g, 'Yahweh God')
    .replace(/\b(?:the\s+)?(?:LORD|Lord)\s+(your|our|my|his|her|their)\s+God\b/gi, 'Yahweh $1 God')
    .replace(/\b(?:the\s+)?(?:LORD|Lord)\s+of\s+(?:Hosts|hosts|Sabaoth|sabaoth|Armies|armies)\b/g, 'Yahweh of Hosts')
    .replace(/\b(?:the\s+)?(?:LORD|Lord)\s+Almighty\b/g, 'Yahweh Almighty')
    .replace(/\b(?:O|Oh),?\s+(?:the\s+)?(?:LORD|Lord)\b/g, 'O Yahweh')
    .replace(/\b(angel|Spirit|spirit|word|words|name|day|house|temple|hand|hands|eyes|voice|fear|glory|law|covenant|ark|altar|servant|servants|prophet|prophets|people|mountain|city|anger|wrath|mercy|grace|blessing|ways?|will|presence|throne|command|commandments?|work|works)\s+of\s+(?:the\s+)?(?:LORD|Lord)\b/g, '$1 of Yahweh')
    .replace(/\b(to|for|from|by|before|with|against|upon|about|concerning|unto|in)\s+the\s+(?:LORD|Lord)\b/g, '$1 Yahweh')
    .replace(/\b[Tt]he\s+(?:LORD|Lord)\b/g, 'Yahweh')
    .replace(/\bLORD\b/g, 'Yahweh')
    .replace(/\bthe\s+Yahweh\b/gi, 'Yahweh')
    .replace(/\bYahweh\s+Yahweh\b/g, 'Yahweh');
}

function normalizeTranslationVerseText(translation: string, text: string): string {
  return translation === 'NJB1985' ? normalizeNjbDivineNames(text) : text;
}

let cachedLanguages: BollsTranslationMeta[] | null = null;

/** Returns curated Bible translations (BTI, SYNOD, NRT, BSB, NIV, ESV, NJB1985, CUV 和合本, CNV 新译本) */
export async function fetchBollsTranslations(): Promise<BollsTranslationMeta[]> {
  if (cachedLanguages) return cachedLanguages;
  cachedLanguages = FALLBACK_TRANSLATIONS;
  db.kv.put({key: 'bolls_languages_v5', value: FALLBACK_TRANSLATIONS}).catch(() => {});
  return FALLBACK_TRANSLATIONS;
}

const memoryChapterCache = new Map<string, RawBollsVerse[]>();
const inflightChapterFetches = new Map<string, Promise<RawBollsVerse[]>>();
const MAX_MEM_CHAPTERS = 40;

/** Read a chapter from memory cache or IndexedDB offline pack first, with in-flight network deduplication */
export async function fetchChapterRaw(
  translation: string,
  book: number,
  chapter: number
): Promise<RawBollsVerse[]> {
  const memKey = `${translation}:${book}:${chapter}`;
  const cached = memoryChapterCache.get(memKey);
  if (cached) return cached;

  const inflight = inflightChapterFetches.get(memKey);
  if (inflight) return inflight;

  const work = (async (): Promise<RawBollsVerse[]> => {
    // 1. Ultra-fast bundled offline Bible engine (~0ms after initial gzip load)
    const bundled = await loadOfflineBible(translation);
    if (bundled) {
      const rows = bundled.chapters.get(chapterKey(book, chapter));
      if (rows && rows.length > 0) {
        if (memoryChapterCache.size >= MAX_MEM_CHAPTERS) {
          const oldest = memoryChapterCache.keys().next().value;
          if (oldest) memoryChapterCache.delete(oldest);
        }
        memoryChapterCache.set(memKey, rows);
        return rows;
      }
    }

    const offlineRows = await db.offlineVerses
      .where('[translation+book+chapter]')
      .equals([translation, book, chapter])
      .toArray();

    if (offlineRows.length > 0) {
      const sorted = offlineRows
        .sort((a, b) => a.verse - b.verse)
        .map((r) => ({
          book: r.book,
          chapter: r.chapter,
          verse: r.verse,
          text: normalizeTranslationVerseText(translation, r.text ?? ''),
        }));
      if (memoryChapterCache.size >= MAX_MEM_CHAPTERS) {
        const oldest = memoryChapterCache.keys().next().value;
        if (oldest) memoryChapterCache.delete(oldest);
      }
      memoryChapterCache.set(memKey, sorted);
      return sorted;
    }

    const res = await fetchWithTimeout(`${BOLLS_BASE}/get-text/${encodeURIComponent(translation)}/${book}/${chapter}/`, {}, 9000);
    if (!res.ok) throw new Error(`Bolls chapter error ${res.status}`);
    const rawRows: RawBollsVerse[] = await res.json();
    const rows =
      translation === 'NJB1985'
        ? rawRows.map((v) => ({...v, text: normalizeNjbDivineNames(v.text ?? '')}))
        : rawRows;
    if (memoryChapterCache.size >= MAX_MEM_CHAPTERS) {
      const oldest = memoryChapterCache.keys().next().value;
      if (oldest) memoryChapterCache.delete(oldest);
    }
    memoryChapterCache.set(memKey, rows);

    // Silently cache visited chapter into IndexedDB for instant offline re-reads
    if (rows.length > 0) {
      const toCache = rows.map((v) => ({
        key: `${translation}:${book}:${chapter}:${v.verse}`,
        translation,
        book,
        chapter,
        verse: v.verse,
        text: v.text ?? '',
      }));
      db.offlineVerses.bulkPut(toCache).catch(() => {});
    }
    return rows;
  })();

  inflightChapterFetches.set(memKey, work);
  try {
    return await work;
  } finally {
    inflightChapterFetches.delete(memKey);
  }
}

/** Loads an entire parallel chapter (Russian BTI + selected translation BSB, etc.). */
export async function fetchParallelChapter(
  ruTranslation: string,
  parallelTranslation: string,
  book: number,
  chapter: number,
  declaredParallelDir?: 'rtl' | 'ltr'
): Promise<BibleVerseItem[]> {
  const [ruRows, parRows] = await Promise.all([
    fetchChapterRaw(ruTranslation, book, chapter).catch(() =>
      ruTranslation !== 'SYNOD' ? fetchChapterRaw('SYNOD', book, chapter).catch(() => []) : []
    ),
    parallelTranslation === ruTranslation
      ? Promise.resolve([])
      : fetchChapterRaw(parallelTranslation, book, chapter).catch(() =>
          parallelTranslation !== 'BSB' ? fetchChapterRaw('BSB', book, chapter).catch(() => []) : []
        ),
  ]);

  // If completely offline without downloaded chapter, fall back to built-in seeds for matching chapter
  if (ruRows.length === 0) {
    const seeds = Array.from(SEED_MAP.values()).filter((s) => s.book === book && s.chapter === chapter);
    if (seeds.length > 0) {
      return seeds.map((s) => {
        const parsedRu = parseBollsVerseHtml(s.ru);
        return {
          book: s.book,
          chapter: s.chapter,
          verse: s.verse,
          ruText: parsedRu.plainText,
          ruTokens: parsedRu.tokens,
          parallelText: s.en,
          parallelDir: 'ltr',
        };
      });
    }
  }

  const parMap = new Map<number, string>(parRows.map((v) => [v.verse, v.text]));
  const result: BibleVerseItem[] = [];

  for (const rv of ruRows) {
    const parsedRu = parseBollsVerseHtml(rv.text);
    const parHtml = parMap.get(rv.verse) ?? '';
    const parsedPar = parseBollsVerseHtml(parHtml);
    result.push({
      book,
      chapter,
      verse: rv.verse,
      ruText: parsedRu.plainText,
      ruRawHtml: rv.text,
      ruTokens: parsedRu.tokens,
      parallelText: parsedPar.plainText,
      parallelDir: detectTextDirection(parsedPar.plainText, declaredParallelDir),
    });
  }

  return result;
}

/**
 * Batch loader for arbitrary verses across books (used by 365-verse Course & Mini-Games).
 * Checks offline IndexedDB first, then uses POST /get-verses/, with built-in seed fallback.
 */
export async function fetchBatchVerses(
  coords: VerseCoord[],
  ruTranslation: string,
  parallelTranslation: string,
  declaredParallelDir?: 'rtl' | 'ltr'
): Promise<BibleVerseItem[]> {
  const ruMap = new Map<string, string>();
  const parMap = new Map<string, string>();

  const missingRu: VerseCoord[] = [];
  const missingPar: VerseCoord[] = [];

  const canUseJsonFastRu = ruTranslation === 'BTI';
  const canUseJsonFastPar = parallelTranslation === 'BSB';

  const [ruBundled, parBundled] = await Promise.all([
    loadOfflineBible(ruTranslation),
    parallelTranslation === ruTranslation ? Promise.resolve(null) : loadOfflineBible(parallelTranslation),
  ]);
  const effectiveParBundled = parallelTranslation === ruTranslation ? ruBundled : parBundled;

  for (const [book, chapter, verse] of coords) {
    const k = `${book}:${chapter}:${verse}`;
    const packed = packCoord(book, chapter, verse);
    const seed = SEED_MAP.get(k);

    const ruBundledIdx = ruBundled?.coordMap.get(packed);
    if (ruBundled && ruBundledIdx !== undefined) {
      ruMap.set(k, ruBundled.verses[ruBundledIdx].text);
    } else {
      const ruRow = await db.offlineVerses.get(`${ruTranslation}:${k}`);
      if (ruRow) {
        ruMap.set(k, ruRow.text);
      } else if (canUseJsonFastRu && seed?.ru) {
        // Instant 0ms load from bundled offline JSON pack
        ruMap.set(k, seed.ru);
      } else {
        missingRu.push([book, chapter, verse]);
      }
    }

    const parBundledIdx = effectiveParBundled?.coordMap.get(packed);
    if (effectiveParBundled && parBundledIdx !== undefined) {
      parMap.set(k, effectiveParBundled.verses[parBundledIdx].text);
    } else {
      const parRow = await db.offlineVerses.get(`${parallelTranslation}:${k}`);
      if (parRow) {
        parMap.set(k, parRow.text);
      } else if (canUseJsonFastPar && seed?.en) {
        parMap.set(k, seed.en);
      } else {
        missingPar.push([book, chapter, verse]);
      }
    }
  }

  const buildBatchPayload = (tr: string, list: VerseCoord[]) => {
    const grouped = new Map<string, {translation: string; book: number; chapter: number; verses: number[]}>();
    for (const [book, chapter, verse] of list) {
      const gk = `${tr}:${book}:${chapter}`;
      const existing = grouped.get(gk);
      if (existing) existing.verses.push(verse);
      else grouped.set(gk, {translation: tr, book, chapter, verses: [verse]});
    }
    return Array.from(grouped.values());
  };

  const payload = [
    ...buildBatchPayload(ruTranslation, missingRu),
    ...(parallelTranslation !== ruTranslation ? buildBatchPayload(parallelTranslation, missingPar) : []),
  ];

  if (payload.length > 0) {
    try {
      const res = await fetchWithTimeout('/api/bolls/get-verses', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      }, 9000);
      if (res.ok) {
        const batches: RawBollsVerse[][] = await res.json();
        batches.forEach((groupVerses, idx) => {
          const req = payload[idx];
          if (!req || !Array.isArray(groupVerses)) return;
          for (const v of groupVerses) {
            const k = `${req.book}:${req.chapter}:${v.verse}`;
            const normalizedText = normalizeTranslationVerseText(req.translation, v.text ?? '');
            if (req.translation === ruTranslation) ruMap.set(k, normalizedText);
            if (req.translation === parallelTranslation) parMap.set(k, normalizedText);
          }
        });
      }
    } catch {
      // Offline fallback below
    }
  }

  return coords.map(([book, chapter, verse]) => {
    const k = `${book}:${chapter}:${verse}`;
    const seed = SEED_MAP.get(k);
    const ruRaw = ruMap.get(k) ?? seed?.ru ?? 'В начале было Слово, и Слово было с Богом.';
    const parRaw = parMap.get(k) ?? seed?.en ?? 'In the beginning was the Word, and the Word was with God.';
    const parsedRu = parseBollsVerseHtml(ruRaw);
    const parsedPar = parseBollsVerseHtml(parRaw);
    return {
      book,
      chapter,
      verse,
      ruText: parsedRu.plainText,
      ruRawHtml: ruRaw,
      ruTokens: parsedRu.tokens,
      parallelText: parsedPar.plainText,
      parallelDir: detectTextDirection(parsedPar.plainText, declaredParallelDir),
    };
  });
}

export interface BollsSearchHit {
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

/** Instant 0ms offline concordance search over bundled JSON flagship verses */
export function searchOfflineSeedConcordance(query: string, limit = 30): BollsSearchHit[] {
  const q = query.trim().replace(/\u0301/g, '').toLowerCase();
  if (q.length < 2) return [];
  const matches: BollsSearchHit[] = [];
  for (const s of SEED_MAP.values()) {
    if (matches.length >= limit) break;
    const plain = parseBollsVerseHtml(s.ru).plainText;
    const plainNoStress = plain.replace(/\u0301/g, '').toLowerCase();
    if (plainNoStress.includes(q) || s.en.toLowerCase().includes(q)) {
      matches.push({book: s.book, chapter: s.chapter, verse: s.verse, text: plain});
    }
  }
  return matches;
}

/** Instant offline native Bible search with scope + true 66-book statistics */
export async function searchBollsBibleFull(
  translation: string,
  query: string,
  scope: NativeSearchScope = 'all',
  limit = 120
): Promise<{hits: BollsSearchHit[]; stats: NativeConcordanceStats; queryUsed: string}> {
  const q = query.trim();
  if (q.length < 2 && !/[\u4e00-\u9fff]/.test(q)) {
    return {
      hits: [],
      stats: {total: 0, otCount: 0, ntCount: 0, sections: [], topBooks: []},
      queryUsed: q,
    };
  }

  const native = await searchNativeBible(translation, q, {scope, limit});
  if (native) {
    return {
      hits: native.hits,
      stats: native.stats,
      queryUsed: native.queryUsed,
    };
  }

  const fallbackHits = await searchBollsText(translation, q, limit);
  let otCount = 0;
  let ntCount = 0;
  for (const h of fallbackHits) {
    if (h.book <= 39) otCount += 1;
    else ntCount += 1;
  }
  return {
    hits: fallbackHits,
    stats: {total: fallbackHits.length, otCount, ntCount, sections: [], topBooks: []},
    queryUsed: q,
  };
}

/** Native offline-first search across all 31k+ verses (~2ms), falling back to IndexedDB / API */
export async function searchBollsText(
  translation: string,
  query: string,
  limit = 80
): Promise<BollsSearchHit[]> {
  const q = query.trim();
  if (q.length < 2 && !/[\u4e00-\u9fff]/.test(q)) return [];

  const native = await searchNativeBible(translation, q, {limit});
  if (native) return native.hits;

  const low = q.replace(/\u0301/g, '').toLowerCase();
  const matches: BollsSearchHit[] = [];
  try {
    await db.offlineVerses
      .where('translation')
      .equals(translation)
      .each((row) => {
        if (matches.length >= limit) return;
        const plain = normalizeTranslationVerseText(translation, parseBollsVerseHtml(row.text).plainText);
        if (plain.replace(/\u0301/g, '').toLowerCase().includes(low)) {
          matches.push({book: row.book, chapter: row.chapter, verse: row.verse, text: plain});
        }
      });
  } catch {
    // IndexedDB unavailable
  }
  if (matches.length > 0) return matches;

  try {
    const res = await fetchWithTimeout(
      `${BOLLS_BASE}/v2/find/${encodeURIComponent(translation)}?search=${encodeURIComponent(q)}&limit=${limit}`,
      {},
      4500
    );
    if (res.ok) {
      const data = await res.json();
      const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
      if (rows.length > 0) {
        return rows.slice(0, limit).map((r: RawBollsVerse) => ({
          book: r.book ?? 1,
          chapter: r.chapter ?? 1,
          verse: r.verse,
          text: normalizeTranslationVerseText(translation, parseBollsVerseHtml(r.text).plainText),
        }));
      }
    }
  } catch {
    // Offline fallback below
  }

  return searchOfflineSeedConcordance(q, limit);
}

/**
 * Strong's Concordance Bible-wide lookup:
 * Searches native offline Strong's H/G index + offline Russian/English Bibles in <3ms across all 66 books.
 */
export async function searchStrongsConcordance(params: {
  strongs?: string;
  ruWord?: string;
  enGloss?: string;
  ruTranslation: string;
  parallelTranslation: string;
  scope?: NativeSearchScope;
  limit?: number;
}): Promise<{
  hits: BollsSearchHit[];
  stats?: NativeConcordanceStats;
  searchedBy: 'strongs' | 'ru' | 'en' | 'text';
  queryUsed: string;
}> {
  const {strongs, ruWord, enGloss, ruTranslation, parallelTranslation, scope = 'all', limit = 100} = params;

  // 1. Ultra-fast native offline Strong's + stem concordance across all 31k+ verses
  const native = await searchNativeStrongsConcordance({
    strongs,
    ruWord,
    enGloss,
    ruTranslation,
    parallelTranslation,
    scope,
    limit,
  });
  if (native && native.hits.length > 0) {
    return {
      hits: native.hits,
      stats: native.stats,
      searchedBy: native.searchedBy,
      queryUsed: native.queryUsed,
    };
  }

  // 2. Fallback if non-bundled translation selected
  const cleanRu = (ruWord || '').replace(/\u0301/g, '').trim();
  if (cleanRu.length >= 2) {
    const stem = cleanRu.length >= 6 ? cleanRu.slice(0, Math.max(4, cleanRu.length - 2)) : cleanRu;
    const ruHits = await searchBollsText(ruTranslation, stem, limit);
    if (ruHits.length > 0) {
      return {hits: ruHits, searchedBy: 'ru', queryUsed: stem};
    }
  }

  if (enGloss) {
    const primaryGloss = enGloss.split(/[,;/]/)[0]?.trim();
    if (primaryGloss && primaryGloss.length >= 2) {
      const enHits = await searchBollsText(parallelTranslation, primaryGloss, limit);
      if (enHits.length > 0) {
        return {hits: enHits, searchedBy: 'en', queryUsed: primaryGloss};
      }
    }
  }

  return {hits: [], searchedBy: 'ru', queryUsed: cleanRu || strongs || ''};
}

/** Fetches a single verse across multiple translations in parallel for Scholar Synopsis */
export async function fetchVerseMultiTranslation(
  book: number,
  chapter: number,
  verse: number,
  translationCodes: string[]
): Promise<Array<{code: string; text: string; dir: 'ltr' | 'rtl'}>> {
  const uniqueCodes = Array.from(new Set(translationCodes.filter(Boolean)));
  const results = await Promise.all(
    uniqueCodes.map(async (code) => {
      try {
        const rows = await fetchChapterRaw(code, book, chapter);
        const found = rows.find((r) => r.verse === verse);
        if (!found) return null;
        const plain = parseBollsVerseHtml(found.text).plainText;
        return {
          code,
          text: plain,
          dir: detectTextDirection(plain),
        };
      } catch {
        return null;
      }
    })
  );
  return results.filter((x): x is {code: string; text: string; dir: 'ltr' | 'rtl'} => Boolean(x && x.text));
}

/** GET /get-random-verse/{translation}/ */
export async function fetchRandomVerse(
  ruTranslation: string,
  parallelTranslation: string
): Promise<BibleVerseItem> {
  try {
    const res = await fetchWithTimeout(`${BOLLS_BASE}/get-random-verse/${encodeURIComponent(ruTranslation)}/`, {}, 7000);
    if (res.ok) {
      const v: RawBollsVerse = await res.json();
      if (v.book && v.chapter && v.verse) {
        const items = await fetchBatchVerses([[v.book, v.chapter, v.verse]], ruTranslation, parallelTranslation);
        if (items[0]) return items[0];
      }
    }
  } catch {
    // Fallback below
  }
  const list = Array.from(SEED_MAP.values());
  const pick = list[Math.floor(Math.random() * list.length)];
  const parsed = parseBollsVerseHtml(pick.ru);
  return {
    book: pick.book,
    chapter: pick.chapter,
    verse: pick.verse,
    ruText: parsed.plainText,
    ruTokens: parsed.tokens,
    parallelText: pick.en,
    parallelDir: 'ltr',
  };
}

/** GET /dictionary-definition/{dict}/{query}/ (checks offline IndexedDB first, preserves BDBT HTML structure) */
function cleanDictEntry(entry: BollsDictEntry): BollsDictEntry {
  return {
    ...entry,
    definition: normalizeLexiconDivineNames(entry.definition),
    transliteration: normalizeLexiconDivineNames(entry.transliteration),
    pronunciation: normalizeLexiconDivineNames(entry.pronunciation),
    short_definition: normalizeLexiconDivineNames(entry.short_definition),
  };
}

export async function fetchDictionaryDefinition(
  dict: 'BDBT' | string,
  query: string
): Promise<BollsDictEntry[]> {
  const cleanQ = query.trim();
  if (!cleanQ) return [];

  const v2Key = `${dict}:v2:${cleanQ.toLowerCase()}`;
  const localExact = await db.offlineDictEntries.get(v2Key);
  if (localExact) return [cleanDictEntry(localExact.entry)];

  try {
    const res = await fetchWithTimeout(
      `${BOLLS_BASE}/dictionary-definition/${encodeURIComponent(dict)}/${encodeURIComponent(cleanQ)}/`,
      {},
      7500
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    const entries: BollsDictEntry[] = data.slice(0, 6).map((item: Record<string, string>) =>
      cleanDictEntry({
        topic: item.topic || cleanQ,
        definition: (item.definition || '').trim(),
        lexeme: item.lexeme,
        transliteration: item.transliteration,
        pronunciation: item.pronunciation,
        short_definition: item.short_definition,
      })
    );
    if (entries.length > 0) {
      db.offlineDictEntries
        .bulkPut(
          entries.map((entry) => ({
            key: `${dict}:v2:${(entry.topic || cleanQ).toLowerCase()}`,
            dict,
            topic: entry.topic || cleanQ,
            entry,
          }))
        )
        .catch(() => {});
    }
    return entries;
  } catch {
    const legacy = await db.offlineDictEntries.get(`${dict}:${cleanQ.toLowerCase()}`);
    return legacy ? [cleanDictEntry(legacy.entry)] : [];
  }
}

/**
 * STRICTLY uses static files GET /static/translations/{translation}.zip (or .json fallback)
 * for offline caching into IndexedDB. NEVER paginates /get-text/!
 */
export async function downloadTranslationOffline(
  shortName: string,
  fullName: string,
  onProgress?: (pct: number, label: string) => void
): Promise<number> {
  onProgress?.(5, `Downloading ${shortName} archive...`);

  let jsonText = '';
  let sizeBytes = 0;
  let verses: RawBollsVerse[] = [];

  try {
    const localBundled = await loadOfflineBible(shortName);
    if (localBundled && localBundled.verses.length > 0) {
      verses = localBundled.verses.map((v) => ({book: v.b, chapter: v.c, verse: v.v, text: v.text}));
      sizeBytes = verses.length * 140;
      onProgress?.(45, `Loaded bundled ${shortName}...`);
    } else {
      throw new Error('Not bundled');
    }
  } catch {
    try {
      const zipRes = await fetch(`${BOLLS_BASE}/static/translations/${encodeURIComponent(shortName)}.zip`);
      if (!zipRes.ok) throw new Error('ZIP unavailable');
      const buf = new Uint8Array(await zipRes.arrayBuffer());
      sizeBytes = buf.byteLength;
      onProgress?.(35, 'Unpacking ZIP archive...');
      const files = unzipSync(buf);
      const jsonKey = Object.keys(files).find((k) => k.endsWith('.json')) ?? Object.keys(files)[0];
      if (!jsonKey) throw new Error('Empty ZIP');
      jsonText = strFromU8(files[jsonKey]);
    } catch {
      onProgress?.(20, `Downloading ${shortName} JSON...`);
      const jsonRes = await fetch(`${BOLLS_BASE}/static/translations/${encodeURIComponent(shortName)}.json`);
      if (!jsonRes.ok) throw new Error(`Could not download ${shortName}`);
      jsonText = await jsonRes.text();
      sizeBytes = new Blob([jsonText]).size;
    }
    verses = JSON.parse(jsonText);
  }
  if (!Array.isArray(verses) || verses.length === 0) {
    throw new Error('Translation archive was empty');
  }

  await db.offlineVerses.where('translation').equals(shortName).delete();
  const CHUNK = 2500;
  for (let i = 0; i < verses.length; i += CHUNK) {
    const slice = verses.slice(i, i + CHUNK).map((v) => ({
      key: `${shortName}:${v.book}:${v.chapter}:${v.verse}`,
      translation: shortName,
      book: v.book ?? 1,
      chapter: v.chapter ?? 1,
      verse: v.verse,
      text: normalizeTranslationVerseText(shortName, v.text ?? ''),
    }));
    await db.offlineVerses.bulkPut(slice);
    const pct = 55 + Math.round(((i + slice.length) / verses.length) * 43);
    onProgress?.(pct, `Saved ${Math.min(i + slice.length, verses.length)} / ${verses.length} verses`);
  }

  await db.offlineTranslations.put({
    shortName,
    fullName,
    verseCount: verses.length,
    downloadedAt: Date.now(),
    sizeBytes,
  });

  onProgress?.(100, 'Ready offline!');
  return verses.length;
}

export async function removeOfflineTranslation(shortName: string): Promise<void> {
  await db.offlineVerses.where('translation').equals(shortName).delete();
  await db.offlineTranslations.delete(shortName);
}

/** Downloads full static dictionary GET /static/dictionaries/{dict}.zip or .json (BDBT). */
export async function downloadDictionaryOffline(
  dict: 'BDBT',
  onProgress?: (pct: number, label: string) => void
): Promise<number> {
  onProgress?.(10, `Downloading ${dict} dictionary...`);
  let jsonText = '';

  try {
    const zipRes = await fetch(`${BOLLS_BASE}/static/dictionaries/${dict}.zip`);
    if (!zipRes.ok) throw new Error('Dict ZIP unavailable');
    const buf = new Uint8Array(await zipRes.arrayBuffer());
    onProgress?.(40, 'Unpacking dictionary...');
    const files = unzipSync(buf);
    const jsonKey = Object.keys(files).find((k) => k.endsWith('.json')) ?? Object.keys(files)[0];
    jsonText = strFromU8(files[jsonKey]);
  } catch {
    const res = await fetch(`${BOLLS_BASE}/static/dictionaries/${dict}.json`);
    if (!res.ok) throw new Error(`Could not download ${dict} dictionary`);
    jsonText = await res.text();
  }

  const entries: Array<Record<string, string>> = JSON.parse(jsonText);
  await db.offlineDictEntries.where('dict').equals(dict).delete();

  const CHUNK = 2000;
  for (let i = 0; i < entries.length; i += CHUNK) {
    const slice = entries.slice(i, i + CHUNK).map((e, idx) => {
      const topic = (e.topic || e.lexeme || `${idx}`).trim();
      return {
        key: `${dict}:v2:${topic.toLowerCase()}`,
        dict,
        topic,
        entry: {
          topic,
          definition: (e.definition || '').trim(),
          lexeme: e.lexeme,
          transliteration: e.transliteration,
          pronunciation: e.pronunciation,
          short_definition: e.short_definition,
        },
      };
    });
    await db.offlineDictEntries.bulkPut(slice);
    onProgress?.(
      50 + Math.round(((i + slice.length) / entries.length) * 48),
      `Indexing ${i + slice.length}/${entries.length} entries`
    );
  }

  await db.offlineDicts.put({
    dict,
    entryCount: entries.length,
    downloadedAt: Date.now(),
  });

  onProgress?.(100, 'Dictionary saved offline!');
  return entries.length;
}
