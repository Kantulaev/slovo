import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence} from 'framer-motion';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Columns3,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Feather,
  GraduationCap,
  HardDrive,
  Heart,
  Highlighter,
  Languages,
  Layers,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  NotebookPen,
  Palette,
  Pause,
  Play,
  Repeat,
  Rows2,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import {BIBLE_BOOKS, BOOK_MAP, formatVerseRef} from '../../data/books';
import {EN_FONT_OPTIONS, RU_FONT_OPTIONS, ZH_FONT_OPTIONS, getFontCssFamily} from '../../config/fonts';
import {
  ALLOWED_BIBLE_CODES,
  ALLOWED_RU_CODES,
  FALLBACK_TRANSLATIONS,
  fetchBollsTranslations,
  fetchChapterRaw,
  fetchParallelChapter,
  fetchVerseMultiTranslation,
} from '../../services/bollsApi';
import {
  getLoadedVerseByCoord,
  getManifestFileHash,
  packCoord,
  warmupOfflineBibleEngine,
} from '../../services/offlineBibleEngine';
import {ChapterHeader} from '../../features/bible-reader/ChapterHeader';
import {parseLastReadRef} from '../../services/firebaseService';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {
  applyStressToSentence,
  stripStress,
  stressSentenceTokens,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {diffRussianVerses} from '../../utils/russianGrammar';
import {
  isWordKnownByLearner,
  splitSyllablesWithStress,
} from '../../utils/russianPhonetics';
import {detectTextDirection, parseBollsVerseHtml} from '../../utils/htmlParser';
import {
  computeVerseRangeSelection,
  formatMultiLangVerseCopy,
  formatMultiLangVerseCopyHtml,
  formatMultipleVersesCopy,
  formatMultipleVersesCopyHtml,
  resolveSelectedCopyCodes,
  resolveTrilingualCopyCodes,
} from '../../utils/verseCopy';
import {
  isChineseTranslationCode,
  preloadChinesePinyin,
} from '../../utils/chinesePinyin';
import {BibleVerseItem, BollsTranslationMeta, HighlightColor, ParsedWordToken} from '../../types';
import {useApp} from '../../store/AppContext';
import {WordInspectorSheet} from '../common/WordInspectorSheet';
import {PronunciationModal} from '../common/PronunciationModal';
import {ShadowingStudioModal} from '../common/ShadowingStudioModal';
import {VerseCardModal} from '../common/VerseCardModal';
import {OfflineManagerModal} from './OfflineManagerModal';
import {ChineseRubyText} from './ChineseRubyText';
import {ChapterRetellingModal} from './ChapterRetellingModal';
import {ScholarTab, ScholarWorkbench} from './ScholarWorkbench';
import {BibleNavigatorModal, NavigatorStep} from './BibleNavigatorModal';
import {GrammarLegendBar} from './GrammarLegendBar';
import {GrammarExplainPopover} from './GrammarExplainPopover';
import {PassageContextPanel} from './PassageContextPanel';
import {preloadRuNlpIndex} from '../../services/ruNlpEngine';
import {BibleMapPayload, preloadBibleMapData} from '../../services/bibleMapEngine';
import {analyzeChapterContext} from '../../utils/chapterContextEngine';
import {
  analyzeVerseGrammar,
  computeChapterGrammarStats,
  GRAMMAR_STYLES,
  GrammarCategory,
  shouldHighlightGrammarToken,
  TokenGrammarAnnotation,
  VerbTense,
} from '../../utils/grammarHighlightEngine';
import {pickL} from '../../utils/i18n';
import {
  analyzeChapterVocabulary,
  CURATED_ORIGINAL_EXEGESIS,
  getOriginalTranslationCandidates,
  normalizeRussianToken,
  ParsedOriginalToken,
  ParsedOriginalVerse,
  parseOriginalVerseTokens,
  tokenMatchesScholarHighlight,
} from '../../utils/scholarUtils';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';

const HIGHLIGHT_STYLES: Record<HighlightColor, {label: string; labelRu: string; labelZh: string; cardBg: string; dot: string}> = {
  gold: {
    label: 'Promise',
    labelRu: 'Обещание',
    labelZh: '应许',
    cardBg: 'bg-[#FEF7E2] dark:bg-[#2B2414] border-[#E7C675] dark:border-[#634C1F]',
    dot: 'bg-[#E5A93B]',
  },
  green: {
    label: 'Faith',
    labelRu: 'Вера',
    labelZh: '信心',
    cardBg: 'bg-[#ECF7F0] dark:bg-[#142920] border-[#A7D7BC] dark:border-[#26543E]',
    dot: 'bg-[#2D6A4F]',
  },
  sky: {
    label: 'Prayer',
    labelRu: 'Молитва',
    labelZh: '祷告',
    cardBg: 'bg-[#EDF5FA] dark:bg-[#15232E] border-[#B2D3E8] dark:border-[#27465E]',
    dot: 'bg-[#3B82A6]',
  },
};

type JournalFilter = 'all' | 'favorite' | 'note' | HighlightColor;

export const ParallelBibleView: React.FC = () => {
  const {
    profile,
    settings,
    updateSettings,
    srsCards,
    addOrUpdateSrsCard,
    annotations,
    saveVerseAnnotation,
    removeVerseAnnotation,
    toughWords,
    recordWordLookup,
    importToughWordsToSrs,
    readerTarget,
    clearReaderTarget,
    updateLastReadPosition,
    setActiveTab,
    notify,
    t,
  } = useApp();
  const lang = settings.uiLang;
  const isRuUi = lang === 'ru';
  const refLang = lang === 'zh' ? 'zh' : isRuUi ? 'ru' : 'en';
  const initialLastRead = parseLastReadRef(
    profile.lastReadRef ??
      (typeof localStorage !== 'undefined' ? localStorage.getItem('slovo_last_read_ref') : null)
  );
  const [bookId, setBookId] = useState(readerTarget?.bookId ?? initialLastRead?.bookId ?? 43);
  const [chapter, setChapter] = useState(readerTarget?.chapter ?? initialLastRead?.chapter ?? 1);
  // Only auto-scroll to a specific verse when explicitly jumped to inside the app (never on cold start)
  const [pendingScrollVerse, setPendingScrollVerse] = useState<number | null>(
    readerTarget?.verse ?? null
  );
  const localBookmarkTimerRef = useRef<number | null>(null);
  const lastAppliedCloudRef = useRef<string | null>(profile.lastReadRef ?? null);
  const mountedAtRef = useRef<number>(Date.now());
  const preservedJumpVerseRef = useRef<number>(
    readerTarget?.verse ?? 1
  );
  const [verses, setVerses] = useState<BibleVerseItem[]>([]);
  const [secondaryRuMap, setSecondaryRuMap] = useState<Record<number, string>>({});
  const [thirdMap, setThirdMap] = useState<Record<number, {text: string; dir: 'ltr' | 'rtl'}>>({});
  const [loading, setLoading] = useState(true);
  const [translations, setTranslations] = useState<BollsTranslationMeta[]>(FALLBACK_TRANSLATIONS);
  const [copiedVerseNum, setCopiedVerseNum] = useState<number | null>(null);
  const [highlightedJumpVerse, setHighlightedJumpVerse] = useState<number | null>(null);
  const [pinyinVersion, setPinyinVersion] = useState(0);

  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [navigatorInitialStep, setNavigatorInitialStep] = useState<NavigatorStep>('book');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const lastToggledVerseRef = useRef<number | null>(null);

  const [showTypography, setShowTypography] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [journalFilter, setJournalFilter] = useState<JournalFilter>('all');
  const [journalSearch, setJournalSearch] = useState('');
  const onlyAnnotated = settings.onlyAnnotated;
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const [inspected, setInspected] = useState<{token: ParsedWordToken; verse: BibleVerseItem} | null>(null);
  const [pronounceVerse, setPronounceVerse] = useState<BibleVerseItem | null>(null);
  const [shadowVerse, setShadowVerse] = useState<BibleVerseItem | null>(null);
  const [cardVerse, setCardVerse] = useState<BibleVerseItem | null>(null);

  // Persisted reading aids (Syllables 0.7x, Dim Known Words, Tough Words panel, Grammar-in-Text, XP Palettes)
  const syllableMode = settings.syllableMode;
  const dimKnownWords = settings.dimKnownWords;
  const grammarMode = settings.grammarMode;
  const grammarLayer = settings.grammarLayer;
  const showPassageContext = settings.showPassageContext;
  const [contextMapPayload, setContextMapPayload] = useState<BibleMapPayload | null>(null);
  const [grammarFilter, setGrammarFilter] = useState<GrammarCategory | VerbTense | null>(null);
  const [grammarInspect, setGrammarInspect] = useState<{
    verse: BibleVerseItem;
    token: ParsedWordToken;
    tokenIndex: number;
  } | null>(null);
  const [grammarNlpRev, setGrammarNlpRev] = useState(0);
  const [showRetellingModal, setShowRetellingModal] = useState(false);
  const showToughWords = settings.showToughWords;
  const readerPalette = settings.readerPalette;
  const [threeStyleVerseNum, setThreeStyleVerseNum] = useState<number | null>(null);
  const [threeStyleCache, setThreeStyleCache] = useState<
    Record<string, Array<{code: string; text: string}>>
  >({});
  const [threeStyleLoading, setThreeStyleLoading] = useState(false);

  // Load 16k pymorphy3 Biblical Russian NLP index on demand when Grammar Mode is turned on
  useEffect(() => {
    if (!grammarMode) {
      setGrammarInspect(null);
      return;
    }
    let cancelled = false;
    void preloadRuNlpIndex(getManifestFileHash('/data/ru-nlp-index.json.gz')).then((idx) => {
      if (!cancelled && idx) {
        setGrammarNlpRev((n) => n + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [grammarMode]);

  useEffect(() => {
    setGrammarInspect(null);
  }, [bookId, chapter, settings.ruTranslation]);

  const chapterGrammarMap = useMemo(() => {
    const map = new Map<number, TokenGrammarAnnotation[]>();
    if (!grammarMode) return map;
    // Touch grammarNlpRev so chapter annotations upgrade instantly once the 16k NLP index loads
    void grammarNlpRev;
    for (const v of verses) {
      map.set(v.verse, analyzeVerseGrammar(v.ruTokens));
    }
    return map;
  }, [verses, grammarMode, grammarNlpRev]);

  const chapterGrammarCounts = useMemo(
    () => computeChapterGrammarStats(chapterGrammarMap),
    [chapterGrammarMap]
  );

  // Preload Bible Atlas gazetteer on demand when Passage Context is open so chapter places resolve cleanly
  useEffect(() => {
    if (!showPassageContext || contextMapPayload) return;
    let cancelled = false;
    void preloadBibleMapData(settings.ruTranslation, settings.parallelTranslation).then((payload) => {
      if (!cancelled && payload) setContextMapPayload(payload);
    });
    return () => {
      cancelled = true;
    };
  }, [showPassageContext, contextMapPayload, settings.ruTranslation, settings.parallelTranslation]);

  const chapterContext = useMemo(() => {
    if (!showPassageContext) return null;
    return analyzeChapterContext(bookId, chapter, verses, contextMapPayload);
  }, [showPassageContext, bookId, chapter, verses, contextMapPayload]);

  const masteredSrsWords = useMemo(() => {
    const set = new Set<string>();
    for (const c of srsCards) {
      if (c.type === 'word' && (c.repetitions >= 2 || c.intervalDays >= 3)) {
        const norm = stripStress(c.frontRu).toLowerCase().replace(/[^а-яё]/g, '');
        if (norm) set.add(norm);
      }
    }
    return set;
  }, [srsCards]);

  const READER_PALETTES = [
    {id: 'parchment' as const, labelEn: 'Parchment', labelRu: 'Пергамент', minXp: 0, cardClass: ''},
    {
      id: 'scroll' as const,
      labelEn: 'Warm Scroll',
      labelRu: 'Свиток',
      minXp: 0,
      cardClass: 'bg-[#FAF0D7]/70 dark:bg-[#231D12]/80 border-[#DEC58E] dark:border-[#4A3B1F]',
    },
    {
      id: 'emerald' as const,
      labelEn: 'Emerald Study',
      labelRu: 'Изумруд',
      minXp: 100,
      cardClass: 'bg-[#EEF7F1]/70 dark:bg-[#11221A]/85 border-[#B7DBC6] dark:border-[#244A37]',
    },
    {
      id: 'sinai' as const,
      labelEn: 'Night Sinai',
      labelRu: 'Ночной Синай',
      minXp: 250,
      cardClass: 'bg-[#171E26] text-[#ECE7DC] border-[#2C3A4A]',
    },
  ];
  const activePaletteMeta = READER_PALETTES.find((p) => p.id === readerPalette) ?? READER_PALETTES[0];

  const handleToggleThreeStyles = async (v: BibleVerseItem) => {
    playTapSound();
    if (threeStyleVerseNum === v.verse) {
      setThreeStyleVerseNum(null);
      return;
    }
    setThreeStyleVerseNum(v.verse);
    const key = `${v.book}:${v.chapter}:${v.verse}`;
    if (threeStyleCache[key]) return;
    setThreeStyleLoading(true);
    try {
      const rows = await fetchVerseMultiTranslation(v.book, v.chapter, v.verse, ['SYNOD', 'NRT', 'BTI']);
      setThreeStyleCache((prev) => ({
        ...prev,
        [key]: rows.map((r) => ({code: r.code, text: r.text})),
      }));
    } finally {
      setThreeStyleLoading(false);
    }
  };

  // Persisted Professor / Scholar Strong's Mode state
  const scholarMode = settings.scholarMode;
  const [scholarDrawerOpen, setScholarDrawerOpen] = useState(false);
  const showOriginalColumn = settings.showOriginalColumn;
  const [scholarTab, setScholarTab] = useState<ScholarTab>('root');
  const [scholarVerse, setScholarVerse] = useState<BibleVerseItem | null>(null);
  const [scholarToken, setScholarToken] = useState<ParsedWordToken | null>(null);
  const [scholarOriginalToken, setScholarOriginalToken] = useState<ParsedOriginalToken | null>(null);
  const [scholarHighlightLemma, setScholarHighlightLemma] = useState<string | null>(null);
  const [originalMap, setOriginalMap] = useState<Record<number, ParsedOriginalVerse>>({});
  const [originalCodeUsed, setOriginalCodeUsed] = useState<string>('');
  const scholarPanelRef = useRef<HTMLDivElement | null>(null);

  const openScholarPanel = (tab: ScholarTab) => {
    setScholarTab(tab);
    setScholarDrawerOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth >= 1280) {
      window.setTimeout(() => {
        scholarPanelRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
      }, 40);
    }
  };

  const [speakingVerseNum, setSpeakingVerseNum] = useState<number | null>(null);
  const [speakingSlow, setSpeakingSlow] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const slowNextByVerseRef = useRef<Record<number, boolean>>({});

  // Continuous Chapter Audio Player state
  const [chapterPlayerOpen, setChapterPlayerOpen] = useState(false);
  const [chapterPlaying, setChapterPlaying] = useState(false);
  const [chapterIdx, setChapterIdx] = useState(0);
  const loopVerse = settings.loopVerse;
  const chapterSpeed = settings.chapterSpeed;
  const [scrollProgress, setScrollProgress] = useState(0);

  const sessionRef = useRef(0);
  const versesRef = useRef<BibleVerseItem[]>([]);
  versesRef.current = verses;
  const loopVerseRef = useRef(loopVerse);
  loopVerseRef.current = loopVerse;
  const chapterSpeedRef = useRef(chapterSpeed);
  chapterSpeedRef.current = chapterSpeed;

  useEffect(() => {
    warmupOfflineBibleEngine(settings.ruTranslation, settings.parallelTranslation);
  }, [settings.ruTranslation, settings.parallelTranslation]);

  const currentBook = BOOK_MAP.get(bookId) ?? BIBLE_BOOKS[0];

  const stopChapterPlayback = useCallback((closeBar = false) => {
    sessionRef.current += 1;
    stopSpeech();
    setChapterPlaying(false);
    setSpeakingVerseNum(null);
    setActiveWordIdx(-1);
    if (closeBar) setChapterPlayerOpen(false);
  }, []);

  // Respond to Quick Jump / external reader navigation target
  useEffect(() => {
    if (!readerTarget) return;
    stopChapterPlayback(false);
    const v = readerTarget.verse ?? 1;
    preservedJumpVerseRef.current = v;
    lastAppliedCloudRef.current = `${readerTarget.bookId}:${readerTarget.chapter}:${v}:${Date.now()}`;
    setBookId(readerTarget.bookId);
    setChapter(readerTarget.chapter);
    if (readerTarget.verse) setPendingScrollVerse(readerTarget.verse);
    updateLastReadPosition(readerTarget.bookId, readerTarget.chapter, v);
    clearReaderTarget();
  }, [readerTarget, clearReaderTarget, stopChapterPlayback, updateLastReadPosition]);

  // Apply newer reading bookmark arriving from another device (phone <-> PC) in real time
  useEffect(() => {
    if (!profile.lastReadRef || profile.lastReadRef === lastAppliedCloudRef.current) return;
    const remote = parseLastReadRef(profile.lastReadRef);
    const currentLocal = lastAppliedCloudRef.current ? parseLastReadRef(lastAppliedCloudRef.current) : null;
    if (!remote) return;
    // Ignore local or recent updates so manual book/chapter switching is never snapped back
    if (currentLocal && currentLocal.updatedAt >= remote.updatedAt - 2000) {
      lastAppliedCloudRef.current = profile.lastReadRef;
      return;
    }
    lastAppliedCloudRef.current = profile.lastReadRef;
    preservedJumpVerseRef.current = remote.verse;
    setBookId(remote.bookId);
    setChapter(remote.chapter);
    // Avoid scrolling the viewport down during initial cloud hydration on app startup
    if (Date.now() - mountedAtRef.current > 5000) {
      setPendingScrollVerse(remote.verse);
    }
  }, [profile.lastReadRef]);

  // Smooth scroll & spotlight jumped or synced verse once chapter loads
  useEffect(() => {
    if (!loading && pendingScrollVerse) {
      const targetV = pendingScrollVerse;
      preservedJumpVerseRef.current = targetV;
      setPendingScrollVerse(null);
      setHighlightedJumpVerse(targetV);
      lastAppliedCloudRef.current = `${bookId}:${chapter}:${targetV}:${Date.now()}`;
      updateLastReadPosition(bookId, chapter, targetV);

      let raf1 = 0;
      let raf2 = 0;
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          const el = document.getElementById(`bible-verse-${targetV}`);
          if (el) {
            el.scrollIntoView({behavior: 'smooth', block: 'center'});
          }
        });
      });
      const timer = window.setTimeout(() => {
        setHighlightedJumpVerse((cur) => (cur === targetV ? null : cur));
      }, 2800);
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        window.clearTimeout(timer);
      };
    }
  }, [loading, pendingScrollVerse, bookId, chapter, updateLastReadPosition]);

  // Persist current book/chapter when navigating chapters manually (preserving jumped verse if set)
  useEffect(() => {
    if (localBookmarkTimerRef.current) window.clearTimeout(localBookmarkTimerRef.current);
    localBookmarkTimerRef.current = window.setTimeout(() => {
      const v = preservedJumpVerseRef.current || 1;
      lastAppliedCloudRef.current = `${bookId}:${chapter}:${v}:${Date.now()}`;
      updateLastReadPosition(bookId, chapter, v);
    }, 600);
    return () => {
      if (localBookmarkTimerRef.current) window.clearTimeout(localBookmarkTimerRef.current);
    };
  }, [bookId, chapter, updateLastReadPosition]);

  // Keep latest loading/pending jump refs for scroll listener without stale closure
  const loadingRef = useRef(loading);
  loadingRef.current = loading;
  const pendingScrollVerseRef = useRef(pendingScrollVerse);
  pendingScrollVerseRef.current = pendingScrollVerse;

  // Subtle chapter scroll reading progress + track last visible verse across devices
  useEffect(() => {
    let rafId = 0;
    let saveVerseTimer: number | null = null;
    const onScroll = () => {
      if (rafId || loadingRef.current || pendingScrollVerseRef.current) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const doc = document.documentElement;
        const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
        const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / maxScroll) * 100)));
        setScrollProgress(pct);

        if (saveVerseTimer) window.clearTimeout(saveVerseTimer);
        saveVerseTimer = window.setTimeout(() => {
          const verseEls = document.querySelectorAll<HTMLElement>('[id^="bible-verse-"]');
          let topVisibleVerse = 1;
          for (const el of verseEls) {
            const rect = el.getBoundingClientRect();
            if (rect.bottom >= 90) {
              const num = Number(el.id.replace('bible-verse-', ''));
              if (num > 0) {
                topVisibleVerse = num;
                break;
              }
            }
          }
          lastAppliedCloudRef.current = `${bookId}:${chapter}:${topVisibleVerse}:${Date.now()}`;
          updateLastReadPosition(bookId, chapter, topVisibleVerse);
        }, 900);
      });
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
      if (saveVerseTimer) window.clearTimeout(saveVerseTimer);
    };
  }, [bookId, chapter, updateLastReadPosition]);

  useEffect(() => {
    fetchBollsTranslations().then((list) => {
      if (list.length > 0) setTranslations(list);
    });
    return () => {
      sessionRef.current += 1;
      stopSpeech();
    };
  }, []);

  // Preload context-aware Chinese Pinyin dictionary whenever CUV/CNV is active and enabled
  useEffect(() => {
    if (!settings.showChinesePinyin) return;
    const needed: Array<'CUV' | 'CNV'> = [];
    for (const c of [settings.parallelTranslation, settings.thirdTranslation]) {
      if (isChineseTranslationCode(c) && !needed.includes(c)) needed.push(c);
    }
    if (needed.length === 0) return;
    let active = true;
    void Promise.all(
      needed.map((c) => preloadChinesePinyin(c, getManifestFileHash(`/data/pinyin-${c}.json.gz`)))
    ).then(() => {
      if (active) setPinyinVersion((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, [settings.showChinesePinyin, settings.parallelTranslation, settings.thirdTranslation]);

  useEffect(() => {
    let alive = true;
    stopChapterPlayback(false);
    slowNextByVerseRef.current = {};
    setSpeakingSlow(false);
    setLoading(true);
    setSelectedVerses([]);
    setRangeFrom('');
    setRangeTo('');
    setSelectMode(false);
    lastToggledVerseRef.current = null;
    setSecondaryRuMap({});
    setThirdMap({});

    const secondaryPromise = settings.secondaryRuTranslation
      ? fetchChapterRaw(settings.secondaryRuTranslation, bookId, chapter)
          .then((raw) => {
            const map: Record<number, string> = {};
            for (const row of raw) {
              map[row.verse] = parseBollsVerseHtml(row.text).plainText;
            }
            return map;
          })
          .catch(() => ({} as Record<number, string>))
      : Promise.resolve({} as Record<number, string>);

    const thirdPromise = settings.thirdTranslation
      ? fetchChapterRaw(settings.thirdTranslation, bookId, chapter)
          .then((raw) => {
            const map: Record<number, {text: string; dir: 'ltr' | 'rtl'}> = {};
            for (const row of raw) {
              const plain = parseBollsVerseHtml(row.text).plainText;
              map[row.verse] = {text: plain, dir: detectTextDirection(plain)};
            }
            return map;
          })
          .catch(() => ({} as Record<number, {text: string; dir: 'ltr' | 'rtl'}>))
      : Promise.resolve({} as Record<number, {text: string; dir: 'ltr' | 'rtl'}>);

    Promise.all([
      fetchParallelChapter(
        settings.ruTranslation,
        settings.parallelTranslation === 'NONE' ? settings.ruTranslation : settings.parallelTranslation,
        bookId,
        chapter
      ),
      secondaryPromise,
      thirdPromise,
    ])
      .then(([rows, secMap, trdMap]) => {
        if (!alive) return;
        setVerses(rows);
        setSecondaryRuMap(secMap);
        setThirdMap(trdMap);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [
    bookId,
    chapter,
    settings.ruTranslation,
    settings.secondaryRuTranslation,
    settings.parallelTranslation,
    settings.thirdTranslation,
  ]);

  // Scholar Mode: automatically fetch Original Biblical Hebrew (OT) or Koine Greek (NT) chapter
  const originalMeta = useMemo(
    () => getOriginalTranslationCandidates(bookId, translations),
    [bookId, translations]
  );

  const chapterVocabStats = useMemo(
    () => (scholarMode ? analyzeChapterVocabulary(verses, 14) : []),
    [scholarMode, verses]
  );

  useEffect(() => {
    if (!scholarMode) return;
    let alive = true;
    setOriginalMap({});
    setOriginalCodeUsed('');

    (async () => {
      for (const code of originalMeta.candidates) {
        try {
          const rows = await fetchChapterRaw(code, bookId, chapter);
          if (!alive) return;
          if (rows.length > 0) {
            const map: Record<number, ParsedOriginalVerse> = {};
            for (const r of rows) {
              map[r.verse] = parseOriginalVerseTokens(r.text);
            }
            setOriginalMap(map);
            setOriginalCodeUsed(code);
            return;
          }
        } catch {
          // Try next original language code
        }
      }
      // Graceful curated Hebrew/Greek fallback for flagship chapters if offline
      const curated = CURATED_ORIGINAL_EXEGESIS[`${bookId}:${chapter}`];
      if (alive && curated) {
        const map: Record<number, ParsedOriginalVerse> = {};
        for (const [vNum, entry] of Object.entries(curated.verses)) {
          map[Number(vNum)] = parseOriginalVerseTokens(entry.originalText);
        }
        setOriginalMap(map);
        setOriginalCodeUsed(curated.language === 'Hebrew' ? 'WLC' : 'SBLGNT');
      }
    })();

    return () => {
      alive = false;
    };
  }, [scholarMode, bookId, chapter, originalMeta.candidates]);

  // Keep scholarVerse synced to the opened chapter
  useEffect(() => {
    if (!scholarMode || verses.length === 0) return;
    setScholarVerse((prev) => {
      if (prev && prev.book === bookId && prev.chapter === chapter) {
        return verses.find((v) => v.verse === prev.verse) ?? verses[0];
      }
      return verses[0];
    });
  }, [scholarMode, verses, bookId, chapter]);

  const allowedTranslations = useMemo(() => {
    const list = translations.filter((tr) => ALLOWED_BIBLE_CODES.has(tr.short_name));
    return list.length > 0 ? list : FALLBACK_TRANSLATIONS;
  }, [translations]);

  const handleBookChange = (nextBookId: number) => {
    playTapSound();
    preservedJumpVerseRef.current = 1;
    setBookId(nextBookId);
    setChapter(1);
  };

  const handlePrevChapter = () => {
    playTapSound();
    preservedJumpVerseRef.current = 1;
    if (chapter > 1) {
      setChapter(chapter - 1);
    } else if (bookId > 1) {
      const prevBook = BOOK_MAP.get(bookId - 1);
      if (prevBook) {
        setBookId(prevBook.id);
        setChapter(prevBook.chapters);
      }
    }
  };

  const handleNextChapter = () => {
    playTapSound();
    preservedJumpVerseRef.current = 1;
    if (chapter < currentBook.chapters) {
      setChapter(chapter + 1);
    } else if (bookId < 66) {
      setBookId(bookId + 1);
      setChapter(1);
    }
  };

  const playChapterAtIndex = useCallback(
    async (idx: number) => {
      const list = versesRef.current;
      if (idx < 0 || idx >= list.length) {
        stopChapterPlayback(false);
        return;
      }
      const mySession = ++sessionRef.current;
      const target = list[idx];
      setChapterPlayerOpen(true);
      setChapterPlaying(true);
      setChapterIdx(idx);
      setSpeakingVerseNum(target.verse);
      setActiveWordIdx(0);

      const el = document.getElementById(`bible-verse-${target.verse}`);
      if (el) {
        el.scrollIntoView({behavior: 'smooth', block: 'center'});
      }

      await speakRussian(target.ruText, {
        rate: Number((settings.ttsRate * chapterSpeedRef.current).toFixed(2)),
        voiceName: settings.ttsVoiceName,
        slow: chapterSpeedRef.current <= 0.75,
        onWordIndex: (wIdx) => {
          if (sessionRef.current === mySession) setActiveWordIdx(wIdx);
        },
        onEnd: () => {
          if (sessionRef.current !== mySession) return;
          if (loopVerseRef.current) {
            void playChapterAtIndex(idx);
          } else if (idx + 1 < versesRef.current.length) {
            void playChapterAtIndex(idx + 1);
          } else {
            setChapterPlaying(false);
            setSpeakingVerseNum(null);
            setActiveWordIdx(-1);
          }
        },
      });
    },
    [settings.ttsRate, settings.ttsVoiceName, stopChapterPlayback]
  );

  const handleToggleChapterPlay = () => {
    playTapSound();
    if (chapterPlaying) {
      stopChapterPlayback(false);
    } else if (verses.length > 0) {
      const startIdx = chapterIdx < verses.length ? chapterIdx : 0;
      void playChapterAtIndex(startIdx);
    }
  };

  const handleSpeakVerse = async (v: BibleVerseItem) => {
    playTapSound();
    stopChapterPlayback(false);
    const useSlow = Boolean(slowNextByVerseRef.current[v.verse]);
    slowNextByVerseRef.current[v.verse] = !useSlow;
    setSpeakingVerseNum(v.verse);
    setSpeakingSlow(useSlow);
    setActiveWordIdx(0);
    await speakRussian(v.ruText, {
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      slow: useSlow,
      onWordIndex: (idx) => setActiveWordIdx(idx),
      onEnd: () => {
        setSpeakingVerseNum(null);
        setSpeakingSlow(false);
        setActiveWordIdx(-1);
      },
    });
  };

  const handleCopyTrilingualVerse = async (v: BibleVerseItem) => {
    playTapSound();
    const targetCodes = resolveSelectedCopyCodes({
      ruTranslation: settings.ruTranslation,
      secondaryRuTranslation: settings.secondaryRuTranslation,
      parallelTranslation: settings.parallelTranslation,
      thirdTranslation: settings.thirdTranslation,
    });
    if (targetCodes.length === 0) return;

    const resolveKnownText = (code: string): string | null => {
      if (code === settings.ruTranslation) {
        return settings.showStressMarks ? applyStressToSentence(v.ruText) : stripStress(v.ruText);
      }
      if (code === settings.secondaryRuTranslation && secondaryRuMap[v.verse]) {
        return settings.showStressMarks
          ? applyStressToSentence(secondaryRuMap[v.verse])
          : stripStress(secondaryRuMap[v.verse]);
      }
      if (code === settings.parallelTranslation && v.parallelText) {
        return ALLOWED_RU_CODES.has(code)
          ? settings.showStressMarks
            ? applyStressToSentence(v.parallelText)
            : stripStress(v.parallelText)
          : v.parallelText;
      }
      if (code === settings.thirdTranslation && thirdMap[v.verse]?.text) {
        const rawThird = thirdMap[v.verse].text;
        return ALLOWED_RU_CODES.has(code)
          ? settings.showStressMarks
            ? applyStressToSentence(rawThird)
            : stripStress(rawThird)
          : rawThird;
      }
      const preloaded = getLoadedVerseByCoord(packCoord(v.book, v.chapter, v.verse), code, '');
      if (preloaded?.ru) {
        return ALLOWED_RU_CODES.has(code)
          ? settings.showStressMarks
            ? applyStressToSentence(preloaded.ru)
            : stripStress(preloaded.ru)
          : preloaded.ru;
      }
      return null;
    };

    const resolvedMap = new Map<string, string>();
    const missingCodes: string[] = [];
    for (const code of targetCodes) {
      const hit = resolveKnownText(code);
      if (hit) resolvedMap.set(code, hit);
      else missingCodes.push(code);
    }

    if (missingCodes.length > 0) {
      const fetched = await fetchVerseMultiTranslation(v.book, v.chapter, v.verse, missingCodes);
      for (const row of fetched) {
        resolvedMap.set(
          row.code,
          ALLOWED_RU_CODES.has(row.code)
            ? settings.showStressMarks
              ? applyStressToSentence(row.text)
              : stripStress(row.text)
            : row.text
        );
      }
    }

    if (settings.showChinesePinyin) {
      const zhCodes = targetCodes.filter((c) => isChineseTranslationCode(c));
      if (zhCodes.length > 0) {
        await Promise.all(
          zhCodes.map((c) => preloadChinesePinyin(c, getManifestFileHash(`/data/pinyin-${c}.json.gz`)))
        );
      }
    }

    const entries = targetCodes
      .map((code) => ({code, text: resolvedMap.get(code) ?? ''}))
      .filter((item) => item.text.trim().length > 0);

    const payload = formatMultiLangVerseCopy({
      book: v.book,
      chapter: v.chapter,
      verse: v.verse,
      entries,
      includeChinesePinyin: settings.showChinesePinyin,
    });

    if (!payload) return;
    try {
      if (
        settings.showChinesePinyin &&
        typeof ClipboardItem !== 'undefined' &&
        typeof navigator.clipboard?.write === 'function'
      ) {
        const htmlPayload = formatMultiLangVerseCopyHtml({
          book: v.book,
          chapter: v.chapter,
          verse: v.verse,
          entries,
          includeChinesePinyin: true,
        });
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/plain': new Blob([payload], {type: 'text/plain'}),
            'text/html': new Blob([htmlPayload], {type: 'text/html'}),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(payload);
      }
      setCopiedVerseNum(v.verse);
      notify(
        pickL(
          settings.uiLang,
          entries.length > 1
            ? `Copied verse (${entries.length} translations)`
            : 'Copied verse',
          entries.length > 1
            ? `Стих скопирован (${entries.length} пер.)`
            : 'Стих скопирован',
          entries.length > 1
            ? `已复制经文 (${entries.length} 译本)`
            : '已复制经文'
        ),
        'success'
      );
      window.setTimeout(() => {
        setCopiedVerseNum((cur) => (cur === v.verse ? null : cur));
      }, 2000);
    } catch {
      notify(pickL(lang, 'Could not copy automatically', 'Не удалось скопировать', '无法自动复制'), 'info');
    }
  };

  const toggleVerseSelection = (verseNum: number, shiftKey = false) => {
    playTapSound();
    setSelectedVerses((prev) => {
      if (shiftKey && lastToggledVerseRef.current !== null && prev.length > 0) {
        const start = Math.min(lastToggledVerseRef.current, verseNum);
        const end = Math.max(lastToggledVerseRef.current, verseNum);
        const set = new Set(prev);
        for (const row of verses) {
          if (row.verse >= start && row.verse <= end) set.add(row.verse);
        }
        return Array.from(set).sort((a, b) => a - b);
      }
      lastToggledVerseRef.current = verseNum;
      if (prev.includes(verseNum)) {
        return prev.filter((n) => n !== verseNum);
      }
      return [...prev, verseNum].sort((a, b) => a - b);
    });
  };

  const fillSelectedRange = () => {
    if (selectedVerses.length < 2) return;
    playTapSound();
    const min = Math.min(...selectedVerses);
    const max = Math.max(...selectedVerses);
    const filled = verses.filter((v) => v.verse >= min && v.verse <= max).map((v) => v.verse);
    setSelectedVerses(filled);
    setRangeFrom(String(min));
    setRangeTo(String(max));
  };

  const handleRangeChange = (nextFrom: string, nextTo: string) => {
    setRangeFrom(nextFrom);
    setRangeTo(nextTo);
    const available = verses.map((v) => v.verse);
    const nextSel = computeVerseRangeSelection(nextFrom, nextTo, available);
    setSelectedVerses(nextSel);
  };

  const handleCopyMultipleSelectedVerses = async () => {
    const picked = verses.filter((v) => selectedVerses.includes(v.verse));
    if (picked.length === 0) return;
    playTapSound();

    const targetCodes = resolveSelectedCopyCodes({
      ruTranslation: settings.ruTranslation,
      secondaryRuTranslation: settings.secondaryRuTranslation,
      parallelTranslation: settings.parallelTranslation,
      thirdTranslation: settings.thirdTranslation,
    });
    if (targetCodes.length === 0) return;

    if (settings.showChinesePinyin) {
      const zhCodes = targetCodes.filter((c) => isChineseTranslationCode(c));
      if (zhCodes.length > 0) {
        await Promise.all(
          zhCodes.map((c) => preloadChinesePinyin(c, getManifestFileHash(`/data/pinyin-${c}.json.gz`)))
        );
      }
    }

    const batchInputs = await Promise.all(
      picked.map(async (v) => {
        const resolvedMap = new Map<string, string>();
        const missingCodes: string[] = [];

        for (const code of targetCodes) {
          let hit: string | null = null;
          if (code === settings.ruTranslation) {
            hit = settings.showStressMarks ? applyStressToSentence(v.ruText) : stripStress(v.ruText);
          } else if (code === settings.secondaryRuTranslation && secondaryRuMap[v.verse]) {
            hit = settings.showStressMarks
              ? applyStressToSentence(secondaryRuMap[v.verse])
              : stripStress(secondaryRuMap[v.verse]);
          } else if (code === settings.parallelTranslation && v.parallelText) {
            hit = ALLOWED_RU_CODES.has(code)
              ? settings.showStressMarks
                ? applyStressToSentence(v.parallelText)
                : stripStress(v.parallelText)
              : v.parallelText;
          } else if (code === settings.thirdTranslation && thirdMap[v.verse]?.text) {
            const rawThird = thirdMap[v.verse].text;
            hit = ALLOWED_RU_CODES.has(code)
              ? settings.showStressMarks
                ? applyStressToSentence(rawThird)
                : stripStress(rawThird)
              : rawThird;
          } else {
            const preloaded = getLoadedVerseByCoord(packCoord(v.book, v.chapter, v.verse), code, '');
            if (preloaded?.ru) {
              hit = ALLOWED_RU_CODES.has(code)
                ? settings.showStressMarks
                  ? applyStressToSentence(preloaded.ru)
                  : stripStress(preloaded.ru)
                : preloaded.ru;
            }
          }
          if (hit) resolvedMap.set(code, hit);
          else missingCodes.push(code);
        }

        if (missingCodes.length > 0) {
          const fetched = await fetchVerseMultiTranslation(v.book, v.chapter, v.verse, missingCodes);
          for (const row of fetched) {
            resolvedMap.set(
              row.code,
              ALLOWED_RU_CODES.has(row.code)
                ? settings.showStressMarks
                  ? applyStressToSentence(row.text)
                  : stripStress(row.text)
                : row.text
            );
          }
        }

        return {
          book: v.book,
          chapter: v.chapter,
          verse: v.verse,
          entries: targetCodes
            .map((code) => ({code, text: resolvedMap.get(code) ?? ''}))
            .filter((item) => item.text.trim().length > 0),
        };
      })
    );

    const payload = formatMultipleVersesCopy({
      verses: batchInputs,
      includeChinesePinyin: settings.showChinesePinyin,
    });
    if (!payload) return;

    try {
      if (
        settings.showChinesePinyin &&
        typeof ClipboardItem !== 'undefined' &&
        typeof navigator.clipboard?.write === 'function'
      ) {
        const htmlPayload = formatMultipleVersesCopyHtml({
          verses: batchInputs,
          includeChinesePinyin: true,
        });
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/plain': new Blob([payload], {type: 'text/plain'}),
            'text/html': new Blob([htmlPayload], {type: 'text/html'}),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(payload);
      }
      playCorrectSound();
      notify(
        pickL(
          lang,
          `Copied ${picked.length} verses`,
          `Скопировано стихов: ${picked.length}`,
          `已复制 ${picked.length} 节经文`
        ),
        'success'
      );
      setSelectedVerses([]);
      setSelectMode(false);
    } catch {
      notify(pickL(lang, 'Could not copy automatically', 'Не удалось скопировать', '无法自动复制'), 'info');
    }
  };

  const handleParallelTrChange = (shortName: string) => {
    updateSettings({
      parallelTranslation: shortName,
    });
  };

  const srsIds = useMemo(() => new Set(srsCards.map((c) => c.id)), [srsCards]);
  const allAnnotationsList = useMemo(
    () => Object.values(annotations).sort((a, b) => b.updatedAt - a.updatedAt),
    [annotations]
  );
  const filteredJournal = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return allAnnotationsList.filter((item) => {
      if (journalFilter === 'favorite' && !item.favorite) return false;
      if (journalFilter === 'note' && !item.note.trim()) return false;
      if (
        (journalFilter === 'gold' || journalFilter === 'green' || journalFilter === 'sky') &&
        item.highlight !== journalFilter
      ) {
        return false;
      }
      if (!q) return true;
      const refStr = formatVerseRef(item.book, item.chapter, item.verse, 'en').toLowerCase();
      return refStr.includes(q) || item.note.toLowerCase().includes(q);
    });
  }, [allAnnotationsList, journalFilter, journalSearch]);

  const chapterAnnotatedCount = useMemo(
    () =>
      verses.filter((v) => {
        const key = `${v.book}:${v.chapter}:${v.verse}`;
        return Boolean(annotations[key]);
      }).length,
    [verses, annotations]
  );

  const visibleVerses = useMemo(() => {
    if (!onlyAnnotated) return verses;
    return verses.filter((v) => Boolean(annotations[`${v.book}:${v.chapter}:${v.verse}`]));
  }, [verses, onlyAnnotated, annotations]);

  useEffect(() => {
    if (settings.secondaryRuTranslation) {
      updateSettings({secondaryRuTranslation: ''});
    }
  }, [settings.secondaryRuTranslation, updateSettings]);

  const hasSecondRussian = false;
  const hasParallelTranslation = settings.parallelTranslation !== 'NONE';
  const hasThirdTranslation = Boolean(settings.thirdTranslation);
  const activeColsCount =
    1 +
    (hasParallelTranslation ? 1 : 0) +
    (hasThirdTranslation ? 1 : 0);
  const verseColumnsClass =
    settings.readerMode !== 'columns' || activeColsCount <= 1
      ? 'space-y-2.5'
      : activeColsCount >= 4
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
        : activeColsCount === 3
          ? 'grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4 lg:gap-5'
          : 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-4 md:gap-6';

  return (
    <div className={`space-y-5 ${focusMode ? 'max-w-4xl mx-auto' : ''}`}>
      {/* Distraction-Free Focus Mode Compact Header */}
      {focusMode ? (
        <div className="surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            <span>
              {pickL(lang, 'Sanctuary Focus Mode', 'Режим тишины', '专注读经模式')} ·{' '}
              {lang === 'zh' ? currentBook.nameZh : isRuUi ? currentBook.nameRu : currentBook.nameEn} {chapter}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleChapterPlay}
              disabled={loading || verses.length === 0}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              {chapterPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {chapterPlaying
                  ? pickL(lang, 'Pause', 'Пауза', '暂停')
                  : pickL(lang, 'Listen', 'Слушать', '朗读')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setFocusMode(false);
              }}
              className="btn-primary text-xs py-1.5 px-3"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Exit Focus', 'Выйти', '退出专注')}</span>
            </button>
          </div>
        </div>
      ) : (
      /* Reader Header & Navigation Controls */
      <section className="surface-card p-3.5 sm:p-5 space-y-3">
        <div className="space-y-2.5">
          {/* Interactive Book · Chapter · Verse Navigator + Top-Right Search */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setNavigatorInitialStep('book');
                setNavigatorOpen(true);
              }}
              className="order-1 flex-1 sm:flex-initial sm:w-auto flex items-center justify-between sm:justify-start gap-2 px-3 h-10 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#F7F1E4] dark:bg-[#151C18] hover:border-[#2D6A4F] text-sm font-semibold transition cursor-pointer min-w-0"
              aria-label={pickL(lang, 'Choose Book', 'Выбрать книгу', '选择书卷')}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
                <span className="truncate">
                  {lang === 'zh' ? currentBook.nameZh : isRuUi ? currentBook.nameRu : currentBook.nameEn}
                </span>
              </span>
              <span className="text-[10px] font-mono uppercase whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded bg-[#E7DEC9]/80 dark:bg-[#243029] text-[#5C665E] dark:text-[#A4B2A8]">
                {currentBook.testament === 'OT'
                  ? pickL(lang, 'OT', 'ВЗ', '旧约')
                  : pickL(lang, 'NT', 'НЗ', '新约')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                window.dispatchEvent(new CustomEvent('slovo:open-quick-jump'));
              }}
              title={t('nav.quickJump')}
              aria-label={t('nav.quickJump')}
              className="order-2 sm:order-3 sm:ml-auto w-10 h-10 shrink-0 flex items-center justify-center rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#F7F1E4] dark:bg-[#151C18] hover:border-[#2D6A4F] text-[#2D6A4F] dark:text-[#66BA93] transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <div className="order-3 sm:order-2 flex items-center justify-between sm:justify-start gap-1.5 w-full sm:w-auto">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevChapter}
                  className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
                  aria-label={t('bible.prevChapter')}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setNavigatorInitialStep('chapter');
                    setNavigatorOpen(true);
                  }}
                  className="px-3.5 h-10 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#F7F1E4] dark:bg-[#151C18] hover:border-[#2D6A4F] text-sm font-semibold tabular-nums whitespace-nowrap transition cursor-pointer"
                  aria-label={pickL(lang, 'Choose Chapter', 'Выбрать главу', '选择章')}
                >
                  {lang === 'ru' ? `Гл. ${chapter}` : lang === 'zh' ? `第${chapter}章` : `Ch. ${chapter}`}
                </button>
                <button
                  type="button"
                  onClick={handleNextChapter}
                  className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
                  aria-label={t('bible.nextChapter')}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setNavigatorInitialStep('verse');
                  setNavigatorOpen(true);
                }}
                className="px-3.5 h-10 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] hover:border-[#2D6A4F] text-xs sm:text-sm font-semibold text-[#2D6A4F] dark:text-[#66BA93] tabular-nums whitespace-nowrap shrink-0 transition cursor-pointer"
                aria-label={pickL(lang, 'Jump to verse', 'Перейти к стиху', '跳转到节')}
              >
                {pickL(lang, 'Verse', 'Стих', '选节')}
              </button>
            </div>
          </div>

          {/* Translation Selectors: Clean 3-column selector (Primary, Parallel, Third) */}
          <div className="grid grid-cols-3 gap-1.5">
            <select
              aria-label={pickL(lang, 'Primary translation', 'Основной перевод', '主译本')}
              value={settings.ruTranslation}
              onChange={(e) => updateSettings({ruTranslation: e.target.value})}
              className="w-full min-w-0 h-9 px-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs font-mono font-semibold focus:outline-none focus:border-[#2D6A4F]"
            >
              {allowedTranslations
                .filter(
                  (tr) =>
                    tr.short_name === settings.ruTranslation ||
                    (tr.short_name !== settings.parallelTranslation &&
                      tr.short_name !== settings.thirdTranslation)
                )
                .map((tr) => (
                  <option key={tr.short_name} value={tr.short_name}>
                    {tr.short_name}
                  </option>
                ))}
            </select>

            <select
              aria-label={pickL(lang, 'Parallel translation', 'Параллельный перевод', '对照译本')}
              value={settings.parallelTranslation}
              onChange={(e) => handleParallelTrChange(e.target.value)}
              className="w-full min-w-0 h-9 px-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs font-mono font-semibold focus:outline-none focus:border-[#2D6A4F]"
            >
              <option value="NONE">
                {pickL(settings.uiLang, '2nd: Off', 'Парал.: Выкл', '对照: 关')}
              </option>
              {allowedTranslations
                .filter(
                  (tr) =>
                    tr.short_name === settings.parallelTranslation ||
                    (tr.short_name !== settings.ruTranslation &&
                      tr.short_name !== settings.thirdTranslation)
                )
                .map((tr) => (
                  <option key={tr.short_name} value={tr.short_name}>
                    {tr.short_name}
                  </option>
                ))}
            </select>

            <select
              aria-label={pickL(lang, 'Third translation', 'Третий язык', '第三译本')}
              value={settings.thirdTranslation}
              onChange={(e) => updateSettings({thirdTranslation: e.target.value})}
              className="w-full min-w-0 h-9 px-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs font-mono font-semibold focus:outline-none focus:border-[#2D6A4F]"
            >
              <option value="">
                {pickL(settings.uiLang, '+3: Off', '+3: Выкл', '+3: 关')}
              </option>
              {allowedTranslations
                .filter(
                  (tr) =>
                    tr.short_name === settings.thirdTranslation ||
                    (tr.short_name !== settings.ruTranslation &&
                      tr.short_name !== settings.parallelTranslation)
                )
                .map((tr) => (
                  <option key={tr.short_name} value={tr.short_name}>
                    +3 {tr.short_name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* Breathable Secondary Toolbar (Zero sideways scroll, icon-compact on small screens) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-[#EFE7D4] dark:border-[#25312A]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={handleToggleChapterPlay}
              disabled={loading || verses.length === 0}
              title={chapterPlaying ? pickL(lang, 'Pause', 'Пауза', '暂停') : t('bible.listenChapter')}
              aria-label={chapterPlaying ? pickL(lang, 'Pause', 'Пауза', '暂停') : t('bible.listenChapter')}
              className={`inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl border text-xs font-semibold shrink-0 transition cursor-pointer ${
                chapterPlaying
                  ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                  : 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/40 text-[#2D6A4F] dark:text-[#66BA93]'
              }`}
            >
              {chapterPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span className="hidden sm:inline">
                {chapterPlaying ? pickL(lang, 'Pause', 'Пауза', '暂停') : pickL(lang, 'Listen', 'Слушать', '朗读')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({showStressMarks: !settings.showStressMarks});
              }}
              title={`${t('bible.stress')}: ${settings.showStressMarks ? t('bible.on') : t('bible.off')}`}
              aria-label={t('bible.stress')}
              className={`h-9 w-9 flex items-center justify-center rounded-xl border transition cursor-pointer ${
                settings.showStressMarks
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] text-[#6B766C] dark:text-[#98A69C]'
              }`}
            >
              <Type className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                const next = !grammarMode;
                updateSettings({grammarMode: next});
                if (!next) {
                  setGrammarInspect(null);
                  setGrammarFilter(null);
                }
              }}
              title={pickL(
                lang,
                `Grammar-in-Text (Cases, Aspect, Prepositions): ${grammarMode ? 'On' : 'Off'}`,
                `Грамматика в тексте (падежи, вид глагола, предлоги): ${grammarMode ? 'Вкл' : 'Выкл'}`,
                `经文语法高亮（格位、动词体、介词）：${grammarMode ? '开' : '关'}`
              )}
              aria-label={pickL(lang, 'Grammar highlight', 'Грамматика в тексте', '经文语法高亮')}
              aria-pressed={grammarMode}
              className={`h-9 px-2.5 rounded-xl border transition cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold ${
                grammarMode
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] border-transparent text-white shadow-xs'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] text-[#556157] dark:text-[#A4B2A8] hover:border-[#2D6A4F]'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span className="hidden sm:inline">
                {pickL(lang, 'Grammar', 'Грамматика', '语法')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({showPassageContext: !showPassageContext});
              }}
              title={pickL(
                lang,
                `Book & Chapter Context (Author, People, Places, Timeline): ${showPassageContext ? 'On' : 'Off'}`,
                `Контекст книги и главы (автор, люди, места, таймлайн): ${showPassageContext ? 'Вкл' : 'Выкл'}`,
                `书卷与章节背景（作者、人物、地点、时间轴）：${showPassageContext ? '开' : '关'}`
              )}
              aria-label={pickL(lang, 'Book and chapter context', 'Контекст книги и главы', '书卷与章节背景')}
              aria-pressed={showPassageContext}
              className={`h-9 px-2.5 rounded-xl border transition cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold ${
                showPassageContext
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] border-transparent text-white shadow-xs'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] text-[#556157] dark:text-[#A4B2A8] hover:border-[#2D6A4F]'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span className="hidden sm:inline">
                {pickL(lang, 'Context', 'Контекст', '背景')}
              </span>
            </button>

            {(isChineseTranslationCode(settings.parallelTranslation) ||
              isChineseTranslationCode(settings.thirdTranslation)) && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({showChinesePinyin: !settings.showChinesePinyin});
                }}
                title={pickL(
                  lang,
                  `Chinese Pinyin: ${settings.showChinesePinyin ? 'On' : 'Off'}`,
                  `Пиньинь над китайским текстом: ${settings.showChinesePinyin ? 'Вкл' : 'Выкл'}`,
                  `中文拼音标注：${settings.showChinesePinyin ? '开' : '关'}`
                )}
                aria-label={pickL(lang, 'Toggle Chinese Pinyin', 'Пиньинь', '切换中文拼音')}
                aria-pressed={settings.showChinesePinyin}
                className={`h-9 px-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  settings.showChinesePinyin
                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] text-[#6B766C] dark:text-[#98A69C]'
                }`}
              >
                拼
              </button>
            )}

            {activeColsCount > 1 && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({
                    readerMode: settings.readerMode === 'columns' ? 'stacked' : 'columns',
                  });
                }}
                title={settings.readerMode === 'columns' ? t('bible.columns') : t('bible.stacked')}
                aria-label={settings.readerMode === 'columns' ? t('bible.columns') : t('bible.stacked')}
                className="hidden md:inline-flex items-center justify-center h-9 w-9 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] text-[#556157] dark:text-[#A4B2A8] hover:border-[#2D6A4F] transition cursor-pointer"
              >
                {settings.readerMode === 'columns' ? (
                  <Columns2 className="w-4 h-4" />
                ) : (
                  <Rows2 className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playTapSound();
                if (selectMode) {
                  setSelectMode(false);
                  setSelectedVerses([]);
                  setRangeFrom('');
                  setRangeTo('');
                } else {
                  setGrammarInspect(null);
                  setSelectMode(true);
                }
              }}
              className={`h-9 px-2.5 rounded-xl border transition cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold ${
                selectMode || selectedVerses.length > 0
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] border-transparent text-white shadow-xs'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] text-[#556157] dark:text-[#A4B2A8] hover:border-[#2D6A4F]'
              }`}
              title={pickL(lang, 'Select multiple verses to copy', 'Выбрать несколько стихов для копирования', '多选经文复制')}
              aria-label={pickL(lang, 'Select verses', 'Выбрать стихи', '多选经文')}
            >
              <ListChecks className="w-4 h-4" />
              <span className="hidden sm:inline">{pickL(lang, 'Select', 'Выбрать', '多选')}</span>
              {selectedVerses.length > 0 && <span className="tabular-nums">{selectedVerses.length}</span>}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowJournal((v) => !v);
              }}
              title={`${t('bible.journal')} (${allAnnotationsList.length})`}
              aria-label={t('bible.journal')}
              className={`h-9 px-2.5 rounded-xl border transition cursor-pointer inline-flex items-center gap-1 text-xs font-semibold ${
                showJournal
                  ? 'bg-[#FDF2DF] dark:bg-[#2E2414] border-[#D98A2B] text-[#9A5E14] dark:text-[#F2B84B]'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] text-[#6B766C] dark:text-[#98A69C] hover:border-[#2D6A4F]'
              }`}
            >
              <BookMarked className="w-4 h-4" />
              {allAnnotationsList.length > 0 && <span className="tabular-nums">{allAnnotationsList.length}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowTypography((v) => !v);
              }}
              title={pickL(lang, 'Reading view & study tools', 'Вид текста и инструменты', '字体与阅读工具')}
              aria-label={pickL(lang, 'Reading view & study tools', 'Вид текста и инструменты', '字体与阅读工具')}
              className={`h-9 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                showTypography
                  ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] text-[#556157] dark:text-[#A4B2A8] hover:border-[#2D6A4F]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">{pickL(lang, 'View', 'Вид', '视图')}</span>
            </button>
          </div>
        </div>

        {/* Book & Chapter Context Card (Overview, People, Places, Timeline) */}
        {showPassageContext && chapterContext && (
          <PassageContextPanel
            lang={lang}
            analysis={chapterContext}
            bookName={
              lang === 'zh'
                ? currentBook.nameZh
                : isRuUi
                  ? currentBook.nameRu
                  : currentBook.nameEn
            }
            onJumpToVerse={(vNum) => setPendingScrollVerse(vNum)}
            onJumpToChapter={(nextBookId, nextCh) => {
              setBookId(nextBookId);
              setChapter(nextCh);
              setPendingScrollVerse(null);
            }}
            onOpenPlaceOnMap={(placeId, mapEra) => {
              updateSettings({
                mapSelectedPlaceId: placeId,
                mapEra: placeId ? 'all' : mapEra,
                mapSelectedBook: placeId ? bookId : 0,
              });
              setActiveTab('map');
            }}
            onSpeakWord={(w) =>
              speakRussian(w, {rate: 0.85, voiceName: settings.ttsVoiceName})
            }
            onClose={() => updateSettings({showPassageContext: false})}
          />
        )}

        {/* Grammar-in-Text Legend & Layer/Category Filter Bar */}
        {grammarMode && (
          <GrammarLegendBar
            lang={lang}
            layer={grammarLayer}
            activeFilter={grammarFilter}
            counts={chapterGrammarCounts}
            onChangeLayer={(nextLayer) => updateSettings({grammarLayer: nextLayer})}
            onToggleFilter={setGrammarFilter}
            onClose={() => {
              updateSettings({grammarMode: false});
              setGrammarInspect(null);
              setGrammarFilter(null);
            }}
          />
        )}

        {/* Auto-Tracked "My Tough Words" Collapsible Panel */}
        {showToughWords && (
          <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                {pickL(
                  lang,
                  'My Tough Words (auto-collected from words you tap while reading)',
                  'Мои трудные слова (собираются автоматически при кликах по словам)',
                  '我的生词本（读经时点击的俄语单词会自动收录至此）'
                )}
              </div>
              {toughWords.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playCorrectSound();
                    importToughWordsToSrs();
                  }}
                  className="btn-primary text-[11px] py-1 px-3"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{pickL(lang, 'Add All to SRS Deck', 'Добавить все в SRS', '全部加入 SRS 复习')}</span>
                </button>
              )}
            </div>
            {toughWords.length === 0 ? (
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  'Tap any unfamiliar Russian word while reading and it will collect here automatically.',
                  'Нажимайте на незнакомые русские слова в тексте — они появятся здесь с счётчиком повторов.',
                  '在阅读经文时点击任意不熟悉的俄语单词，它们会自动收集并统计查询次数。'
                )}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {toughWords.slice(0, 14).map((tw) => (
                  <button
                    key={tw.word}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      speakRussian(tw.word, {rate: 0.85, voiceName: settings.ttsVoiceName});
                    }}
                    className="px-2.5 py-1 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] text-xs inline-flex items-center gap-1.5 hover:border-[#2D6A4F] cursor-pointer"
                  >
                    <span className="font-serif font-bold text-[#222B24] dark:text-[#F4EFE6]">{tw.stressed}</span>
                    <span className="text-[10px] font-mono font-bold px-1 rounded bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F2C16B]">
                      {tw.count}×
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Collapsible View Drawer: Study Tools + Independent Typography Controls */}
        {showTypography && (
          <div className="pt-4 border-t border-[#EFE7D4] dark:border-[#25312A] space-y-4 text-xs">
            {/* Organized Study & Focus Toggles */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({showPhonetics: !settings.showPhonetics});
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  settings.showPhonetics
                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#2D6A4F] dark:text-[#66BA93]'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                <Languages className="w-3.5 h-3.5" />
                <span>{t('bible.phonetics')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({onlyAnnotated: !onlyAnnotated});
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  onlyAnnotated
                    ? 'bg-[#FDF2DF] dark:bg-[#2E2414] border-[#D98A2B] text-[#9A5E14] dark:text-[#F2B84B]'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                <Highlighter className="w-3.5 h-3.5" />
                <span>
                  {pickL(lang, 'Highlights', 'Выделения', '高亮')}
                  {chapterAnnotatedCount > 0 ? ` (${chapterAnnotatedCount})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({showPassageContext: !showPassageContext});
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  showPassageContext
                    ? 'bg-[#2D6A4F] border-transparent text-white'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{pickL(lang, 'Book & Chapter Context', 'Контекст книги и главы', '书卷与章节背景')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  const next = !grammarMode;
                  updateSettings({grammarMode: next});
                  if (!next) {
                    setGrammarInspect(null);
                    setGrammarFilter(null);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  grammarMode
                    ? 'bg-[#2D6A4F] border-transparent text-white'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>{pickL(lang, 'Grammar in Text', 'Грамматика в тексте', '经文语法高亮')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({scholarMode: !scholarMode});
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  scholarMode
                    ? 'bg-[#2D6A4F] border-transparent text-white'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>{t('bible.scholarMode')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({syllableMode: !syllableMode});
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  syllableMode
                    ? 'bg-[#D98A2B] text-white border-transparent'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                <span>{pickL(lang, 'Syllables 0.7×', 'По слогам 0.7×', '音节慢读 0.7×')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({dimKnownWords: !dimKnownWords});
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  dimKnownWords
                    ? 'bg-[#2D6A4F] text-white border-transparent'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                {dimKnownWords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{pickL(lang, 'Focus New Words', 'Скрыть знакомые', '聚焦生词')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({showToughWords: !showToughWords});
                }}
                className={`px-2.5 py-1.5 rounded-xl border font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  showToughWords
                    ? 'bg-[#2D6A4F] text-white border-transparent'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {pickL(lang, 'Tough Words', 'Трудные слова', '生词难词本')}
                  {toughWords.length > 0 ? ` (${toughWords.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setFocusMode(true);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4] hover:border-[#2D6A4F] font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{t('bible.focus')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowOfflineModal(true);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4] hover:border-[#2D6A4F] font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>{t('bible.offlinePacks')}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <div className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                  1 · {settings.ruTranslation}
                </div>
                <div className="flex items-center gap-2.5">
                  <select
                    value={settings.ruFontFamily}
                    onChange={(e) => updateSettings({ruFontFamily: e.target.value})}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] min-w-0 flex-1 sm:max-w-[175px]"
                  >
                    {RU_FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="tabular-nums w-9 shrink-0">{settings.ruFontSize}px</span>
                    <input
                      type="range"
                      min={15}
                      max={30}
                      value={settings.ruFontSize}
                      onChange={(e) => updateSettings({ruFontSize: Number(e.target.value)})}
                      className="flex-1 min-w-0 accent-[#2D6A4F]"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-[#C7791C] dark:text-[#E7AD56]">
                  2 · {settings.parallelTranslation === 'NONE' ? pickL(lang, 'Off', 'Выкл', '关闭') : settings.parallelTranslation}
                </div>
                <div className="flex items-center gap-2.5">
                  <select
                    value={settings.parallelFontFamily}
                    onChange={(e) =>
                      updateSettings({
                        parallelFontFamily: e.target.value,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] min-w-0 flex-1 sm:max-w-[175px]"
                  >
                    <optgroup label="English / Latin">
                      {EN_FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="中文 (Chinese)">
                      {ZH_FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <label className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="tabular-nums w-9 shrink-0">{settings.parallelFontSize}px</span>
                    <input
                      type="range"
                      min={14}
                      max={28}
                      value={settings.parallelFontSize}
                      onChange={(e) => updateSettings({parallelFontSize: Number(e.target.value)})}
                      className="flex-1 min-w-0 accent-[#D98A2B]"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-[#3B82A6] dark:text-[#6EB5D9]">
                  3 · {settings.thirdTranslation || pickL(lang, 'Off', 'Выкл', '关闭')}
                </div>
                <div className="flex items-center gap-2.5">
                  <select
                    value={settings.thirdFontFamily}
                    onChange={(e) =>
                      updateSettings({
                        thirdFontFamily: e.target.value,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] min-w-0 flex-1 sm:max-w-[175px]"
                  >
                    <optgroup label="中文 (Chinese)">
                      {ZH_FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="English / Latin">
                      {EN_FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Русский (Russian)">
                      {RU_FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <label className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="tabular-nums w-9 shrink-0">{settings.thirdFontSize}px</span>
                    <input
                      type="range"
                      min={14}
                      max={28}
                      value={settings.thirdFontSize}
                      onChange={(e) => updateSettings({thirdFontSize: Number(e.target.value)})}
                      className="flex-1 min-w-0 accent-[#3B82A6]"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
      )}

      {/* Cross-Book Study Journal Drawer */}
      {showJournal && (
        <section className="surface-card p-4 sm:p-5 space-y-3 border-[#E7AD56]/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[#D98A2B]" />
              <h2 className="font-serif text-base font-bold">
                {pickL(
                  lang,
                  `My Study Journal (${allAnnotationsList.length})`,
                  `Мой дневник изучения (${allAnnotationsList.length})`,
                  `我的研经笔记 (${allAnnotationsList.length})`
                )}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowJournal(false)}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              aria-label="Close Study Journal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  {id: 'all', label: pickL(lang, 'All', 'Все', '全部')},
                  {id: 'favorite', label: pickL(lang, 'Favorites', 'Избранное', '收藏')},
                  {id: 'note', label: pickL(lang, 'With Notes', 'С заметками', '带笔记')},
                  {id: 'gold', label: pickL(lang, HIGHLIGHT_STYLES.gold.label, HIGHLIGHT_STYLES.gold.labelRu, HIGHLIGHT_STYLES.gold.labelZh)},
                  {id: 'green', label: pickL(lang, HIGHLIGHT_STYLES.green.label, HIGHLIGHT_STYLES.green.labelRu, HIGHLIGHT_STYLES.green.labelZh)},
                  {id: 'sky', label: pickL(lang, HIGHLIGHT_STYLES.sky.label, HIGHLIGHT_STYLES.sky.labelRu, HIGHLIGHT_STYLES.sky.labelZh)},
                ] as Array<{id: JournalFilter; label: string}>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setJournalFilter(f.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-semibold border transition cursor-pointer ${
                    journalFilter === f.id
                      ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                      : 'border-[#EAE1CE] dark:border-[#2C3630] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={journalSearch}
              onChange={(e) => setJournalSearch(e.target.value)}
              placeholder={pickL(lang, 'Filter notes or book...', 'Фильтр по заметкам или книге...', '按笔记或书卷筛选...')}
              className="px-3 py-1 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#F7F1E4] dark:bg-[#151C18] text-xs w-full sm:w-52 focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>

          {filteredJournal.length === 0 ? (
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] py-3">
              {allAnnotationsList.length === 0
                ? pickL(
                    lang,
                    'Highlight verses in Gold, Green, or Sky, favorite them, or write notes below any verse to build your personal journal.',
                    'Выделяйте стихи цветом, добавляйте в избранное или пишите заметки под любым стихом.',
                    '用金色、绿色或天蓝色高亮经文，点击收藏或在经文下方添加笔记，即可建立您的个人研经日志。'
                  )
                : pickL(lang, 'No journal entries match this filter.', 'Нет записей по этому фильтру.', '没有符合此筛选条件的笔记。')}
            </p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-[#EFE7D4] dark:divide-[#25312A]">
              {filteredJournal.map((entry) => (
                <div
                  key={entry.coordKey}
                  className="py-2.5 px-2 flex items-start justify-between gap-3 hover:bg-[#F7F1E4] dark:hover:bg-[#151C18] rounded-lg transition"
                >
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setBookId(entry.book);
                      setChapter(entry.chapter);
                      setPendingScrollVerse(entry.verse);
                      setShowJournal(false);
                    }}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="text-[#2D6A4F] dark:text-[#66BA93]">
                        {formatVerseRef(entry.book, entry.chapter, entry.verse, refLang)}
                      </span>
                      {entry.highlight && (
                        <span
                          className={`inline-block w-2.5 h-2.5 rounded-full ${HIGHLIGHT_STYLES[entry.highlight].dot}`}
                          title={pickL(
                            lang,
                            HIGHLIGHT_STYLES[entry.highlight].label,
                            HIGHLIGHT_STYLES[entry.highlight].labelRu,
                            HIGHLIGHT_STYLES[entry.highlight].labelZh
                          )}
                        />
                      )}
                      {entry.favorite && <Heart className="w-3 h-3 text-rose-500 fill-current" />}
                    </div>
                    {entry.note ? (
                      <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4] mt-0.5 line-clamp-2">
                        {entry.note}
                      </p>
                    ) : (
                      <p className="text-[11px] italic text-[#7D877E] mt-0.5">
                        {pickL(
                          lang,
                          'Highlighted / favorited verse — tap to open',
                          'Выделенный / избранный стих — нажмите, чтобы открыть',
                          '已高亮 / 收藏经文 — 点击打开'
                        )}
                      </p>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeVerseAnnotation(entry.coordKey)}
                    className="p-1.5 rounded-lg text-[#7D877E] hover:text-rose-600 cursor-pointer shrink-0"
                    title={pickL(lang, 'Remove annotation', 'Удалить заметку', '删除标注')}
                    aria-label={pickL(lang, 'Remove annotation', 'Удалить заметку', '删除标注')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Chapter Title & Subtle Reading Progress */}
      <div className="space-y-2 px-1">
        <ChapterHeader
          bookId={bookId}
          bookName={lang === 'zh' ? currentBook.nameZh : isRuUi ? currentBook.nameRu : currentBook.nameEn}
          chapter={chapter}
          scholarMode={scholarMode}
          isRuUi={isRuUi}
          uiLang={lang}
        />

        {/* Calm Scholar Status Ribbon when Scholar Mode is active */}
        {scholarMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 rounded-xl bg-[#EBF5EE]/75 dark:bg-[#142A20]/70 border border-[#2D6A4F]/30 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#1D4835] dark:text-[#A9E4C7]">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span className="font-semibold">
                {originalMeta.label}
                {originalCodeUsed ? ` · ${originalCodeUsed}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({showOriginalColumn: !showOriginalColumn});
                }}
                className="underline font-semibold cursor-pointer"
              >
                {showOriginalColumn
                  ? pickL(lang, 'Hide Original Column', 'Скрыть колонку оригинала', '隐藏原文栏')
                  : pickL(lang, 'Show Original Column', 'Показать колонку оригинала', '显示原文栏')}
              </button>
              <span aria-hidden="true" className="xl:hidden">·</span>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setScholarDrawerOpen(true);
                }}
                className="xl:hidden px-2 py-0.5 rounded-lg bg-[#2D6A4F] text-white font-semibold cursor-pointer"
              >
                {pickL(lang, 'Open Word Study', 'Открыть разбор', '打开研经面板')}
              </button>
            </div>
            {scholarHighlightLemma && (
              <div className="flex items-center gap-2 text-[#9A5E14] dark:text-[#F2B84B] font-semibold">
                <span>
                  {pickL(
                    lang,
                    `Highlighting stem «${scholarHighlightLemma}»`,
                    `Подсветка корня «${scholarHighlightLemma}»`,
                    `高亮词根 «${scholarHighlightLemma}»`
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setScholarHighlightLemma(null)}
                  className="underline cursor-pointer"
                >
                  {pickL(lang, 'Clear', 'Сбросить', '清除')}
                </button>
              </div>
            )}
          </div>
        )}

        {verses.length > 8 && (
          <div className="h-1 w-full rounded-full bg-[#EFE7D4] dark:bg-[#222C26] overflow-hidden">
            <div
              className="h-full bg-[#2D6A4F] dark:bg-[#49A078] transition-all duration-150"
              style={{width: `${scrollProgress}%`}}
            />
          </div>
        )}
      </div>

      {/* Parallel Verses + Optional Docked Scholar Exegesis Workbench */}
      <div className={scholarMode ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_390px] gap-5 items-start' : ''}>
        <div className="min-w-0">
          {loading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading chapter verses">
              {[1, 2, 3].map((s) => (
                <div key={s} className="surface-card p-5 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <div className="h-5 w-11/12 rounded-lg skeleton-shimmer" />
                      <div className="h-5 w-4/5 rounded-lg skeleton-shimmer" />
                      <div className="h-3 w-3/5 rounded-lg skeleton-shimmer" />
                    </div>
                    <div className="space-y-2 md:border-l md:border-[#EFE7D4] dark:md:border-[#25312A] md:pl-5">
                      <div className="h-5 w-10/12 rounded-lg skeleton-shimmer" />
                      <div className="h-5 w-2/3 rounded-lg skeleton-shimmer" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : visibleVerses.length === 0 ? (
            <div className="surface-card p-10 text-center space-y-2">
              <p className="text-sm text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  'No highlighted or annotated verses in this chapter yet.',
                  'В этой главе пока нет выделенных стихов или заметок.',
                  '本章暂无高亮或带笔记的经文。'
                )}
              </p>
              <button type="button" onClick={() => updateSettings({onlyAnnotated: false})} className="btn-secondary text-xs">
                {pickL(lang, 'Show Full Chapter', 'Показать всю главу', '显示整章')}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleVerses.map((v) => {
                const coordKey = `${v.book}:${v.chapter}:${v.verse}`;
                const ann = annotations[coordKey];
                const srsId = `verse:${coordKey}`;
                const saved = srsIds.has(srsId);
                const isSpeaking = speakingVerseNum === v.verse;
                const secondRuText = secondaryRuMap[v.verse];
                const thirdData = thirdMap[v.verse];
                const originalText = originalMap[v.verse];
                const highlightStyle = ann?.highlight ? HIGHLIGHT_STYLES[ann.highlight] : null;
                const isEditingNote = editingNoteKey === coordKey;
                const isScholarSelected = scholarMode && scholarVerse?.verse === v.verse;
                const isJumpHighlighted = highlightedJumpVerse === v.verse;
                const isSelectedVerse = selectedVerses.includes(v.verse);
                const showOrigInCard = scholarMode && showOriginalColumn && Boolean(originalText);

                return (
                  <article
                    id={`bible-verse-${v.verse}`}
                    key={v.verse}
                    className={`rounded-2xl border px-3.5 py-3 sm:px-5 sm:py-3.5 space-y-2.5 transition ${
                      isSelectedVerse
                        ? 'border-[#2D6A4F] dark:border-[#66BA93] ring-2 ring-[#2D6A4F]/35 bg-[#ECF7F1]/80 dark:bg-[#142920]/85'
                        : isJumpHighlighted
                        ? 'border-[#D98A2B] ring-2 ring-[#D98A2B]/45 bg-[#FEF7E2]/70 dark:bg-[#2B2414]/70'
                        : isSpeaking
                        ? 'border-[#2D6A4F] dark:border-[#66BA93] ring-1 ring-[#2D6A4F]/30 bg-[#F4FAF6] dark:bg-[#15241D]'
                        : isScholarSelected
                        ? 'border-[#2D6A4F]/70 dark:border-[#66BA93]/70 bg-[#FFFDF8] dark:bg-[#18211C] shadow-xs'
                        : highlightStyle
                        ? highlightStyle.cardBg
                        : 'surface-card hover:border-[#D5C9B0] dark:hover:border-[#36473D]'
                    }`}
                  >
                    <div className={verseColumnsClass}>
                      {/* Primary Russian Column with Aligned Verse Badge, Translation Label & Karaoke Highlighting */}
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => toggleVerseSelection(v.verse, e.shiftKey)}
                              title={pickL(
                                lang,
                                'Tap to select verse (Shift+Click for range)',
                                'Нажмите, чтобы выбрать стих (Shift+клик — диапазон)',
                                '点击选择经文（按住 Shift 点击可连选范围）'
                              )}
                              aria-pressed={isSelectedVerse}
                              className={`inline-flex items-center justify-center gap-1 min-w-[26px] h-6 px-1.5 rounded-lg text-xs font-mono font-bold tabular-nums transition cursor-pointer ${
                                isSelectedVerse
                                  ? 'bg-[#2D6A4F] text-white'
                                  : selectMode
                                    ? 'bg-[#E9F5EE] dark:bg-[#162C21] border border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                                    : 'bg-[#E9F5EE] dark:bg-[#162C21] text-[#2D6A4F] dark:text-[#66BA93] hover:ring-1 hover:ring-[#2D6A4F]/50'
                              }`}
                            >
                              {isSelectedVerse && <Check className="w-3 h-3 shrink-0" />}
                              <span>{v.verse}</span>
                            </button>
                            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                              {settings.ruTranslation}
                            </span>
                          </div>
                          {isSpeaking && (
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
                              {speakingSlow
                                ? pickL(lang, '0.7× Audio', 'Аудио 0.7×', '0.7× 慢速')
                                : pickL(lang, 'Audio', 'Аудио', '朗读中')}
                            </span>
                          )}
                        </div>
                        <p
                          className="leading-[1.68] text-[#222B24] dark:text-[#F2EFE9]"
                          style={{
                            fontSize: `${settings.ruFontSize}px`,
                            fontFamily: getFontCssFamily(settings.ruFontFamily, 'serif'),
                          }}
                        >
                          {(() => {
                            const stressedList = settings.showStressMarks
                              ? stressSentenceTokens(v.ruTokens)
                              : null;
                            const verseGrammar = grammarMode ? chapterGrammarMap.get(v.verse) : undefined;
                            const activeGrammarAnn =
                              grammarMode && grammarInspect && grammarInspect.verse.verse === v.verse
                                ? verseGrammar?.[grammarInspect.tokenIndex] ?? null
                                : null;
                            return v.ruTokens.map((tok, tIdx) => {
                              const wordText = stressedList ? stressedList[tIdx] : stripStress(tok.clean);
                              const isActiveKaraoke = isSpeaking && activeWordIdx === tIdx;
                              const isScholarMatch =
                                scholarMode && tokenMatchesScholarHighlight(tok.clean, scholarHighlightLemma);
                              const gramAnn = verseGrammar?.[tIdx];
                              const isGrammarHighlighted =
                                Boolean(
                                  grammarMode &&
                                    gramAnn &&
                                    shouldHighlightGrammarToken(gramAnn, grammarLayer, grammarFilter)
                                );
                              const isGrammarSelected =
                                Boolean(
                                  grammarMode &&
                                    grammarInspect &&
                                    grammarInspect.verse.verse === v.verse &&
                                    grammarInspect.tokenIndex === tIdx
                                );
                              const isGrammarLinked = Boolean(
                                activeGrammarAnn &&
                                  (activeGrammarAnn.governedBy?.tokenIndex === tIdx ||
                                    activeGrammarAnn.governsIndices?.includes(tIdx))
                              );
                              const isGrammarFilterDimmed =
                                Boolean(
                                  grammarMode &&
                                    grammarFilter &&
                                    !isGrammarHighlighted &&
                                    !isGrammarSelected &&
                                    !isGrammarLinked
                                );
                              const isKnownDimmed =
                                dimKnownWords &&
                                !isActiveKaraoke &&
                                !isScholarMatch &&
                                !isGrammarSelected &&
                                isWordKnownByLearner(tok.clean, masteredSrsWords);
                              const showSyllableParts = syllableMode || isActiveKaraoke;
                              const syllableParts = showSyllableParts
                                ? splitSyllablesWithStress(stressedList ? stressedList[tIdx] : wordText)
                                : null;

                              const tokenVisualClass = isActiveKaraoke
                                ? 'bg-[#D98A2B]/25 text-[#1D4835] dark:text-[#F6D58E] font-semibold'
                                : isScholarMatch
                                  ? 'bg-[#FCE8B2] dark:bg-[#4A3815] text-[#222B24] dark:text-[#FFF2CC] font-semibold'
                                  : isGrammarSelected && gramAnn
                                    ? `${GRAMMAR_STYLES[gramAnn.category].tokenClass} ring-2 ring-[#2D6A4F] dark:ring-[#66BA93] font-semibold`
                                    : isGrammarLinked && gramAnn
                                      ? `${GRAMMAR_STYLES[gramAnn.category].tokenClass} ring-1 ring-[#EA580C] dark:ring-[#FB923C]`
                                      : isGrammarHighlighted && gramAnn
                                        ? `${GRAMMAR_STYLES[gramAnn.category].tokenClass} hover:brightness-95 dark:hover:brightness-115`
                                        : isGrammarFilterDimmed
                                          ? 'opacity-40 hover:opacity-100 hover:bg-[#E9F5EE] dark:hover:bg-[#193326]'
                                          : isKnownDimmed
                                            ? 'opacity-30 hover:opacity-100 hover:bg-[#E9F5EE] dark:hover:bg-[#193326]'
                                            : 'hover:bg-[#E9F5EE] dark:hover:bg-[#193326] hover:text-[#2D6A4F] dark:hover:text-[#7AD4A6]';

                              return (
                                <React.Fragment key={`${tIdx}-${tok.clean}`}>
                                  <span className="whitespace-nowrap">
                                    {tok.leadingPunct}
                                    {tok.clean ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          playTapSound();
                                          recordWordLookup({
                                            word: tok.clean,
                                            stressed: stressedList ? stressedList[tIdx] : tok.clean,
                                            verseRef: formatVerseRef(v.book, v.chapter, v.verse, 'en'),
                                            hint: v.parallelText.slice(0, 75),
                                            strongs: tok.strongs,
                                          });
                                          if (scholarMode) {
                                            setScholarVerse(v);
                                            setScholarToken(tok);
                                            setScholarOriginalToken(null);
                                            setScholarHighlightLemma(normalizeRussianToken(tok.clean));
                                            openScholarPanel('root');
                                          } else if (grammarMode && gramAnn) {
                                            setGrammarInspect((prev) =>
                                              prev &&
                                              prev.verse.verse === v.verse &&
                                              prev.tokenIndex === tIdx
                                                ? null
                                                : {verse: v, token: tok, tokenIndex: tIdx}
                                            );
                                          } else {
                                            setInspected({token: tok, verse: v});
                                          }
                                        }}
                                        className={`inline rounded px-0.5 -mx-0.5 transition cursor-pointer ${tokenVisualClass}`}
                                      >
                                        {syllableParts ? (
                                          syllableParts.map((part, pIdx) => (
                                            <React.Fragment key={pIdx}>
                                              {pIdx > 0 && syllableMode && (
                                                <span className="opacity-35 select-none">·</span>
                                              )}
                                              <span
                                                className={
                                                  part.isStressed
                                                    ? 'underline decoration-[#D98A2B] decoration-2 underline-offset-4 text-[#9A5E14] dark:text-[#F6C86E] font-bold'
                                                    : ''
                                                }
                                              >
                                                {part.text}
                                              </span>
                                            </React.Fragment>
                                          ))
                                        ) : (
                                          wordText
                                        )}
                                      </button>
                                    ) : null}
                                    {tok.trailingPunct}
                                  </span>{' '}
                                </React.Fragment>
                              );
                            });
                          })()}
                        </p>
                        {settings.showPhonetics && (
                          <p className="text-xs text-[#2D6A4F] dark:text-[#66BA93]">
                            {transliterateRussian(v.ruText)}
                          </p>
                        )}
                      </div>

                      {/* Optional 2nd Russian Comparison Column with Word-Diff Highlighting */}
                      {hasSecondRussian && (
                        <div
                          className={`space-y-1.5 min-w-0 text-[#3C463E] dark:text-[#CAD4CD] ${
                            settings.readerMode === 'columns'
                              ? 'pt-3 border-t border-[#EFE7D4]/75 dark:border-[#243029] sm:pt-0 sm:border-t-0 sm:border-l sm:border-[#EFE7D4] dark:sm:border-[#25312A] sm:pl-4'
                              : 'pt-3 border-t border-[#EFE7D4]/75 dark:border-[#243029]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
                            <span>{settings.secondaryRuTranslation}</span>
                            <span className="font-sans normal-case font-normal text-[11px] text-[#7D877E]">
                              {pickL(
                                lang,
                                'amber = wording difference',
                                'янтарный = отличие формулировки',
                                '琥珀色 = 译文措辞差异'
                              )}
                            </span>
                          </div>
                          <p
                            className={`${settings.ruFontFamily === 'serif' ? 'font-serif' : 'font-sans'} leading-[1.65]`}
                            style={{fontSize: `${Math.max(15, settings.ruFontSize - 2)}px`}}
                          >
                            {secondRuText
                              ? diffRussianVerses(
                                  v.ruText,
                                  settings.showStressMarks ? applyStressToSentence(secondRuText) : stripStress(secondRuText)
                                ).map((dt, dIdx) =>
                                  dt.changed ? (
                                    <span
                                      key={dIdx}
                                      className="bg-[#FDF2DF] dark:bg-[#2F2414] border-b border-[#D98A2B]/60 rounded px-0.5"
                                    >
                                      {dt.word}
                                    </span>
                                  ) : (
                                    <React.Fragment key={dIdx}>{dt.word}</React.Fragment>
                                  )
                                )
                              : '—'}
                          </p>
                        </div>
                      )}

                      {/* Parallel Translation Column */}
                      {hasParallelTranslation && (
                        <div
                          dir={v.parallelDir ?? 'ltr'}
                          className={`space-y-1 min-w-0 text-[#4F5B52] dark:text-[#B8C4BB] ${
                            settings.readerMode === 'columns'
                              ? 'pt-3 border-t border-[#EFE7D4]/75 dark:border-[#243029] sm:pt-0 sm:border-t-0 sm:border-l sm:border-[#EFE7D4] dark:sm:border-[#25312A] sm:pl-4'
                              : 'pt-3 border-t border-[#EFE7D4]/75 dark:border-[#243029]'
                          }`}
                          style={{
                            fontSize: `${settings.parallelFontSize}px`,
                            lineHeight: 1.65,
                            fontFamily: getFontCssFamily(
                              settings.parallelFontFamily,
                              settings.parallelTranslation === 'CUV' || settings.parallelTranslation === 'CNV'
                                ? 'cjk'
                                : 'serif'
                            ),
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#8A7D65] dark:text-[#8E9B92]">
                            <span>{settings.parallelTranslation}</span>
                            {isChineseTranslationCode(settings.parallelTranslation) && (
                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  updateSettings({showChinesePinyin: !settings.showChinesePinyin});
                                }}
                                className={`font-sans normal-case text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${
                                  settings.showChinesePinyin
                                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                                    : 'border-[#DFD4BC] dark:border-[#2E3C34] text-[#7A857C]'
                                }`}
                              >
                                {pickL(lang, 'Pinyin', 'Пиньинь', '拼音')}
                              </button>
                            )}
                          </div>
                          <div>
                            {v.parallelText ? (
                              isChineseTranslationCode(settings.parallelTranslation) ? (
                                <ChineseRubyText
                                  text={v.parallelText}
                                  code={settings.parallelTranslation}
                                  book={v.book}
                                  chapter={v.chapter}
                                  verse={v.verse}
                                  showPinyin={settings.showChinesePinyin}
                                  pinyinVersion={pinyinVersion}
                                />
                              ) : (
                                v.parallelText
                              )
                            ) : (
                              '—'
                            )}
                          </div>
                        </div>
                      )}

                      {/* Optional 3rd Language Parallel Column */}
                      {hasThirdTranslation && (
                        <div
                          dir={thirdData?.dir ?? 'ltr'}
                          className={`space-y-1 min-w-0 text-[#4F5B52] dark:text-[#B8C4BB] ${
                            settings.readerMode === 'columns'
                              ? 'pt-3 border-t border-[#EFE7D4]/75 dark:border-[#243029] sm:pt-0 sm:border-t-0 sm:border-l sm:border-[#EFE7D4] dark:sm:border-[#25312A] sm:pl-4'
                              : 'pt-3 border-t border-[#EFE7D4]/75 dark:border-[#243029]'
                          }`}
                          style={{
                            fontSize: `${settings.thirdFontSize}px`,
                            lineHeight: 1.65,
                            fontFamily: getFontCssFamily(
                              settings.thirdFontFamily,
                              settings.thirdTranslation === 'CUV' || settings.thirdTranslation === 'CNV'
                                ? 'cjk'
                                : 'serif'
                            ),
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                            <span>{settings.thirdTranslation}</span>
                            {isChineseTranslationCode(settings.thirdTranslation) && (
                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  updateSettings({showChinesePinyin: !settings.showChinesePinyin});
                                }}
                                className={`font-sans normal-case text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${
                                  settings.showChinesePinyin
                                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                                    : 'border-[#DFD4BC] dark:border-[#2E3C34] text-[#7A857C]'
                                }`}
                              >
                                {pickL(lang, 'Pinyin', 'Пиньинь', '拼音')}
                              </button>
                            )}
                          </div>
                          <div>
                            {thirdData?.text
                              ? ALLOWED_RU_CODES.has(settings.thirdTranslation)
                                ? settings.showStressMarks
                                  ? applyStressToSentence(thirdData.text)
                                  : stripStress(thirdData.text)
                                : isChineseTranslationCode(settings.thirdTranslation)
                                  ? (
                                    <ChineseRubyText
                                      text={thirdData.text}
                                      code={settings.thirdTranslation}
                                      book={v.book}
                                      chapter={v.chapter}
                                      verse={v.verse}
                                      showPinyin={settings.showChinesePinyin}
                                      pinyinVersion={pinyinVersion}
                                    />
                                  )
                                  : thirdData.text
                              : '—'}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Original Hebrew (OT) / Koine Greek (NT) Strip when Pro Study Mode is ON */}
                    {showOrigInCard && originalText && (
                      <div className="p-3 rounded-xl bg-[#FDF4E2]/55 dark:bg-[#241E13]/75 border border-[#E7C675]/45 dark:border-[#5C471E]/55 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#E7AD56]">
                          <span>{originalCodeUsed || 'ORIG'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              setScholarVerse(v);
                              openScholarPanel('compare');
                            }}
                            title={t('scholar.tabCompare')}
                            aria-label={t('scholar.tabCompare')}
                            className="p-1 rounded-md text-[#2D6A4F] dark:text-[#66BA93] hover:bg-[#E9F5EE] dark:hover:bg-[#142A20] cursor-pointer shrink-0"
                          >
                            <Columns3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p
                          dir={originalMeta.dir}
                          className="font-serif text-base sm:text-lg leading-relaxed text-[#2A261F] dark:text-[#F4EFE6]"
                        >
                          {originalText.tokens.map((ot, oIdx) => {
                            const isSelectedOrig =
                              scholarVerse?.verse === v.verse &&
                              scholarOriginalToken?.word === ot.word &&
                              scholarOriginalToken?.strongs === ot.strongs;
                            return (
                              <React.Fragment key={oIdx}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTapSound();
                                    setScholarVerse(v);
                                    setScholarOriginalToken(ot);
                                    setScholarToken(null);
                                    openScholarPanel('root');
                                  }}
                                  title={
                                    ot.morphLabel
                                      ? `${ot.morphLabel} (${ot.morphCode})${ot.strongs ? ` · ${ot.strongs}` : ''}`
                                      : ot.strongs || t('scholar.clickOriginalHint')
                                  }
                                  className={`inline rounded px-1 -mx-0.5 transition cursor-pointer ${
                                    isSelectedOrig
                                      ? 'bg-[#D98A2B]/35 text-[#1D4835] dark:text-[#FFE3A3] font-semibold ring-1 ring-[#D98A2B]/60'
                                      : 'hover:bg-[#FCE8B2] dark:hover:bg-[#4A3815]'
                                  }`}
                                >
                                  {ot.word}
                                </button>{' '}
                              </React.Fragment>
                            );
                          })}
                        </p>
                      </div>
                    )}

                    {/* Personal Note Display / Inline Editor */}
                    {ann?.note && !isEditingNote && (
                      <div className="px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/5 text-xs text-[#3F4A41] dark:text-[#D1DACF] flex items-start justify-between gap-2">
                        <span>
                          <strong className="text-[#2D6A4F] dark:text-[#66BA93]">
                            {pickL(lang, 'Note:', 'Заметка:', '笔记：')}
                          </strong>{' '}
                          {ann.note}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteKey(coordKey);
                            setNoteDraft(ann.note || '');
                          }}
                          className="text-[11px] underline text-[#6B766C] shrink-0 cursor-pointer"
                        >
                          {pickL(lang, 'Edit', 'Изменить', '编辑')}
                        </button>
                      </div>
                    )}

                    {isEditingNote && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder={pickL(
                            lang,
                            'Write a quiet reflection or Russian grammar note...',
                            'Запишите мысль или заметку по грамматике...',
                            '写下安静的灵修感悟或俄语语法笔记...'
                          )}
                          className="flex-1 px-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs"
                          autoFocus
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              saveVerseAnnotation({
                                coordKey,
                                book: v.book,
                                chapter: v.chapter,
                                verse: v.verse,
                                note: noteDraft.trim(),
                              });
                              setEditingNoteKey(null);
                            }}
                            className="btn-primary text-xs py-1.5 px-3"
                          >
                            {pickL(lang, 'Save Note', 'Сохранить', '保存笔记')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteKey(null)}
                            className="btn-secondary text-xs py-1.5 px-2.5"
                          >
                            {pickL(lang, 'Cancel', 'Отмена', '取消')}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Per-Verse Compact Bottom Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1.5 border-t border-[#EFE7D4]/75 dark:border-[#243029] text-[11px]">
                      <div className="flex flex-wrap items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleSpeakVerse(v)}
                          title={pickL(
                            settings.uiLang,
                            'Tap: normal · 2nd tap: slow (alternates)',
                            '1-е нажатие: обычно · 2-е: медленно 0.7×',
                            '第一次：常速 · 第二次：慢速 0.7×（交替）'
                          )}
                          aria-label={t('bible.listen')}
                          className={`p-1 sm:p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer inline-flex items-center gap-1 ${
                            isSpeaking
                              ? speakingSlow
                                ? 'text-[#C7791C] bg-[#FDF2DF] dark:bg-[#2E2414]'
                                : 'text-[#2D6A4F] dark:text-[#66BA93] bg-[#E9F5EE] dark:bg-[#142A20]'
                              : 'text-[#6B766C] dark:text-[#98A69C]'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          {isSpeaking && speakingSlow && (
                            <span className="text-[10px] font-mono font-bold">0.7×</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyTrilingualVerse(v)}
                          title={pickL(
                            settings.uiLang,
                            activeColsCount > 1
                              ? `Copy verse (${activeColsCount} translations)`
                              : 'Copy verse',
                            activeColsCount > 1
                              ? `Копировать стих (${activeColsCount} пер.)`
                              : 'Копировать стих',
                            activeColsCount > 1
                              ? `复制经文 (${activeColsCount} 译本)`
                              : '复制经文'
                          )}
                          aria-label={pickL(
                            settings.uiLang,
                            'Copy verse',
                            'Копировать стих',
                            '复制经文'
                          )}
                          className={`p-1 sm:p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer ${
                            copiedVerseNum === v.verse
                              ? 'text-[#2D6A4F] dark:text-[#66BA93] bg-[#E9F5EE] dark:bg-[#142A20]'
                              : 'text-[#6B766C] dark:text-[#98A69C]'
                          }`}
                        >
                          {copiedVerseNum === v.verse ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setCardVerse(v);
                          }}
                          title={t('bible.card')}
                          aria-label={t('bible.card')}
                          className="p-1 sm:p-1.5 rounded-lg text-[#6B766C] dark:text-[#98A69C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={saved}
                          onClick={() => {
                            playCorrectSound();
                            addOrUpdateSrsCard({
                              id: srsId,
                              type: 'verse',
                              frontRu: v.ruText,
                              backTranslation: v.parallelText,
                              contextRef: formatVerseRef(v.book, v.chapter, v.verse, 'en'),
                            });
                          }}
                          title={
                            saved
                              ? pickL(lang, 'In SRS', 'Уже в SRS', '已在 SRS 复习中')
                              : pickL(lang, 'Save to SRS', 'Добавить в SRS', '加入 SRS 复习')
                          }
                          aria-label={
                            saved
                              ? pickL(lang, 'In SRS', 'Уже в SRS', '已在 SRS 复习中')
                              : pickL(lang, 'Save to SRS', 'Добавить в SRS', '加入 SRS 复习')
                          }
                          className="p-1 sm:p-1.5 rounded-lg text-[#6B766C] dark:text-[#98A69C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer disabled:text-[#2D6A4F] dark:disabled:text-[#66BA93]"
                        >
                          {saved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleThreeStyles(v)}
                          title={pickL(
                            lang,
                            'Compare 3 Russian styles: SYNOD ↔ NRT ↔ BTI',
                            'Сравнить 3 русских стиля: SYNOD ↔ NRT ↔ BTI',
                            '对比 3 种俄语译本风格：SYNOD ↔ NRT ↔ BTI'
                          )}
                          aria-label={pickL(
                            lang,
                            'Compare 3 Russian styles',
                            'Сравнить 3 русских стиля',
                            '对比 3 种俄语译本风格'
                          )}
                          className={`p-1 sm:p-1.5 rounded-lg transition cursor-pointer inline-flex items-center gap-1 ${
                            threeStyleVerseNum === v.verse
                              ? 'bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F2C16B]'
                              : 'text-[#6B766C] dark:text-[#98A69C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                        </button>

                        {scholarMode && (
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              setScholarVerse(v);
                              openScholarPanel('root');
                            }}
                            title={pickL(lang, "Strong's & Root", 'Стронг и корень', '史特朗编号与词根')}
                            aria-label={pickL(lang, "Strong's & Root", 'Стронг и корень', '史特朗编号与词根')}
                            className={`p-1 sm:p-1.5 rounded-lg transition cursor-pointer ${
                              isScholarSelected
                                ? 'bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]'
                                : 'text-[#2D6A4F] dark:text-[#66BA93] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                            }`}
                          >
                            <GraduationCap className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Pastel Color Highlights, Favorite & Personal Note */}
                      <div className="flex items-center gap-1">
                        <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#F7F1E4]/75 dark:bg-[#1A231E] border border-[#E7DEC9]/80 dark:border-[#2A3730]">
                          {(['gold', 'green', 'sky'] as HighlightColor[]).map((color) => {
                            const active = ann?.highlight === color;
                            const colorLabel = pickL(
                              lang,
                              HIGHLIGHT_STYLES[color].label,
                              HIGHLIGHT_STYLES[color].labelRu,
                              HIGHLIGHT_STYLES[color].labelZh
                            );
                            return (
                              <button
                                key={color}
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  saveVerseAnnotation({
                                    coordKey,
                                    book: v.book,
                                    chapter: v.chapter,
                                    verse: v.verse,
                                    highlight: active ? null : color,
                                  });
                                }}
                                title={`${pickL(lang, 'Highlight', 'Выделить', '高亮')}: ${colorLabel}`}
                                aria-label={`${pickL(lang, 'Highlight', 'Выделить', '高亮')} ${colorLabel}`}
                                className={`w-3 h-3 rounded-full ${HIGHLIGHT_STYLES[color].dot} transition cursor-pointer ${
                                  active ? 'ring-2 ring-offset-1 ring-[#24211C] dark:ring-[#F3EFE6] scale-110' : 'opacity-70 hover:opacity-100'
                                }`}
                              />
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            saveVerseAnnotation({
                              coordKey,
                              book: v.book,
                              chapter: v.chapter,
                              verse: v.verse,
                              favorite: !ann?.favorite,
                            });
                          }}
                          className={`p-1 sm:p-1.5 rounded-lg transition cursor-pointer ${
                            ann?.favorite
                              ? 'text-rose-500 bg-rose-500/10'
                              : 'text-[#8C968E] hover:text-rose-500 hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                          }`}
                          title={pickL(lang, 'Favorite verse', 'В избранное', '收藏经文')}
                          aria-label={pickL(lang, 'Favorite verse', 'В избранное', '收藏经文')}
                        >
                          <Heart className={`w-3.5 h-3.5 ${ann?.favorite ? 'fill-current' : ''}`} />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setEditingNoteKey(coordKey);
                            setNoteDraft(ann?.note ?? '');
                          }}
                          className={`p-1 sm:p-1.5 rounded-lg transition cursor-pointer ${
                            ann?.note
                              ? 'text-[#2D6A4F] dark:text-[#66BA93] bg-[#E9F5EE] dark:bg-[#142A20]'
                              : 'text-[#8C968E] hover:text-[#2D6A4F] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                          }`}
                          title={pickL(lang, 'Add personal note', 'Добавить заметку', '添加个人笔记')}
                          aria-label={pickL(lang, 'Add personal note', 'Добавить заметку', '添加个人笔记')}
                        >
                          <NotebookPen className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline 3-Style Russian Compare Drawer (SYNOD ↔ NRT ↔ BTI) */}
                    {threeStyleVerseNum === v.verse && (
                      <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7C675]/60 dark:border-[#4A3B1F] space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wider text-[10px] text-[#9A5E14] dark:text-[#F2C16B]">
                        {pickL(
                          lang,
                          '3 Russian Styles · Classic (SYNOD) · Living (NRT) · Semantic (BTI)',
                          '3 русских стиля · Классический (SYNOD) · Живой (NRT) · Смысловой (BTI)',
                          '3 种俄语风格 · 经典和合本 (SYNOD) · 现代活译 (NRT) · 清晰意译 (BTI)'
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => setThreeStyleVerseNum(null)}
                        className="text-[#7A857C] hover:text-[#222B24] cursor-pointer"
                        aria-label="Close 3-style compare"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {threeStyleLoading && !threeStyleCache[coordKey] ? (
                      <div className="flex items-center gap-2 text-[#6B766C]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>
                          {pickL(lang, 'Loading Russian styles...', 'Загружаем переводы...', '正在加载俄语译本...')}
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {(threeStyleCache[coordKey] ?? []).map((item) => {
                          const styleLabel =
                            item.code === 'SYNOD'
                              ? pickL(lang, 'Classic Elevated', 'Высокий классический', '典雅经典')
                              : item.code === 'NRT'
                              ? pickL(lang, 'Living Modern', 'Живой современный', '现代活译')
                              : pickL(lang, 'Clear Semantic', 'Точный смысловой', '清晰意译');
                          return (
                            <div
                              key={item.code}
                              className="p-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#19221D] border border-[#EAE1CE] dark:border-[#28352D] space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono font-bold text-[10px] text-[#2D6A4F] dark:text-[#66BA93]">
                                  {item.code}
                                </span>
                                <span className="text-[10px] text-[#7A857C]">{styleLabel}</span>
                              </div>
                              <p className="font-serif text-sm leading-relaxed text-[#222B24] dark:text-[#F4EFE6]">
                                {settings.showStressMarks ? applyStressToSentence(item.text) : item.text}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                  </article>
                );
              })}

              {/* Free Retelling / Writing Prompt Card at Chapter Bottom (Idea #20) */}
              {!loading && verses.length > 0 && (
                <section
                  className={`surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${activePaletteMeta.cardClass}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                      <Feather className="w-4 h-4" />
                      <span>
                        {pickL(lang, 'Chapter Reflection · +30 XP', 'Закрепление главы · +30 XP', '章节复述练习 · +30 XP')}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-bold">
                      {pickL(
                        lang,
                        `Retell ${currentBook.nameEn} ${chapter} in Your Own Russian`,
                        `Перескажите ${currentBook.nameRu} ${chapter} своими словами`,
                        `用你自己的俄语复述 ${currentBook.nameZh} 第${chapter}章`
                      )}
                    </h3>
                    <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                      {pickL(
                        lang,
                        'Write 1–2 Russian sentences using clickable chapter key words to lock vocabulary into active memory.',
                        'Напишите 1–2 предложения с подсказкой ключевых слов главы — лучший способ вывести лексику в актив.',
                        '点击使用本章关键词写 1–2 句俄语总结，将新学词汇转化为您的主动记忆。'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setShowRetellingModal(true);
                    }}
                    className="btn-primary text-xs py-2.5 px-4 shrink-0"
                  >
                    <Feather className="w-3.5 h-3.5" />
                    <span>{pickL(lang, 'Start Retelling', 'Написать пересказ', '开始复述')}</span>
                  </button>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Docked Strong's Word Study Workbench (Desktop xl+) */}
        {scholarMode && (
          <div ref={scholarPanelRef} className="hidden xl:block">
            <ScholarWorkbench
              bookId={bookId}
              bookNameEn={currentBook.nameEn}
              bookNameRu={currentBook.nameRu}
              chapter={chapter}
              verses={verses}
              selectedVerse={scholarVerse}
              selectedToken={scholarToken}
              selectedOriginalToken={scholarOriginalToken}
              originalVerseTokens={
                scholarVerse ? originalMap[scholarVerse.verse]?.tokens : originalMap[1]?.tokens
              }
              activeTab={scholarTab}
              onTabChange={setScholarTab}
              originalCodeUsed={originalCodeUsed}
              originalLabel={originalMeta.label}
              originalVerseText={
                scholarVerse ? originalMap[scholarVerse.verse]?.cleanText : originalMap[1]?.cleanText
              }
              originalDir={originalMeta.dir}
              vocabStats={chapterVocabStats}
              highlightLemma={scholarHighlightLemma}
              onSelectHighlightLemma={setScholarHighlightLemma}
              onJumpToVerse={(b, c, vNum) => {
                setBookId(b);
                setChapter(c);
                setPendingScrollVerse(vNum);
              }}
              annotations={annotations}
              onClose={() => updateSettings({scholarMode: false})}
            />
          </div>
        )}
      </div>

      {/* Instant Slide-Over Scholar Drawer for Mobile, Tablet & Standard Laptops (< 1280px) */}
      {scholarMode && scholarDrawerOpen && (
        <div
          className="fixed inset-0 z-50 xl:hidden bg-black/45 flex justify-end"
          onClick={() => setScholarDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Strong's Word Study Drawer"
        >
          <div
            className="w-full max-w-md h-full bg-[#FCF9F2] dark:bg-[#121614] overflow-y-auto p-3 sm:p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <ScholarWorkbench
              bookId={bookId}
              bookNameEn={currentBook.nameEn}
              bookNameRu={currentBook.nameRu}
              chapter={chapter}
              verses={verses}
              selectedVerse={scholarVerse}
              selectedToken={scholarToken}
              selectedOriginalToken={scholarOriginalToken}
              originalVerseTokens={
                scholarVerse ? originalMap[scholarVerse.verse]?.tokens : originalMap[1]?.tokens
              }
              activeTab={scholarTab}
              onTabChange={setScholarTab}
              originalCodeUsed={originalCodeUsed}
              originalLabel={originalMeta.label}
              originalVerseText={
                scholarVerse ? originalMap[scholarVerse.verse]?.cleanText : originalMap[1]?.cleanText
              }
              originalDir={originalMeta.dir}
              vocabStats={chapterVocabStats}
              highlightLemma={scholarHighlightLemma}
              onSelectHighlightLemma={setScholarHighlightLemma}
              onJumpToVerse={(b, c, vNum) => {
                setBookId(b);
                setChapter(c);
                setPendingScrollVerse(vNum);
                setScholarDrawerOpen(false);
              }}
              annotations={annotations}
              onClose={() => setScholarDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Bottom Chapter Pager */}
      <div className={`flex items-center justify-between pt-2 ${chapterPlayerOpen ? 'pb-20' : ''}`}>
        <button type="button" onClick={handlePrevChapter} className="btn-secondary text-xs">
          <ChevronLeft className="w-4 h-4" />
          <span>{t('bible.prevChapter')}</span>
        </button>
        <button type="button" onClick={handleNextChapter} className="btn-primary text-xs">
          <span>{t('bible.nextChapter')}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Floating Continuous Chapter Audio Player Bar */}
      {chapterPlayerOpen && verses.length > 0 && (
        <div
          role="region"
          aria-label="Chapter Audio Player"
          className="fixed bottom-16 lg:bottom-5 left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border border-[#2D6A4F]/40 bg-[#FFFDF8]/95 dark:bg-[#17211C]/95 backdrop-blur-md shadow-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93] truncate">
              {lang === 'zh' ? currentBook.nameZh : isRuUi ? currentBook.nameRu : currentBook.nameEn} {chapter}:{verses[chapterIdx]?.verse ?? 1}
            </div>
            <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
              {pickL(
                lang,
                `Verse ${chapterIdx + 1} of ${verses.length} · Continuous Audio`,
                `Стих ${chapterIdx + 1} из ${verses.length} · Непрерывное чтение`,
                `第 ${chapterIdx + 1} / ${verses.length} 节 · 连续朗读`
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                void playChapterAtIndex(Math.max(0, chapterIdx - 1));
              }}
              disabled={chapterIdx <= 0}
              aria-label="Previous verse"
              className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] disabled:opacity-40 cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleChapterPlay}
              aria-label={chapterPlaying ? 'Pause chapter audio' : 'Play chapter audio'}
              className="p-2.5 rounded-xl bg-[#2D6A4F] text-white hover:bg-[#23543E] cursor-pointer"
            >
              {chapterPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                void playChapterAtIndex(Math.min(verses.length - 1, chapterIdx + 1));
              }}
              disabled={chapterIdx >= verses.length - 1}
              aria-label="Next verse"
              className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] disabled:opacity-40 cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({
                  chapterSpeed: chapterSpeed === 1 ? 0.75 : chapterSpeed === 0.75 ? 1.15 : 1,
                });
              }}
              className="px-2 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] text-xs font-mono font-semibold tabular-nums hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
              title={pickL(lang, 'Playback speed', 'Скорость чтения', '播放速度')}
            >
              {chapterSpeed}x
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({loopVerse: !loopVerse});
              }}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                loopVerse
                  ? 'bg-[#FDF2DF] dark:bg-[#2E2414] border-[#D98A2B] text-[#9A5E14] dark:text-[#F2B84B]'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] text-[#6B766C] dark:text-[#98A69C]'
              }`}
              title={
                loopVerse
                  ? pickL(lang, 'Looping current verse', 'Повтор текущего стиха включён', '正在单节循环')
                  : pickL(lang, 'Loop current verse', 'Повторять текущий стих', '单节循环朗读')
              }
              aria-label="Toggle loop current verse"
            >
              <Repeat className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => stopChapterPlayback(true)}
              aria-label="Stop and close audio bar"
              className="p-2 rounded-xl text-[#6B766C] hover:text-rose-600 hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Grammar-in-Text contextual explanation popover */}
      <AnimatePresence>
        {grammarMode &&
          !selectMode &&
          !inspected &&
          grammarInspect &&
          (() => {
            const verseAnns = chapterGrammarMap.get(grammarInspect.verse.verse);
            const ann = verseAnns?.[grammarInspect.tokenIndex];
            if (!ann || !verseAnns) return null;
            return (
              <GrammarExplainPopover
                key={`${grammarInspect.verse.verse}-${grammarInspect.tokenIndex}`}
                lang={lang}
                annotation={ann}
                allVerseAnnotations={verseAnns}
                verseRef={formatVerseRef(
                  grammarInspect.verse.book,
                  grammarInspect.verse.chapter,
                  grammarInspect.verse.verse,
                  refLang
                )}
                onSpeak={() =>
                  speakRussian(grammarInspect.token.clean, {
                    rate: 0.85,
                    voiceName: settings.ttsVoiceName,
                  })
                }
                onOpenFullInspector={() => {
                  const target = grammarInspect;
                  setGrammarInspect(null);
                  setInspected({token: target.token, verse: target.verse});
                }}
                onClose={() => setGrammarInspect(null)}
              />
            );
          })()}
      </AnimatePresence>

      {/* Modals */}
      {inspected && (
        <WordInspectorSheet
          token={inspected.token}
          bookId={inspected.verse.book}
          chapterNumber={inspected.verse.chapter}
          verseNumber={inspected.verse.verse}
          verseRef={formatVerseRef(inspected.verse.book, inspected.verse.chapter, inspected.verse.verse, refLang)}
          verseRuText={inspected.verse.ruText}
          parallelHint={inspected.verse.parallelText}
          onClose={() => setInspected(null)}
        />
      )}

      {pronounceVerse && (
        <PronunciationModal
          ruText={pronounceVerse.ruText}
          verseRef={formatVerseRef(pronounceVerse.book, pronounceVerse.chapter, pronounceVerse.verse, refLang)}
          onClose={() => setPronounceVerse(null)}
        />
      )}

      {shadowVerse && (
        <ShadowingStudioModal
          ruText={shadowVerse.ruText}
          enText={shadowVerse.parallelText}
          refLabel={formatVerseRef(shadowVerse.book, shadowVerse.chapter, shadowVerse.verse, refLang)}
          onClose={() => setShadowVerse(null)}
        />
      )}

      {cardVerse && (
        <VerseCardModal
          ruText={cardVerse.ruText}
          enText={cardVerse.parallelText}
          thirdText={settings.thirdTranslation ? thirdMap[cardVerse.verse]?.text : undefined}
          refLabel={formatVerseRef(cardVerse.book, cardVerse.chapter, cardVerse.verse, refLang)}
          verseCoord={{book: cardVerse.book, chapter: cardVerse.chapter, verse: cardVerse.verse}}
          onClose={() => setCardVerse(null)}
        />
      )}

      {showOfflineModal && (
        <OfflineManagerModal translations={translations} onClose={() => setShowOfflineModal(false)} />
      )}

      {showRetellingModal && verses.length > 0 && (
        <ChapterRetellingModal
          bookId={bookId}
          bookName={lang === 'zh' ? currentBook.nameZh : isRuUi ? currentBook.nameRu : currentBook.nameEn}
          chapter={chapter}
          verses={verses}
          onClose={() => setShowRetellingModal(false)}
        />
      )}

      {/* Floating Multi-Verse Selection & Batch Copy Bar */}
      {(selectMode || selectedVerses.length > 0) && (() => {
        const maxChapterVerse = verses.length > 0 ? verses[verses.length - 1].verse : 1;
        return (
          <div
            role="region"
            aria-label={pickL(lang, 'Batch verse copy bar', 'Панель копирования стихов', '批量复制经文栏')}
            className={`fixed ${
              chapterPlayerOpen ? 'bottom-36 lg:bottom-24' : 'bottom-16 lg:bottom-5'
            } left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border border-[#2D6A4F]/50 bg-[#FFFDF8]/95 dark:bg-[#17211C]/95 backdrop-blur-md shadow-xl px-3.5 py-3 flex flex-col gap-2.5`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2">
                <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded-lg bg-[#2D6A4F] text-white text-xs font-mono font-bold tabular-nums">
                  {selectedVerses.length}
                </span>
                <div className="text-xs font-semibold text-[#222B24] dark:text-[#F4EFE6] truncate">
                  {selectedVerses.length === 0
                    ? pickL(lang, 'Enter range or tap verses', 'Укажите диапазон или нажмите стихи', '输入节范围或点击节号')
                    : (() => {
                        const minV = Math.min(...selectedVerses);
                        const maxV = Math.max(...selectedVerses);
                        const bName = lang === 'zh' ? currentBook.nameZh : isRuUi ? currentBook.nameRu : currentBook.nameEn;
                        return minV === maxV ? `${bName} ${chapter}:${minV}` : `${bName} ${chapter}:${minV}–${maxV}`;
                      })()}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setSelectedVerses([]);
                  setRangeFrom('');
                  setRangeTo('');
                  setSelectMode(false);
                }}
                className="p-1.5 rounded-xl text-[#6B766C] hover:text-rose-600 hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer shrink-0"
                aria-label={pickL(lang, 'Clear selection', 'Сбросить выбор', '取消选择')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Quick Numeric Range Inputs (e.g. From 1 to 15) */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C] shrink-0">
                  {pickL(lang, 'Verses', 'Стихи', '节范围')}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxChapterVerse}
                  value={rangeFrom}
                  onChange={(e) => handleRangeChange(e.target.value, rangeTo)}
                  placeholder="1"
                  aria-label={pickL(lang, 'From verse', 'От стиха', '起始节')}
                  className="w-14 h-8 px-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#121815] text-xs font-mono font-bold text-center tabular-nums focus:outline-none focus:border-[#2D6A4F]"
                />
                <span className="text-xs text-[#6B766C] dark:text-[#98A69C] select-none">–</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxChapterVerse}
                  value={rangeTo}
                  onChange={(e) => handleRangeChange(rangeFrom, e.target.value)}
                  placeholder={String(Math.min(15, maxChapterVerse))}
                  aria-label={pickL(lang, 'To verse', 'До стиха', '结束节')}
                  className="w-14 h-8 px-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#121815] text-xs font-mono font-bold text-center tabular-nums focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                {selectedVerses.length >= 2 &&
                  Math.max(...selectedVerses) - Math.min(...selectedVerses) + 1 > selectedVerses.length && (
                    <button
                      type="button"
                      onClick={fillSelectedRange}
                      className="btn-secondary text-xs py-1.5 px-2.5"
                    >
                      {pickL(
                        lang,
                        `${Math.min(...selectedVerses)}–${Math.max(...selectedVerses)}`,
                        `${Math.min(...selectedVerses)}–${Math.max(...selectedVerses)}`,
                        `${Math.min(...selectedVerses)}–${Math.max(...selectedVerses)}`
                      )}
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    const all = verses.map((v) => v.verse);
                    setSelectedVerses(all);
                    if (all.length > 0) {
                      setRangeFrom(String(all[0]));
                      setRangeTo(String(all[all.length - 1]));
                    }
                  }}
                  className="btn-secondary text-xs py-1.5 px-2.5"
                >
                  {pickL(lang, 'All', 'Все', '全选')}
                </button>

                <button
                  type="button"
                  disabled={selectedVerses.length === 0}
                  onClick={handleCopyMultipleSelectedVerses}
                  className="btn-primary text-xs py-1.5 px-3.5 disabled:opacity-45"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {pickL(
                      lang,
                      `Copy (${selectedVerses.length})`,
                      `Копировать (${selectedVerses.length})`,
                      `复制 (${selectedVerses.length})`
                    )}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <BibleNavigatorModal
        open={navigatorOpen}
        initialStep={navigatorInitialStep}
        currentBookId={bookId}
        currentChapter={chapter}
        currentChapterVerseCount={verses.length}
        ruTranslation={settings.ruTranslation}
        uiLang={lang}
        onSelectLocation={(nextBookId, nextChapter, nextVerse) => {
          preservedJumpVerseRef.current = nextVerse ?? 1;
          setBookId(nextBookId);
          setChapter(nextChapter);
          if (nextVerse) {
            setPendingScrollVerse(nextVerse);
          }
        }}
        onClose={() => setNavigatorOpen(false)}
      />
    </div>
  );
};
