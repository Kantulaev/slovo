import React, {useEffect, useMemo, useState} from 'react';
import {
  BookOpen,
  BookmarkCheck,
  BookmarkPlus,
  Columns3,
  Download,
  ExternalLink,
  GraduationCap,
  Loader2,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  BibleVerseItem,
  BollsDictEntry,
  ParsedWordToken,
  VerseAnnotation,
} from '../../types';
import {formatVerseRef} from '../../data/books';
import {
  BollsSearchHit,
  fetchDictionaryDefinition,
  fetchVerseMultiTranslation,
  searchOfflineSeedConcordance,
  searchStrongsConcordance,
} from '../../services/bollsApi';
import {speakRussian} from '../../services/speechService';
import {
  analyzeRussianGrammar,
  applyStressToSentence,
  stressWordInSentence,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {analyzeRussianWordForm, diffRussianVerses} from '../../utils/russianGrammar';
import {
  ChapterVocabStat,
  computeConcordanceStats,
  CURATED_ORIGINAL_EXEGESIS,
  exportScholarStudyMarkdown,
  normalizeRussianToken,
  ParsedOriginalToken,
  resolveStrongsRootForWord,
  summarizeLexiconEntry,
} from '../../utils/scholarUtils';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {LexiconEntryCard} from './LexiconEntryCard';

export type ScholarTab = 'root' | 'compare';

interface Props {
  bookId: number;
  bookNameEn: string;
  bookNameRu: string;
  chapter: number;
  verses: BibleVerseItem[];
  selectedVerse: BibleVerseItem | null;
  selectedToken: ParsedWordToken | null;
  selectedOriginalToken?: ParsedOriginalToken | null;
  originalVerseTokens?: ParsedOriginalToken[];
  activeTab: ScholarTab;
  onTabChange: (tab: ScholarTab) => void;
  originalCodeUsed: string;
  originalLabel: string;
  originalVerseText?: string;
  originalDir: 'ltr' | 'rtl';
  vocabStats: ChapterVocabStat[];
  highlightLemma: string | null;
  onSelectHighlightLemma: (lemma: string | null) => void;
  onJumpToVerse: (book: number, chapter: number, verse: number) => void;
  annotations: Record<string, VerseAnnotation>;
  onClose?: () => void;
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const clean = query.trim();
  if (clean.length < 2) return text;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((p, i) =>
    p.toLowerCase() === clean.toLowerCase() ? (
      <mark
        key={i}
        className="bg-[#FCE8B2] dark:bg-[#4A3815] text-[#222B24] dark:text-[#FFF2CC] rounded px-0.5 font-semibold"
      >
        {p}
      </mark>
    ) : (
      <React.Fragment key={i}>{p}</React.Fragment>
    )
  );
}

export const ScholarWorkbench: React.FC<Props> = ({
  bookId,
  bookNameEn,
  bookNameRu,
  chapter,
  verses,
  selectedVerse,
  selectedToken,
  selectedOriginalToken,
  originalVerseTokens,
  activeTab,
  onTabChange,
  originalCodeUsed,
  originalLabel,
  originalVerseText,
  originalDir,
  vocabStats,
  highlightLemma,
  onSelectHighlightLemma,
  onJumpToVerse,
  annotations,
  onClose,
}) => {
  const {settings, addOrUpdateSrsCard, notify, t} = useApp();

  const targetVerse = selectedVerse ?? verses[0] ?? null;

  // Manual search override (e.g., typing a Strong's code like G3056, H7965, or Russian/English word)
  const [manualQuery, setManualQuery] = useState('');
  const [activeManualQuery, setActiveManualQuery] = useState('');

  // Reset manual override whenever user taps a new word in the Bible text
  useEffect(() => {
    setActiveManualQuery('');
    setManualQuery('');
  }, [selectedToken?.clean, selectedOriginalToken?.word, selectedOriginalToken?.strongs]);

  // Curated Strong's Root lookup (instant 0ms, concise & engaging)
  const effectiveStrongsCode = useMemo(() => {
    const manualTrim = activeManualQuery.trim().toUpperCase();
    if (/^[HG]\d{1,5}$/.test(manualTrim)) return manualTrim;
    return selectedOriginalToken?.strongs || selectedToken?.strongs || undefined;
  }, [activeManualQuery, selectedOriginalToken?.strongs, selectedToken?.strongs]);

  const effectiveRuWord = useMemo(() => {
    if (activeManualQuery && /[а-яА-ЯёЁ]/.test(activeManualQuery)) {
      return activeManualQuery.trim();
    }
    return selectedToken?.clean || undefined;
  }, [activeManualQuery, selectedToken?.clean]);

  const curatedRoot = useMemo(
    () =>
      resolveStrongsRootForWord({
        strongs: effectiveStrongsCode,
        ruWord: effectiveRuWord,
        bookId,
        origTokens: originalVerseTokens,
      }),
    [effectiveStrongsCode, effectiveRuWord, bookId, originalVerseTokens]
  );

  // Also check curated verse exegesis for extra canonical cross-refs
  const curatedVerseExegesis = useMemo(() => {
    if (!targetVerse) return null;
    const ch = CURATED_ORIGINAL_EXEGESIS[`${targetVerse.book}:${targetVerse.chapter}`];
    const vData = ch?.verses[targetVerse.verse];
    if (!ch || !vData) return null;
    return {...vData, language: ch.language};
  }, [targetVerse]);

  // Concise RUSD + BDBT lexicon fetch for any tapped word or Strong's code
  const [bdbtEntries, setBdbtEntries] = useState<BollsDictEntry[]>([]);
  const [rusdEntries, setRusdEntries] = useState<BollsDictEntry[]>([]);
  const [lexLoading, setLexLoading] = useState(false);

  const lookupStrongsCode = effectiveStrongsCode || curatedRoot?.strongs;
  const lexiconQuery = lookupStrongsCode || effectiveRuWord || '';

  useEffect(() => {
    if (!lexiconQuery) {
      setBdbtEntries([]);
      setRusdEntries([]);
      return;
    }
    let alive = true;
    setLexLoading(true);

    const tasks: Promise<void>[] = [];
    tasks.push(
      fetchDictionaryDefinition('RUSD', lexiconQuery)
        .then((entries) => {
          if (alive) setRusdEntries(entries);
        })
        .catch(() => {
          if (alive) setRusdEntries([]);
        })
    );

    if (lookupStrongsCode) {
      tasks.push(
        fetchDictionaryDefinition('BDBT', lookupStrongsCode)
          .then((entries) => {
            if (alive) setBdbtEntries(entries);
          })
          .catch(() => {
            if (alive) setBdbtEntries([]);
          })
      );
    } else {
      setBdbtEntries([]);
    }

    Promise.all(tasks).finally(() => {
      if (alive) setLexLoading(false);
    });

    return () => {
      alive = false;
    };
  }, [lexiconQuery, lookupStrongsCode]);

  // Bible-wide Strong's Concordance search
  const [concLoading, setConcLoading] = useState(false);
  const [concHits, setConcHits] = useState<BollsSearchHit[]>([]);
  const [concQueryUsed, setConcQueryUsed] = useState('');
  const [concScope, setConcScope] = useState<'all' | 'ot' | 'nt'>('all');

  const bdbtPrimary = bdbtEntries[0];
  const conciseBdbtSummary = useMemo(
    () => summarizeLexiconEntry(bdbtPrimary?.definition, bdbtPrimary?.short_definition),
    [bdbtPrimary?.definition, bdbtPrimary?.short_definition]
  );

  const searchTriggerRu = effectiveRuWord || curatedRoot?.ruStems[0] || undefined;
  const searchTriggerEn =
    (activeManualQuery && !/[а-яА-ЯёЁ]/.test(activeManualQuery) && !/^[HG]\d+$/i.test(activeManualQuery)
      ? activeManualQuery.trim()
      : undefined) ||
    curatedRoot?.enKeyword ||
    bdbtPrimary?.short_definition?.split(/[,;]/)[0]?.trim() ||
    undefined;

  const hasActiveWordSelection = Boolean(
    selectedToken?.clean || selectedOriginalToken?.word || activeManualQuery.trim().length >= 2
  );

  useEffect(() => {
    if (!hasActiveWordSelection) {
      setConcHits([]);
      setConcQueryUsed('');
      return;
    }
    let alive = true;

    // Instant 0ms local JSON matches so users see Bible occurrences right away (even offline)
    const cleanSeedTerm = (searchTriggerRu || searchTriggerEn || '').replace(/\u0301/g, '').trim();
    const seedStem =
      cleanSeedTerm.length >= 6
        ? cleanSeedTerm.slice(0, Math.max(4, cleanSeedTerm.length - 2))
        : cleanSeedTerm;
    const instantHits = seedStem.length >= 2 ? searchOfflineSeedConcordance(seedStem, 25) : [];
    if (instantHits.length > 0) {
      setConcHits(instantHits);
      setConcQueryUsed(seedStem);
    }

    setConcLoading(true);
    searchStrongsConcordance({
      strongs: lookupStrongsCode,
      ruWord: searchTriggerRu,
      enGloss: searchTriggerEn,
      ruTranslation: settings.ruTranslation,
      parallelTranslation: settings.parallelTranslation,
      limit: 50,
    })
      .then((res) => {
        if (!alive) return;
        if (res.hits.length > 0) {
          setConcHits(res.hits);
          setConcQueryUsed(res.queryUsed);
        }
        setConcLoading(false);
      })
      .catch(() => {
        if (alive) setConcLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [
    hasActiveWordSelection,
    lookupStrongsCode,
    searchTriggerRu,
    searchTriggerEn,
    settings.ruTranslation,
    settings.parallelTranslation,
  ]);

  const concStats = useMemo(() => computeConcordanceStats(concHits), [concHits]);
  const filteredConcHits = useMemo(() => {
    if (concScope === 'ot') return concHits.filter((h) => h.book <= 39);
    if (concScope === 'nt') return concHits.filter((h) => h.book >= 40);
    return concHits;
  }, [concHits, concScope]);

  // Russian grammar note for tapped Russian word
  const ruMorph = useMemo(() => {
    if (!selectedToken?.clean || !targetVerse) return null;
    return {
      stressed: stressWordInSentence(selectedToken.clean, targetVerse.ruText),
      translit: transliterateRussian(selectedToken.clean),
      grammar: analyzeRussianGrammar(selectedToken.clean),
      morph: analyzeRussianWordForm(selectedToken.clean, targetVerse.ruText),
    };
  }, [selectedToken?.clean, targetVerse]);

  // Tab 2: Parallel Multi-Translation Compare
  const [synopsisRows, setSynopsisRows] = useState<Array<{code: string; text: string; dir: 'ltr' | 'rtl'}>>([]);
  const [synopsisLoading, setSynopsisLoading] = useState(false);
  const [savedWordKey, setSavedWordKey] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab !== 'compare' || !targetVerse) return;
    let alive = true;
    setSynopsisLoading(true);
    const codes = [
      settings.ruTranslation,
      'SYNOD',
      'NRT',
      settings.parallelTranslation,
      settings.parallelTranslation === 'KJV' ? 'BSB' : 'KJV',
      originalCodeUsed,
    ];
    fetchVerseMultiTranslation(targetVerse.book, targetVerse.chapter, targetVerse.verse, codes)
      .then((rows) => {
        if (!alive) return;
        setSynopsisRows(rows);
        setSynopsisLoading(false);
      })
      .catch(() => {
        if (alive) setSynopsisLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [
    activeTab,
    targetVerse?.book,
    targetVerse?.chapter,
    targetVerse?.verse,
    settings.ruTranslation,
    settings.parallelTranslation,
    originalCodeUsed,
  ]);

  const handleExportStudySheet = () => {
    playTapSound();
    const md = exportScholarStudyMarkdown({
      bookId,
      bookNameEn,
      bookNameRu,
      chapter,
      ruTranslation: settings.ruTranslation,
      parallelTranslation: settings.parallelTranslation,
      originalLabel: `${originalLabel} (${originalCodeUsed || 'Curated'})`,
      verses,
      annotations,
      vocabStats,
    });
    const blob = new Blob([md], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SLOVO-Study-${bookNameEn.replace(/\s+/g, '-')}-Ch${chapter}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported Study Notes (.md)', 'success');
  };

  // Display fields for the Concise Strong's Hero Card
  const heroLemma =
    curatedRoot?.lemma ||
    bdbtPrimary?.lexeme ||
    selectedOriginalToken?.word?.replace(/[,;:.·?!]+$/g, '') ||
    ruMorph?.stressed ||
    activeManualQuery;
  const heroTranslit =
    curatedRoot?.translit || bdbtPrimary?.transliteration || ruMorph?.translit || '';
  const heroLang =
    curatedRoot?.language || (bookId <= 39 ? 'Hebrew' : 'Greek');
  const heroMeaning =
    curatedRoot?.coreMeaning ||
    conciseBdbtSummary ||
    (ruMorph ? `${ruMorph.grammar.posEn} · ${ruMorph.morph.caseOrTenseEn}` : '');
  const heroInsight =
    curatedRoot?.insight ||
    ruMorph?.morph.whyHereEn ||
    (selectedOriginalToken?.morphLabel
      ? `Original grammar: ${selectedOriginalToken.morphLabel}`
      : '');

  const maxVocabCount = vocabStats[0]?.count ?? 1;

  return (
    <aside
      aria-label={t('scholar.title')}
      className="surface-card p-4 space-y-3.5 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6.25rem)] xl:flex xl:flex-col"
    >
      {/* Sleek Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#2D6A4F]/12 dark:bg-[#3A8A67]/20 text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-serif font-bold text-sm truncate">{t('scholar.title')}</div>
            <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
              {targetVerse
                ? `${bookNameEn} ${targetVerse.chapter}:${targetVerse.verse}`
                : `${bookNameEn} ${chapter}`}{' '}
              · {originalLabel}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleExportStudySheet}
            title={t('scholar.exportNotes')}
            className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Crisp 2-Tab Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3ECD9]/75 dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#27332C]">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            onTabChange('root');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'root'
              ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
              : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="truncate">{t('scholar.tabRoot')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            onTabChange('compare');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'compare'
              ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
              : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
          }`}
        >
          <Columns3 className="w-3.5 h-3.5" />
          <span className="truncate">{t('scholar.tabCompare')}</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="xl:flex-1 xl:overflow-y-auto space-y-3.5 pr-0.5">
        {/* ==================== TAB 1: STRONG'S ROOT & CONCORDANCE ==================== */}
        {activeTab === 'root' && (
          <div className="space-y-3.5">
            {/* Quick Strong's / Word Lookup Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualQuery.trim().length >= 2) {
                  playTapSound();
                  setActiveManualQuery(manualQuery.trim());
                  if (/[а-яА-ЯёЁ]/.test(manualQuery)) {
                    onSelectHighlightLemma(normalizeRussianToken(manualQuery));
                  }
                }
              }}
              className="flex gap-1.5"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7D877E]" />
                <input
                  type="text"
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="G3056, H7965, слово, свет..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-xs focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>
              <button type="submit" className="btn-secondary text-xs py-1.5 px-2.5 shrink-0">
                {t('bible.search')}
              </button>
            </form>

            {!hasActiveWordSelection ? (
              /* Inviting Empty State with Quick Chapter Root Picks */
              <div className="p-4 rounded-2xl bg-[#F7F1E4]/80 dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
                <p className="text-xs leading-relaxed text-[#4F5B52] dark:text-[#B1BDB4]">
                  {t('scholar.tapHint')}
                </p>
                {vocabStats.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                      {t('scholar.chapterThemes')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {vocabStats.slice(0, 8).map((v) => (
                        <button
                          key={v.normalized}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setManualQuery(v.displayRu);
                            setActiveManualQuery(v.displayRu);
                            onSelectHighlightLemma(v.normalized);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#FFFDF8] dark:bg-[#1C2420] border border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F] font-serif text-xs font-semibold cursor-pointer transition"
                        >
                          {v.displayRu}{' '}
                          <span className="text-[10px] text-[#6B766C] font-sans">({v.count})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Concise Strong's Original Root Hero Card */}
                <div className="p-4 rounded-2xl bg-[#FFFDF8] dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#2C3A32] shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span
                          dir={heroLang === 'Hebrew' && /[\u0590-\u05FF]/.test(heroLemma) ? 'rtl' : 'ltr'}
                          className="font-serif text-2xl font-bold text-[#222B24] dark:text-[#F4EFE6]"
                        >
                          {heroLemma}
                        </span>
                        {heroTranslit && (
                          <span className="text-xs italic text-[#6B766C] dark:text-[#98A69C]">
                            {heroTranslit}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap text-[11px]">
                        {lookupStrongsCode && (
                          <span className="font-mono font-bold text-[#C7791C] dark:text-[#E7AD56]">
                            Strong&apos;s {lookupStrongsCode}
                          </span>
                        )}
                        <span className="text-[#6B766C] dark:text-[#98A69C]">· {heroLang}</span>
                        {selectedOriginalToken?.morphLabel && (
                          <span className="text-[#2D6A4F] dark:text-[#66BA93] font-medium">
                            · {selectedOriginalToken.morphLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Compact Word Audio + Save SRS */}
                    <div className="flex items-center gap-1 shrink-0">
                      {(selectedToken?.clean || effectiveRuWord) && (
                        <button
                          type="button"
                          onClick={() =>
                            speakRussian(selectedToken?.clean || effectiveRuWord || '', {
                              engine: settings.ttsEngine,
                              geminiVoice: settings.geminiVoice,
                              rate: settings.ttsRate,
                              voiceName: settings.ttsVoiceName,
                            })
                          }
                          className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
                          aria-label={t('bible.listen')}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const key = (selectedToken?.clean || heroLemma || '').toLowerCase();
                          if (!key) return;
                          playCorrectSound();
                          addOrUpdateSrsCard({
                            id: `word:${key}`,
                            type: 'word',
                            frontRu: ruMorph?.stressed || selectedToken?.clean || heroLemma,
                            backTranslation: heroMeaning || targetVerse?.parallelText || heroLemma,
                            contextRef: targetVerse
                              ? formatVerseRef(targetVerse.book, targetVerse.chapter, targetVerse.verse, 'en')
                              : undefined,
                            strongs: lookupStrongsCode,
                          });
                          setSavedWordKey(key);
                        }}
                        className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
                        title="Save to SRS"
                      >
                        {savedWordKey === (selectedToken?.clean || heroLemma || '').toLowerCase() ? (
                          <BookmarkCheck className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
                        ) : (
                          <BookmarkPlus className="w-4 h-4 text-[#556157] dark:text-[#A4B2A8]" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Crisp 1-Line Core Meaning */}
                  {lexLoading && !heroMeaning ? (
                    <div className="flex items-center gap-2 text-xs text-[#6B766C]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2D6A4F]" />
                      <span>Loading Strong&apos;s root...</span>
                    </div>
                  ) : heroMeaning ? (
                    <div className="text-sm font-semibold text-[#2D6A4F] dark:text-[#66BA93] leading-snug">
                      {heroMeaning}
                    </div>
                  ) : null}

                  {/* Engaging 1-Sentence "Why It Matters" Spark */}
                  {heroInsight && (
                    <div className="p-3 rounded-xl bg-[#FDF4E2]/80 dark:bg-[#261F13] border border-[#E7AD56]/45 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#E7AD56] flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>{t('scholar.whyItMatters')}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#3D3528] dark:text-[#E5DAC6]">
                        {heroInsight}
                      </p>
                    </div>
                  )}

                  {/* Compact Russian Form Line (when Russian word tapped alongside Greek/Hebrew root) */}
                  {ruMorph && selectedToken?.clean && (
                    <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-[#EFE7D4] dark:border-[#25312A] text-[#556157] dark:text-[#A4B2A8]">
                      <span>
                        <strong className="font-serif text-xs text-[#222B24] dark:text-[#F4EFE6]">
                          {ruMorph.stressed}
                        </strong>{' '}
                        · {ruMorph.grammar.posEn} · {ruMorph.morph.caseOrTenseEn}
                      </span>
                    </div>
                  )}
                </div>

                {/* Formatted Biblical Lexicon Cards (RUSD / BDBT) */}
                {(rusdEntries.length > 0 || bdbtEntries.length > 0) && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C] px-0.5">
                      Библейский словарь (RUSD / BDBT)
                    </div>
                    {(rusdEntries.length > 0 ? rusdEntries : bdbtEntries).slice(0, 2).map((entry, idx) => (
                      <LexiconEntryCard
                        key={`${entry.topic}-${idx}`}
                        entry={entry}
                        compact
                        onSelectStrongs={(code) => {
                          playTapSound();
                          setManualQuery(code);
                          setActiveManualQuery(code);
                        }}
                      />
                    ))}
                    {rusdEntries.length > 0 && bdbtEntries.length > 0 && (
                      <details className="text-xs">
                        <summary className="cursor-pointer font-semibold text-[#2D6A4F] dark:text-[#66BA93] text-[11px] px-1">
                          {t('scholar.moreLexicon')} (BDBT · {lookupStrongsCode})
                        </summary>
                        <div className="mt-2 space-y-2">
                          <LexiconEntryCard
                            entry={bdbtEntries[0]}
                            compact
                            onSelectStrongs={(code) => {
                              playTapSound();
                              setManualQuery(code);
                              setActiveManualQuery(code);
                            }}
                          />
                        </div>
                      </details>
                    )}
                  </div>
                )}

                {/* Curated Canonical Cross-Refs for flagship verses (compact) */}
                {curatedVerseExegesis && curatedVerseExegesis.keyTerms.length > 0 && (
                  (() => {
                    const matchedTerm =
                      curatedVerseExegesis.keyTerms.find(
                        (kt) =>
                          (lookupStrongsCode && kt.strongs.toUpperCase() === lookupStrongsCode.toUpperCase()) ||
                          (effectiveRuWord &&
                            normalizeRussianToken(effectiveRuWord).startsWith(
                              normalizeRussianToken(kt.ruMatch).slice(0, 4)
                            ))
                      ) || null;
                    if (!matchedTerm || matchedTerm.crossRefs.length === 0) return null;
                    return (
                      <div className="p-3 rounded-xl bg-[#F7F1E4]/75 dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                          Key Scripture Links · {matchedTerm.lemma}
                        </div>
                        {matchedTerm.crossRefs.slice(0, 3).map((xr) => (
                          <button
                            key={xr.refEn}
                            type="button"
                            onClick={() => {
                              playTapSound();
                              onJumpToVerse(xr.book, xr.chapter, xr.verse);
                            }}
                            className="w-full text-left p-2 rounded-lg bg-[#FFFDF8] dark:bg-[#1A231E] hover:border-[#2D6A4F] border border-transparent transition cursor-pointer"
                          >
                            <div className="flex items-center justify-between text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                              <span>{xr.refEn}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </div>
                            <div className="text-[11px] text-[#4F5B52] dark:text-[#B1BDB4] mt-0.5">
                              {xr.note}
                            </div>
                          </button>
                        ))}
                      </div>
                    );
                  })()
                )}

                {/* Every Instance in the Bible (Concordance right below!) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                      {t('scholar.occurrencesTitle')}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {concLoading && concHits.length > 0 && (
                        <Loader2 className="w-3 h-3 animate-spin text-[#2D6A4F]" />
                      )}
                      {concStats.total > 0 && (
                        <span className="text-[11px] font-semibold tabular-nums text-[#6B766C] dark:text-[#98A69C]">
                          {concStats.total}
                          {concStats.total >= 50 ? '+' : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {concLoading && concHits.length === 0 ? (
                    <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#6B766C]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
                      <span>Searching Bible...</span>
                    </div>
                  ) : concHits.length === 0 ? (
                    <p className="text-xs text-[#6B766C] dark:text-[#98A69C] py-2">
                      No additional verses found for «{concQueryUsed || heroLemma}».
                    </p>
                  ) : (
                    <>
                      {/* Compact OT / NT Split Bar & Filter */}
                      <div className="p-2.5 rounded-xl bg-[#F7F1E4]/80 dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
                        <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden flex">
                          <div
                            className="h-full bg-[#D98A2B]"
                            style={{
                              width: `${Math.round((concStats.otCount / Math.max(1, concStats.total)) * 100)}%`,
                            }}
                          />
                          <div
                            className="h-full bg-[#2D6A4F]"
                            style={{
                              width: `${Math.round((concStats.ntCount / Math.max(1, concStats.total)) * 100)}%`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex gap-1">
                            {(['all', 'ot', 'nt'] as const).map((sc) => (
                              <button
                                key={sc}
                                type="button"
                                onClick={() => setConcScope(sc)}
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  concScope === sc
                                    ? 'bg-[#2D6A4F] text-white'
                                    : 'bg-[#FFFDF8] dark:bg-[#1C2420] text-[#556157] dark:text-[#A4B2A8]'
                                }`}
                              >
                                {sc === 'all'
                                  ? `${t('scholar.all')} (${concStats.total})`
                                  : sc === 'ot'
                                  ? `${t('scholar.ot')} (${concStats.otCount})`
                                  : `${t('scholar.nt')} (${concStats.ntCount})`}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Occurrence Verse List */}
                      <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                        {filteredConcHits.map((h, i) => (
                          <button
                            key={`${h.book}-${h.chapter}-${h.verse}-${i}`}
                            type="button"
                            onClick={() => {
                              playTapSound();
                              onJumpToVerse(h.book, h.chapter, h.verse);
                            }}
                            className="w-full text-left p-2.5 rounded-xl border border-[#EFE7D4] dark:border-[#26322B] hover:border-[#2D6A4F] bg-[#FFFDF8] dark:bg-[#171E1A] transition cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                              <span>{formatVerseRef(h.book, h.chapter, h.verse, 'en')}</span>
                              <span className="text-[10px] opacity-75">{t('scholar.jump')} →</span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#3F4A41] dark:text-[#D1DACF]">
                              {highlightMatch(h.text, concQueryUsed)}
                            </p>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== TAB 2: COMPARE TRANSLATIONS & CHAPTER THEMES ==================== */}
        {activeTab === 'compare' && targetVerse && (
          <div className="space-y-4">
            {/* Parallel Translations Compare */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                {t('scholar.compareTitle')} · {bookNameEn} {targetVerse.chapter}:{targetVerse.verse}
              </div>

              {synopsisLoading ? (
                <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#6B766C]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
                  <span>Loading translations...</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {(originalVerseText || curatedVerseExegesis?.originalText) && (
                    <div className="p-3 rounded-xl bg-[#FDF4E2]/70 dark:bg-[#261F13] border border-[#E7AD56]/50 space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#E7AD56]">
                        <span>{originalLabel}</span>
                        <span>{originalCodeUsed || 'ORIGINAL'}</span>
                      </div>
                      <p
                        dir={originalDir}
                        className="font-serif text-base leading-relaxed text-[#222B24] dark:text-[#F4EFE6]"
                      >
                        {originalVerseText || curatedVerseExegesis?.originalText}
                      </p>
                    </div>
                  )}

                  {synopsisRows.length === 0 && (
                    <div className="space-y-2">
                      <div className="p-2.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] space-y-1">
                        <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                          {settings.ruTranslation}
                        </div>
                        <p className="font-serif text-sm leading-relaxed">
                          {settings.showStressMarks ? applyStressToSentence(targetVerse.ruText) : targetVerse.ruText}
                        </p>
                      </div>
                      {targetVerse.parallelText && (
                        <div className="p-2.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] space-y-1">
                          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                            {settings.parallelTranslation}
                          </div>
                          <p dir={targetVerse.parallelDir ?? settings.parallelDir} className="font-serif text-sm leading-relaxed">
                            {targetVerse.parallelText}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {synopsisRows
                    .filter((r) => r.code !== originalCodeUsed)
                    .map((row) => {
                      const isRussian = ['BTI', 'SYNOD', 'NRT', 'RSP', 'CARS'].includes(row.code);
                      const showDiff = isRussian && row.code !== settings.ruTranslation;
                      return (
                        <div
                          key={row.code}
                          className="p-2.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] space-y-1"
                        >
                          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                            {row.code}
                          </div>
                          <p dir={row.dir} className="font-serif text-sm leading-relaxed">
                            {showDiff
                              ? diffRussianVerses(
                                  targetVerse.ruText,
                                  settings.showStressMarks ? applyStressToSentence(row.text) : row.text
                                ).map((dt, idx) =>
                                  dt.changed ? (
                                    <span
                                      key={idx}
                                      className="bg-[#FDF2DF] dark:bg-[#2F2414] border-b border-[#D98A2B]/60 rounded px-0.5"
                                    >
                                      {dt.word}
                                    </span>
                                  ) : (
                                    <React.Fragment key={idx}>{dt.word}</React.Fragment>
                                  )
                                )
                              : isRussian && settings.showStressMarks
                              ? applyStressToSentence(row.text)
                              : row.text}
                          </p>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Chapter Key Words Frequency */}
            <div className="space-y-2 pt-2 border-t border-[#EFE7D4] dark:border-[#25312A]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
                  {t('scholar.chapterThemes')}
                </span>
                {highlightLemma && (
                  <button
                    type="button"
                    onClick={() => onSelectHighlightLemma(null)}
                    className="text-[11px] text-[#C7791C] underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {vocabStats.slice(0, 10).map((item) => {
                  const active = highlightLemma === item.normalized;
                  const pct = Math.max(12, Math.round((item.count / maxVocabCount) * 100));
                  return (
                    <button
                      key={item.normalized}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onSelectHighlightLemma(active ? null : item.normalized);
                        setManualQuery(item.displayRu);
                        setActiveManualQuery(item.displayRu);
                        onTabChange('root');
                      }}
                      className={`w-full text-left p-2 rounded-xl border transition cursor-pointer space-y-1 ${
                        active
                          ? 'border-[#2D6A4F] bg-[#E9F5EE]/80 dark:bg-[#142A20]'
                          : 'border-[#EFE7D4] dark:border-[#26322B] bg-[#FFFDF8] dark:bg-[#171E1A] hover:border-[#2D6A4F]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-serif font-bold">{item.displayRu}</span>
                        <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                          {item.count}× · vv. {item.verses.slice(0, 4).join(', ')}
                          {item.verses.length > 4 ? '…' : ''}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2D6A4F] dark:bg-[#66BA93]"
                          style={{width: `${pct}%`}}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportStudySheet}
              className="btn-primary w-full text-xs py-2.5"
            >
              <Download className="w-4 h-4" />
              <span>{t('scholar.exportNotes')}</span>
            </button>

            <div className="flex items-center gap-1.5 text-[11px] text-[#6B766C] dark:text-[#98A69C]">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{verses.length} verses · {vocabStats.length} key lemmas</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
