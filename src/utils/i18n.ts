import {UILanguage} from '../types';
import enStrings from '../locales/en.json';
import ruStrings from '../locales/ru.json';
import zhStrings from '../locales/zh.json';

export interface UILanguageOption {
  code: UILanguage;
  flag: string;
  nativeName: string;
  englishName: string;
  suggestedBible: string;
}

export const UI_LANGUAGES: UILanguageOption[] = [
  {code: 'en', flag: '🇬🇧', nativeName: 'English', englishName: 'English', suggestedBible: 'BSB'},
  {code: 'ru', flag: '🇷🇺', nativeName: 'Русский', englishName: 'Russian', suggestedBible: 'SYNOD'},
  {code: 'zh', flag: '🇨🇳', nativeName: '中文', englishName: 'Chinese', suggestedBible: 'CUV'},
];

export const UI_LANGUAGE_MAP = new Map<UILanguage, UILanguageOption>(
  UI_LANGUAGES.map((l) => [l.code, l])
);

export type I18nKey = keyof typeof enStrings;
type PartialDict = Partial<Record<I18nKey, string>>;

const TRANSLATIONS: Record<UILanguage, PartialDict> = {
  en: enStrings,
  ru: ruStrings,
  zh: zhStrings,
};

export function translate(lang: UILanguage, key: I18nKey): string {
  return TRANSLATIONS[lang]?.[key] ?? enStrings[key];
}

export function pickL(lang: UILanguage, en: string, ru: string, zh: string): string {
  if (lang === 'ru') return ru;
  if (lang === 'zh') return zh;
  return en;
}
