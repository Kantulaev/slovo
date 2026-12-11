import {CORE_ALLOWED_CODES} from '../config/translations';
import {AppSettings, UILanguage} from '../types';
import {UI_LANGUAGE_MAP} from './i18n';

export function detectSystemUiLang(): UILanguage {
  if (typeof navigator === 'undefined') return 'en';
  const candidates: string[] = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? [...navigator.languages]
    : navigator.language
      ? [navigator.language]
      : [];
  for (const rawLocale of candidates) {
    const lc = String(rawLocale || '').toLowerCase();
    if (!lc) continue;
    if (lc.startsWith('zh')) return 'zh';
    if (/^(ru|uk|be|kk|ky|tg|uz|az|hy|ka)(-|$)/.test(lc)) return 'ru';
    if (lc.startsWith('en')) return 'en';
  }
  return 'en';
}

export const SETTINGS_LOCAL_CACHE_KEY = 'slovo_settings_cache_v1';
export const LEGACY_PALETTE_KEY = 'slovo_reader_palette';

const VALID_PALETTES = new Set<AppSettings['readerPalette']>([
  'parchment',
  'scroll',
  'emerald',
  'sinai',
]);
const VALID_MAP_ERAS = new Set<AppSettings['mapEra']>([
  'all',
  'ot',
  'patriarchs',
  'exodus',
  'jesus',
  'paul',
]);
const VALID_MAP_SCOPES = new Set<AppSettings['mapVerseScope']>(['all', 'ot', 'nt']);
const VALID_AMBIENT = new Set<AppSettings['ambientSound']>([
  'off',
  'harp',
  'rain',
  'sanctuary',
]);
const VALID_GRAMMAR_LAYERS = new Set<AppSettings['grammarLayer']>([
  'all',
  'cases',
  'verbs',
  'preps',
]);

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  uiLang: detectSystemUiLang(),
  ruTranslation: 'BTI',
  secondaryRuTranslation: '',
  parallelTranslation: 'BSB',
  thirdTranslation: '',
  readerMode: 'columns',
  showStressMarks: true,
  showPhonetics: false,
  showChinesePinyin: true,
  soundEffects: true,
  ambientSound: 'off',
  ambientVolume: 0.35,
  ttsRate: 0.92,
  ttsVoiceName: '',
  dailyXpGoal: 50,
  reminderEnabled: false,
  reminderTime: '08:30',
  ruFontFamily: 'serif',
  ruFontSize: 20,
  parallelFontFamily: 'serif',
  parallelFontSize: 18,
  thirdFontFamily: 'cjk',
  thirdFontSize: 18,
  uiScale: 'normal',
  selectedCompanion3D: 'david',
  equippedArtifacts: ['olive_wreath'],

  readerPalette: 'parchment',
  scholarMode: false,
  showOriginalColumn: true,
  syllableMode: false,
  dimKnownWords: false,
  onlyAnnotated: false,
  chapterSpeed: 1,
  loopVerse: false,
  showToughWords: false,
  grammarMode: false,
  grammarLayer: 'all',
  showPassageContext: false,

  mapPrimaryTr: 'BTI',
  mapSecondaryTr: 'BSB',
  mapShowStress: true,
  mapFontFamily: 'serif',
  mapFontSize: 15,
  mapShowJourneys: true,
  mapEra: 'all',
  mapActiveJourneyId: '',
  mapVerseScope: 'all',
  mapSelectedPlaceId: '',
  mapSelectedBook: 0,

  cardLangCount: 2,
  cardShowLang1: true,
  cardShowLang2: true,
  cardShowLang3: false,

  settingsUpdatedAt: 0,
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function readLegacyPalette(): AppSettings['readerPalette'] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LEGACY_PALETTE_KEY) as AppSettings['readerPalette'] | null;
    return raw && VALID_PALETTES.has(raw) ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Normalizes and validates stored / cloud AppSettings while smoothly migrating
 * older saved settings objects (inheriting map/reader fields from existing preferences).
 */
export function sanitizeAppSettings(
  raw?: Partial<AppSettings> | null,
  legacyPalette?: AppSettings['readerPalette'] | null
): AppSettings {
  const sysLang = detectSystemUiLang();
  if (!raw || typeof raw !== 'object') {
    const palette = legacyPalette && VALID_PALETTES.has(legacyPalette) ? legacyPalette : DEFAULT_SETTINGS.readerPalette;
    return {...DEFAULT_SETTINGS, uiLang: sysLang, readerPalette: palette};
  }

  const validUiLang =
    raw.uiLang && UI_LANGUAGE_MAP.has(raw.uiLang) ? raw.uiLang : sysLang;

  const ruTr =
    typeof raw.ruTranslation === 'string' && CORE_ALLOWED_CODES.has(raw.ruTranslation)
      ? raw.ruTranslation
      : DEFAULT_SETTINGS.ruTranslation;

  const secondaryRuTr =
    typeof raw.secondaryRuTranslation === 'string' &&
    CORE_ALLOWED_CODES.has(raw.secondaryRuTranslation) &&
    raw.secondaryRuTranslation !== ruTr
      ? raw.secondaryRuTranslation
      : '';

  const parallelTr =
    raw.parallelTranslation === 'NONE'
      ? 'NONE'
      : typeof raw.parallelTranslation === 'string' &&
          CORE_ALLOWED_CODES.has(raw.parallelTranslation) &&
          raw.parallelTranslation !== ruTr &&
          raw.parallelTranslation !== secondaryRuTr
        ? raw.parallelTranslation
        : DEFAULT_SETTINGS.parallelTranslation !== ruTr &&
            DEFAULT_SETTINGS.parallelTranslation !== secondaryRuTr
          ? DEFAULT_SETTINGS.parallelTranslation
          : 'NONE';

  const thirdTr =
    typeof raw.thirdTranslation === 'string' &&
    CORE_ALLOWED_CODES.has(raw.thirdTranslation) &&
    raw.thirdTranslation !== ruTr &&
    raw.thirdTranslation !== secondaryRuTr &&
    raw.thirdTranslation !== parallelTr
      ? raw.thirdTranslation
      : '';

  const ruFontFamily: string =
    typeof raw.ruFontFamily === 'string' && raw.ruFontFamily.length > 0 && raw.ruFontFamily.length <= 32
      ? raw.ruFontFamily
      : DEFAULT_SETTINGS.ruFontFamily;

  const parallelFontFamily: string =
    typeof raw.parallelFontFamily === 'string' &&
    raw.parallelFontFamily.length > 0 &&
    raw.parallelFontFamily.length <= 32
      ? raw.parallelFontFamily
      : DEFAULT_SETTINGS.parallelFontFamily;

  const thirdFontFamily: string =
    typeof raw.thirdFontFamily === 'string' &&
    raw.thirdFontFamily.length > 0 &&
    raw.thirdFontFamily.length <= 32
      ? raw.thirdFontFamily
      : DEFAULT_SETTINGS.thirdFontFamily;

  const showStressMarks =
    typeof raw.showStressMarks === 'boolean' ? raw.showStressMarks : DEFAULT_SETTINGS.showStressMarks;

  const paletteCandidate = raw.readerPalette ?? legacyPalette ?? readLegacyPalette();
  const readerPalette: AppSettings['readerPalette'] =
    paletteCandidate && VALID_PALETTES.has(paletteCandidate)
      ? paletteCandidate
      : DEFAULT_SETTINGS.readerPalette;

  const mapPrimaryCandidate =
    typeof raw.mapPrimaryTr === 'string' && CORE_ALLOWED_CODES.has(raw.mapPrimaryTr)
      ? raw.mapPrimaryTr
      : ruTr;

  const mapSecondaryCandidate =
    raw.mapSecondaryTr === 'NONE'
      ? 'NONE'
      : typeof raw.mapSecondaryTr === 'string' && CORE_ALLOWED_CODES.has(raw.mapSecondaryTr)
        ? raw.mapSecondaryTr
        : parallelTr;

  const mapFontFamily: AppSettings['mapFontFamily'] =
    raw.mapFontFamily === 'sans' || raw.mapFontFamily === 'serif'
      ? raw.mapFontFamily
      : ruFontFamily === 'sans'
        ? 'sans'
        : 'serif';

  const speed: AppSettings['chapterSpeed'] =
    raw.chapterSpeed === 0.75 || raw.chapterSpeed === 1 || raw.chapterSpeed === 1.15
      ? raw.chapterSpeed
      : DEFAULT_SETTINGS.chapterSpeed;

  const cardLangCount: AppSettings['cardLangCount'] =
    raw.cardLangCount === 1 || raw.cardLangCount === 2 || raw.cardLangCount === 3
      ? raw.cardLangCount
      : DEFAULT_SETTINGS.cardLangCount;

  const cardShowLang1 =
    typeof raw.cardShowLang1 === 'boolean' ? raw.cardShowLang1 : true;
  const cardShowLang2 =
    typeof raw.cardShowLang2 === 'boolean' ? raw.cardShowLang2 : cardLangCount >= 2;
  const cardShowLang3 =
    typeof raw.cardShowLang3 === 'boolean' ? raw.cardShowLang3 : cardLangCount >= 3;
  const anyCardLang = cardShowLang1 || cardShowLang2 || cardShowLang3;

  return {
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    uiLang: validUiLang,
    ruTranslation: ruTr,
    secondaryRuTranslation: secondaryRuTr,
    parallelTranslation: parallelTr,
    thirdTranslation: thirdTr,
    readerMode: raw.readerMode === 'stacked' ? 'stacked' : 'columns',
    showStressMarks,
    showPhonetics:
      typeof raw.showPhonetics === 'boolean' ? raw.showPhonetics : DEFAULT_SETTINGS.showPhonetics,
    showChinesePinyin:
      typeof raw.showChinesePinyin === 'boolean'
        ? raw.showChinesePinyin
        : DEFAULT_SETTINGS.showChinesePinyin,
    soundEffects:
      typeof raw.soundEffects === 'boolean' ? raw.soundEffects : DEFAULT_SETTINGS.soundEffects,
    ambientSound:
      raw.ambientSound && VALID_AMBIENT.has(raw.ambientSound)
        ? raw.ambientSound
        : DEFAULT_SETTINGS.ambientSound,
    ambientVolume: Number(clampNum(raw.ambientVolume, 0, 1, DEFAULT_SETTINGS.ambientVolume).toFixed(2)),
    ttsRate: Number(clampNum(raw.ttsRate, 0.5, 2, DEFAULT_SETTINGS.ttsRate).toFixed(2)),
    ttsVoiceName:
      typeof raw.ttsVoiceName === 'string' ? raw.ttsVoiceName.slice(0, 120) : '',
    dailyXpGoal: Math.round(clampNum(raw.dailyXpGoal, 10, 1000, DEFAULT_SETTINGS.dailyXpGoal)),
    reminderEnabled:
      typeof raw.reminderEnabled === 'boolean' ? raw.reminderEnabled : DEFAULT_SETTINGS.reminderEnabled,
    reminderTime:
      typeof raw.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(raw.reminderTime)
        ? raw.reminderTime
        : DEFAULT_SETTINGS.reminderTime,
    ruFontFamily,
    ruFontSize: Math.round(clampNum(raw.ruFontSize, 15, 30, DEFAULT_SETTINGS.ruFontSize)),
    parallelFontFamily,
    parallelFontSize: Math.round(
      clampNum(raw.parallelFontSize, 14, 28, DEFAULT_SETTINGS.parallelFontSize)
    ),
    thirdFontFamily,
    thirdFontSize: Math.round(
      clampNum(raw.thirdFontSize, 14, 28, DEFAULT_SETTINGS.thirdFontSize)
    ),
    uiScale:
      raw.uiScale === 'comfortable' || raw.uiScale === 'large' || raw.uiScale === 'normal'
        ? raw.uiScale
        : DEFAULT_SETTINGS.uiScale,
    selectedCompanion3D:
      typeof raw.selectedCompanion3D === 'string' && raw.selectedCompanion3D.length <= 32
        ? raw.selectedCompanion3D
        : DEFAULT_SETTINGS.selectedCompanion3D,
    equippedArtifacts: Array.isArray(raw.equippedArtifacts)
      ? raw.equippedArtifacts.slice(0, 16)
      : DEFAULT_SETTINGS.equippedArtifacts,

    readerPalette,
    scholarMode:
      typeof raw.scholarMode === 'boolean' ? raw.scholarMode : DEFAULT_SETTINGS.scholarMode,
    showOriginalColumn:
      typeof raw.showOriginalColumn === 'boolean'
        ? raw.showOriginalColumn
        : DEFAULT_SETTINGS.showOriginalColumn,
    syllableMode:
      typeof raw.syllableMode === 'boolean' ? raw.syllableMode : DEFAULT_SETTINGS.syllableMode,
    dimKnownWords:
      typeof raw.dimKnownWords === 'boolean' ? raw.dimKnownWords : DEFAULT_SETTINGS.dimKnownWords,
    onlyAnnotated:
      typeof raw.onlyAnnotated === 'boolean' ? raw.onlyAnnotated : DEFAULT_SETTINGS.onlyAnnotated,
    chapterSpeed: speed,
    loopVerse: typeof raw.loopVerse === 'boolean' ? raw.loopVerse : DEFAULT_SETTINGS.loopVerse,
    showToughWords:
      typeof raw.showToughWords === 'boolean' ? raw.showToughWords : DEFAULT_SETTINGS.showToughWords,
    grammarMode:
      typeof raw.grammarMode === 'boolean' ? raw.grammarMode : DEFAULT_SETTINGS.grammarMode,
    grammarLayer:
      raw.grammarLayer && VALID_GRAMMAR_LAYERS.has(raw.grammarLayer)
        ? raw.grammarLayer
        : DEFAULT_SETTINGS.grammarLayer,
    showPassageContext:
      typeof raw.showPassageContext === 'boolean'
        ? raw.showPassageContext
        : DEFAULT_SETTINGS.showPassageContext,

    mapPrimaryTr: mapPrimaryCandidate,
    mapSecondaryTr: mapSecondaryCandidate,
    mapShowStress:
      typeof raw.mapShowStress === 'boolean' ? raw.mapShowStress : showStressMarks,
    mapFontFamily,
    mapFontSize: Math.round(clampNum(raw.mapFontSize, 13, 22, DEFAULT_SETTINGS.mapFontSize)),
    mapShowJourneys:
      typeof raw.mapShowJourneys === 'boolean' ? raw.mapShowJourneys : DEFAULT_SETTINGS.mapShowJourneys,
    mapEra:
      raw.mapEra && VALID_MAP_ERAS.has(raw.mapEra) ? raw.mapEra : DEFAULT_SETTINGS.mapEra,
    mapActiveJourneyId:
      typeof raw.mapActiveJourneyId === 'string'
        ? raw.mapActiveJourneyId.slice(0, 32)
        : '',
    mapVerseScope:
      raw.mapVerseScope && VALID_MAP_SCOPES.has(raw.mapVerseScope)
        ? raw.mapVerseScope
        : DEFAULT_SETTINGS.mapVerseScope,
    mapSelectedPlaceId:
      typeof raw.mapSelectedPlaceId === 'string'
        ? raw.mapSelectedPlaceId.slice(0, 48)
        : '',
    mapSelectedBook: Math.round(clampNum(raw.mapSelectedBook, 0, 66, 0)),

    cardLangCount,
    cardShowLang1: anyCardLang ? cardShowLang1 : true,
    cardShowLang2,
    cardShowLang3,

    settingsUpdatedAt: Math.max(
      0,
      Math.floor(clampNum(raw.settingsUpdatedAt, 0, Number.MAX_SAFE_INTEGER, 0))
    ),
  };
}

export function readCachedSettingsSync(): AppSettings | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SETTINGS_LOCAL_CACHE_KEY);
    if (!raw) {
      const legacyPal = readLegacyPalette();
      return legacyPal ? sanitizeAppSettings(null, legacyPal) : null;
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return sanitizeAppSettings(parsed);
  } catch {
    return null;
  }
}

export function writeCachedSettingsSync(settings: AppSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SETTINGS_LOCAL_CACHE_KEY, JSON.stringify(settings));
    localStorage.setItem(LEGACY_PALETTE_KEY, settings.readerPalette);
  } catch {
    // Ignore storage quota errors
  }
}

export function pickNewerSettings(
  local: Partial<AppSettings> | null | undefined,
  remote: Partial<AppSettings> | null | undefined
): AppSettings {
  const cleanLocal = local ? sanitizeAppSettings(local) : null;
  const cleanRemote = remote ? sanitizeAppSettings(remote) : null;
  if (cleanLocal && cleanRemote) {
    return cleanRemote.settingsUpdatedAt > cleanLocal.settingsUpdatedAt
      ? cleanRemote
      : cleanLocal;
  }
  return cleanRemote ?? cleanLocal ?? sanitizeAppSettings(null);
}
