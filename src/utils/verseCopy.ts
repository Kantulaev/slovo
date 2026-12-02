import {formatVerseRef, getBookLangForTranslation} from '../data/books';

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
 * right before each language's verse text.
 */
export function formatMultiLangVerseCopy(params: {
  book: number;
  chapter: number;
  verse: number;
  entries: TrilingualVerseEntry[];
}): string {
  const {book, chapter, verse, entries} = params;
  return entries
    .map((entry) => {
      const cleanText = entry.text.trim();
      if (!cleanText) return '';
      const langKey = getBookLangForTranslation(entry.code);
      const ref = formatVerseRef(book, chapter, verse, langKey);
      return `${ref} — ${cleanText}`;
    })
    .filter(Boolean)
    .join('\n\n');
}
