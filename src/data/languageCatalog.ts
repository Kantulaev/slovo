import {BollsTranslationMeta} from '../types';

export interface LanguageVisualMeta {
  code: string;
  flag: string;
  englishName: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  priority: number;
}

const LANGUAGE_PATTERNS: Array<{match: RegExp; meta: LanguageVisualMeta}> = [
  {match: /russian|русск/i, meta: {code: 'ru', flag: '🇷🇺', englishName: 'Russian', nativeName: 'Русский', dir: 'ltr', priority: 100}},
  {match: /english/i, meta: {code: 'en', flag: '🇬🇧', englishName: 'English', nativeName: 'English', dir: 'ltr', priority: 99}},
  {match: /chinese|中文|mandarin|cantonese/i, meta: {code: 'zh', flag: '🇨🇳', englishName: 'Chinese', nativeName: '中文', dir: 'ltr', priority: 98}},
];

const ALLOWED_CODES = new Set(['ru', 'en', 'zh']);

export function getLanguageMeta(rawLanguage: string): LanguageVisualMeta {
  const clean = (rawLanguage || 'Other').trim();
  for (const entry of LANGUAGE_PATTERNS) {
    if (entry.match.test(clean)) {
      return entry.meta;
    }
  }
  return {
    code: clean.toLowerCase().slice(0, 6) || 'other',
    flag: '🌍',
    englishName: clean || 'Other',
    nativeName: clean || 'Other',
    dir: /[\u0590-\u06FF]/.test(clean) ? 'rtl' : 'ltr',
    priority: 10,
  };
}

export interface TranslationLanguageGroup {
  key: string;
  meta: LanguageVisualMeta;
  rawLabel: string;
  translations: BollsTranslationMeta[];
  downloadedCount: number;
}

/**
 * Groups all Bolls API Bible translations cleanly by language, attaches flags & native names,
 * supports multi-script search across language names, native names, short codes, and full titles,
 * and sorts groups by downloaded status + global priority + alphabetical order.
 */
export function groupTranslationsByLanguage(
  translations: BollsTranslationMeta[],
  searchQuery = '',
  downloadedShortNames: Set<string> = new Set(),
  selectedLangCode = 'all'
): TranslationLanguageGroup[] {
  const q = searchQuery.trim().toLowerCase();
  const groupMap = new Map<string, TranslationLanguageGroup>();

  for (const tr of translations) {
    const meta = getLanguageMeta(tr.language);
    if (!ALLOWED_CODES.has(meta.code)) continue;
    if (selectedLangCode === 'downloaded' && !downloadedShortNames.has(tr.short_name)) {
      continue;
    }
    if (selectedLangCode !== 'all' && selectedLangCode !== 'downloaded' && meta.code !== selectedLangCode) {
      continue;
    }

    if (q) {
      const haystack = `${tr.short_name} ${tr.full_name} ${tr.language} ${meta.englishName} ${meta.nativeName}`.toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    const existing = groupMap.get(meta.code);
    if (existing) {
      existing.translations.push(tr);
      if (downloadedShortNames.has(tr.short_name)) existing.downloadedCount += 1;
    } else {
      groupMap.set(meta.code, {
        key: meta.code,
        meta,
        rawLabel: tr.language,
        translations: [tr],
        downloadedCount: downloadedShortNames.has(tr.short_name) ? 1 : 0,
      });
    }
  }

  return Array.from(groupMap.values())
    .map((g) => ({
      ...g,
      translations: [...g.translations].sort((a, b) => {
        const aDl = downloadedShortNames.has(a.short_name) ? 1 : 0;
        const bDl = downloadedShortNames.has(b.short_name) ? 1 : 0;
        if (aDl !== bDl) return bDl - aDl;
        return a.short_name.localeCompare(b.short_name);
      }),
    }))
    .sort((a, b) => {
      if (selectedLangCode === 'downloaded') {
        return b.downloadedCount - a.downloadedCount || b.meta.priority - a.meta.priority;
      }
      if (b.meta.priority !== a.meta.priority) return b.meta.priority - a.meta.priority;
      return a.meta.englishName.localeCompare(b.meta.englishName);
    });
}
