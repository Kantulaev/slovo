import {CEFRLevel, CourseNodeDef} from '../types';
import {DAILY_MANNA_ITEMS, DailyMannaItem} from '../data/studyData';
import {SEED_VERSES} from '../data/seedVerses';
import {formatVerseRef} from '../data/books';
import {normalizeRussianForCompare} from './russianLinguistics';
import {findCrossVerseExamplesFast} from '../services/offlineBibleEngine';

/** Deterministic Daily Manna verse selector based on YYYY-MM-DD key */
export function getDailyMannaForDate(dateKey: string): DailyMannaItem {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return DAILY_MANNA_ITEMS[hash % DAILY_MANNA_ITEMS.length];
}

/** Maps 6-question placement quiz score (0..6) to recommended CEFR unit */
export function evaluatePlacementLevel(correctCount: number): {
  level: CEFRLevel;
  titleEn: string;
  summaryEn: string;
} {
  if (correctCount <= 1) {
    return {
      level: 'A0',
      titleEn: 'A0 · First Words of Light',
      summaryEn: 'Start gently with Cyrillic sounds, stress marks, and short 2–6 word verses.',
    };
  }
  if (correctCount === 2) {
    return {
      level: 'A1',
      titleEn: 'A1 · Everyday Truths',
      summaryEn: 'You recognize Cyrillic! Build fluency with essential verbs, Beatitudes, and clear sentences.',
    };
  }
  if (correctCount === 3) {
    return {
      level: 'A2',
      titleEn: 'A2 · Gospel Stories & Dialogues',
      summaryEn: 'Jump into living Gospel dialogues, past/future tenses, and everyday Russian cases.',
    };
  }
  if (correctCount === 4) {
    return {
      level: 'B1',
      titleEn: 'B1 · Parables, Psalms & Proverbs',
      summaryEn: 'Explore rich Russian participles, parables, and instrumental/genitive nuance.',
    };
  }
  if (correctCount === 5) {
    return {
      level: 'B2',
      titleEn: 'B2 · Wisdom & Epistles',
      summaryEn: 'Dive into Slavic word roots, complex clauses, and expressive Epistles.',
    };
  }
  return {
    level: 'C1',
    titleEn: 'C1 · Poetics & Eternal Word',
    summaryEn: 'Master literary and Church-Slavonic poetic resonance across Isaiah, Psalms, and Revelation.',
  };
}

const REFRESH_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** Returns true if a fully completed node hasn't been reviewed in >= 7 days */
export function isNodeDueForRefresh(
  node: CourseNodeDef,
  completedRounds: Record<string, number[]>,
  nodeLastPracticedAt: Record<string, number>,
  nowMs = Date.now()
): boolean {
  const doneCount = completedRounds[node.id]?.length ?? 0;
  if (doneCount < node.lessonsCount) return false;
  const last = nodeLastPracticedAt[node.id];
  if (!last) return false;
  return nowMs - last >= REFRESH_THRESHOLD_MS;
}

/**
 * Computes normalized cumulative word end-fractions [0..1] for karaoke highlight sync
 * proportional to each word's length + slight punctuation pause weight.
 */
export function computeKaraokeWordEndFractions(words: string[]): number[] {
  if (words.length === 0) return [];
  const weights = words.map((w) => {
    const cleanLen = w.replace(/[^а-яА-ЯёЁa-zA-Z0-9]/g, '').length;
    if (cleanLen === 0) return 0.5;
    const punctPause = /[.,;:!?]/.test(w) ? 1.4 : 0;
    return Math.max(1.5, cleanLen) + punctPause;
  });
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  return weights.map((wt) => {
    acc += wt;
    return acc / total;
  });
}

/** Given playback progress [0..1], returns active word index */
export function getActiveKaraokeWordIndex(progress: number, endFractions: number[]): number {
  if (endFractions.length === 0) return -1;
  const clamped = Math.max(0, Math.min(0.9999, progress));
  for (let i = 0; i < endFractions.length; i++) {
    if (clamped < endFractions[i]) return i;
  }
  return endFractions.length - 1;
}

/** Finds up to 2 other Bible verses containing the same Russian word or 4+ letter stem */
export function findCrossVerseExamples(
  russianWord: string,
  excludeRef: string,
  limit = 2
): Array<{refEn: string; ru: string; en: string}> {
  const fastHits = findCrossVerseExamplesFast(russianWord, excludeRef, limit);
  if (fastHits.length > 0) return fastHits;

  const norm = normalizeRussianForCompare(russianWord);
  if (norm.length < 3) return [];
  const stem = norm.length >= 5 ? norm.slice(0, Math.min(norm.length - 1, 5)) : norm;

  const hits: Array<{refEn: string; ru: string; en: string}> = [];
  for (const seed of SEED_VERSES) {
    const refEn = formatVerseRef(seed.book, seed.chapter, seed.verse, 'en');
    if (refEn === excludeRef) continue;
    const verseNorm = normalizeRussianForCompare(seed.ru);
    const verseWords = verseNorm.split(' ');
    const matched = verseWords.some((vw) => vw === norm || (stem.length >= 4 && vw.startsWith(stem)));
    if (matched) {
      hits.push({refEn, ru: seed.ru, en: seed.en});
      if (hits.length >= limit) break;
    }
  }
  return hits;
}

/** Splits a Russian verse into short rhythmic phrases for Shadowing Studio */
export function splitVerseIntoPhrases(ruText: string): string[] {
  const rawParts = ruText
    .replace(/([,;:.!?—])\s+/g, '$1\u0000')
    .split('\u0000')
    .map((p) => p.trim())
    .filter(Boolean);
  if (rawParts.length >= 2) return rawParts.slice(0, 4);
  const words = ruText.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 5) return [ruText.trim()];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}
