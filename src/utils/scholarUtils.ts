import {BibleVerseItem, BollsTranslationMeta, VerseAnnotation} from '../types';
import {BollsSearchHit} from '../services/bollsApi';
import {BOOK_MAP} from '../data/books';
import {getRuAutoStrongs} from '../services/ruNlpEngine';

export interface ChapterVocabStat {
  normalized: string;
  displayRu: string;
  count: number;
  verses: number[];
}

export interface ConcordanceBreakdown {
  total: number;
  otCount: number;
  ntCount: number;
  sections: Array<{label: string; count: number; pct: number}>;
  topBooks: Array<{bookId: number; nameEn: string; count: number}>;
}

export interface OriginalGlossEntry {
  lemma: string;
  translit: string;
  strongs: string;
  ruMatch: string;
  glossEn: string;
  grammarNote: string;
  crossRefs: Array<{book: number; chapter: number; verse: number; refEn: string; note: string}>;
}

export interface CuratedChapterExegesis {
  language: 'Hebrew' | 'Greek';
  languageCode: 'he' | 'el';
  verses: Record<number, {originalText: string; translit: string; keyTerms: OriginalGlossEntry[]}>;
}

const RUSSIAN_STOP_WORDS = new Set([
  'и', 'в', 'во', 'на', 'с', 'со', 'не', 'что', 'он', 'она', 'оно', 'они', 'как', 'а', 'но', 'к', 'ко',
  'по', 'из', 'у', 'о', 'об', 'от', 'за', 'же', 'то', 'бы', 'ли', 'для', 'при', 'до', 'над', 'под',
  'без', 'через', 'или', 'ни', 'да', 'если', 'тогда', 'так', 'вот', 'все', 'всё', 'всех', 'всем',
  'его', 'её', 'ее', 'их', 'им', 'ими', 'них', 'нем', 'нём', 'ней', 'ему', 'ей', 'меня', 'мне',
  'мной', 'тебя', 'тебе', 'тобой', 'нас', 'нам', 'нами', 'вас', 'вам', 'вами', 'себя', 'себе',
  'мой', 'моя', 'моё', 'мои', 'твой', 'твоя', 'наш', 'ваш', 'свой', 'этот', 'эта', 'это', 'эти',
  'тот', 'та', 'те', 'того', 'тому', 'тем', 'который', 'которая', 'которое', 'которые', 'кто',
  'был', 'была', 'было', 'были', 'будет', 'будут', 'есть', 'нет', 'уже', 'еще', 'ещё', 'же',
  'я', 'ты', 'мы', 'вы', 'же', 'ведь', 'ибо', 'потому', 'чтобы', 'чтоб', 'когда', 'где', 'куда',
  'только', 'даже', 'очень', 'много', 'там', 'тут', 'здесь', 'теперь', 'ныне', 'снова', 'опять',
  'сказал', 'говорит', 'говорил', 'стал', 'стали', 'перед', 'между', 'после', 'ради', 'против',
]);

export function normalizeRussianToken(word: string): string {
  return word
    .replace(/\u0301/g, '')
    .replace(/[^а-яА-ЯёЁ]/g, '')
    .toLowerCase()
    .replace(/ё/g, 'е');
}

/**
 * Pure vocabulary frequency analyzer across a loaded chapter.
 * Groups inflected/capitalized exact forms cleanly while filtering grammatical stop-words.
 */
export function analyzeChapterVocabulary(
  verses: BibleVerseItem[],
  limit = 14
): ChapterVocabStat[] {
  const map = new Map<string, {displayRu: string; count: number; verses: Set<number>}>();

  for (const v of verses) {
    for (const tok of v.ruTokens) {
      const norm = normalizeRussianToken(tok.clean);
      if (norm.length < 3 || RUSSIAN_STOP_WORDS.has(norm)) continue;
      const existing = map.get(norm);
      if (existing) {
        existing.count += 1;
        existing.verses.add(v.verse);
      } else {
        map.set(norm, {
          displayRu: tok.clean.toLowerCase(),
          count: 1,
          verses: new Set([v.verse]),
        });
      }
    }
  }

  return Array.from(map.entries())
    .map(([normalized, data]) => ({
      normalized,
      displayRu: data.displayRu,
      count: data.count,
      verses: Array.from(data.verses).sort((a, b) => a - b),
    }))
    .sort((a, b) => b.count - a.count || a.verses[0] - b.verses[0])
    .slice(0, limit);
}

/**
 * Checks whether a Russian word token matches the active scholar highlight target
 * (exact match or shared 4+ character stem prefix so case inflections also light up).
 */
export function tokenMatchesScholarHighlight(tokenClean: string, targetNormalized: string | null): boolean {
  if (!targetNormalized) return false;
  const norm = normalizeRussianToken(tokenClean);
  if (!norm) return false;
  if (norm === targetNormalized) return true;
  if (targetNormalized.length >= 4 && norm.length >= 4) {
    const stemLen = Math.min(targetNormalized.length, norm.length, Math.max(4, targetNormalized.length - 2));
    return norm.slice(0, stemLen) === targetNormalized.slice(0, stemLen);
  }
  return false;
}

/**
 * Computes Old/New Testament & canonical section distribution from Bolls concordance search hits.
 */
export function computeConcordanceStats(hits: BollsSearchHit[]): ConcordanceBreakdown {
  let otCount = 0;
  let ntCount = 0;
  const sectionCounts: Record<string, number> = {
    'Torah (Gen–Deut)': 0,
    'History (Josh–Esth)': 0,
    'Wisdom & Psalms': 0,
    'Prophets (Isa–Mal)': 0,
    'Gospels & Acts': 0,
    'Epistles & Rev': 0,
  };
  const bookCounts = new Map<number, number>();

  for (const h of hits) {
    if (h.book <= 39) otCount += 1;
    else ntCount += 1;

    if (h.book <= 5) sectionCounts['Torah (Gen–Deut)'] += 1;
    else if (h.book <= 17) sectionCounts['History (Josh–Esth)'] += 1;
    else if (h.book <= 22) sectionCounts['Wisdom & Psalms'] += 1;
    else if (h.book <= 39) sectionCounts['Prophets (Isa–Mal)'] += 1;
    else if (h.book <= 44) sectionCounts['Gospels & Acts'] += 1;
    else sectionCounts['Epistles & Rev'] += 1;

    bookCounts.set(h.book, (bookCounts.get(h.book) ?? 0) + 1);
  }

  const total = hits.length;
  const sections = Object.entries(sectionCounts)
    .filter(([, c]) => c > 0)
    .map(([label, count]) => ({
      label,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    }));

  const topBooks = Array.from(bookCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([bookId, count]) => ({
      bookId,
      nameEn: BOOK_MAP.get(bookId)?.nameEn ?? `Book ${bookId}`,
      count,
    }));

  return {total, otCount, ntCount, sections, topBooks};
}

/**
 * Chooses the best original-language Bolls translation short_name for a given book:
 * OT (1..39) -> Hebrew (WLC / WLCa / OSMHB / DHNT)
 * NT (40..66) -> Greek (TISCH / SBLGNT / TR / NTGT / BYZ / WHNU)
 */
export function getOriginalTranslationCandidates(
  bookId: number,
  availableTranslations: BollsTranslationMeta[]
): {
  isHebrew: boolean;
  label: string;
  dir: 'rtl' | 'ltr';
  candidates: string[];
} {
  const isHebrew = bookId <= 39;
  const availableSet = new Set(availableTranslations.map((t) => t.short_name));
  const preferred = isHebrew
    ? ['WLCa', 'WLC', 'OSMHB', 'WLCM', 'LXX']
    : ['SBLGNT', 'TISCH', 'TR', 'NTGT', 'BYZ', 'WHNU', 'NESTLE'];

  const matching = preferred.filter((code) => availableSet.has(code));
  // Also search by language string if Bolls renames short codes
  if (matching.length === 0 && availableTranslations.length > 0) {
    const langHint = isHebrew ? /hebrew|עברית/i : /greek|ελληνικ|koine/i;
    for (const t of availableTranslations) {
      if (langHint.test(t.language) || langHint.test(t.full_name)) {
        matching.push(t.short_name);
      }
    }
  }

  return {
    isHebrew,
    label: isHebrew ? 'Biblical Hebrew (OT)' : 'Koine Greek (NT)',
    dir: isHebrew ? 'rtl' : 'ltr',
    candidates: matching.length > 0 ? matching : preferred.slice(0, 3),
  };
}

export interface ParsedOriginalToken {
  word: string;
  morphCode?: string;
  morphLabel?: string;
  strongs?: string;
}

export interface ParsedOriginalVerse {
  cleanText: string;
  tokens: ParsedOriginalToken[];
}

const GREEK_POS_MAP: Record<string, string> = {
  N: 'Noun',
  V: 'Verb',
  A: 'Adjective',
  T: 'Article',
  P: 'Pronoun',
  R: 'Relative Pronoun',
  D: 'Demonstrative',
  C: 'Reciprocal Pronoun',
  F: 'Reflexive Pronoun',
  I: 'Interrogative',
  X: 'Indefinite',
  PREP: 'Preposition',
  CONJ: 'Conjunction',
  ADV: 'Adverb',
  PRT: 'Particle',
  INJ: 'Interjection',
  COND: 'Conditional',
  HEB: 'Hebrew Loanword',
};

const CASE_MAP: Record<string, string> = {
  N: 'Nominative',
  G: 'Genitive',
  D: 'Dative',
  A: 'Accusative',
  V: 'Vocative',
};

const NUM_MAP: Record<string, string> = {S: 'Singular', P: 'Plural'};
const GEN_MAP: Record<string, string> = {M: 'Masculine', F: 'Feminine', N: 'Neuter'};
const TENSE_MAP: Record<string, string> = {
  P: 'Present',
  I: 'Imperfect',
  F: 'Future',
  A: 'Aorist',
  R: 'Perfect',
  L: 'Pluperfect',
};
const VOICE_MAP: Record<string, string> = {A: 'Active', M: 'Middle', P: 'Passive', E: 'Mid/Pass'};
const MOOD_MAP: Record<string, string> = {
  I: 'Indicative',
  S: 'Subjunctive',
  O: 'Optative',
  M: 'Imperative',
  N: 'Infinitive',
  P: 'Participle',
};

/**
 * Decodes Robinson Biblical Greek morphology codes (e.g. N-DSF, V-IAI-3S, T-NSM, PREP)
 * into concise, readable seminary grammar descriptions.
 */
export function decodeGreekMorphTag(code: string): string {
  const upper = code.trim().toUpperCase();
  if (GREEK_POS_MAP[upper]) return GREEK_POS_MAP[upper];

  const parts = upper.split('-');
  const pos = GREEK_POS_MAP[parts[0]] ?? parts[0];
  if (parts.length < 2) return pos;

  if (parts[0] === 'V') {
    const tvm = parts[1] || '';
    const tense = TENSE_MAP[tvm[0]] ?? '';
    const voice = VOICE_MAP[tvm[1]] ?? '';
    const mood = MOOD_MAP[tvm[2]] ?? '';
    const extra = parts[2]
      ? /^[1-3][SP]$/.test(parts[2])
        ? `${parts[2][0]}p ${NUM_MAP[parts[2][1]] ?? ''}`
        : [CASE_MAP[parts[2][0]], NUM_MAP[parts[2][1]], GEN_MAP[parts[2][2]]].filter(Boolean).join(' ')
      : '';
    return [pos, [tense, voice, mood].filter(Boolean).join(' '), extra].filter(Boolean).join(' · ');
  }

  const cng = parts[1] || '';
  const details = [CASE_MAP[cng[0]], NUM_MAP[cng[1]], GEN_MAP[cng[2]]].filter(Boolean).join(' ');
  return details ? `${pos} · ${details}` : pos;
}

/**
 * Parses raw Bolls original-language HTML (SBLGNT, TR, TISCH, WLC, WLCa) into pristine Greek/Hebrew text
 * plus individual tokens with cleanly extracted Strong's numbers & Robinson Greek morphology tags.
 */
export function parseOriginalVerseTokens(rawHtml: string): ParsedOriginalVerse {
  if (!rawHtml) return {cleanText: '', tokens: []};

  // Mark <S>...</S> and <m>...</m> tags with safe delimiters before stripping HTML
  const normalized = rawHtml
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<S>\s*([HG]?\d{1,5})\s*<\/S>/gi, '|$1|')
    .replace(/<(?:S|m)>\s*([A-Z][A-Z0-9-]{1,14})\s*<\/(?:S|m)>/gi, '{$1}')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();

  const isHebrewVerse = /[\u0590-\u05FF]/.test(normalized);
  const rawWords = normalized.split(/\s+/).filter(Boolean);
  const tokens: ParsedOriginalToken[] = [];

  const formatStrongs = (raw: string): string => {
    const clean = raw.trim().toUpperCase();
    if (/^[HG]\d+$/.test(clean)) return clean;
    return `${isHebrewVerse ? 'H' : 'G'}${clean}`;
  };

  // Safari-safe (no lookbehind): strips trailing Robinson morph code (e.g. PREP, N-DSF, V-IAI-3S, ADV-N)
  const robinsonSuffixRegex =
    /^(.*?)(?:\{([A-Z][A-Z0-9-]{1,14})\}|((?:PREP|CONJ|ADV|PRT|INJ|COND|HEB|ARAM)(?:-[A-Z0-9]{1,4})?|(?:[NVATPRDCFIX](?:-[A-Z0-9]{1,6}){1,3})))([,;:.·?!—»"'׃־]*)$/;

  // Strips trailing inline Strong's numbers glued directly to Greek/Hebrew words (e.g. Ἐν1722, λόγος,3056, בְּרֵאשִׁית7225)
  const strongsSuffixRegex =
    /^(.*[^\x00-\x7F][,;:.·?!—»"'׃־]*|)(?:[HG]?(\d{1,5}))([,;:.·?!—»"'׃־]*)$/;

  for (const chunk of rawWords) {
    let working = chunk;
    let strongs: string | undefined;
    let morphCode: string | undefined;

    // 1. Extract explicit |G3056| or |3056| tags from <S>...</S>
    const strongsDelimMatch = working.match(/\|([HG]?\d{1,5})\|/i);
    if (strongsDelimMatch) {
      strongs = formatStrongs(strongsDelimMatch[1]);
      working = working.replace(/\|[HG]?\d{1,5}\|/gi, '');
    }

    // 2. Extract trailing Robinson morphology tag (e.g. PREP, N-DSF, V-IAI-3S, T-NSM)
    const morphMatch = working.match(robinsonSuffixRegex);
    if (morphMatch) {
      const prefix = morphMatch[1] || '';
      const hasNonAsciiOrDigits = /[^\x00-\x7F]|\d/.test(prefix) || prefix === '';
      if (hasNonAsciiOrDigits) {
        morphCode = (morphMatch[2] || morphMatch[3] || '').trim().toUpperCase();
        working = `${prefix}${morphMatch[4] || ''}`.trim();
      }
    }

    // 3. Extract inline numeric Strong's numbers glued to Greek/Hebrew words (loop in case of compound Hebrew tags)
    for (let pass = 0; pass < 3; pass++) {
      const inlineStrongsMatch = working.match(strongsSuffixRegex);
      if (!inlineStrongsMatch) break;
      const prefix = inlineStrongsMatch[1] || '';
      // Avoid stripping pure ASCII numbers unless standalone after a word
      if (!prefix && !morphCode && tokens.length === 0) break;
      if (!strongs) strongs = formatStrongs(inlineStrongsMatch[2]);
      working = `${prefix}${inlineStrongsMatch[3] || ''}`.trim();
    }

    // Fallback cleanup for any remaining brace/pipe metadata
    working = working.replace(/\{[^}]+\}/g, '').replace(/\|[^|]+\|/g, '').trim();
    if (!working) {
      if (tokens.length > 0 && (morphCode || strongs)) {
        const prev = tokens[tokens.length - 1];
        if (strongs && !prev.strongs) prev.strongs = strongs;
        if (morphCode && !prev.morphCode) {
          prev.morphCode = morphCode;
          prev.morphLabel = decodeGreekMorphTag(morphCode);
        }
      }
      continue;
    }

    tokens.push({
      word: working,
      strongs,
      morphCode,
      morphLabel: morphCode ? decodeGreekMorphTag(morphCode) : undefined,
    });
  }

  return {
    cleanText: tokens.map((t) => t.word).join(' '),
    tokens,
  };
}

/**
 * Curated professor-grade original-text glosses & cross-reference chains for flagship chapters
 * so Scholar Mode delivers immediate linguistic depth even offline or without inline Strong's tags.
 */
export const CURATED_ORIGINAL_EXEGESIS: Record<string, CuratedChapterExegesis> = {
  '43:1': {
    language: 'Greek',
    languageCode: 'el',
    verses: {
      1: {
        originalText: 'Ἐν ἀρχῇ ἦν ὁ Λόγος, καὶ ὁ Λόγος ἦν πρὸς τὸν Θεόν, καὶ Θεὸς ἦν ὁ Λόγος.',
        translit: 'En archē ēn ho Logos, kai ho Logos ēn pros ton Theon, kai Theos ēn ho Logos.',
        keyTerms: [
          {
            lemma: 'Λόγος',
            translit: 'Lógos',
            strongs: 'G3056',
            ruMatch: 'слово',
            glossEn: 'Word, Reason, Divine Expression, Living Speech',
            grammarNote: 'Nominative singular masc. — echoes Gen 1:1 (Creation by speech) & Prov 8 (Wisdom).',
            crossRefs: [
              {book: 1, chapter: 1, verse: 1, refEn: 'Genesis 1:1', note: 'Parallel opening "In the beginning" (Bereshit / En archē)'},
              {book: 19, chapter: 33, verse: 6, refEn: 'Psalm 33:6', note: 'By the Word of the LORD the heavens were made'},
              {book: 62, chapter: 1, verse: 1, refEn: '1 John 1:1', note: 'The Word of life heard and seen'},
              {book: 66, chapter: 19, verse: 13, refEn: 'Revelation 19:13', note: 'His name is called The Word of God'},
            ],
          },
          {
            lemma: 'ἀρχή',
            translit: 'archḗ',
            strongs: 'G746',
            ruMatch: 'начале',
            glossEn: 'Beginning, origin, first principle',
            grammarNote: 'Dative singular fem. without article — timeless primordial origin.',
            crossRefs: [
              {book: 1, chapter: 1, verse: 1, refEn: 'Genesis 1:1', note: 'LXX renders Bereshit identically: En archē'},
              {book: 51, chapter: 1, verse: 17, refEn: 'Colossians 1:17', note: 'He is before all things'},
            ],
          },
          {
            lemma: 'Θεός',
            translit: 'Theós',
            strongs: 'G2316',
            ruMatch: 'бога',
            glossEn: 'God, Deity',
            grammarNote: 'Anarthrous predicate nominative before verb (Colwell rule): qualitative deity without collapsing personhood.',
            crossRefs: [
              {book: 43, chapter: 20, verse: 28, refEn: 'John 20:28', note: 'Inclusio of John’s Gospel: "My Lord and my God"'},
              {book: 58, chapter: 1, verse: 3, refEn: 'Hebrews 1:3', note: 'Exact imprint of His nature'},
            ],
          },
        ],
      },
      4: {
        originalText: 'ἐν αὐτῷ ζωὴ ἦν, καὶ ἡ ζωὴ ἦν τὸ φῶς τῶν ἀνθρώπων·',
        translit: 'en autō zōē ēn, kai hē zōē ēn to phōs tōn anthrōpōn;',
        keyTerms: [
          {
            lemma: 'ζωή',
            translit: 'zōḗ',
            strongs: 'G2222',
            ruMatch: 'жизнь',
            glossEn: 'Life (spiritual, eternal vitality — contrasted with bios)',
            grammarNote: 'John uses zōē 36 times to describe divine, uncreated life.',
            crossRefs: [
              {book: 19, chapter: 36, verse: 9, refEn: 'Psalm 36:9', note: 'With You is the fountain of life; in Your light we see light'},
              {book: 43, chapter: 14, verse: 6, refEn: 'John 14:6', note: 'I am the way, the truth, and the life'},
            ],
          },
          {
            lemma: 'φῶς',
            translit: 'phōs',
            strongs: 'G5457',
            ruMatch: 'свет',
            glossEn: 'Light, illumination, moral radiance',
            grammarNote: 'Neuter noun linked with darkness (skotia) in v.5.',
            crossRefs: [
              {book: 1, chapter: 1, verse: 3, refEn: 'Genesis 1:3', note: 'Let there be light'},
              {book: 43, chapter: 8, verse: 12, refEn: 'John 8:12', note: 'I am the light of the world'},
            ],
          },
        ],
      },
      5: {
        originalText: 'καὶ τὸ φῶς ἐν τῇ σκοτίᾳ φαίνει, καὶ ἡ σκοτία αὐτὸ οὐ κατέλαβεν.',
        translit: 'kai to phōs en tē skotia phainei, kai hē skotia auto ou katelaben.',
        keyTerms: [
          {
            lemma: 'καταλαμβάνω',
            translit: 'katalambánō',
            strongs: 'G2638',
            ruMatch: 'объяла',
            glossEn: 'Overcome, extinguish, seize — OR comprehend, grasp',
            grammarNote: 'Deliberate Johannine double-entendre: Russian SYNOD uses "объяла", BTI/NRT often use "поглотила/одолела".',
            crossRefs: [
              {book: 43, chapter: 12, verse: 35, refEn: 'John 12:35', note: 'Same verb: lest darkness overtake (katalabē) you'},
              {book: 62, chapter: 2, verse: 8, refEn: '1 John 2:8', note: 'The darkness is passing away and the true light shines'},
            ],
          },
        ],
      },
      14: {
        originalText: 'Καὶ ὁ Λόγος σὰρξ ἐγένετο καὶ ἐσκήνωσεν ἐν ἡμῖν, καὶ ἐθεασάμεθα τὴν δόξαν αὐτοῦ...',
        translit: 'Kai ho Logos sarx egeneto kai eskēnōsen en hēmin, kai etheasametha tēn doxan autou...',
        keyTerms: [
          {
            lemma: 'σκηνόω',
            translit: 'skēnóō',
            strongs: 'G4637',
            ruMatch: 'обитал',
            glossEn: 'Pitched His tent, tabernacled among us',
            grammarNote: 'Alludes to Hebrew Shekinah / Mishkan (Tabernacle of Exodus 40:34).',
            crossRefs: [
              {book: 2, chapter: 40, verse: 34, refEn: 'Exodus 40:34', note: 'The glory of the LORD filled the tabernacle'},
              {book: 66, chapter: 21, verse: 3, refEn: 'Revelation 21:3', note: 'The dwelling place (skēnē) of God is with humanity'},
            ],
          },
        ],
      },
    },
  },
  '1:1': {
    language: 'Hebrew',
    languageCode: 'he',
    verses: {
      1: {
        originalText: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃',
        translit: "Bə-rēšîṯ bārāʾ ʾĕlōhîm ʾēṯ haš-šāmayim wə-ʾēṯ hā-ʾāreṣ.",
        keyTerms: [
          {
            lemma: 'בָּרָא',
            translit: 'bārāʾ',
            strongs: 'H1254',
            ruMatch: 'сотворил',
            glossEn: 'Created (exclusively used with God as subject in the Hebrew Bible)',
            grammarNote: 'Qal perfect 3rd masc. sing. — denotes effortless divine creation, never human crafting.',
            crossRefs: [
              {book: 19, chapter: 51, verse: 10, refEn: 'Psalm 51:10', note: 'Create (bārāʾ) in me a clean heart, O God'},
              {book: 23, chapter: 40, verse: 28, refEn: 'Isaiah 40:28', note: 'The Creator of the ends of the earth'},
              {book: 43, chapter: 1, verse: 1, refEn: 'John 1:1', note: 'New Testament echo of Genesis 1:1'},
            ],
          },
          {
            lemma: 'אֱלֹהִים',
            translit: 'ʾĕlōhîm',
            strongs: 'H430',
            ruMatch: 'бог',
            glossEn: 'God (plural of majesty paired with singular verb bārāʾ)',
            grammarNote: 'Grammatically plural noun + singular verb emphasizes supreme majesty & unity.',
            crossRefs: [
              {book: 5, chapter: 6, verse: 4, refEn: 'Deuteronomy 6:4', note: 'Hear O Israel, the LORD our God is one'},
            ],
          },
        ],
      },
      2: {
        originalText: 'וְהָאָרֶץ הָיְתָה תֹהוּ וָבֹהוּ וְחֹשֶׁךְ עַל־פְּנֵי תְהוֹם וְרוּחַ אֱלֹהִים מְרַחֶפֶת עַל־פְּנֵי הַמָּיִם׃',
        translit: 'wə-hā-ʾāreṣ hāyəṯāh ṯōhû wā-ḇōhû wə-ḥōšeḵ ʿal-pənê ṯəhôm wə-rûaḥ ʾĕlōhîm məraḥepeṯ ʿal-pənê ham-māyim.',
        keyTerms: [
          {
            lemma: 'רוּחַ',
            translit: 'rûaḥ',
            strongs: 'H7307',
            ruMatch: 'дух',
            glossEn: 'Spirit, Breath, Wind — parallel to Greek Pneuma & Russian Дух/дыхание',
            grammarNote: 'Paired with məraḥepeṯ ("hovering/fluttering" like an eagle over its nest, Deut 32:11).',
            crossRefs: [
              {book: 5, chapter: 32, verse: 11, refEn: 'Deuteronomy 32:11', note: 'Same rare verb "hovering" (raḥap) over young'},
              {book: 19, chapter: 104, verse: 30, refEn: 'Psalm 104:30', note: 'You send forth Your Spirit, they are created'},
            ],
          },
        ],
      },
      3: {
        originalText: 'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי־אוֹר׃',
        translit: 'way-yōʾmer ʾĕlōhîm yəhî ʾôr way-hî ʾôr.',
        keyTerms: [
          {
            lemma: 'אוֹר',
            translit: 'ʾôr',
            strongs: 'H216',
            ruMatch: 'свет',
            glossEn: 'Light, dawn, spiritual illumination',
            grammarNote: 'Jussive command yəhî ʾôr ("Let light be") followed by immediate fulfillment way-hî ʾôr.',
            crossRefs: [
              {book: 47, chapter: 4, verse: 6, refEn: '2 Corinthians 4:6', note: 'God who said "Let light shine out of darkness"'},
              {book: 19, chapter: 27, verse: 1, refEn: 'Psalm 27:1', note: 'The LORD is my light and my salvation'},
            ],
          },
        ],
      },
    },
  },
  '19:23': {
    language: 'Hebrew',
    languageCode: 'he',
    verses: {
      1: {
        originalText: 'מִזְמוֹר לְדָוִד יְהוָה רֹעִי לֹא אֶחְסָר׃',
        translit: 'Mizmôr lə-Ḏāwiḏ; YHWH rōʿî lōʾ ʾeḥsār.',
        keyTerms: [
          {
            lemma: 'רֹעֶה',
            translit: 'rōʿeh',
            strongs: 'H7462',
            ruMatch: 'пастырь',
            glossEn: 'Shepherd, One who tends, feeds, and guards',
            grammarNote: 'Active participle with 1st-person suffix ("my shepherding One") — ongoing relationship.',
            crossRefs: [
              {book: 43, chapter: 10, verse: 11, refEn: 'John 10:11', note: 'I am the Good Shepherd'},
              {book: 26, chapter: 34, verse: 11, refEn: 'Ezekiel 34:11', note: 'I Myself will search for My sheep'},
            ],
          },
        ],
      },
      4: {
        originalText: 'גַּם כִּי־אֵלֵךְ בְּגֵיא צַלְמָוֶת לֹא־אִירָא רָע כִּי־אַתָּה עִמָּדִי...',
        translit: 'Gam kî-ʾēlēḵ bə-ḡêʾ ṣalmāweṯ lōʾ-ʾîrāʾ rāʿ kî-ʾattāh ʿimmāḏî...',
        keyTerms: [
          {
            lemma: 'צַלְמָוֶת',
            translit: 'ṣalmāweṯ',
            strongs: 'H6757',
            ruMatch: 'смертной',
            glossEn: 'Deepest darkness / shadow of death',
            grammarNote: 'Note the pivot of the entire Psalm right here: David shifts from "He" (vv.1–3) to direct "You" (vv.4–5)!',
            crossRefs: [
              {book: 23, chapter: 9, verse: 2, refEn: 'Isaiah 9:2', note: 'Those in the land of deep darkness have seen a great light'},
              {book: 40, chapter: 4, verse: 16, refEn: 'Matthew 4:16', note: 'Quoted in Jesus’ Galilean ministry'},
            ],
          },
        ],
      },
    },
  },
  '40:5': {
    language: 'Greek',
    languageCode: 'el',
    verses: {
      3: {
        originalText: 'Μακάριοι οἱ πτωχοὶ τῷ πνεύματι, ὅτι αὐτῶν ἐστιν ἡ βασιλεία τῶν οὐρανῶν.',
        translit: 'Makarioi hoi ptōchoi tō pneumati, hoti autōn estin hē basileia tōn ouranōn.',
        keyTerms: [
          {
            lemma: 'μακάριος',
            translit: 'makários',
            strongs: 'G3107',
            ruMatch: 'блаженны',
            glossEn: 'Blessed, deeply flourishing, spiritually fortunate (echoes Hebrew ʾašrê of Psalm 1:1)',
            grammarNote: 'Predicate adjective placed first for emphatic liturgical cadence across all 9 Beatitudes.',
            crossRefs: [
              {book: 19, chapter: 1, verse: 1, refEn: 'Psalm 1:1', note: 'LXX opens Psalm 1 with the exact same word: Makarios'},
              {book: 42, chapter: 6, verse: 20, refEn: 'Luke 6:20', note: 'Parallel Beatitudes on the plain'},
            ],
          },
        ],
      },
    },
  },
  '45:8': {
    language: 'Greek',
    languageCode: 'el',
    verses: {
      1: {
        originalText: 'Οὐδὲν ἄρα νῦν κατάκριμα τοῖς ἐν Χριστῷ Ἰησοῦ.',
        translit: 'Ouden ara nyn katakrima tois en Christō Iēsou.',
        keyTerms: [
          {
            lemma: 'κατάκριμα',
            translit: 'katákrima',
            strongs: 'G2631',
            ruMatch: 'осуждения',
            glossEn: 'Condemnation, penal sentence',
            grammarNote: 'Emphatic negative Ouden ("Not one single bit") stands first in the Greek sentence.',
            crossRefs: [
              {book: 43, chapter: 5, verse: 24, refEn: 'John 5:24', note: 'Does not come into judgment, has passed from death to life'},
            ],
          },
        ],
      },
    },
  },
  '46:13': {
    language: 'Greek',
    languageCode: 'el',
    verses: {
      4: {
        originalText: 'Ἡ ἀγάπη μακροθυμεῖ, χρηστεύεται ἡ ἀγάπη, οὐ ζηλοῖ, ἡ ἀγάπη οὐ περπερεύεται, οὐ φυσιοῦται...',
        translit: 'Hē agapē makrothymei, chrēsteuetai hē agapē, ou zēloi...',
        keyTerms: [
          {
            lemma: 'ἀγάπη',
            translit: 'agápē',
            strongs: 'G26',
            ruMatch: 'любовь',
            glossEn: 'Self-giving covenant love (described by 15 active verbs, not adjectives!)',
            grammarNote: 'Notice Paul uses verbs (makrothymei = suffers long), showing love is action, not mere feeling.',
            crossRefs: [
              {book: 62, chapter: 4, verse: 8, refEn: '1 John 4:8', note: 'God is love (ho Theos agapē estin)'},
            ],
          },
        ],
      },
    },
  },
};

export interface ConciseStrongsRoot {
  strongs: string;
  language: 'Hebrew' | 'Greek';
  lemma: string;
  translit: string;
  coreMeaning: string;
  insight: string;
  ruStems: string[];
  enKeyword: string;
}

export const CURATED_STRONGS_ROOTS: ConciseStrongsRoot[] = [
  // Greek (NT)
  {strongs: 'G3056', language: 'Greek', lemma: 'Λόγος', translit: 'Lógos', coreMeaning: 'Word, divine speech, living reason', insight: 'John opens with the exact Greek term philosophers used for cosmic order—and reveals it is a Person.', ruStems: ['слов', 'слове'], enKeyword: 'Word'},
  {strongs: 'G746', language: 'Greek', lemma: 'ἀρχή', translit: 'archḗ', coreMeaning: 'Beginning, origin, first principle', insight: 'Echoes the Greek Septuagint opening of Genesis 1:1 ("En archē"), linking new creation to Genesis.', ruStems: ['начал'], enKeyword: 'beginning'},
  {strongs: 'G2316', language: 'Greek', lemma: 'Θεός', translit: 'Theós', coreMeaning: 'God, supreme Deity', insight: 'In John 1:1c, placing Theos before the verb stresses divine essence without blurring Father and Son.', ruStems: ['бог', 'бож'], enKeyword: 'God'},
  {strongs: 'G2222', language: 'Greek', lemma: 'ζωή', translit: 'zōḗ', coreMeaning: 'Eternal, spiritual vitality (not mere biology)', insight: 'Greek distinguishes bios (physical existence) from zōē (abundant, uncreated divine life).', ruStems: ['жизн', 'жив'], enKeyword: 'life'},
  {strongs: 'G5457', language: 'Greek', lemma: 'φῶς', translit: 'phōs', coreMeaning: 'Light, illumination, moral radiance', insight: 'Root of English "photo" and "phosphorus"—in Scripture, light actively exposes and overcomes darkness.', ruStems: ['свет', 'свеч', 'просвет'], enKeyword: 'light'},
  {strongs: 'G4653', language: 'Greek', lemma: 'σκοτία', translit: 'skotía', coreMeaning: 'Darkness, spiritual blindness', insight: 'John contrasts skotia with phōs: darkness cannot extinguish or even comprehend the light.', ruStems: ['тьм', 'темн'], enKeyword: 'darkness'},
  {strongs: 'G26', language: 'Greek', lemma: 'ἀγάπη', translit: 'agápē', coreMeaning: 'Self-giving, covenant love', insight: 'In 1 Cor 13 Paul defines agapē with 15 action verbs, not adjectives—biblical love is a choice in action.', ruStems: ['любов', 'люб'], enKeyword: 'love'},
  {strongs: 'G5485', language: 'Greek', lemma: 'χάρις', translit: 'cháris', coreMeaning: 'Grace, unmerited favor, joyful gift', insight: 'Shares a root with chara (joy)—grace is God’s delight-filled generosity, never a cold transaction.', ruStems: ['благодат', 'милост'], enKeyword: 'grace'},
  {strongs: 'G225', language: 'Greek', lemma: 'ἀλήθεια', translit: 'alḗtheia', coreMeaning: 'Truth, reality unveiled', insight: 'Literally "un-concealment" (a- + lēthē)—truth is reality brought out of hiding into the open.', ruStems: ['истин', 'правд'], enKeyword: 'truth'},
  {strongs: 'G4102', language: 'Greek', lemma: 'πίστις', translit: 'pístis', coreMeaning: 'Faith, steadfast trust, loyalty', insight: 'Means active relational faithfulness—not merely agreeing with an idea, but entrusting your life.', ruStems: ['вер', 'веру'], enKeyword: 'faith'},
  {strongs: 'G1515', language: 'Greek', lemma: 'εἰρήνη', translit: 'eirḗnē', coreMeaning: 'Peace, wholeness, harmony', insight: 'Translates Hebrew Shalom—not merely the absence of conflict, but deep restoration and well-being.', ruStems: ['мир'], enKeyword: 'peace'},
  {strongs: 'G4151', language: 'Greek', lemma: 'πνεῦμα', translit: 'pneûma', coreMeaning: 'Spirit, breath, living wind', insight: 'Exact counterpart of Hebrew ruaḥ; Jesus uses its double meaning ("wind / Spirit") in John 3:8.', ruStems: ['дух', 'душ'], enKeyword: 'Spirit'},
  {strongs: 'G2588', language: 'Greek', lemma: 'καρδία', translit: 'kardía', coreMeaning: 'Heart, inner mind, will & emotions', insight: 'In biblical thought the heart is not just feelings—it is the command center of thought, memory, and choice.', ruStems: ['сердц', 'сердеч'], enKeyword: 'heart'},
  {strongs: 'G3598', language: 'Greek', lemma: 'ὁδός', translit: 'hodós', coreMeaning: 'Way, road, manner of life', insight: 'Early followers of Jesus were first called people of "The Way" (Acts 9:2)—faith as a daily walk.', ruStems: ['пут', 'дорог', 'стез'], enKeyword: 'way'},
  {strongs: 'G3107', language: 'Greek', lemma: 'μακάριος', translit: 'makários', coreMeaning: 'Blessed, deeply flourishing', insight: 'Opens both the Septuagint Psalm 1 and all 9 Beatitudes—inner flourishing rooted in God’s presence.', ruStems: ['блажен'], enKeyword: 'blessed'},
  {strongs: 'G932', language: 'Greek', lemma: 'βασιλεία', translit: 'basileía', coreMeaning: 'Kingdom, royal reign', insight: 'Points first to God’s active reign rather than a territory on a map.', ruStems: ['царств'], enKeyword: 'kingdom'},
  {strongs: 'G1391', language: 'Greek', lemma: 'δόξα', translit: 'dóxa', coreMeaning: 'Glory, radiant splendor, honor', insight: 'Translates Hebrew kavod ("weight/substance")—God’s tangible, luminous presence.', ruStems: ['слав', 'прослав'], enKeyword: 'glory'},
  {strongs: 'G5479', language: 'Greek', lemma: 'χαρά', translit: 'chará', coreMeaning: 'Joy, deep gladness', insight: 'Closely kin to charis (grace): joy is the natural response to receiving undeserved grace.', ruStems: ['радост', 'раду'], enKeyword: 'joy'},
  {strongs: 'G1680', language: 'Greek', lemma: 'ἐλπίς', translit: 'elpís', coreMeaning: 'Hope, confident expectation', insight: 'Never means wishful guessing ("I hope so"); in the NT it means anchored certainty in God’s promise.', ruStems: ['надежд', 'наде'], enKeyword: 'hope'},
  {strongs: 'G4991', language: 'Greek', lemma: 'σωτηρία', translit: 'sōtēría', coreMeaning: 'Salvation, rescue, healing wholeness', insight: 'Covers both eternal deliverance and present restoration—same root as "to heal / make whole".', ruStems: ['спас'], enKeyword: 'salvation'},
  {strongs: 'G3772', language: 'Greek', lemma: 'οὐρανός', translit: 'ouranós', coreMeaning: 'Heaven, sky, realm of God', insight: 'Often plural in Matthew ("heavens"), echoing Hebrew shamayim.', ruStems: ['неб'], enKeyword: 'heaven'},
  {strongs: 'G1093', language: 'Greek', lemma: 'γῆ', translit: 'gē', coreMeaning: 'Earth, land, soil', insight: 'Root of "geography" and "geology"—can mean the whole globe or a promised land.', ruStems: ['земл'], enKeyword: 'earth'},
  {strongs: 'G444', language: 'Greek', lemma: 'ἄνθρωπος', translit: 'ánthrōpos', coreMeaning: 'Human being, mankind', insight: 'Inclusive of all humanity (root of "anthropology"); distinct from anēr (male).', ruStems: ['человек', 'люд'], enKeyword: 'man'},
  {strongs: 'G2962', language: 'Greek', lemma: 'κύριος', translit: 'kýrios', coreMeaning: 'Lord, Master, Sovereign', insight: 'The Septuagint used Kyrios over 6,000 times to render God’s covenant name YHWH.', ruStems: ['господ'], enKeyword: 'Lord'},
  {strongs: 'G5207', language: 'Greek', lemma: 'υἱός', translit: 'huiós', coreMeaning: 'Son, heir, bearer of likeness', insight: 'In Semitic idiom, "son of peace/light" means someone whose character reflects that quality.', ruStems: ['сын'], enKeyword: 'Son'},
  {strongs: 'G3962', language: 'Greek', lemma: 'πατήρ', translit: 'patḗr', coreMeaning: 'Father, source, loving protector', insight: 'Jesus addressed God intimately as Abba/Patēr—inviting believers into family closeness.', ruStems: ['отец', 'отц', 'отч'], enKeyword: 'Father'},
  {strongs: 'G40', language: 'Greek', lemma: 'ἅγιος', translit: 'hágios', coreMeaning: 'Holy, set apart, sacred', insight: 'Core idea is "distinct and dedicated to God"—not distant coldness, but radiant purity.', ruStems: ['свят'], enKeyword: 'holy'},
  {strongs: 'G4335', language: 'Greek', lemma: 'προσευχή', translit: 'proseuchḗ', coreMeaning: 'Prayer, turning toward God', insight: 'Combines pros (face-to-face toward) + euchē (vow/wish)—drawing near to God in trust.', ruStems: ['молитв', 'моли'], enKeyword: 'prayer'},
  {strongs: 'G4678', language: 'Greek', lemma: 'σοφία', translit: 'sophía', coreMeaning: 'Wisdom, skillful insight for living', insight: 'Biblical wisdom is practical artistry in living well before God, not abstract trivia.', ruStems: ['мудр'], enKeyword: 'wisdom'},
  {strongs: 'G4166', language: 'Greek', lemma: 'ποιμήν', translit: 'poimḗn', coreMeaning: 'Shepherd, guardian, guide', insight: 'Links Jesus ("Good Shepherd") directly to Psalm 23 ("The LORD is my Shepherd").', ruStems: ['пастыр'], enKeyword: 'shepherd'},
  {strongs: 'G3686', language: 'Greek', lemma: 'ὄνομα', translit: 'ónoma', coreMeaning: 'Name, character, revealed authority', insight: 'In Scripture, a "name" sums up a person’s entire reputation, presence, and character.', ruStems: ['имя', 'имен'], enKeyword: 'name'},
  {strongs: 'G4637', language: 'Greek', lemma: 'σκηνόω', translit: 'skēnóō', coreMeaning: 'Pitched a tent, tabernacled', insight: 'John 1:14 says the Word "pitched His tent" among us—echoing God’s glory filling the Exodus Tabernacle.', ruStems: ['обитал', 'обита'], enKeyword: 'dwelt'},

  // Hebrew (OT)
  {strongs: 'H7225', language: 'Hebrew', lemma: 'רֵאשִׁית', translit: 'rēʾšîṯ', coreMeaning: 'Beginning, firstfruits, chief part', insight: 'Built from rōʾš ("head")—Genesis 1:1 opens the Bible with the very first creative act of time.', ruStems: ['начал'], enKeyword: 'beginning'},
  {strongs: 'H1254', language: 'Hebrew', lemma: 'בָּרָא', translit: 'bārāʾ', coreMeaning: 'Created effortlessly (divine creation)', insight: 'In the entire Hebrew Bible, only God is ever the subject of bārāʾ—never human artisans.', ruStems: ['сотвор', 'созда'], enKeyword: 'created'},
  {strongs: 'H430', language: 'Hebrew', lemma: 'אֱלֹהִים', translit: 'ʾĕlōhîm', coreMeaning: 'God (plural of majesty)', insight: 'Grammatically plural yet paired with a singular verb (bārāʾ)—expressing infinite fullness & unity.', ruStems: ['бог', 'бож'], enKeyword: 'God'},
  {strongs: 'H3068', language: 'Hebrew', lemma: 'יְהוָה', translit: 'Yahweh (YHWH)', coreMeaning: 'Yahweh — the Eternal "I AM"', insight: 'God’s personal covenant name revealed to Moses (Exod 3:14), emphasizing faithful presence.', ruStems: ['яхве', 'господ'], enKeyword: 'Yahweh'},
  {strongs: 'H216', language: 'Hebrew', lemma: 'אוֹר', translit: 'ʾôr', coreMeaning: 'Light, dawn, radiant clarity', insight: 'The very first thing God speaks into existence in Genesis 1:3—order bursting into chaos.', ruStems: ['свет'], enKeyword: 'light'},
  {strongs: 'H7307', language: 'Hebrew', lemma: 'רוּחַ', translit: 'rûaḥ', coreMeaning: 'Spirit, breath, wind', insight: 'Hovers over the primordial waters in Gen 1:2 like an eagle fluttering gently over its nest.', ruStems: ['дух'], enKeyword: 'Spirit'},
  {strongs: 'H7965', language: 'Hebrew', lemma: 'שָׁלוֹם', translit: 'šālôm', coreMeaning: 'Shalom — wholeness, peace, harmony', insight: 'Means far more than ceasefire: complete flourishing of body, soul, and community.', ruStems: ['мир'], enKeyword: 'peace'},
  {strongs: 'H2617', language: 'Hebrew', lemma: 'חֶסֶד', translit: 'ḥeseḏ', coreMeaning: 'Steadfast covenant love, loyal mercy', insight: 'One of the richest Hebrew words—often translated "lovingkindness", combining mercy + unbreakable loyalty.', ruStems: ['милост', 'благост'], enKeyword: 'mercy'},
  {strongs: 'H7462', language: 'Hebrew', lemma: 'רֹעֶה', translit: 'rōʿeh', coreMeaning: 'Shepherd, One who tends & feeds', insight: 'Psalm 23:1 uses an active participle ("my shepherding One")—continuous, moment-by-moment care.', ruStems: ['пастыр'], enKeyword: 'shepherd'},
  {strongs: 'H3820', language: 'Hebrew', lemma: 'לֵב', translit: 'lēḇ', coreMeaning: 'Heart, mind, inner core', insight: 'Proverbs 4:23 calls it the "wellspring of life"—the seat of wisdom, courage, and devotion.', ruStems: ['сердц'], enKeyword: 'heart'},
  {strongs: 'H8064', language: 'Hebrew', lemma: 'שָׁמַיִם', translit: 'šāmayim', coreMeaning: 'Heavens, skies', insight: 'Always grammatically dual/plural in Hebrew, capturing the vast expanse above.', ruStems: ['неб'], enKeyword: 'heavens'},
  {strongs: 'H776', language: 'Hebrew', lemma: 'אֶרֶץ', translit: 'ʾereṣ', coreMeaning: 'Earth, land, ground', insight: 'Paired with shamayim ("heavens and earth") as a Hebrew merism meaning the entire universe.', ruStems: ['земл'], enKeyword: 'earth'},
  {strongs: 'H1697', language: 'Hebrew', lemma: 'דָּבָר', translit: 'dāḇār', coreMeaning: 'Word, speech, living deed', insight: 'In Hebrew, a spoken word (dāḇār) is also an event or reality—God’s word accomplishes what it declares.', ruStems: ['слов'], enKeyword: 'word'},
  {strongs: 'H1870', language: 'Hebrew', lemma: 'דֶּרֶךְ', translit: 'dereḵ', coreMeaning: 'Way, road, life path', insight: 'Psalm 1 contrasts two paths (dereḵ)—daily habits slowly shape our spiritual destiny.', ruStems: ['пут', 'стез'], enKeyword: 'way'},
  {strongs: 'H571', language: 'Hebrew', lemma: 'אֱמֶת', translit: 'ʾĕmeṯ', coreMeaning: 'Truth, reliability, rock-solid firmness', insight: 'Related to "Amen"—truth in Hebrew means something you can lean your full weight upon.', ruStems: ['истин', 'правд'], enKeyword: 'truth'},
];

const CURATED_BY_STRONGS = new Map<string, ConciseStrongsRoot>(
  CURATED_STRONGS_ROOTS.map((r) => [r.strongs.toUpperCase(), r])
);

/**
 * Resolves the best concise Hebrew (OT) or Greek (NT) Strong's root entry
 * from either an explicit Strong's tag (e.g. clicking a Greek/Hebrew word)
 * or a clicked Russian word in a verse.
 */
export function resolveStrongsRootForWord(params: {
  strongs?: string;
  ruWord?: string;
  bookId: number;
  origTokens?: ParsedOriginalToken[];
}): ConciseStrongsRoot | null {
  const {strongs, ruWord, bookId, origTokens} = params;
  const preferredLang: 'Hebrew' | 'Greek' = bookId <= 39 ? 'Hebrew' : 'Greek';

  if (strongs) {
    const exact = CURATED_BY_STRONGS.get(strongs.trim().toUpperCase());
    if (exact) return exact;
  }

  const normRu = ruWord ? normalizeRussianToken(ruWord) : '';
  if (normRu.length >= 2) {
    // 1. Prefer exact Testament language match first
    const sameTestament = CURATED_STRONGS_ROOTS.find(
      (r) => r.language === preferredLang && r.ruStems.some((st) => normRu.startsWith(st))
    );
    if (sameTestament) return sameTestament;

    // 2. Otherwise match across either Testament
    const anyTestament = CURATED_STRONGS_ROOTS.find((r) =>
      r.ruStems.some((st) => normRu.startsWith(st))
    );
    if (anyTestament) return anyTestament;

    // 2b. Check statistically aligned Russian lemma -> Strong's index (7,092 lemmas)
    const autoCode = getRuAutoStrongs(ruWord || normRu, bookId);
    if (autoCode) {
      const fromAuto = CURATED_BY_STRONGS.get(autoCode.toUpperCase());
      if (fromAuto) return fromAuto;
      return {
        strongs: autoCode,
        language: autoCode.startsWith('H') ? 'Hebrew' : 'Greek',
        lemma: autoCode.startsWith('H') ? `Hebrew ${autoCode}` : `Greek ${autoCode}`,
        translit: autoCode,
        coreMeaning: `Aligned original root (${autoCode})`,
        insight: `Statistically aligned via IBM Model 1 across Biblical parallel verses.`,
        ruStems: [normRu],
        enKeyword: normRu,
      };
    }
  }

  // 3. If the verse has parsed original tokens with Strong's codes, check if one matches a curated root
  if (origTokens && origTokens.length > 0 && !ruWord) {
    for (const ot of origTokens) {
      if (ot.strongs) {
        const hit = CURATED_BY_STRONGS.get(ot.strongs.toUpperCase());
        if (hit) return hit;
      }
    }
  }

  return null;
}

/**
 * Distills verbose BDB / Thayer / RUSD raw dictionary walls into a clean, concise 1–2 line summary
 * by stripping archaic AV- counts, outline numbers, and redundant formatting.
 */
export function summarizeLexiconEntry(rawDefinition?: string, shortDefinition?: string): string {
  const source = (shortDefinition && shortDefinition.trim().length >= 4 ? shortDefinition : rawDefinition || '').trim();
  if (!source) return '';

  const cleaned = source
    .replace(/<[^>]+>/g, ' ')
    .replace(/\b(?:AV|KJV)\s*[-:—]\s*[^.;\n]+/gi, '')
    .replace(/\b[HG]\d{1,5}\b/g, '')
    .replace(/\(\s*\d+\s*\)/g, '')
    .replace(/\b\d+[a-z]\d*\)/gi, '·')
    .replace(/\s*[·;,]\s*[·;,]+/g, '; ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= 155) return cleaned;
  const cut = cleaned.slice(0, 152);
  const lastBreak = Math.max(cut.lastIndexOf(';'), cut.lastIndexOf(','), cut.lastIndexOf(' '));
  return `${(lastBreak > 80 ? cut.slice(0, lastBreak) : cut).trim()}…`;
}

export function exportScholarStudyMarkdown(params: {
  bookNameEn: string;
  bookNameRu: string;
  chapter: number;
  ruTranslation: string;
  parallelTranslation: string;
  originalLabel: string;
  verses: BibleVerseItem[];
  annotations: Record<string, VerseAnnotation>;
  vocabStats: ChapterVocabStat[];
  bookId: number;
}): string {
  const {
    bookNameEn,
    bookNameRu,
    chapter,
    ruTranslation,
    parallelTranslation,
    originalLabel,
    verses,
    annotations,
    vocabStats,
    bookId,
  } = params;

  const lines: string[] = [
    `# SLOVO Scholar Study Brief — ${bookNameEn} (${bookNameRu}) ${chapter}`,
    `Translations: ${ruTranslation} · ${parallelTranslation} · ${originalLabel}`,
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
    '',
    '## Key Chapter Vocabulary (Frequency)',
  ];

  for (const item of vocabStats.slice(0, 10)) {
    lines.push(`- **${item.displayRu}** — ${item.count}x (vv. ${item.verses.join(', ')})`);
  }

  const annotatedVerses = verses.filter((v) => {
    const ann = annotations[`${bookId}:${chapter}:${v.verse}`];
    return ann && (ann.note.trim() || ann.highlight || ann.favorite);
  });

  if (annotatedVerses.length > 0) {
    lines.push('', '## Personal Exegesis Notes & Highlights');
    for (const v of annotatedVerses) {
      const ann = annotations[`${bookId}:${chapter}:${v.verse}`];
      const tags = [
        ann.favorite ? 'Favorite' : '',
        ann.highlight ? `Highlight:${ann.highlight}` : '',
      ].filter(Boolean).join(', ');
      lines.push(`### ${bookNameEn} ${chapter}:${v.verse}${tags ? ` (${tags})` : ''}`);
      lines.push(`> ${v.ruText}`);
      if (v.parallelText) lines.push(`> ${v.parallelText}`);
      if (ann.note.trim()) lines.push('', ann.note.trim());
      lines.push('');
    }
  } else {
    lines.push('', '## Passage Excerpt');
    for (const v of verses.slice(0, 6)) {
      lines.push(`- **${chapter}:${v.verse}** ${v.ruText} — *${v.parallelText}*`);
    }
  }

  return lines.join('\n');
}
