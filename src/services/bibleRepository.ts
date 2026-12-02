/**
 * Unified Bible Data Repository Facade.
 * Centralizes offline bundled `.json.gz` index queries, IndexedDB user notes/highlights,
 * and remote Bolls fallback behind one clean domain boundary.
 */
export {
  ALLOWED_BIBLE_CODES,
  ALLOWED_RU_CODES,
  FALLBACK_TRANSLATIONS,
  fetchBatchVerses,
  fetchBollsTranslations,
  fetchChapterRaw,
  fetchDictionaryDefinition,
  fetchParallelChapter,
  fetchRandomVerse,
  fetchVerseMultiTranslation,
  searchBollsBibleFull,
  searchStrongsConcordance,
} from './bollsApi';

export {
  BUNDLED_BIBLE_CODES,
  getLoadedBibleSync,
  getLoadedVerseByCoord,
  loadOfflineBible,
  loadStrongsIndex,
  syncDataManifestVersion,
  warmupOfflineBibleEngine,
} from './offlineBibleEngine';

export {getChapterCefrLevel} from './ruNlpEngine';
