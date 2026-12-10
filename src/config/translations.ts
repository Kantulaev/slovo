export type CoreTranslationCode = 'BTI' | 'SYNOD' | 'NRT' | 'BSB' | 'NIV' | 'ESV' | 'NJB1985' | 'CUV' | 'CNV';
export type OriginalTextCode = 'WLCa' | 'SBLGNT';
export type BundledTranslationCode = CoreTranslationCode | OriginalTextCode;

export interface TranslationRegistryEntry {
  code: BundledTranslationCode;
  language: 'ru' | 'en' | 'zh' | 'he' | 'el';
  label: string;
  shortLabel: string;
  rtl: boolean;
  assetPath: string;
  userSelectable: boolean;
  bundled?: boolean;
}

export const TRANSLATION_REGISTRY: TranslationRegistryEntry[] = [
  {
    code: 'BTI',
    language: 'ru',
    label: 'Библейский перевод ИПБ (BTI)',
    shortLabel: 'BTI',
    rtl: false,
    assetPath: '/data/bibles/BTI.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'SYNOD',
    language: 'ru',
    label: 'Синодальный перевод (SYNOD)',
    shortLabel: 'SYNOD',
    rtl: false,
    assetPath: '/data/bibles/SYNOD.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'NRT',
    language: 'ru',
    label: 'Новый Русский Перевод (NRT)',
    shortLabel: 'NRT',
    rtl: false,
    assetPath: '/data/bibles/NRT.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'BSB',
    language: 'en',
    label: 'Berean Standard Bible (BSB)',
    shortLabel: 'BSB',
    rtl: false,
    assetPath: '/data/bibles/BSB.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'NIV',
    language: 'en',
    label: 'New International Version (NIV)',
    shortLabel: 'NIV',
    rtl: false,
    assetPath: '/data/bibles/NIV.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'ESV',
    language: 'en',
    label: 'English Standard Version (ESV)',
    shortLabel: 'ESV',
    rtl: false,
    assetPath: '/data/bibles/ESV.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'NJB1985',
    language: 'en',
    label: 'New Jerusalem Bible (NJB1985)',
    shortLabel: 'NJB1985',
    rtl: false,
    assetPath: '',
    userSelectable: true,
    bundled: false,
  },
  {
    code: 'CUV',
    language: 'zh',
    label: '和合本 (CUV)',
    shortLabel: '和合本',
    rtl: false,
    assetPath: '/data/bibles/CUV.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'CNV',
    language: 'zh',
    label: '新译本 (CNV)',
    shortLabel: '新译本',
    rtl: false,
    assetPath: '/data/bibles/CNV.json.gz',
    userSelectable: true,
    bundled: true,
  },
  {
    code: 'WLCa',
    language: 'he',
    label: 'Westminster Leningrad Codex (WLCa)',
    shortLabel: 'WLCa',
    rtl: true,
    assetPath: '/data/bibles/WLCa.json.gz',
    userSelectable: false,
    bundled: true,
  },
  {
    code: 'SBLGNT',
    language: 'el',
    label: 'SBL Greek New Testament (SBLGNT)',
    shortLabel: 'SBLGNT',
    rtl: false,
    assetPath: '/data/bibles/SBLGNT.json.gz',
    userSelectable: false,
    bundled: true,
  },
];

export const CORE_ALLOWED_CODES = new Set<string>(['BTI', 'SYNOD', 'NRT', 'BSB', 'NIV', 'ESV', 'NJB1985', 'CUV', 'CNV']);
export const CORE_RU_CODES = new Set<string>(['BTI', 'SYNOD', 'NRT']);
export const BUNDLED_TRANSLATION_CODES = new Set<string>(
  TRANSLATION_REGISTRY.filter((entry) => entry.bundled !== false).map((entry) => entry.code)
);
