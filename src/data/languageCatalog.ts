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
  {match: /ukrain|україн/i, meta: {code: 'uk', flag: '🇺🇦', englishName: 'Ukrainian', nativeName: 'Українська', dir: 'ltr', priority: 96}},
  {match: /spanish|español|castellano/i, meta: {code: 'es', flag: '🇪🇸', englishName: 'Spanish', nativeName: 'Español', dir: 'ltr', priority: 95}},
  {match: /portug/i, meta: {code: 'pt', flag: '🇧🇷', englishName: 'Portuguese', nativeName: 'Português', dir: 'ltr', priority: 92}},
  {match: /french|français/i, meta: {code: 'fr', flag: '🇫🇷', englishName: 'French', nativeName: 'Français', dir: 'ltr', priority: 91}},
  {match: /german|deutsch/i, meta: {code: 'de', flag: '🇩🇪', englishName: 'German', nativeName: 'Deutsch', dir: 'ltr', priority: 90}},
  {match: /italian/i, meta: {code: 'it', flag: '🇮🇹', englishName: 'Italian', nativeName: 'Italiano', dir: 'ltr', priority: 88}},
  {match: /polish|polski/i, meta: {code: 'pl', flag: '🇵🇱', englishName: 'Polish', nativeName: 'Polski', dir: 'ltr', priority: 87}},
  {match: /arabic|العرب/i, meta: {code: 'ar', flag: '🇸🇦', englishName: 'Arabic', nativeName: 'العربية', dir: 'rtl', priority: 86}},
  {match: /hebrew|עבר/i, meta: {code: 'he', flag: '🇮🇱', englishName: 'Hebrew', nativeName: 'עברית', dir: 'rtl', priority: 85}},
  {match: /greek|ελλην/i, meta: {code: 'el', flag: '🇬🇷', englishName: 'Greek', nativeName: 'Ελληνικά', dir: 'ltr', priority: 84}},
  {match: /chinese|中文|mandarin|cantonese/i, meta: {code: 'zh', flag: '🇨🇳', englishName: 'Chinese', nativeName: '中文', dir: 'ltr', priority: 83}},
  {match: /korean|한국/i, meta: {code: 'ko', flag: '🇰🇷', englishName: 'Korean', nativeName: '한국어', dir: 'ltr', priority: 82}},
  {match: /japanese|日本/i, meta: {code: 'ja', flag: '🇯🇵', englishName: 'Japanese', nativeName: '日本語', dir: 'ltr', priority: 81}},
  {match: /turkish|türk/i, meta: {code: 'tr', flag: '🇹🇷', englishName: 'Turkish', nativeName: 'Türkçe', dir: 'ltr', priority: 80}},
  {match: /hindi|हिन्द/i, meta: {code: 'hi', flag: '🇮🇳', englishName: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', priority: 79}},
  {match: /indones|bahasa/i, meta: {code: 'id', flag: '🇮🇩', englishName: 'Indonesian', nativeName: 'Bahasa Indonesia', dir: 'ltr', priority: 78}},
  {match: /romanian|român/i, meta: {code: 'ro', flag: '🇷🇴', englishName: 'Romanian', nativeName: 'Română', dir: 'ltr', priority: 77}},
  {match: /dutch|nederland/i, meta: {code: 'nl', flag: '🇳🇱', englishName: 'Dutch', nativeName: 'Nederlands', dir: 'ltr', priority: 76}},
  {match: /czech|češt|česk/i, meta: {code: 'cs', flag: '🇨🇿', englishName: 'Czech', nativeName: 'Čeština', dir: 'ltr', priority: 75}},
  {match: /slovak|slovenč/i, meta: {code: 'sk', flag: '🇸🇰', englishName: 'Slovak', nativeName: 'Slovenčina', dir: 'ltr', priority: 74}},
  {match: /hungar|magyar/i, meta: {code: 'hu', flag: '🇭🇺', englishName: 'Hungarian', nativeName: 'Magyar', dir: 'ltr', priority: 73}},
  {match: /bulgar|българ/i, meta: {code: 'bg', flag: '🇧🇬', englishName: 'Bulgarian', nativeName: 'Български', dir: 'ltr', priority: 72}},
  {match: /serb|српск/i, meta: {code: 'sr', flag: '🇷🇸', englishName: 'Serbian', nativeName: 'Српски', dir: 'ltr', priority: 71}},
  {match: /croat|hrvat/i, meta: {code: 'hr', flag: '🇭🇷', englishName: 'Croatian', nativeName: 'Hrvatski', dir: 'ltr', priority: 70}},
  {match: /belarus|беларус/i, meta: {code: 'be', flag: '🇧🇾', englishName: 'Belarusian', nativeName: 'Беларуская', dir: 'ltr', priority: 69}},
  {match: /georgian|ქართ/i, meta: {code: 'ka', flag: '🇬🇪', englishName: 'Georgian', nativeName: 'ქართული', dir: 'ltr', priority: 68}},
  {match: /armenian|հայեր/i, meta: {code: 'hy', flag: '🇦🇲', englishName: 'Armenian', nativeName: 'Հայերեն', dir: 'ltr', priority: 67}},
  {match: /kazakh|қазақ/i, meta: {code: 'kk', flag: '🇰🇿', englishName: 'Kazakh', nativeName: 'Қазақша', dir: 'ltr', priority: 66}},
  {match: /uzbek|oʻzbek|ўзбек/i, meta: {code: 'uz', flag: '🇺🇿', englishName: 'Uzbek', nativeName: 'Oʻzbekcha', dir: 'ltr', priority: 65}},
  {match: /persian|farsi|فارس/i, meta: {code: 'fa', flag: '🇮🇷', englishName: 'Persian', nativeName: 'فارسی', dir: 'rtl', priority: 64}},
  {match: /urdu|اردو/i, meta: {code: 'ur', flag: '🇵🇰', englishName: 'Urdu', nativeName: 'اردو', dir: 'rtl', priority: 63}},
  {match: /vietnam|tiếng việt/i, meta: {code: 'vi', flag: '🇻🇳', englishName: 'Vietnamese', nativeName: 'Tiếng Việt', dir: 'ltr', priority: 62}},
  {match: /thai|ไทย/i, meta: {code: 'th', flag: '🇹🇭', englishName: 'Thai', nativeName: 'ไทย', dir: 'ltr', priority: 61}},
  {match: /tagalog|filipin/i, meta: {code: 'tl', flag: '🇵🇭', englishName: 'Tagalog', nativeName: 'Tagalog', dir: 'ltr', priority: 60}},
  {match: /swahili|kiswahili/i, meta: {code: 'sw', flag: '🇰🇪', englishName: 'Swahili', nativeName: 'Kiswahili', dir: 'ltr', priority: 59}},
  {match: /swed|svensk/i, meta: {code: 'sv', flag: '🇸🇪', englishName: 'Swedish', nativeName: 'Svenska', dir: 'ltr', priority: 58}},
  {match: /norweg|norsk/i, meta: {code: 'no', flag: '🇳🇴', englishName: 'Norwegian', nativeName: 'Norsk', dir: 'ltr', priority: 57}},
  {match: /danish|dansk/i, meta: {code: 'da', flag: '🇩🇰', englishName: 'Danish', nativeName: 'Dansk', dir: 'ltr', priority: 56}},
  {match: /finnish|suomi/i, meta: {code: 'fi', flag: '🇫🇮', englishName: 'Finnish', nativeName: 'Suomi', dir: 'ltr', priority: 55}},
  {match: /latin|latina/i, meta: {code: 'la', flag: '🇻🇦', englishName: 'Latin', nativeName: 'Latina', dir: 'ltr', priority: 54}},
  {match: /bengali|বাংলা/i, meta: {code: 'bn', flag: '🇧🇩', englishName: 'Bengali', nativeName: 'বাংলা', dir: 'ltr', priority: 53}},
  {match: /tamil|தமிழ்/i, meta: {code: 'ta', flag: '🇮🇳', englishName: 'Tamil', nativeName: 'தமிழ்', dir: 'ltr', priority: 52}},
  {match: /amharic|አማርኛ/i, meta: {code: 'am', flag: '🇪🇹', englishName: 'Amharic', nativeName: 'አማርኛ', dir: 'ltr', priority: 51}},
  {match: /lithuan|lietuvi/i, meta: {code: 'lt', flag: '🇱🇹', englishName: 'Lithuanian', nativeName: 'Lietuvių', dir: 'ltr', priority: 50}},
  {match: /latvian|latvieš/i, meta: {code: 'lv', flag: '🇱🇻', englishName: 'Latvian', nativeName: 'Latviešu', dir: 'ltr', priority: 49}},
  {match: /estonian|eesti/i, meta: {code: 'et', flag: '🇪🇪', englishName: 'Estonian', nativeName: 'Eesti', dir: 'ltr', priority: 48}},
  {match: /albanian|shqip/i, meta: {code: 'sq', flag: '🇦🇱', englishName: 'Albanian', nativeName: 'Shqip', dir: 'ltr', priority: 47}},
  {match: /malay|melayu/i, meta: {code: 'ms', flag: '🇲🇾', englishName: 'Malay', nativeName: 'Bahasa Melayu', dir: 'ltr', priority: 46}},
  {match: /myanmar|burmese/i, meta: {code: 'my', flag: '🇲🇲', englishName: 'Burmese', nativeName: 'မြန်မာ', dir: 'ltr', priority: 45}},
];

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
