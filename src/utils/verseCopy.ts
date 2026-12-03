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
  ruCode: string,
  parallelCode: string,
  thirdCode?: string
): [string, string, string] {
  const candidates = [ruCode, parallelCode, thirdCode ?? ''].filter(Boolean);
  const pickedRu =
    candidates.find((c) => getBookLangForTranslation(c) === 'ruFull') ?? 'BTI';
  const pickedEn =
    candidates.find((c) => getBookLangForTranslation(c) === 'en') ?? 'BSB';
  const pickedZh =
    candidates.find((c) => getBookLangForTranslation(c) === 'zh') ?? 'CUV';

  if (thirdCode) {
    const langs = new Set(candidates.map((c) => getBookLangForTranslation(c)));
    if (langs.has('ruFull') && langs.has('en') && langs.has('zh') && candidates.length >= 3) {
      return [candidates[0], candidates[1], candidates[2]];
    }
  }
  return [pickedRu, pickedEn, pickedZh];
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
          return `${ref}:\n${formatChineseWithPinyinForCopy(cleanText, pyStr)}`;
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
