import {formatVerseRef, getBookLangForTranslation} from '../data/books';
import {
  buildChineseRubyHtml,
  formatChineseWithPinyinForCopy,
  getVersePinyinString,
  isChineseTranslationCode,
} from './chinesePinyin';

/**
 * Resolves the 3 language translations (Russian, English, Chinese) to copy together,
 * honoring the user's selected translations and filling any unselected language from BTI/BSB/CUV.
 */
export function resolveTrilingualCopyCodes(
  ruCodeOrArr: string | string[],
  parallelCode?: string,
  thirdCode?: string
): [string, string, string] {
  let candidates: string[] = [];
  if (Array.isArray(ruCodeOrArr)) {
    candidates = ruCodeOrArr.filter(Boolean);
  } else {
    candidates = [ruCodeOrArr, parallelCode ?? '', thirdCode ?? ''].filter(Boolean);
  }
  const pickedRu =
    candidates.find((c) => getBookLangForTranslation(c) === 'ruFull') ?? 'BTI';
  const pickedEn =
    candidates.find((c) => getBookLangForTranslation(c) === 'en') ?? 'BSB';
  const pickedZh =
    candidates.find((c) => getBookLangForTranslation(c) === 'zh') ?? 'CUV';

  if (candidates.length >= 3) {
    const langs = new Set(candidates.map((c) => getBookLangForTranslation(c)));
    if (langs.has('ruFull') && langs.has('en') && langs.has('zh')) {
      return [candidates[0], candidates[1], candidates[2]];
    }
  }
  return [pickedRu, pickedEn, pickedZh];
}

export const resolveActiveCopyCodes = resolveTrilingualCopyCodes;

/**
 * Resolves ONLY the translations that are currently selected/active in the reader,
 * in their exact selected order (primary -> secondaryRu -> parallel -> third).
 * Unselected or 'NONE' translations are omitted completely.
 */
export function resolveSelectedCopyCodes(params: {
  ruTranslation: string;
  secondaryRuTranslation?: string;
  parallelTranslation?: string;
  thirdTranslation?: string;
}): string[] {
  const {ruTranslation, secondaryRuTranslation, parallelTranslation, thirdTranslation} = params;
  const list: string[] = [];
  if (ruTranslation && ruTranslation.trim()) {
    list.push(ruTranslation.trim());
  }
  if (secondaryRuTranslation && secondaryRuTranslation.trim() && secondaryRuTranslation !== 'NONE') {
    list.push(secondaryRuTranslation.trim());
  }
  if (parallelTranslation && parallelTranslation.trim() && parallelTranslation !== 'NONE') {
    list.push(parallelTranslation.trim());
  }
  if (thirdTranslation && thirdTranslation.trim() && thirdTranslation !== 'NONE') {
    list.push(thirdTranslation.trim());
  }
  return Array.from(new Set(list));
}

export interface TrilingualVerseEntry {
  code: string;
  text: string;
}

/**
 * Formats a verse across languages, placing the localized book name and chapter:verse
 * right before each language's verse text. When `includeChinesePinyin` is enabled,
 * Chinese CUV/CNV verses include their context-aware tone-marked Pinyin together with Hanzi.
 */
export function formatMultiLangVerseCopy(params: {
  book: number;
  chapter: number;
  verse: number;
  entries: TrilingualVerseEntry[];
  includeChinesePinyin?: boolean;
}): string {
  const {book, chapter, verse, entries, includeChinesePinyin = false} = params;
  return entries
    .map((entry) => {
      const cleanText = entry.text.trim();
      if (!cleanText) return '';
      const langKey = getBookLangForTranslation(entry.code);
      const ref = formatVerseRef(book, chapter, verse, langKey);
      if (includeChinesePinyin && isChineseTranslationCode(entry.code)) {
        const pyStr = getVersePinyinString(entry.code, book, chapter, verse);
        if (pyStr) {
          return `${ref} — ${formatChineseWithPinyinForCopy(cleanText, pyStr)}`;
        }
      }
      return `${ref} — ${cleanText}`;
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Formats rich HTML with semantic `<ruby>` tags above Chinese characters when copying with Pinyin.
 */
export function formatMultiLangVerseCopyHtml(params: {
  book: number;
  chapter: number;
  verse: number;
  entries: TrilingualVerseEntry[];
  includeChinesePinyin?: boolean;
}): string {
  const {book, chapter, verse, entries, includeChinesePinyin = false} = params;
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  return entries
    .map((entry) => {
      const cleanText = entry.text.trim();
      if (!cleanText) return '';
      const langKey = getBookLangForTranslation(entry.code);
      const ref = formatVerseRef(book, chapter, verse, langKey);
      if (includeChinesePinyin && isChineseTranslationCode(entry.code)) {
        const pyStr = getVersePinyinString(entry.code, book, chapter, verse);
        if (pyStr) {
          return `<p><strong>${esc(ref)}</strong> — ${buildChineseRubyHtml(cleanText, pyStr)}</p>`;
        }
      }
      return `<p><strong>${esc(ref)}</strong> — ${esc(cleanText)}</p>`;
    })
    .filter(Boolean)
    .join('');
}

export interface BatchVerseCopyInput {
  book: number;
  chapter: number;
  verse: number;
  entries: TrilingualVerseEntry[];
}

/**
 * Compresses sorted verse numbers into compact dash-joined ranges (e.g. [1,2,3,5,6] -> "1–3, 5–6").
 */
export function formatVerseNumberRanges(nums: number[]): string {
  const unique = Array.from(new Set(nums.filter((n) => Number.isInteger(n) && n > 0))).sort(
    (a, b) => a - b
  );
  if (unique.length === 0) return '';
  const ranges: string[] = [];
  let start = unique[0];
  let end = unique[0];
  for (let i = 1; i < unique.length; i++) {
    if (unique[i] === end + 1) {
      end = unique[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}–${end}`);
      start = unique[i];
      end = unique[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}–${end}`);
  return ranges.join(', ');
}

/**
 * Computes sorted verse numbers matching user-typed numeric range inputs [from..to]
 * clamped to the available verses in the current chapter.
 */
export function computeVerseRangeSelection(
  fromInput: string | number,
  toInput: string | number,
  availableVerses: number[]
): number[] {
  if (availableVerses.length === 0) return [];
  const rawFrom = String(fromInput ?? '').trim();
  const rawTo = String(toInput ?? '').trim();
  const parsedFrom = rawFrom ? parseInt(rawFrom, 10) : NaN;
  const parsedTo = rawTo ? parseInt(rawTo, 10) : NaN;
  const hasFrom = Number.isFinite(parsedFrom) && parsedFrom > 0;
  const hasTo = Number.isFinite(parsedTo) && parsedTo > 0;

  if (!hasFrom && !hasTo) return [];

  const minAvail = availableVerses[0];
  const maxAvail = availableVerses[availableVerses.length - 1];
  const clamp = (n: number) => Math.max(minAvail, Math.min(maxAvail, n));

  const startRaw = hasFrom ? clamp(parsedFrom) : minAvail;
  const endRaw = hasTo ? clamp(parsedTo) : startRaw;
  const lo = Math.min(startRaw, endRaw);
  const hi = Math.max(startRaw, endRaw);

  return availableVerses.filter((v) => v >= lo && v <= hi);
}

function formatChapterVerseRangeRef(
  book: number,
  chapter: number,
  verses: number[],
  langKey: ReturnType<typeof getBookLangForTranslation>
): string {
  const first = verses[0] ?? 1;
  const base = formatVerseRef(book, chapter, first, langKey);
  const rangeStr = formatVerseNumberRanges(verses);
  const colonIdx = base.lastIndexOf(':');
  if (colonIdx !== -1 && rangeStr) {
    return `${base.slice(0, colonIdx + 1)}${rangeStr}`;
  }
  return base;
}

function joinLanguageParagraph(chunks: string[], isChinese: boolean): string {
  const cleaned = chunks
    .map((c) => c.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (cleaned.length === 0) return '';
  if (!isChinese) return cleaned.join(' ');
  let out = cleaned[0];
  for (let i = 1; i < cleaned.length; i++) {
    const prevLast = out[out.length - 1] ?? '';
    const needsSpace = !/[。！？；：”」』）\s]/.test(prevLast);
    out += (needsSpace ? ' ' : '') + cleaned[i];
  }
  return out;
}

/**
 * Formats multiple selected verses grouped strictly by active translation order:
 * one book+range reference at the start of each language block, and all verses
 * joined continuously into one paragraph per language (no per-verse line breaks).
 */
export function formatMultipleVersesCopy(params: {
  verses: BatchVerseCopyInput[];
  includeChinesePinyin?: boolean;
}): string {
  const {verses, includeChinesePinyin = false} = params;
  const sorted = [...verses].sort((a, b) =>
    a.book !== b.book ? a.book - b.book : a.chapter !== b.chapter ? a.chapter - b.chapter : a.verse - b.verse
  );
  if (sorted.length === 0) return '';

  // Collect distinct language codes in their exact selected column order
  const orderedCodes: string[] = [];
  for (const v of sorted) {
    for (const entry of v.entries) {
      if (entry.text.trim() && !orderedCodes.includes(entry.code)) {
        orderedCodes.push(entry.code);
      }
    }
  }

  const languageBlocks: string[] = [];
  for (const code of orderedCodes) {
    const langKey = getBookLangForTranslation(code);
    const isZh = isChineseTranslationCode(code);

    // Group consecutively by (book, chapter) for this language
    const chapterGroups: Array<{
      book: number;
      chapter: number;
      verseNums: number[];
      texts: string[];
      pinyinChunks: string[];
    }> = [];

    for (const v of sorted) {
      const hit = v.entries.find((e) => e.code === code);
      const clean = hit?.text.replace(/\s+/g, ' ').trim() ?? '';
      if (!clean) continue;

      let group = chapterGroups.find((g) => g.book === v.book && g.chapter === v.chapter);
      if (!group) {
        group = {book: v.book, chapter: v.chapter, verseNums: [], texts: [], pinyinChunks: []};
        chapterGroups.push(group);
      }
      group.verseNums.push(v.verse);
      group.texts.push(`${v.verse}. ${clean}`);

      if (includeChinesePinyin && isZh) {
        const pyStr = getVersePinyinString(code, v.book, v.chapter, v.verse);
        if (pyStr) {
          const withPy = formatChineseWithPinyinForCopy(clean, pyStr);
          const pyLine = withPy.includes('\n') ? withPy.split('\n').slice(1).join(' ').trim() : '';
          if (pyLine) group.pinyinChunks.push(pyLine);
        }
      }
    }

    const groupStrings = chapterGroups.map((g) => {
      const ref = formatChapterVerseRangeRef(g.book, g.chapter, g.verseNums, langKey);
      const body = joinLanguageParagraph(g.texts, isZh);
      if (includeChinesePinyin && isZh && g.pinyinChunks.length > 0) {
        return `${ref} — ${body}\n${g.pinyinChunks.join(' ')}`;
      }
      return `${ref} — ${body}`;
    });

    if (groupStrings.length > 0) {
      languageBlocks.push(groupStrings.join(' '));
    }
  }

  return languageBlocks.filter(Boolean).join('\n\n');
}

/**
 * Formats multiple selected verses grouped by language as rich HTML with `<ruby>` Chinese Pinyin when enabled.
 */
export function formatMultipleVersesCopyHtml(params: {
  verses: BatchVerseCopyInput[];
  includeChinesePinyin?: boolean;
}): string {
  const {verses, includeChinesePinyin = false} = params;
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const sorted = [...verses].sort((a, b) =>
    a.book !== b.book ? a.book - b.book : a.chapter !== b.chapter ? a.chapter - b.chapter : a.verse - b.verse
  );
  if (sorted.length === 0) return '';

  const orderedCodes: string[] = [];
  for (const v of sorted) {
    for (const entry of v.entries) {
      if (entry.text.trim() && !orderedCodes.includes(entry.code)) {
        orderedCodes.push(entry.code);
      }
    }
  }

  const blocks: string[] = [];
  for (const code of orderedCodes) {
    const langKey = getBookLangForTranslation(code);
    const isZh = isChineseTranslationCode(code);

    const chapterGroups: Array<{
      book: number;
      chapter: number;
      verseNums: number[];
      htmlSegments: string[];
    }> = [];

    for (const v of sorted) {
      const hit = v.entries.find((e) => e.code === code);
      const clean = hit?.text.replace(/\s+/g, ' ').trim() ?? '';
      if (!clean) continue;

      let group = chapterGroups.find((g) => g.book === v.book && g.chapter === v.chapter);
      if (!group) {
        group = {book: v.book, chapter: v.chapter, verseNums: [], htmlSegments: []};
        chapterGroups.push(group);
      }
      group.verseNums.push(v.verse);

      if (includeChinesePinyin && isZh) {
        const pyStr = getVersePinyinString(code, v.book, v.chapter, v.verse);
        group.htmlSegments.push(
          `<strong>${v.verse}.</strong> ${pyStr ? buildChineseRubyHtml(clean, pyStr) : esc(clean)}`
        );
      } else {
        group.htmlSegments.push(`<strong>${v.verse}.</strong> ${esc(clean)}`);
      }
    }

    const groupHtml = chapterGroups
      .map((g) => {
        const ref = formatChapterVerseRangeRef(g.book, g.chapter, g.verseNums, langKey);
        return `<p><strong>${esc(ref)}</strong> — ${g.htmlSegments.join(' ')}</p>`;
      })
      .join('');
    if (groupHtml) blocks.push(groupHtml);
  }

  return blocks.join('');
}
