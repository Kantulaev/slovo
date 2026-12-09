import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BookMarked,
  Check,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Edit3,
  Eye,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Layers,
  Link2,
  ListChecks,
  Loader2,
  LogIn,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {CustomFlashcard} from '../../types';
import {
  detectDominantScript,
  hasRussianText,
  ParsedFlashcardDeck,
  parseFlashcardBatches,
} from '../../utils/flashcardParser';
import {
  applyOfflineRussianStress,
  enrichFlashcardDrafts,
  FlashcardEnrichProgress,
  hasUnstressedRussianWord,
  needsBridgeThirdLang,
} from '../../utils/flashcardEnricher';
import {
  loadRussianStressDictionary,
  onRuntimeStressDictLoaded,
} from '../../utils/russianStressDict';
import {
  AnyPortableSharePayload,
  buildPortableDeckPayload,
  buildPortableFolderBundlePayload,
  buildShortShareCode,
  buildShortShareUrl,
  countPortableCards,
  decodeSharedDeckInput,
  DEFAULT_DECK_KEY,
  encodeSharePayloadToken,
  extractShortDeckCode,
  flattenPortableToCardDrafts,
  isPortableDeckBundle,
  triggerBundleJsonDownload,
  triggerDeckJsonDownload,
} from '../../utils/flashcardDeckShare';
import {
  buildFolderHierarchy,
  cardMatchesDeckSelection,
  joinDeckPath,
  splitDeckPath,
  SubdeckGroup,
  TopFolderGroup,
} from '../../utils/flashcardFolders';
import {
  AnkiGrade,
  getCardMemoryState,
  getFolderMemorySummary,
  getMemoryTier,
  onFlashcardMemoryChanged,
  previewAnkiIntervals,
  sortCardsByAnkiPriority,
} from '../../utils/flashcardAnkiEngine';
import {fetchSharedDeckByCode, publishSharedDeckBundle} from '../../services/firebaseService';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';

interface Props {
  onBack?: () => void;
  initialView?: 'play' | 'decks' | 'import' | 'manage';
}

type DirectionMode = 'forward' | 'reverse';
type StudyFilter = 'all' | 'due' | 'learning' | 'mastered';

const PREF_STORAGE_KEY = 'slovo_custom_flashcards_prefs_v1';

function readPrefs(): {direction: DirectionMode; autoSpeak: boolean; shuffled: boolean} {
  try {
    const raw = localStorage.getItem(PREF_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        direction: p.direction === 'reverse' ? 'reverse' : 'forward',
        autoSpeak: typeof p.autoSpeak === 'boolean' ? p.autoSpeak : true,
        shuffled: Boolean(p.shuffled),
      };
    }
  } catch {
    // Ignore storage error
  }
  return {direction: 'forward', autoSpeak: true, shuffled: false};
}

function getThirdLangLabel(text: string, lang: 'en' | 'ru' | 'zh'): string {
  const sc = detectDominantScript(text);
  if (sc === 'cjk') return pickL(lang, 'Chinese', 'Китайский', '中文');
  if (sc === 'latin') return pickL(lang, 'English', 'Английский', '英文');
  if (sc === 'cyrillic') return pickL(lang, 'Russian', 'Русский', '俄语');
  return pickL(lang, '3rd lang', '3-й язык', '第三语言');
}

const SAMPLE_IMPORT_TEXT = `Урок 1: Кухня и дом
Готовить 做饭
Убираться — убирать квартиру
Помидор - 番茄
Квартира: 公寓

Урок 2: Учёба и работа
Учиться 学习
Словарь
Любовь — 爱
Мир : peace
Доброе утро\tGood morning`;

export const CustomFlashcardsGame: React.FC<Props> = ({onBack, initialView}) => {
  const {
    customFlashcards,
    addCustomFlashcards,
    updateCustomFlashcard,
    batchUpdateCustomFlashcards,
    removeCustomFlashcard,
    recordCustomFlashcardReview,
    clearCustomFlashcards,
    profile,
    settings,
    isCloudEnabled,
    handleGoogleSignIn,
    notify,
  } = useApp();

  const lang = settings.uiLang;
  const initialPrefs = useMemo(() => readPrefs(), []);

  const [viewMode, setViewMode] = useState<'play' | 'decks' | 'import' | 'manage'>(() => {
    if (initialView) return initialView;
    try {
      const saved = localStorage.getItem('slovo_fc_view_mode_v1');
      if (saved === 'play' || saved === 'decks' || saved === 'import' || saved === 'manage') {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'decks';
  });

  const [direction, setDirection] = useState<DirectionMode>(initialPrefs.direction);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(initialPrefs.autoSpeak);
  const [shuffled, setShuffled] = useState<boolean>(initialPrefs.shuffled);
  const [studyFilter, setStudyFilter] = useState<StudyFilter>('all');
  const [selectedDeck, setSelectedDeck] = useState<string>(() => {
    try {
      return localStorage.getItem('slovo_fc_selected_deck_v1') || 'ALL';
    } catch {
      return 'ALL';
    }
  });
  const [openFolderName, setOpenFolderName] = useState<string | null>(null);

  // Study session queue state
  const [sessionIds, setSessionIds] = useState<string[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionKnown, setSessionKnown] = useState(0);
  const [sessionRepeat, setSessionRepeat] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [memoryVersion, setMemoryVersion] = useState(0);
  const [lastGradeBadge, setLastGradeBadge] = useState<{delta: number; pct: number} | null>(null);
  const [typeRecallMode, setTypeRecallMode] = useState(false);
  const [typedRecall, setTypedRecall] = useState('');
  const [recallChecked, setRecallChecked] = useState<'idle' | 'ok' | 'close'>('idle');

  // Smart multi-folder word-list import state
  const [rawInput, setRawInput] = useState('');
  const [deckNameInput, setDeckNameInput] = useState('');
  const [parentFolderInput, setParentFolderInput] = useState('');
  const [groupBatchIntoParent, setGroupBatchIntoParent] = useState(true);
  const [previewDecks, setPreviewDecks] = useState<ParsedFlashcardDeck[]>([]);
  const [activePreviewDeckIdx, setActivePreviewDeckIdx] = useState(0);
  const [unparsedCount, setUnparsedCount] = useState(0);
  const [enrichingImport, setEnrichingImport] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState<FlashcardEnrichProgress | null>(null);
  const [enrichingSaved, setEnrichingSaved] = useState(false);
  const [dismissedEnrichIds, setDismissedEnrichIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('slovo_dismissed_enrich_ids_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((x): x is string => typeof x === 'string'));
        }
      }
    } catch {
      // Ignore storage error
    }
    return new Set();
  });
  const [dictVersion, setDictVersion] = useState(0);

  // Deck / folder share & friend-deck import state
  const [shareModalTarget, setShareModalTarget] = useState<{
    key: string;
    label: string;
    payload: AnyPortableSharePayload;
    cards: CustomFlashcard[];
  } | null>(null);
  const [shareShortCode, setShareShortCode] = useState<string | null>(null);
  const [shareShortLoading, setShareShortLoading] = useState(false);
  const [renamingDeckKey, setRenamingDeckKey] = useState<string | null>(null);
  const [renameDeckValue, setRenameDeckValue] = useState('');
  const [movingDeckKey, setMovingDeckKey] = useState<string | null>(null);
  const [moveTargetParent, setMoveTargetParent] = useState('');
  const [confirmDeleteDeckKey, setConfirmDeleteDeckKey] = useState<string | null>(null);
  const [friendDeckModalOpen, setFriendDeckModalOpen] = useState(false);
  const [friendDeckRaw, setFriendDeckRaw] = useState('');
  const [loadingFriendCode, setLoadingFriendCode] = useState(false);
  const [incomingSharedDeck, setIncomingSharedDeck] = useState<AnyPortableSharePayload | null>(null);
  const [incomingDeckNameOverride, setIncomingDeckNameOverride] = useState('');
  const [importingSharedDeck, setImportingSharedDeck] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Manage search, pagination & inline edit
  const [searchQuery, setSearchQuery] = useState('');
  const [manageLimit, setManageLimit] = useState(100);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editThirdLang, setEditThirdLang] = useState('');
  const [editNote, setEditNote] = useState('');

  const defaultDeckLabel = pickL(lang, 'General Deck', 'Общая колода', '默认词组');

  // Eagerly warm up 78k+ offline Russian stress dictionary & listen for memory % updates
  useEffect(() => {
    const unsubDict = onRuntimeStressDictLoaded(() => setDictVersion((v) => v + 1));
    const unsubMem = onFlashcardMemoryChanged(() => setMemoryVersion((v) => v + 1));
    void loadRussianStressDictionary();
    return () => {
      unsubDict();
      unsubMem();
    };
  }, []);

  // Persist user play preferences, selected deck & active flashcards view mode
  useEffect(() => {
    try {
      localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify({direction, autoSpeak, shuffled}));
      localStorage.setItem('slovo_fc_selected_deck_v1', selectedDeck);
      localStorage.setItem('slovo_fc_view_mode_v1', viewMode);
    } catch {
      // Ignore
    }
  }, [direction, autoSpeak, shuffled, selectedDeck, viewMode]);

  // Listen for incoming shared deck from ?s=CODE or ?tab=cards&deck=... deep link
  const consumeSharedDeckToken = useCallback(async (token: string) => {
    if (token.startsWith('SHORT:')) {
      const code = token.slice('SHORT:'.length).trim();
      if (!code) return;
      setViewMode('decks');
      setLoadingFriendCode(true);
      try {
        const fetched = await fetchSharedDeckByCode(code);
        if (fetched) {
          setIncomingSharedDeck(fetched);
          setIncomingDeckNameOverride(fetched.name);
        } else {
          notify(
            pickL(
              lang,
              'Shared folder code not found or unavailable offline.',
              'Папка по этому коду не найдена или нет сети.',
              '未找到该分享代码对应的词组，请检查网络或代码。'
            ),
            'info'
          );
        }
      } finally {
        setLoadingFriendCode(false);
      }
      return;
    }

    const decoded = decodeSharedDeckInput(token);
    if (decoded && countPortableCards(decoded) > 0) {
      setIncomingSharedDeck(decoded);
      setIncomingDeckNameOverride(decoded.name);
      setViewMode('decks');
    }
  }, [lang, notify]);

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem('slovo_pending_shared_deck');
      if (pending) {
        sessionStorage.removeItem('slovo_pending_shared_deck');
        void consumeSharedDeckToken(pending);
      }
    } catch {
      // Ignore
    }
    const onShared = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (detail) {
        try {
          sessionStorage.removeItem('slovo_pending_shared_deck');
        } catch {
          // Ignore
        }
        void consumeSharedDeckToken(detail);
      }
    };
    window.addEventListener('slovo-shared-deck', onShared);
    return () => window.removeEventListener('slovo-shared-deck', onShared);
  }, [consumeSharedDeckToken]);

  // Live multi-folder parsing as user types or pastes words (with instant 80k+ baseline stress)
  useEffect(() => {
    const res = parseFlashcardBatches(rawInput, deckNameInput);
    const stressedDecks = res.decks.map((deck) => ({
      ...deck,
      cards: deck.cards.map((c) => ({
        ...c,
        front: applyOfflineRussianStress(c.front),
        back: applyOfflineRussianStress(c.back),
      })),
    }));
    setPreviewDecks(stressedDecks);
    setUnparsedCount(res.totalUnparsed);
    setActivePreviewDeckIdx((prev) =>
      stressedDecks.length === 0 ? 0 : Math.min(prev, stressedDecks.length - 1)
    );
  }, [rawInput, deckNameInput, dictVersion]);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  // Group all saved cards into Parent Folders & sorted Lesson Subfolders (1, 2, 3...)
  const {topFolders, allSubdecks, parentFolderNames} = useMemo(
    () => buildFolderHierarchy(customFlashcards, defaultDeckLabel),
    [customFlashcards, defaultDeckLabel]
  );

  const openFolderGroup: TopFolderGroup | null = useMemo(() => {
    if (!openFolderName) return null;
    return topFolders.find((f) => f.isParentFolder && f.parentName === openFolderName) ?? null;
  }, [openFolderName, topFolders]);

  useEffect(() => {
    if (openFolderName && !openFolderGroup) {
      setOpenFolderName(null);
    }
  }, [openFolderName, openFolderGroup]);

  const deckGroups = allSubdecks;

  const deckFilteredCards = useMemo(() => {
    void memoryVersion;
    return customFlashcards.filter((c) => {
      if (!cardMatchesDeckSelection(c, selectedDeck)) return false;
      const pct = getCardMemoryState(c).memoryPct;
      if (studyFilter === 'due' && pct >= 90) return false;
      if (studyFilter === 'learning' && (c.mastered || pct >= 90)) return false;
      if (studyFilter === 'mastered' && !c.mastered && pct < 90) return false;
      return true;
    });
  }, [customFlashcards, selectedDeck, studyFilter, memoryVersion]);

  const cardsNeedingEnrichment = useMemo(
    () =>
      customFlashcards.filter(
        (c) =>
          hasUnstressedRussianWord(c.front) ||
          hasUnstressedRussianWord(c.back) ||
          needsBridgeThirdLang(c)
      ),
    [customFlashcards]
  );

  const visibleEnrichCards = useMemo(
    () => cardsNeedingEnrichment.filter((c) => !dismissedEnrichIds.has(c.id)),
    [cardsNeedingEnrichment, dismissedEnrichIds]
  );

  const dismissEnrichCards = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setDismissedEnrichIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      try {
        localStorage.setItem('slovo_dismissed_enrich_ids_v1', JSON.stringify(Array.from(next).slice(-500)));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const totalPreviewCards = useMemo(
    () => previewDecks.reduce((sum, d) => sum + d.cards.length, 0),
    [previewDecks]
  );

  const activePreviewDeck = previewDecks[activePreviewDeckIdx] ?? previewDecks[0] ?? null;

  const rebuildQueue = useCallback(
    (cardsSource: CustomFlashcard[], shouldShuffle: boolean) => {
      const sorted = shouldShuffle
        ? [...cardsSource]
        : sortCardsByAnkiPriority(cardsSource);
      const ids = sorted.map((c) => c.id);
      if (shouldShuffle) {
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
      }
      setSessionIds(ids);
      setCardIndex(0);
      setFlipped(false);
      setTypedRecall('');
      setRecallChecked('idle');
      setSessionKnown(0);
      setSessionRepeat(0);
      setSessionDone(false);
    },
    []
  );

  const deckFilteredCardsRef = useRef(deckFilteredCards);
  deckFilteredCardsRef.current = deckFilteredCards;

  // Sync queue only when entering play mode or changing deck/filter/shuffle (never mid-session when grading shrinks due count)
  useEffect(() => {
    if (viewMode === 'play') {
      rebuildQueue(deckFilteredCardsRef.current, shuffled);
    }
  }, [viewMode, selectedDeck, studyFilter, shuffled, rebuildQueue]);

  const cardById = useMemo(() => {
    const map = new Map<string, CustomFlashcard>();
    for (const c of customFlashcards) map.set(c.id, c);
    return map;
  }, [customFlashcards]);

  const currentCard: CustomFlashcard | null = useMemo(() => {
    if (sessionIds.length === 0 || cardIndex >= sessionIds.length) return null;
    return cardById.get(sessionIds[cardIndex]) ?? null;
  }, [sessionIds, cardIndex, cardById]);

  const promptText = useMemo(() => {
    if (!currentCard) return '';
    return direction === 'forward' ? currentCard.front : currentCard.back;
  }, [currentCard, direction]);

  const answerText = useMemo(() => {
    if (!currentCard) return '';
    return direction === 'forward' ? currentCard.back : currentCard.front;
  }, [currentCard, direction]);

  const currentRussianText = useMemo(() => {
    if (!currentCard) return '';
    if (hasRussianText(currentCard.front)) return currentCard.front;
    if (hasRussianText(currentCard.back)) return currentCard.back;
    return currentCard.front;
  }, [currentCard]);

  // Auto-speak ONLY the Russian word (never switch to Chinese on card flip)
  const lastSpokenKeyRef = useRef<string>('');
  useEffect(() => {
    if (viewMode !== 'play' || sessionDone || !currentCard || !autoSpeak) return;
    if (!hasRussianText(currentRussianText)) return;
    const russianOnFront = hasRussianText(promptText);
    if (!russianOnFront && !flipped) return;
    const key = `${currentCard.id}:${cardIndex}`;
    if (lastSpokenKeyRef.current === key) return;
    lastSpokenKeyRef.current = key;
    void speakRussian(currentRussianText, {
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
    });
  }, [
    viewMode,
    sessionDone,
    currentCard,
    currentRussianText,
    cardIndex,
    flipped,
    autoSpeak,
    promptText,
    settings.ttsRate,
    settings.ttsVoiceName,
  ]);

  const currentCardMemory = useMemo(() => {
    void memoryVersion;
    return currentCard ? getCardMemoryState(currentCard) : null;
  }, [currentCard, memoryVersion]);

  const currentAnkiPreviews = useMemo(() => {
    void memoryVersion;
    return currentCard ? previewAnkiIntervals(currentCard, lang) : null;
  }, [currentCard, lang, memoryVersion]);

  const handleFlip = useCallback(() => {
    playTapSound();
    setFlipped((f) => !f);
  }, []);

  const handleAnkiGrade = useCallback(
    (grade: AnkiGrade) => {
      if (!currentCard) return;
      const prevPct = getCardMemoryState(currentCard).memoryPct;
      const preview = previewAnkiIntervals(currentCard, lang)[grade];
      const knewIt = grade === 'good' || grade === 'easy';

      if (knewIt) {
        playCorrectSound();
        setSessionKnown((n) => n + 1);
      } else {
        playGentleWrongSound();
        setSessionRepeat((n) => n + 1);
      }
      recordCustomFlashcardReview(currentCard.id, grade);
      setLastGradeBadge({delta: preview.nextPct - prevPct, pct: preview.nextPct});

      setFlipped(false);
      setTypedRecall('');
      setRecallChecked('idle');
      lastSpokenKeyRef.current = '';

      let nextTotal = sessionIds.length;
      if ((grade === 'again' || grade === 'hard') && sessionIds.length > 1) {
        const curId = currentCard.id;
        setSessionIds((prev) => {
          const copy = [...prev];
          const insertAt = Math.min(copy.length, cardIndex + 4);
          copy.splice(insertAt, 0, curId);
          return copy;
        });
        nextTotal += 1;
      }

      if (cardIndex + 1 >= nextTotal) {
        setSessionDone(true);
      } else {
        setCardIndex((i) => i + 1);
      }
    },
    [currentCard, lang, cardIndex, sessionIds.length, recordCustomFlashcardReview]
  );

  // Keyboard shortcuts during Play mode (Space=Flip, Left/1=Hard, Right/2=Good)
  useEffect(() => {
    if (viewMode !== 'play' || sessionDone || !currentCard) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleAnkiGrade('hard');
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleAnkiGrade('good');
      } else if (e.key.toLowerCase() === 'r') {
        void speakRussian(currentRussianText || promptText, {
          rate: settings.ttsRate,
          voiceName: settings.ttsVoiceName,
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    viewMode,
    sessionDone,
    currentCard,
    currentRussianText,
    promptText,
    settings.ttsRate,
    settings.ttsVoiceName,
    handleFlip,
    handleAnkiGrade,
  ]);

  const handleEnrichPreviewOnly = async () => {
    if (totalPreviewCards === 0 || enrichingImport) return;
    playTapSound();
    setEnrichingImport(true);
    setEnrichProgress({done: 0, total: totalPreviewCards, stage: 'dict'});
    try {
      const flattened = previewDecks.flatMap((d, deckIdx) =>
        d.cards.map((c) => ({...c, _deckIdx: deckIdx}))
      );
      const {items, enrichedWithAi} = await enrichFlashcardDrafts(flattened, setEnrichProgress);
      const nextDecks: ParsedFlashcardDeck[] = previewDecks.map((d) => ({
        ...d,
        cards: [],
      }));
      for (const item of items) {
        const idx = (item as typeof item & {_deckIdx: number})._deckIdx;
        nextDecks[idx]?.cards.push({
          front: item.front,
          back: item.back,
          thirdLang: item.thirdLang,
          note: item.note,
        });
      }
      setPreviewDecks(nextDecks);
      notify(
        enrichedWithAi
          ? pickL(
              lang,
              'Applied Russian stress & 3rd language translations',
              'Ударения и переводы на 3-й язык добавлены',
              '已自动标注俄语重音并补充第三语言释义'
            )
          : pickL(
              lang,
              'Applied offline Russian stress dictionary',
              'Применён оффлайн-словарь русских ударений',
              '已应用离线俄语重音词典'
            ),
        'success'
      );
    } finally {
      setEnrichingImport(false);
      setEnrichProgress(null);
    }
  };

  const openShareModalForPayload = useCallback(
    async (key: string, label: string, payload: AnyPortableSharePayload, cards: CustomFlashcard[]) => {
      playTapSound();
      setShareModalTarget({key, label, payload, cards});
      setShareShortCode(null);
      if (!profile.isGuest && profile.uid && isCloudEnabled) {
        setShareShortLoading(true);
        try {
          const code = await publishSharedDeckBundle(profile.uid, label, payload);
          if (code) setShareShortCode(code);
        } finally {
          setShareShortLoading(false);
        }
      }
    },
    [profile.isGuest, profile.uid, isCloudEnabled]
  );

  const effectiveBatchParentFolder = useMemo(() => {
    const explicit = parentFolderInput.trim();
    if (explicit) return explicit;
    if (previewDecks.length > 1 && groupBatchIntoParent) {
      if (deckNameInput.trim()) return deckNameInput.trim();
      const d = new Date();
      const dd = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
      return pickL(
        lang,
        `Lessons (${previewDecks.length}) · ${dd}`,
        `Набор уроков (${previewDecks.length}) · ${dd}`,
        `课程合辑 (${previewDecks.length}) · ${dd}`
      );
    }
    return '';
  }, [parentFolderInput, previewDecks.length, groupBatchIntoParent, deckNameInput, lang]);

  const handleSaveImported = async () => {
    if (totalPreviewCards === 0 || enrichingImport) return;
    setEnrichingImport(true);
    setEnrichProgress({done: 0, total: totalPreviewCards, stage: 'dict'});
    try {
      const parentName = effectiveBatchParentFolder;
      const flattened = previewDecks.flatMap((d, idx) => {
        const subName =
          d.deckName?.trim() ||
          (previewDecks.length > 1
            ? `${pickL(lang, 'Lesson', 'Урок', '第')} ${idx + 1}`
            : deckNameInput.trim() || undefined);
        const fullDeckPath = parentName
          ? joinDeckPath(parentName, subName || deckNameInput.trim() || defaultDeckLabel)
          : subName;
        return d.cards.map((c) => ({
          ...c,
          deckName: fullDeckPath,
        }));
      });
      const {items: enrichedDrafts} = await enrichFlashcardDrafts(flattened, setEnrichProgress);
      const readyCards = enrichedDrafts.filter((d) => d.front.trim() && d.back.trim());
      if (readyCards.length === 0) {
        notify(
          pickL(
            lang,
            'Could not auto-translate lone words right now. Add a translation or try again.',
            'Не удалось автоперевести одиночные слова — добавьте перевод или попробуйте снова.',
            '暂时无法自动翻译单个俄语单词，请填写释义或稍后重试。'
          ),
          'info'
        );
        return;
      }
      playCorrectSound();
      const added = addCustomFlashcards(
        readyCards.map((d) => ({
          front: d.front,
          back: d.back,
          thirdLang: d.thirdLang,
          note: d.note,
          deckName: d.deckName,
        }))
      );
      const createdDeckCount = new Set(readyCards.map((d) => d.deckName || DEFAULT_DECK_KEY)).size;
      if (added > 0) {
        notify(
          pickL(
            lang,
            `Saved ${added} cards across ${createdDeckCount} folder(s)`,
            `Создано ${added} карт. в ${createdDeckCount} подпапк${createdDeckCount === 1 ? 'е' : 'ах'} с ударениями и переводами`,
            `已永久保存 ${added} 张卡片到 ${createdDeckCount} 个词组`
          ),
          'success'
        );
        setRawInput('');
        if (parentName) {
          setOpenFolderName(parentName);
          setSelectedDeck(`FOLDER:${parentName}`);
          setViewMode('decks');
        } else if (createdDeckCount === 1 && readyCards[0].deckName) {
          setSelectedDeck(readyCards[0].deckName);
          setViewMode('play');
        } else if (createdDeckCount > 1) {
          setSelectedDeck('ALL');
          setViewMode('decks');
        } else {
          setSelectedDeck(DEFAULT_DECK_KEY);
          setViewMode('play');
        }
      } else {
        notify(
          pickL(
            lang,
            'All these cards are already in your deck',
            'Эти карточки уже есть в вашей папке',
            '这些卡片已存在于您的词组中'
          ),
          'info'
        );
      }
    } finally {
      setEnrichingImport(false);
      setEnrichProgress(null);
    }
  };

  const handleEnrichExistingSaved = async () => {
    if (visibleEnrichCards.length === 0 || enrichingSaved) return;
    playTapSound();
    setEnrichingSaved(true);
    setEnrichProgress({done: 0, total: visibleEnrichCards.length, stage: 'dict'});
    try {
      const {items} = await enrichFlashcardDrafts(visibleEnrichCards, setEnrichProgress);
      const updates: Array<{
        id: string;
        patch: Partial<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>;
      }> = [];
      const untouchedIds: string[] = [];
      for (let i = 0; i < visibleEnrichCards.length; i++) {
        const orig = visibleEnrichCards[i];
        const next = items[i];
        if (!next) continue;
        if (
          next.front !== orig.front ||
          next.back !== orig.back ||
          (next.thirdLang ?? '') !== (orig.thirdLang ?? '') ||
          (next.note ?? '') !== (orig.note ?? '')
        ) {
          updates.push({
            id: orig.id,
            patch: {
              front: next.front,
              back: next.back,
              thirdLang: next.thirdLang,
              note: next.note,
            },
          });
        } else {
          untouchedIds.push(orig.id);
        }
      }
      if (updates.length > 0) {
        batchUpdateCustomFlashcards(updates);
        if (untouchedIds.length > 0) {
          dismissEnrichCards(untouchedIds);
        }
        playCorrectSound();
        notify(
          pickL(
            lang,
            `Updated ${updates.length} cards with stress & translations`,
            `Обновлено ${updates.length} карт. — ударения и английский/китайский добавлены`,
            `已为 ${updates.length} 张卡片更新俄语重音与三语释义`
          ),
          'success'
        );
      } else {
        dismissEnrichCards(visibleEnrichCards.map((c) => c.id));
        notify(
          pickL(lang, 'All cards are already up to date', 'Карточки уже актуальны', '所有卡片已是最新'),
          'info'
        );
      }
    } finally {
      setEnrichingSaved(false);
      setEnrichProgress(null);
    }
  };

  const handleConfirmImportSharedDeck = async () => {
    if (!incomingSharedDeck || importingSharedDeck) return;
    setImportingSharedDeck(true);
    try {
      const targetName = incomingDeckNameOverride.trim() || incomingSharedDeck.name;
      const drafts = flattenPortableToCardDrafts(incomingSharedDeck, targetName);
      const {items: enriched} = await enrichFlashcardDrafts(drafts);
      const added = addCustomFlashcards(
        enriched.map((c, idx) => ({
          front: c.front,
          back: c.back,
          thirdLang: c.thirdLang,
          note: c.note,
          deckName: drafts[idx]?.deckName || targetName,
        }))
      );
      playCorrectSound();
      notify(
        added > 0
          ? pickL(
              lang,
              `Added "${targetName}" (${added} cards)`,
              `Папка «${targetName}» добавлена (${added} карт.)`,
              `已添加词组“${targetName}”（${added} 张卡片）`
            )
          : pickL(
              lang,
              'All cards from this deck are already saved',
              'Все карточки этой папки уже есть у вас',
              '此词组中的所有卡片您已拥有'
            ),
        added > 0 ? 'success' : 'info'
      );
      const isBundle = isPortableDeckBundle(incomingSharedDeck);
      if (isBundle) {
        setOpenFolderName(targetName);
        setSelectedDeck(`FOLDER:${targetName}`);
        setViewMode('decks');
      } else {
        setSelectedDeck(targetName);
        setViewMode(added > 0 ? 'play' : 'decks');
      }
      setIncomingSharedDeck(null);
      setFriendDeckModalOpen(false);
      setFriendDeckRaw('');
    } finally {
      setImportingSharedDeck(false);
    }
  };

  const handleUploadDeckFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const decoded = decodeSharedDeckInput(text);
      if (!decoded) {
        notify(
          pickL(
            lang,
            'Could not read deck file. Make sure it is a SLOVO .json deck.',
            'Не удалось прочитать файл колоды (.json).',
            '无法读取词组文件，请确认它是有效的 SLOVO .json 文件。'
          ),
          'info'
        );
        return;
      }
      playCorrectSound();
      setIncomingSharedDeck(decoded);
      setIncomingDeckNameOverride(decoded.name);
      setFriendDeckModalOpen(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePreviewFriendInput = async () => {
    const raw = friendDeckRaw.trim();
    if (!raw || loadingFriendCode) return;
    const shortCode = extractShortDeckCode(raw);
    if (shortCode) {
      setLoadingFriendCode(true);
      try {
        const fetched = await fetchSharedDeckByCode(shortCode);
        if (!fetched) {
          notify(
            pickL(
              lang,
              `Short code ${shortCode} not found or offline.`,
              `Код ${shortCode} не найден или нет интернета.`,
              `未找到分享代码 ${shortCode} 或网络不可用。`
            ),
            'info'
          );
          return;
        }
        playCorrectSound();
        setIncomingSharedDeck(fetched);
        setIncomingDeckNameOverride(fetched.name);
        setFriendDeckModalOpen(false);
      } finally {
        setLoadingFriendCode(false);
      }
      return;
    }

    const decoded = decodeSharedDeckInput(raw);
    if (!decoded) {
      notify(
        pickL(
          lang,
          'Could not recognize link, code, or JSON',
          'Не удалось распознать ссылку, код или JSON',
          '无法识别该词组链接、代码或 JSON'
        ),
        'info'
      );
      return;
    }
    playCorrectSound();
    setIncomingSharedDeck(decoded);
    setIncomingDeckNameOverride(decoded.name);
    setFriendDeckModalOpen(false);
  };

  const handleRenameFolderOrDeck = (oldKey: string, nextNameRaw: string, isParentFolderRename = false) => {
    const nextSeg = nextNameRaw.replace(/\s*\/\s*/g, ' · ').trim().slice(0, 68);
    setRenamingDeckKey(null);
    if (!nextSeg) return;

    if (isParentFolderRename) {
      const targetParent = oldKey.startsWith('FOLDER:') ? oldKey.slice('FOLDER:'.length) : oldKey;
      const affected = customFlashcards.filter((c) => splitDeckPath(c.deckName).parent === targetParent);
      if (affected.length === 0) return;
      batchUpdateCustomFlashcards(
        affected.map((c) => {
          const child = splitDeckPath(c.deckName).child;
          return {id: c.id, patch: {deckName: joinDeckPath(nextSeg, child)}};
        })
      );
      if (openFolderName === targetParent) setOpenFolderName(nextSeg);
      if (selectedDeck === `FOLDER:${targetParent}`) setSelectedDeck(`FOLDER:${nextSeg}`);
      playCorrectSound();
      return;
    }

    const parts = splitDeckPath(oldKey);
    const nextFull = parts.parent ? joinDeckPath(parts.parent, nextSeg) : nextSeg;
    const targetCards = customFlashcards.filter(
      (c) => (c.deckName?.trim() ? c.deckName.trim() : DEFAULT_DECK_KEY) === oldKey
    );
    if (targetCards.length === 0 || !nextFull) return;
    batchUpdateCustomFlashcards(
      targetCards.map((c) => ({id: c.id, patch: {deckName: nextFull}}))
    );
    if (selectedDeck === oldKey) setSelectedDeck(nextFull);
    playCorrectSound();
  };

  const handleMoveSubdeckToFolder = (oldKey: string, nextParentRaw: string) => {
    const cleanParent = nextParentRaw.replace(/\s*\/\s*/g, ' · ').trim().slice(0, 64);
    setMovingDeckKey(null);
    const parts = splitDeckPath(oldKey);
    const childLabel = parts.child === DEFAULT_DECK_KEY ? defaultDeckLabel : parts.child;
    const nextFull = cleanParent ? joinDeckPath(cleanParent, childLabel) : childLabel;
    const targetCards = customFlashcards.filter(
      (c) => (c.deckName?.trim() ? c.deckName.trim() : DEFAULT_DECK_KEY) === oldKey
    );
    if (targetCards.length === 0 || !nextFull) return;
    batchUpdateCustomFlashcards(targetCards.map((c) => ({id: c.id, patch: {deckName: nextFull}})));
    if (selectedDeck === oldKey) setSelectedDeck(nextFull);
    if (cleanParent) setOpenFolderName(cleanParent);
    playCorrectSound();
  };

  const handleSwapActivePreview = () => {
    if (!activePreviewDeck) return;
    playTapSound();
    setPreviewDecks((prev) =>
      prev.map((d, idx) =>
        idx === activePreviewDeckIdx
          ? {...d, cards: d.cards.map((c) => ({...c, front: c.back, back: c.front}))}
          : d
      )
    );
  };

  const filteredManageCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customFlashcards.filter((c) => {
      if (!cardMatchesDeckSelection(c, selectedDeck)) return false;
      if (!q) return true;
      return (
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        (c.thirdLang ?? '').toLowerCase().includes(q) ||
        (c.note ?? '').toLowerCase().includes(q) ||
        (c.deckName ?? '').toLowerCase().includes(q)
      );
    });
  }, [customFlashcards, selectedDeck, searchQuery]);

  const visibleManageCards = useMemo(
    () => filteredManageCards.slice(0, manageLimit),
    [filteredManageCards, manageLimit]
  );

  const globalMemorySummary = useMemo(() => {
    void memoryVersion;
    return getFolderMemorySummary(customFlashcards);
  }, [customFlashcards, memoryVersion]);
  const masteredCount = globalMemorySummary.masteredCount;

  const selectedDeckLabel = useMemo(() => {
    if (selectedDeck === 'ALL') return pickL(lang, 'All Folders', 'Все папки', '全部词组');
    if (selectedDeck === DEFAULT_DECK_KEY) return defaultDeckLabel;
    if (selectedDeck.startsWith('FOLDER:')) return selectedDeck.slice('FOLDER:'.length);
    return splitDeckPath(selectedDeck).child || selectedDeck;
  }, [selectedDeck, lang, defaultDeckLabel]);

  const shortOpt = (txt: string, max = 22) =>
    txt.length > max ? `${txt.slice(0, max - 1).trimEnd()}…` : txt;

  const renderFolderSelectOptions = () => (
    <>
      <option value="ALL">{pickL(lang, 'All Folders', 'Все папки', '全部文件夹')}</option>
      {topFolders.map((folder) =>
        folder.isParentFolder ? (
          <optgroup key={folder.id} label={`📁 ${shortOpt(folder.label, 24)}`}>
            <option value={folder.id}>
              {pickL(
                lang,
                `All (${folder.cards.length})`,
                `Вся (${folder.cards.length})`,
                `全部 (${folder.cards.length})`
              )}
            </option>
            {folder.subdecks.map((sub, idx) => (
              <option key={sub.key} value={sub.key}>
                {idx + 1}. {shortOpt(sub.label, 18)} ({sub.cards.length})
              </option>
            ))}
          </optgroup>
        ) : (
          <option key={folder.id} value={folder.subdecks[0]?.key ?? folder.id}>
            {shortOpt(folder.label, 20)} ({folder.cards.length})
          </option>
        )
      )}
    </>
  );

  const progressText = useMemo(() => {
    if (!enrichProgress) return '';
    const pct = enrichProgress.total
      ? Math.min(100, Math.round((enrichProgress.done / enrichProgress.total) * 100))
      : 0;
    const stageLabel =
      enrichProgress.stage === 'translate'
        ? pickL(lang, 'Translating EN/ZH', 'Перевод EN / ZH', '翻译英/中文')
        : enrichProgress.stage === 'stress'
          ? pickL(lang, 'Checking Russian stress', 'Ударения (словарь)', '俄语重音校验')
          : pickL(lang, 'Preparing', 'Обработка', '正在处理');
    return `${stageLabel} · ${enrichProgress.done}/${enrichProgress.total} (${pct}%)`;
  }, [enrichProgress, lang]);

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* Compact Header Bar: Back / Title / Sync + Clean 4-Tab Switcher */}
      <section className="surface-card p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  playTapSound();
                  onBack();
                }}
                className="p-1.5 -ml-1 rounded-xl text-[#556157] dark:text-[#A4B2A8] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer shrink-0"
                aria-label={pickL(lang, 'Back to Games', 'Назад в Игры', '返回游戏')}
                title={pickL(lang, 'Back to Games', 'Назад в Игры', '返回游戏')}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="w-8 h-8 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-base sm:text-xl font-bold leading-tight truncate">
                {pickL(lang, 'Flashcards', 'Карточки', '闪卡')}
              </h1>
              <div className="text-[11px] sm:text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums truncate">
                <span className="sm:hidden">
                  {customFlashcards.length} · {globalMemorySummary.avgPct}% · {globalMemorySummary.dueCount}↻
                </span>
                <span className="hidden sm:inline">
                  {pickL(lang, `${deckGroups.length} folders`, `${deckGroups.length} папок`, `${deckGroups.length} 个文件夹`)}
                  {' · '}
                  {pickL(lang, `${customFlashcards.length} words`, `${customFlashcards.length} слов`, `${customFlashcards.length} 词`)}
                  {' · '}
                  {pickL(
                    lang,
                    `Memory ${globalMemorySummary.avgPct}% (${masteredCount} mastered)`,
                    `Память ${globalMemorySummary.avgPct}% (осв. ${masteredCount})`,
                    `记忆度 ${globalMemorySummary.avgPct}% (掌握 ${masteredCount})`
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!profile.isGuest ? (
              <span
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]"
                title={profile.email || 'Cloud'}
                aria-label={profile.email || 'Cloud'}
              >
                <Cloud className="w-4 h-4 shrink-0" />
              </span>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={!isCloudEnabled}
                title={pickL(lang, 'Sign in to sync', 'Войти для сохранения', '登录同步云端')}
                aria-label={pickL(lang, 'Sign in to sync', 'Войти для сохранения', '登录同步云端')}
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#FDF4E2] dark:bg-[#2B2111] border border-[#D98A2B]/35 text-[#9A5E14] dark:text-[#F3C86B] hover:opacity-90 transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                {isCloudEnabled ? <LogIn className="w-4 h-4" /> : <HardDrive className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Icon-Only Mode Tabs + Compact Study Controls on All Devices */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pt-2 border-t border-[#EFE7D4] dark:border-[#25312A]">
          <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3ECD9]/80 dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C]">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setViewMode('play');
              }}
              title={pickL(lang, 'Study', 'Учить', '学习')}
              aria-label={pickL(lang, 'Study', 'Учить', '学习')}
              className={`min-h-[36px] px-3 py-1 rounded-lg flex items-center justify-center transition cursor-pointer ${
                viewMode === 'play'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('decks');
              }}
              title={pickL(lang, `Folders (${deckGroups.length})`, `Папки (${deckGroups.length})`, `文件夹 (${deckGroups.length})`)}
              aria-label={pickL(lang, `Folders (${deckGroups.length})`, `Папки (${deckGroups.length})`, `文件夹 (${deckGroups.length})`)}
              className={`min-h-[36px] px-3 py-1 rounded-lg flex items-center justify-center transition cursor-pointer ${
                viewMode === 'decks'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('import');
              }}
              title={pickL(lang, 'Add Words', 'Добавить', '添加')}
              aria-label={pickL(lang, 'Add Words', 'Добавить', '添加')}
              className={`min-h-[36px] px-3 py-1 rounded-lg flex items-center justify-center transition cursor-pointer ${
                viewMode === 'import'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('manage');
              }}
              title={pickL(lang, 'Word List', 'Список', '词表')}
              aria-label={pickL(lang, 'Word List', 'Список', '词表')}
              className={`min-h-[36px] px-3 py-1 rounded-lg flex items-center justify-center transition cursor-pointer ${
                viewMode === 'manage'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <ListChecks className="w-4 h-4 shrink-0" />
            </button>
          </div>

          {/* Icon-Only Quick Study Settings Strip + Wrapped Mobile Filter/Folder Row */}
          {viewMode === 'play' && customFlashcards.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 w-full">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setDirection((d) => (d === 'forward' ? 'reverse' : 'forward'));
                    setFlipped(false);
                  }}
                  className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                    direction === 'reverse'
                      ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                      : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#2D6A4F] dark:text-[#66BA93]'
                  }`}
                  title={pickL(lang, 'Toggle forward/reverse', 'Сменить направление', '切换正反方向')}
                  aria-label={pickL(lang, 'Toggle forward/reverse', 'Сменить направление', '切换正反方向')}
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    if (autoSpeak) stopSpeech();
                    setAutoSpeak((v) => !v);
                  }}
                  title={autoSpeak ? pickL(lang, 'Auto speech on', 'Автоозвучка вкл', '自动朗读开') : pickL(lang, 'Manual speech', 'Ручная озвучка', '手动朗读')}
                  aria-label={autoSpeak ? pickL(lang, 'Auto speech on', 'Автоозвучка вкл', '自动朗读开') : pickL(lang, 'Manual speech', 'Ручная озвучка', '手动朗读')}
                  className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                    autoSpeak
                      ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                      : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C] dark:text-[#98A69C]'
                  }`}
                >
                  {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    const next = !shuffled;
                    setShuffled(next);
                    rebuildQueue(deckFilteredCards, next);
                  }}
                  className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                    shuffled
                      ? 'bg-[#FDF4E2] dark:bg-[#2B2111] border-[#D98A2B]/50 text-[#9A5E14] dark:text-[#F3C86B]'
                      : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C] dark:text-[#98A69C]'
                  }`}
                  title={pickL(lang, 'Shuffle deck', 'Перемешать', '随机排序')}
                  aria-label={pickL(lang, 'Shuffle deck', 'Перемешать', '随机排序')}
                >
                  <Shuffle className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setTypeRecallMode((v) => !v);
                    setTypedRecall('');
                    setRecallChecked('idle');
                  }}
                  className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                    typeRecallMode
                      ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                      : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C] dark:text-[#98A69C]'
                  }`}
                  title={pickL(lang, 'Toggle typing recall check', 'Режим проверки ввода', '拼写自测模式')}
                  aria-label={pickL(lang, 'Toggle typing recall check', 'Режим проверки ввода', '拼写自测模式')}
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>

              <div className="w-full sm:w-auto sm:flex-1 grid grid-cols-2 sm:flex items-center gap-1.5 min-w-0">
                <select
                  value={studyFilter}
                  onChange={(e) => setStudyFilter(e.target.value as StudyFilter)}
                  aria-label={pickL(lang, 'Filter cards', 'Фильтр карточек', '筛选卡片')}
                  className={`h-8 sm:h-9 w-full sm:w-auto min-w-0 truncate px-2 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6] ${
                    allSubdecks.length === 0 ? 'col-span-2' : ''
                  }`}
                >
                  <option value="all">{pickL(lang, 'All · Anki', 'Все · Анки', '全部 · Anki')}</option>
                  <option value="due">{pickL(lang, 'Due <90%', 'Учить <90%', '待巩固')}</option>
                  <option value="learning">{pickL(lang, 'New/Weak', 'Новые', '初学')}</option>
                  <option value="mastered">{pickL(lang, '90–100%', 'Знаю 90%+', '已掌握')}</option>
                </select>

                {allSubdecks.length > 0 && (
                  <select
                    value={selectedDeck}
                    onChange={(e) => setSelectedDeck(e.target.value)}
                    aria-label={pickL(lang, 'Select folder', 'Выбор папки', '选择文件夹')}
                    className="h-8 sm:h-9 w-full sm:max-w-[200px] min-w-0 truncate px-2 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6]"
                  >
                    {renderFolderSelectOptions()}
                  </select>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* One-Tap Auto-Fix Banner for Any Saved Cards Missing Russian Stress or 3rd-Lang Translation */}
      {visibleEnrichCards.length > 0 && (
        <section className="surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 bg-[#FDF4E2]/70 dark:bg-[#241E12] border-[#D98A2B]/40">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#9A5E14] dark:text-[#F3C86B]">
              {enrichingSaved && progressText
                ? progressText
                : pickL(
                    lang,
                    `${visibleEnrichCards.length} saved card(s) missing stress or EN/ZH bridge translation`,
                    `У ${visibleEnrichCards.length} сохранённых карт. нет ударения или перевода на англ./кит.`,
                    `有 ${visibleEnrichCards.length} 张已保存词卡缺少俄语重音或第三语言翻译`
                  )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={enrichingSaved}
              onClick={handleEnrichExistingSaved}
              className="btn-accent text-xs py-2 px-3 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {enrichingSaved ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {enrichingSaved
                  ? pickL(lang, 'Updating...', 'Обновляем...', '更新中...')
                  : pickL(
                      lang,
                      `Fix ${visibleEnrichCards.length} Cards`,
                      `Добавить ударения и EN/ZH (${visibleEnrichCards.length})`,
                      `一键补全 (${visibleEnrichCards.length})`
                    )}
              </span>
            </button>
            <button
              type="button"
              disabled={enrichingSaved}
              onClick={() => {
                playTapSound();
                dismissEnrichCards(visibleEnrichCards.map((c) => c.id));
              }}
              aria-label={pickL(lang, 'Hide notice', 'Скрыть', '隐藏提示')}
              title={pickL(lang, 'Hide notice', 'Скрыть', '隐藏提示')}
              className="p-2 rounded-xl text-[#9A5E14] dark:text-[#F3C86B] hover:bg-[#D98A2B]/15 transition-colors disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Incoming Shared Deck Banner (from ?s=CODE, ?deck= link, or file upload) */}
      {incomingSharedDeck && (
        <section className="surface-card p-5 border-2 border-[#2D6A4F]/50 bg-[#F4FAF6] dark:bg-[#12221B] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                  {isPortableDeckBundle(incomingSharedDeck)
                    ? pickL(
                        lang,
                        `Shared Folder (${incomingSharedDeck.decks.length} subfolders)`,
                        `Поделились папкой (${incomingSharedDeck.decks.length} подпапок)`,
                        `收到分享文件夹（含 ${incomingSharedDeck.decks.length} 个子目录）`
                      )
                    : pickL(lang, 'Shared Flashcard Deck', 'Поделились набором карточек', '收到分享的单词词组')}
                </p>
                <h2 className="font-serif text-lg font-bold">
                  {incomingSharedDeck.name} ·{' '}
                  <span className="tabular-nums font-sans text-sm font-semibold text-[#6B766C] dark:text-[#98A69C]">
                    {pickL(
                      lang,
                      `${countPortableCards(incomingSharedDeck)} cards`,
                      `${countPortableCards(incomingSharedDeck)} карт.`,
                      `${countPortableCards(incomingSharedDeck)} 张`
                    )}
                  </span>
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIncomingSharedDeck(null)}
              className="p-1.5 rounded-xl text-[#6B766C] hover:bg-[#E9F5EE] dark:hover:bg-[#1C3026] cursor-pointer"
              aria-label="Close shared deck preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isPortableDeckBundle(incomingSharedDeck) && (
            <div className="flex flex-wrap gap-1.5">
              {incomingSharedDeck.decks.map((d, i) => (
                <span
                  key={`${d.name}-${i}`}
                  className="px-2.5 py-1 rounded-lg bg-[#FFFDF8] dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C] text-[11px] font-semibold"
                >
                  {i + 1}. {d.name} ({d.cards.length})
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
            {(isPortableDeckBundle(incomingSharedDeck)
              ? incomingSharedDeck.decks.flatMap((d) => d.cards).slice(0, 8)
              : incomingSharedDeck.cards.slice(0, 8)
            ).map((c, idx) => (
              <div
                key={idx}
                className="px-3 py-2 rounded-xl bg-[#FFFDF8] dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C] text-xs"
              >
                <div className="font-bold truncate">{c.front}</div>
                <div className="text-[#2D6A4F] dark:text-[#66BA93] truncate">{c.back}</div>
                {c.thirdLang && (
                  <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                    {c.thirdLang}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={incomingDeckNameOverride}
              onChange={(e) => setIncomingDeckNameOverride(e.target.value)}
              maxLength={80}
              placeholder={pickL(lang, 'Folder name', 'Название папки', '文件夹名称')}
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] text-sm"
            />
            <button
              type="button"
              disabled={importingSharedDeck}
              onClick={handleConfirmImportSharedDeck}
              className="btn-primary text-xs sm:text-sm py-2.5 px-5 shrink-0 disabled:opacity-60"
            >
              {importingSharedDeck ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>
                {pickL(lang, 'Add to My Folders', 'Добавить себе для изучения', '添加到我的词组学习')}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* ==================== VIEW 0: FOLDERS / SUBFOLDERS & SHARING ==================== */}
      {viewMode === 'decks' && (
        <div className="space-y-3">
          <section className="surface-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              {openFolderGroup ? (
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setOpenFolderName(null);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{pickL(lang, 'All Folders', 'Все папки', '全部文件夹')}</span>
                    </button>
                    <ChevronRight className="w-3.5 h-3.5 text-[#8D968E] shrink-0" />
                    <span className="font-semibold text-[#556157] dark:text-[#C8D3CB] truncate">
                      {openFolderGroup.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                    {pickL(
                      lang,
                      `${openFolderGroup.subdecks.length} subfolders · ${openFolderGroup.cards.length} words`,
                      `${openFolderGroup.subdecks.length} подпапок · ${openFolderGroup.cards.length} слов`,
                      `${openFolderGroup.subdecks.length} 个子文件夹 · ${openFolderGroup.cards.length} 词`
                    )}
                  </p>
                </div>
              ) : (
                <div>
                  <h2 className="font-serif text-base sm:text-lg font-bold">
                    {pickL(lang, 'Folders', 'Папки', '单词文件夹')}
                  </h2>
                  <p className="hidden sm:block text-xs text-[#6B766C] dark:text-[#98A69C]">
                    {pickL(
                      lang,
                      'Sorted lesson subfolders and 1-link folder sharing.',
                      'Уроки по порядку 1, 2, 3… и обмен целыми папками по короткому коду.',
                      '按课次排列的子文件夹与短链接一键分享。'
                    )}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {openFolderGroup && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setSelectedDeck(openFolderGroup.id);
                      setStudyFilter('all');
                      setViewMode('play');
                    }}
                    className="btn-primary p-2 min-h-[34px] min-w-[34px]"
                    title={pickL(lang, 'Study', 'Учить', '学习')}
                    aria-label={pickL(lang, 'Study', 'Учить', '学习')}
                  >
                    <Layers className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const bundle = buildPortableFolderBundlePayload(
                        openFolderGroup.label,
                        openFolderGroup.subdecks.map((s) => ({name: s.label, cards: s.cards}))
                      );
                      void openShareModalForPayload(
                        openFolderGroup.id,
                        openFolderGroup.label,
                        bundle,
                        openFolderGroup.cards
                      );
                    }}
                    className="btn-secondary p-2 min-h-[34px] min-w-[34px]"
                    title={pickL(lang, 'Share Folder', 'Поделиться папкой', '分享文件夹')}
                    aria-label={pickL(lang, 'Share Folder', 'Поделиться папкой', '分享文件夹')}
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  if (openFolderGroup?.parentName) {
                    setParentFolderInput(openFolderGroup.parentName);
                  }
                  setViewMode('import');
                }}
                className="btn-secondary p-2 min-h-[34px] min-w-[34px]"
                title={pickL(lang, 'Add', 'Добавить', '添加')}
                aria-label={pickL(lang, 'Add', 'Добавить', '添加')}
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setFriendDeckModalOpen((v) => !v);
                }}
                className="btn-secondary p-2 min-h-[34px] min-w-[34px]"
                title={pickL(lang, 'Import', 'Импорт', '导入')}
                aria-label={pickL(lang, 'Import', 'Импорт', '导入')}
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>
          </section>

          {friendDeckModalOpen && (
            <section className="surface-card p-4 sm:p-5 space-y-3 border border-[#2D6A4F]/40">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif font-bold text-base">
                  {pickL(
                    lang,
                    'Import Shared Folder (short link, code SLOVO-..., or .json)',
                    'Загрузка папки друга (короткая ссылка, код SLOVO-… или файл .json)',
                    '导入好友分享的文件夹（短链接、SLOVO-代码 或 .json 文件）'
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => setFriendDeckModalOpen(false)}
                  className="p-1.5 rounded-lg text-[#6B766C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleUploadDeckFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-secondary text-xs py-2 px-3.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{pickL(lang, 'Choose .json file', 'Выбрать файл .json', '选择 .json 文件')}</span>
                </button>
                <span className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                  {pickL(
                    lang,
                    'or paste short link (?s=...), SLOVO-XXXXXX code, or JSON:',
                    'или вставьте короткую ссылку, код SLOVO-XXXXXX или JSON ниже:',
                    '或在下方粘贴短链接、SLOVO-XXXXXX 代码或 JSON：'
                  )}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <textarea
                  value={friendDeckRaw}
                  onChange={(e) => setFriendDeckRaw(e.target.value)}
                  rows={2}
                  placeholder="https://.../?s=K7M3P9   |   SLOVO-K7M3P9   |   JSON"
                  className="flex-1 p-3 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={!friendDeckRaw.trim() || loadingFriendCode}
                  onClick={() => void handlePreviewFriendInput()}
                  className="btn-primary text-xs py-2.5 px-4 shrink-0 disabled:opacity-45"
                >
                  {loadingFriendCode && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{pickL(lang, 'Open', 'Открыть', '解析预览')}</span>
                </button>
              </div>
            </section>
          )}

          {topFolders.length === 0 ? (
            <section className="surface-card p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center mx-auto">
                <BookMarked className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-xl font-bold">
                {pickL(lang, 'No folders yet', 'У вас пока нет ни одной папки', '还没有词组')}
              </h2>
              <p className="text-sm text-[#6B766C] dark:text-[#98A69C] max-w-md mx-auto">
                {pickL(
                  lang,
                  'Paste one or many lessons at once, or import a .json deck from a friend.',
                  'Вставьте один или сразу несколько уроков одним сообщением, либо загрузите файл друга.',
                  '一次粘贴多个课程，或导入好友分享的词组即可开始学习。'
                )}
              </p>
              <button
                type="button"
                onClick={() => setViewMode('import')}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>{pickL(lang, 'Add First Lesson', 'Создать первые карточки', '添加第一批单词')}</span>
              </button>
            </section>
          ) : openFolderGroup ? (
            /* ---- DRILLED-IN VIEW: SORTED SUBFOLDERS INSIDE PARENT FOLDER (1, 2, 3...) ---- */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {openFolderGroup.subdecks.map((sub: SubdeckGroup, idx: number) => {
                void memoryVersion;
                const mem = getFolderMemorySummary(sub.cards);
                const pct = mem.avgPct;
                const tier = getMemoryTier(pct, lang);
                const isRenaming = renamingDeckKey === sub.key;
                const isConfirmDelete = confirmDeleteDeckKey === sub.key;

                return (
                  <article
                    key={sub.key}
                    className="surface-card p-4 flex flex-col justify-between gap-3 hover:border-[#2D6A4F]/50 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={renameDeckValue}
                              onChange={(e) => setRenameDeckValue(e.target.value)}
                              maxLength={68}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameFolderOrDeck(sub.key, renameDeckValue);
                                if (e.key === 'Escape') setRenamingDeckKey(null);
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#2D6A4F] bg-[#FCF9F2] dark:bg-[#141A17] text-sm font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameFolderOrDeck(sub.key, renameDeckValue)}
                              className="p-2 rounded-lg bg-[#2D6A4F] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                                {idx + 1}
                              </span>
                              <h3 className="font-serif text-base font-bold truncate">{sub.label}</h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingDeckKey(sub.key);
                                  setRenameDeckValue(sub.label);
                                }}
                                className="p-1 rounded-lg text-[#7D877E] hover:text-[#2D6A4F] cursor-pointer shrink-0"
                                title={pickL(lang, 'Rename subfolder', 'Переименовать', '重命名')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums mt-0.5">
                              {pickL(
                                lang,
                                `${sub.cards.length} words · memory ${pct}% · ${mem.dueCount} due`,
                                `${sub.cards.length} слов · память ${pct}% · к повтору ${mem.dueCount}`,
                                `${sub.cards.length} 词 · 记忆 ${pct}% · 待复习 ${mem.dueCount}`
                              )}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{width: `${pct}%`, backgroundColor: tier.barColor}}
                        />
                      </div>

                      <div className="space-y-0.5 text-xs text-[#556157] dark:text-[#A4B2A8]">
                        {sub.cards.slice(0, 3).map((c) => (
                          <div key={c.id} className="truncate">
                            <span className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                              {c.front}
                            </span>{' '}
                            <span className="text-[#8D968E]">—</span>{' '}
                            <span className="text-[#2D6A4F] dark:text-[#66BA93]">{c.back}</span>
                            {c.thirdLang && <span className="text-[#7D877E]"> · {c.thirdLang}</span>}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#EFE7D4] dark:border-[#25312A] flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setSelectedDeck(sub.key);
                          setStudyFilter('all');
                          setViewMode('play');
                        }}
                        className="btn-primary p-2 min-h-[34px] min-w-[36px]"
                        title={pickL(lang, 'Study', 'Учить', '学习')}
                        aria-label={pickL(lang, 'Study', 'Учить', '学习')}
                      >
                        <Layers className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const payload = buildPortableDeckPayload(sub.label, sub.cards);
                            void openShareModalForPayload(sub.key, sub.label, payload, sub.cards);
                          }}
                          className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
                          title={pickL(lang, 'Share lesson', 'Поделиться', '分享')}
                          aria-label={pickL(lang, 'Share lesson', 'Поделиться', '分享')}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            triggerDeckJsonDownload(sub.label, sub.cards);
                            notify(
                              pickL(
                                lang,
                                `Downloaded ${sub.label}.json`,
                                `Файл «${sub.label}» скачан`,
                                `已下载“${sub.label}”.json`
                              ),
                              'success'
                            );
                          }}
                          className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
                          title={pickL(lang, 'Download .json', 'Скачать .json', '下载 .json')}
                          aria-label={pickL(lang, 'Download .json', 'Скачать .json', '下载 .json')}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {!isConfirmDelete ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDeckKey(sub.key)}
                            className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#8D968E] hover:text-rose-600 cursor-pointer"
                            title={pickL(lang, 'Delete subfolder', 'Удалить подпапку', '删除子文件夹')}
                            aria-label={pickL(lang, 'Delete subfolder', 'Удалить подпапку', '删除子文件夹')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              clearCustomFlashcards(sub.key);
                              setConfirmDeleteDeckKey(null);
                              if (selectedDeck === sub.key) setSelectedDeck('ALL');
                              notify(
                                pickL(lang, 'Subfolder deleted', 'Подпапка удалена', '已删除子文件夹'),
                                'info'
                              );
                            }}
                            className="p-2 rounded-xl bg-rose-600 text-white cursor-pointer"
                            title={pickL(lang, 'Confirm delete', 'Подтвердить удаление', '确认删除')}
                            aria-label={pickL(lang, 'Confirm delete', 'Подтвердить удаление', '确认删除')}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            /* ---- ROOT LEVEL: PARENT FOLDERS (WITH NESTED SUBFOLDERS) + STANDALONE DECKS ---- */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {topFolders.map((folder: TopFolderGroup) => {
                void memoryVersion;
                const mem = getFolderMemorySummary(folder.cards);
                const pct = mem.avgPct;
                const tier = getMemoryTier(pct, lang);
                const singleDeckKey = folder.subdecks[0]?.key ?? folder.id;
                const isRenaming = renamingDeckKey === folder.id;
                const isMoving = movingDeckKey === singleDeckKey;
                const isConfirmDelete = confirmDeleteDeckKey === folder.id;

                return (
                  <article
                    key={folder.id}
                    className="surface-card p-4 flex flex-col justify-between gap-3.5 hover:border-[#2D6A4F]/50 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={renameDeckValue}
                              onChange={(e) => setRenameDeckValue(e.target.value)}
                              maxLength={68}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  handleRenameFolderOrDeck(
                                    folder.isParentFolder ? folder.id : singleDeckKey,
                                    renameDeckValue,
                                    folder.isParentFolder
                                  );
                                }
                                if (e.key === 'Escape') setRenamingDeckKey(null);
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#2D6A4F] bg-[#FCF9F2] dark:bg-[#141A17] text-sm font-bold"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleRenameFolderOrDeck(
                                  folder.isParentFolder ? folder.id : singleDeckKey,
                                  renameDeckValue,
                                  folder.isParentFolder
                                )
                              }
                              className="p-2 rounded-lg bg-[#2D6A4F] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {folder.isParentFolder ? (
                                <Folder className="w-4 h-4 text-[#D98A2B] shrink-0" />
                              ) : (
                                <BookMarked className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
                              )}
                              <h3
                                onClick={() => {
                                  if (folder.isParentFolder && folder.parentName) {
                                    playTapSound();
                                    setOpenFolderName(folder.parentName);
                                  }
                                }}
                                className={`font-serif text-base font-bold truncate ${
                                  folder.isParentFolder ? 'cursor-pointer hover:text-[#2D6A4F] dark:hover:text-[#66BA93]' : ''
                                }`}
                              >
                                {folder.label}
                              </h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingDeckKey(folder.id);
                                  setRenameDeckValue(
                                    folder.id === DEFAULT_DECK_KEY ? '' : folder.label
                                  );
                                }}
                                className="p-1 rounded-lg text-[#7D877E] hover:text-[#2D6A4F] cursor-pointer shrink-0"
                                title={pickL(lang, 'Rename', 'Переименовать', '重命名')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums mt-0.5">
                              {folder.isParentFolder
                                ? pickL(
                                    lang,
                                    `${folder.subdecks.length} subfolders · ${folder.cards.length} words · memory ${pct}%`,
                                    `${folder.subdecks.length} подпапок · ${folder.cards.length} слов · память ${pct}%`,
                                    `${folder.subdecks.length} 个子文件夹 · ${folder.cards.length} 词 · 记忆 ${pct}%`
                                  )
                                : pickL(
                                    lang,
                                    `${folder.cards.length} words · memory ${pct}% · ${mem.dueCount} due`,
                                    `${folder.cards.length} слов · память ${pct}% · к повтору ${mem.dueCount}`,
                                    `${folder.cards.length} 词 · 记忆 ${pct}% · 待复习 ${mem.dueCount}`
                                  )}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{width: `${pct}%`, backgroundColor: tier.barColor}}
                        />
                      </div>

                      {folder.isParentFolder ? (
                        <div className="flex flex-wrap gap-1.5">
                          {folder.subdecks.slice(0, 6).map((sub, sIdx) => (
                            <button
                              key={sub.key}
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setSelectedDeck(sub.key);
                                setStudyFilter('all');
                                setViewMode('play');
                              }}
                              className="px-2 py-1 rounded-lg bg-[#FCF9F2] dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C] hover:border-[#2D6A4F] text-[11px] font-medium text-[#222B24] dark:text-[#EAE3D5] transition cursor-pointer truncate max-w-[160px]"
                              title={`${sub.label} (${sub.cards.length})`}
                            >
                              {sIdx + 1}. {sub.label} ({sub.cards.length})
                            </button>
                          ))}
                          {folder.subdecks.length > 6 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (folder.parentName) {
                                  playTapSound();
                                  setOpenFolderName(folder.parentName);
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] text-[11px] font-bold cursor-pointer"
                            >
                              +{folder.subdecks.length - 6}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-0.5 text-xs text-[#556157] dark:text-[#A4B2A8]">
                          {folder.cards.slice(0, 3).map((c) => (
                            <div key={c.id} className="truncate">
                              <span className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                                {c.front}
                              </span>{' '}
                              <span className="text-[#8D968E]">—</span>{' '}
                              <span className="text-[#2D6A4F] dark:text-[#66BA93]">{c.back}</span>
                              {c.thirdLang && <span className="text-[#7D877E]"> · {c.thirdLang}</span>}
                            </div>
                          ))}
                        </div>
                      )}

                      {!folder.isParentFolder && isMoving && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            list="slovo-parent-folder-list"
                            value={moveTargetParent}
                            onChange={(e) => setMoveTargetParent(e.target.value)}
                            placeholder={pickL(lang, 'Parent folder name...', 'В какую папку перенести...', '移入文件夹...')}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#2D6A4F] bg-[#FCF9F2] dark:bg-[#141A17] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleMoveSubdeckToFolder(singleDeckKey, moveTargetParent)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#2D6A4F] text-white text-xs font-bold cursor-pointer"
                          >
                            {pickL(lang, 'Move', 'ОК', '确定')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setMovingDeckKey(null)}
                            className="p-1.5 rounded-lg text-[#6B766C] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#EFE7D4] dark:border-[#25312A] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 shrink-0">
                        {folder.isParentFolder && folder.parentName ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setOpenFolderName(folder.parentName);
                              }}
                              className="btn-primary p-2 min-h-[34px] min-w-[36px]"
                              title={pickL(lang, `Open (${folder.subdecks.length})`, `Открыть (${folder.subdecks.length})`, `打开 (${folder.subdecks.length})`)}
                              aria-label={pickL(lang, `Open (${folder.subdecks.length})`, `Открыть (${folder.subdecks.length})`, `打开 (${folder.subdecks.length})`)}
                            >
                              <FolderOpen className="w-4 h-4 shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setSelectedDeck(folder.id);
                                setStudyFilter('all');
                                setViewMode('play');
                              }}
                              className="btn-secondary p-2 min-h-[34px] min-w-[36px]"
                              title={pickL(lang, 'Study all lessons', 'Учить всю папку', '学习全文件夹')}
                              aria-label={pickL(lang, 'Study all lessons', 'Учить всю папку', '学习全文件夹')}
                            >
                              <Layers className="w-4 h-4 shrink-0" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              setSelectedDeck(singleDeckKey);
                              setStudyFilter('all');
                              setViewMode('play');
                            }}
                            className="btn-primary p-2 min-h-[34px] min-w-[36px]"
                            title={pickL(lang, 'Study', 'Учить', '开始学习')}
                            aria-label={pickL(lang, 'Study', 'Учить', '开始学习')}
                          >
                            <Layers className="w-4 h-4 shrink-0" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-auto">
                        {!folder.isParentFolder && (
                          <button
                            type="button"
                            onClick={() => {
                              setMovingDeckKey(isMoving ? null : singleDeckKey);
                              setMoveTargetParent(parentFolderNames[0] ?? '');
                            }}
                            className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
                            title={pickL(lang, 'Move to parent folder', 'Положить в папку', '移入文件夹')}
                            aria-label={pickL(lang, 'Move to parent folder', 'Положить в папку', '移入文件夹')}
                          >
                            <FolderInput className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            const payload: AnyPortableSharePayload = folder.isParentFolder
                              ? buildPortableFolderBundlePayload(
                                  folder.label,
                                  folder.subdecks.map((s) => ({name: s.label, cards: s.cards}))
                                )
                              : buildPortableDeckPayload(folder.label, folder.cards);
                            void openShareModalForPayload(folder.id, folder.label, payload, folder.cards);
                          }}
                          className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
                          title={pickL(lang, 'Share folder', 'Поделиться папкой', '分享文件夹')}
                          aria-label={pickL(lang, 'Share folder', 'Поделиться папкой', '分享文件夹')}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            if (folder.isParentFolder) {
                              triggerBundleJsonDownload(
                                folder.label,
                                folder.subdecks.map((s) => ({name: s.label, cards: s.cards}))
                              );
                            } else {
                              triggerDeckJsonDownload(folder.label, folder.cards);
                            }
                            notify(
                              pickL(
                                lang,
                                `Downloaded ${folder.label}.json`,
                                `Файл «${folder.label}» скачан`,
                                `已下载“${folder.label}”.json`
                              ),
                              'success'
                            );
                          }}
                          className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
                          title={pickL(lang, 'Download .json', 'Скачать .json', '下载 .json')}
                          aria-label={pickL(lang, 'Download .json', 'Скачать .json', '下载 .json')}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {!isConfirmDelete ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDeckKey(folder.id)}
                            className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#8D968E] hover:text-rose-600 cursor-pointer"
                            title={pickL(lang, 'Delete folder', 'Удалить папку', '删除文件夹')}
                            aria-label={pickL(lang, 'Delete folder', 'Удалить папку', '删除文件夹')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              clearCustomFlashcards(
                                folder.isParentFolder
                                  ? folder.id
                                  : singleDeckKey === DEFAULT_DECK_KEY
                                    ? DEFAULT_DECK_KEY
                                    : singleDeckKey
                              );
                              setConfirmDeleteDeckKey(null);
                              if (selectedDeck === folder.id || selectedDeck === singleDeckKey) {
                                setSelectedDeck('ALL');
                              }
                              notify(
                                pickL(lang, 'Folder deleted', 'Папка удалена', '已删除文件夹'),
                                'info'
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            {pickL(lang, 'Delete?', 'Удалить?', '确认?')}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <datalist id="slovo-parent-folder-list">
            {parentFolderNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>
      )}

      {/* ==================== SHARE DECK / FOLDER MODAL (SHORT LINKS!) ==================== */}
      {shareModalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setShareModalTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md surface-card p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                  {isPortableDeckBundle(shareModalTarget.payload)
                    ? pickL(
                        lang,
                        `Share Whole Folder (${shareModalTarget.payload.decks.length} subfolders)`,
                        `Поделиться всей папкой (${shareModalTarget.payload.decks.length} подпапок)`,
                        `分享整个文件夹（${shareModalTarget.payload.decks.length} 个子文件夹）`
                      )
                    : pickL(lang, 'Share Folder', 'Поделиться папкой', '分享单词组')}
                </p>
                <h3 className="font-serif text-lg font-bold truncate">
                  {shareModalTarget.label} ({shareModalTarget.cards.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareModalTarget(null)}
                className="p-1.5 rounded-xl text-[#6B766C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {shareShortLoading ? (
              <div className="p-4 rounded-xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] flex items-center justify-center gap-2 text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {pickL(lang, 'Creating short link...', 'Создаём короткую ссылку...', '正在生成短链接...')}
                </span>
              </div>
            ) : shareShortCode ? (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-[#F4FAF6] dark:bg-[#14231B] border border-[#2D6A4F]/35 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C]">
                      {pickL(lang, 'Short Link', 'Короткая ссылка', '短链接')}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                      {buildShortShareCode(shareShortCode)}
                    </span>
                  </div>
                  <div className="text-xs font-mono truncate text-[#222B24] dark:text-[#F4EFE6]">
                    {buildShortShareUrl(shareShortCode)}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(buildShortShareUrl(shareShortCode));
                      playCorrectSound();
                      notify(
                        pickL(lang, 'Short link copied!', 'Короткая ссылка скопирована!', '已复制短链接！'),
                        'success'
                      );
                    }}
                    className="btn-primary py-2.5 text-xs"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{pickL(lang, 'Copy Link', 'Ссылка', '复制链接')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(buildShortShareCode(shareShortCode));
                      playCorrectSound();
                      notify(
                        pickL(lang, 'Short code copied!', 'Код скопирован!', '已复制短代码！'),
                        'success'
                      );
                    }}
                    className="btn-secondary py-2.5 text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{pickL(lang, 'Copy Code', 'Код SLOVO', '复制代码')}</span>
                  </button>
                </div>
              </div>
            ) : profile.isGuest && isCloudEnabled ? (
              <div className="p-3 rounded-xl bg-[#FDF4E2] dark:bg-[#241E12] border border-[#D98A2B]/40 flex items-center justify-between gap-2">
                <span className="text-xs text-[#9A5E14] dark:text-[#F3C86B]">
                  {pickL(
                    lang,
                    'Sign in to get a 6-char short link & code',
                    'Войдите через Google, чтобы получить короткую ссылку',
                    '登录 Google 即可生成超短分享链接与代码'
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="btn-accent text-xs py-1.5 px-3 shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{pickL(lang, 'Sign in', 'Войти', '登录')}</span>
                </button>
              </div>
            ) : null}

            <div className="space-y-2 pt-1 border-t border-[#EFE7D4] dark:border-[#25312A]">
              <button
                type="button"
                onClick={() => {
                  if (isPortableDeckBundle(shareModalTarget.payload)) {
                    triggerBundleJsonDownload(shareModalTarget.label, shareModalTarget.payload.decks);
                  } else {
                    triggerDeckJsonDownload(shareModalTarget.label, shareModalTarget.cards);
                  }
                  playCorrectSound();
                  notify(
                    pickL(lang, 'Folder .json downloaded', 'Файл .json скачан', '已下载 .json 文件'),
                    'success'
                  );
                }}
                className="btn-secondary w-full py-2.5 text-xs sm:text-sm"
              >
                <Download className="w-4 h-4" />
                <span>{pickL(lang, 'Download .json File', 'Скачать файл (.json)', '下载 .json 文件')}</span>
              </button>

              {!shareShortCode && (
                <button
                  type="button"
                  onClick={async () => {
                    const token = encodeSharePayloadToken(shareModalTarget.payload);
                    await navigator.clipboard?.writeText(token);
                    playCorrectSound();
                    notify(
                      pickL(lang, 'Offline token copied!', 'Офлайн-код скопирован!', '已复制离线代码！'),
                      'success'
                    );
                  }}
                  className="btn-secondary w-full py-2 text-xs"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{pickL(lang, 'Copy Offline Code', 'Скопировать офлайн-код', '复制离线编码')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW 1: SMART MULTI-FOLDER IMPORT ==================== */}
      {viewMode === 'import' && (
        <section className="surface-card p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-2xl">
              <h2 className="font-serif text-lg font-bold">
                {pickL(
                  lang,
                  'Paste one or many lessons into subfolders',
                  'Создайте папку с подпапками за одно сообщение',
                  '一次创建多课并自动放入文件夹子目录'
                )}
              </h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C] leading-relaxed">
                {pickL(
                  lang,
                  'Start sections with "Урок 1", "Lesson 2: Food", or "---" — they become sorted subfolders inside your parent folder. Stress & EN/ZH translations fill in automatically.',
                  'Начните блоки с «Урок 1», «Урок 2 - Семья» или «===» — каждый урок станет подпапкой по порядку внутри общей папки. Ударения (80 000+ слов) и перевод EN/ZH добавятся сами.',
                  '使用“Урок 1 / Lesson 2 / ===”自动拆分为子文件夹，8万+离线重音与英/中文释义自动补全。'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setRawInput(SAMPLE_IMPORT_TEXT);
              }}
              className="btn-secondary text-xs py-2 px-3 shrink-0"
            >
              {pickL(lang, 'Try Multi-Folder Sample', 'Пример с уроками', '填入多课示例')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-[#556157] dark:text-[#A4B2A8] mb-1">
                {pickL(
                  lang,
                  'Parent Folder (holds subfolders)',
                  'Общая папка (для подпапок)',
                  '主文件夹（存放各课子目录）'
                )}
              </label>
              <input
                type="text"
                list="slovo-import-parent-folders"
                value={parentFolderInput}
                onChange={(e) => {
                  setParentFolderInput(e.target.value);
                  if (e.target.value.trim()) setGroupBatchIntoParent(true);
                }}
                maxLength={64}
                placeholder={
                  previewDecks.length > 1 && groupBatchIntoParent
                    ? effectiveBatchParentFolder
                    : pickL(lang, 'Optional parent folder...', 'Например: Китайский курс', '可选主文件夹名...')
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-sm"
              />
              <datalist id="slovo-import-parent-folders">
                {parentFolderNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-[#556157] dark:text-[#A4B2A8] mb-1">
                {pickL(
                  lang,
                  'Subfolder / lesson name (if 1 list)',
                  'Название урока (если 1 список)',
                  '子文件夹名称（单个列表时）'
                )}
              </label>
              <input
                type="text"
                value={deckNameInput}
                onChange={(e) => setDeckNameInput(e.target.value)}
                maxLength={68}
                placeholder={pickL(lang, 'e.g. Lesson 1, Verbs...', 'Например: Урок 1, Глаголы...', '例如：第一课、常用动词...')}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-sm"
              />
            </div>

            <div className="sm:col-span-4">
              <button
                type="button"
                disabled={totalPreviewCards === 0 || enrichingImport}
                onClick={handleSaveImported}
                className="btn-primary w-full min-h-[42px] py-2.5 text-xs sm:text-sm disabled:opacity-45"
              >
                {enrichingImport ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {enrichingImport
                    ? pickL(lang, 'Processing...', 'Создаём...', '正在生成...')
                    : previewDecks.length > 1
                      ? pickL(
                          lang,
                          `Create ${previewDecks.length} Subfolders (${totalPreviewCards})`,
                          `Создать ${previewDecks.length} подпапок (${totalPreviewCards})`,
                          `创建 ${previewDecks.length} 个子文件夹 (${totalPreviewCards})`
                        )
                      : pickL(
                          lang,
                          `Create (${totalPreviewCards})`,
                          `Создать (${totalPreviewCards})`,
                          `生成 (${totalPreviewCards})`
                        )}
                </span>
              </button>
            </div>
          </div>

          {previewDecks.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F4FAF6] dark:bg-[#14231B] border border-[#2D6A4F]/30 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                <input
                  type="checkbox"
                  checked={groupBatchIntoParent || Boolean(parentFolderInput.trim())}
                  onChange={(e) => {
                    setGroupBatchIntoParent(e.target.checked);
                    if (!e.target.checked) setParentFolderInput('');
                  }}
                  className="accent-[#2D6A4F] w-4 h-4"
                />
                <FolderPlus className="w-3.5 h-3.5" />
                <span>
                  {groupBatchIntoParent || parentFolderInput.trim()
                    ? pickL(
                        lang,
                        `Place all ${previewDecks.length} lessons into folder: "${effectiveBatchParentFolder}"`,
                        `Положить все ${previewDecks.length} уроков в подпапки внутри: «${effectiveBatchParentFolder}»`,
                        `将全部 ${previewDecks.length} 课存入主文件夹：“${effectiveBatchParentFolder}”`
                      )
                    : pickL(
                        lang,
                        'Save as separate top-level folders',
                        'Сохранить как отдельные корневые папки',
                        '保存为独立顶层文件夹'
                      )}
                </span>
              </label>
            </div>
          )}

          {enrichingImport && enrichProgress && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] tabular-nums">
                <span>{progressText}</span>
              </div>
              <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                <div
                  className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] rounded-full transition-all duration-200"
                  style={{
                    width: `${
                      enrichProgress.total
                        ? Math.min(100, Math.round((enrichProgress.done / enrichProgress.total) * 100))
                        : 10
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          <textarea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            rows={7}
            placeholder={pickL(
              lang,
              'Paste 10-20 lessons at once:\nУрок 1\nГотовить 做饭\nУчиться (lone Russian -> auto ZH + EN)\n\nУрок 2\nКвартира 公寓\n...',
              'Вставьте 1 или сразу 10–20 уроков в любом формате:\nУрок 1: Еда\nГотовить 做饭\nПомидор (одиночное русское слово -> авто ZH + EN)\n\nУрок 2: Дом\nКвартира — 公寓',
              '可一次粘贴多课单词：\nУрок 1\nГотовить 做饭\nУчиться\n\nУрок 2\nКвартира — 公寓'
            )}
            className="w-full p-3.5 rounded-2xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-sm leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
          />

          {/* Live Multi-Folder Parsed Preview */}
          {totalPreviewCards > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#EFE7D4] dark:border-[#25312A]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] tabular-nums">
                  {pickL(
                    lang,
                    `${previewDecks.length} folder(s) · ${totalPreviewCards} words ready`,
                    `Распознано: ${previewDecks.length} папок · ${totalPreviewCards} слов`,
                    `已识别：${previewDecks.length} 个文件夹 · ${totalPreviewCards} 词`
                  )}
                  {unparsedCount > 0 && (
                    <span className="ml-2 font-normal text-[#9A5E14] dark:text-[#E7AD56]">
                      (
                      {pickL(
                        lang,
                        `${unparsedCount} skipped`,
                        `пропущено строк: ${unparsedCount}`,
                        `已跳过 ${unparsedCount} 行`
                      )}
                      )
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={enrichingImport}
                    onClick={handleEnrichPreviewOnly}
                    className="btn-secondary text-xs py-1.5 px-2.5 disabled:opacity-50"
                  >
                    {enrichingImport ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                    )}
                    <span>
                      {pickL(lang, 'Preview Stress & EN/ZH', 'Ударения и EN/ZH', '预览重音与三语')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSwapActivePreview}
                    className="btn-secondary text-xs py-1.5 px-2.5"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>{pickL(lang, 'Swap ↔', 'Поменять ↔', '对调 ↔')}</span>
                  </button>
                </div>
              </div>

              {/* Multi-Folder Switcher Tabs (clean wrap, zero horizontal scroll) */}
              {previewDecks.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
                  {previewDecks.map((d, idx) => (
                    <button
                      key={`${d.deckName ?? 'def'}-${idx}`}
                      type="button"
                      onClick={() => setActivePreviewDeckIdx(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer tabular-nums ${
                        idx === activePreviewDeckIdx
                          ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]'
                          : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32] text-[#556157] dark:text-[#A4B2A8]'
                      }`}
                    >
                      {(d.deckName || defaultDeckLabel)} ({d.cards.length})
                    </button>
                  ))}
                </div>
              )}

              {activePreviewDeck && (
                <div className="space-y-2">
                  {previewDecks.length > 1 && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#6B766C] dark:text-[#98A69C] shrink-0">
                        {pickL(lang, 'Folder name:', 'Папка:', '文件夹名：')}
                      </span>
                      <input
                        type="text"
                        value={activePreviewDeck.deckName ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPreviewDecks((prev) =>
                            prev.map((dk, i) =>
                              i === activePreviewDeckIdx ? {...dk, deckName: val} : dk
                            )
                          );
                        }}
                        maxLength={80}
                        placeholder={defaultDeckLabel}
                        className="px-2.5 py-1 rounded-lg border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs font-bold max-w-xs"
                      />
                    </div>
                  )}

                  <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                    {activePreviewDeck.cards.slice(0, 120).map((card, idx) => (
                      <div
                        key={`${activePreviewDeckIdx}-${idx}-${card.front}`}
                        className="grid grid-cols-12 gap-1.5 items-center p-1.5 rounded-xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32]"
                      >
                        <input
                          type="text"
                          value={card.front}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPreviewDecks((prev) =>
                              prev.map((dk, dIdx) =>
                                dIdx === activePreviewDeckIdx
                                  ? {
                                      ...dk,
                                      cards: dk.cards.map((item, cIdx) =>
                                        cIdx === idx ? {...item, front: val} : item
                                      ),
                                    }
                                  : dk
                              )
                            );
                          }}
                          className="col-span-4 px-2 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs font-semibold min-w-0"
                        />
                        <input
                          type="text"
                          value={card.back}
                          placeholder={
                            hasRussianText(card.front)
                              ? pickL(lang, 'Auto ZH/EN...', 'Автоперевод...', '自动翻译...')
                              : ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            setPreviewDecks((prev) =>
                              prev.map((dk, dIdx) =>
                                dIdx === activePreviewDeckIdx
                                  ? {
                                      ...dk,
                                      cards: dk.cards.map((item, cIdx) =>
                                        cIdx === idx ? {...item, back: val} : item
                                      ),
                                    }
                                  : dk
                              )
                            );
                          }}
                          className="col-span-4 px-2 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs min-w-0"
                        />
                        <input
                          type="text"
                          value={card.thirdLang ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPreviewDecks((prev) =>
                              prev.map((dk, dIdx) =>
                                dIdx === activePreviewDeckIdx
                                  ? {
                                      ...dk,
                                      cards: dk.cards.map((item, cIdx) =>
                                        cIdx === idx ? {...item, thirdLang: val} : item
                                      ),
                                    }
                                  : dk
                              )
                            );
                          }}
                          placeholder={pickL(lang, 'Auto 3rd', 'Авто 3-й', '自动第3语')}
                          className="col-span-3 px-2 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs text-[#6B766C] dark:text-[#98A69C] min-w-0"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDecks((prev) =>
                              prev.map((dk, dIdx) =>
                                dIdx === activePreviewDeckIdx
                                  ? {...dk, cards: dk.cards.filter((_, cIdx) => cIdx !== idx)}
                                  : dk
                              )
                            )
                          }
                          aria-label="Remove preview row"
                          className="col-span-1 flex items-center justify-center p-1.5 rounded-lg text-[#8D968E] hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {activePreviewDeck.cards.length > 120 && (
                      <p className="text-xs text-center py-2 text-[#6B766C] dark:text-[#98A69C]">
                        {pickL(
                          lang,
                          `Showing first 120 of ${activePreviewDeck.cards.length} cards in this folder (all will be saved).`,
                          `Показаны первые 120 из ${activePreviewDeck.cards.length} слов папки (сохранятся все).`,
                          `仅预览前 120 / ${activePreviewDeck.cards.length} 词（全部会保存）。`
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ==================== VIEW 2: PLAY FLASHCARDS ==================== */}
      {viewMode === 'play' && (
        <>
          {customFlashcards.length === 0 ? (
            <section className="surface-card p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center mx-auto">
                <Layers className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-xl font-bold">
                {pickL(lang, 'Your deck is empty', 'У вас пока нет карточек', '您的词组目前为空')}
              </h2>
              <p className="text-sm text-[#6B766C] dark:text-[#98A69C] max-w-md mx-auto">
                {pickL(
                  lang,
                  'Tap "Add Words" to paste 1 or 20 lessons at once in any format.',
                  'Нажмите «Добавить» и вставьте слова в любом формате — можно сразу несколько уроков.',
                  '点击“批量添加”，以任意格式一次粘贴一课或多课单词即可开始学习。'
                )}
              </p>
              <button
                type="button"
                onClick={() => setViewMode('import')}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>{pickL(lang, 'Add Your Words', 'Добавить свои слова', '添加我的单词')}</span>
              </button>
            </section>
          ) : deckFilteredCards.length === 0 ? (
            <section className="surface-card p-8 text-center space-y-3">
              <h2 className="font-serif text-lg font-bold">
                {pickL(lang, 'No cards match this filter', 'В этом фильтре нет карточек', '当前筛选条件下没有卡片')}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setStudyFilter('all');
                  setSelectedDeck('ALL');
                }}
                className="btn-secondary text-xs"
              >
                {pickL(lang, 'Show All Cards', 'Показать все карточки', '显示全部卡片')}
              </button>
            </section>
          ) : sessionDone || !currentCard ? (
            <section className="surface-card p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center mx-auto">
                <Check className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-2xl font-bold">
                {pickL(lang, 'Session Complete!', 'Раунд завершён!', '本轮复习完成！')}
              </h2>
              <p className="text-sm text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                {pickL(
                  lang,
                  `Known: ${sessionKnown} · Repeated: ${sessionRepeat}`,
                  `Уверенно: ${sessionKnown} · На повтор: ${sessionRepeat}`,
                  `已掌握：${sessionKnown} · 需重温：${sessionRepeat}`
                )}
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => rebuildQueue(deckFilteredCards, shuffled)}
                  className="btn-primary text-xs py-2.5 px-4 min-h-[44px]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{pickL(lang, 'Study Again', 'Пройти ещё раз', '再学一轮')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirection((d) => (d === 'forward' ? 'reverse' : 'forward'));
                    rebuildQueue(deckFilteredCards, shuffled);
                  }}
                  className="btn-secondary text-xs py-2.5 px-4 min-h-[44px]"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>
                    {direction === 'forward'
                      ? pickL(lang, 'Switch to Reverse', 'Включить обратный режим', '切换为反向模式')
                      : pickL(lang, 'Switch to Forward', 'Включить прямой режим', '切换为正向模式')}
                  </span>
                </button>
              </div>
            </section>
          ) : (
            <div className="max-w-2xl mx-auto space-y-2.5 sm:space-y-3">
              {/* Progress Line + Live Word Memory Pill */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums gap-2">
                  <div className="flex items-center gap-2 shrink-0">
                    <span>
                      {cardIndex + 1} / {sessionIds.length}
                    </span>
                    {lastGradeBadge && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md font-bold text-[10px] ${
                          lastGradeBadge.delta >= 0
                            ? 'bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]'
                            : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {lastGradeBadge.delta >= 0 ? `+${lastGradeBadge.delta}%` : `${lastGradeBadge.delta}%`}
                      </span>
                    )}
                  </div>
                  <span className="truncate">
                    {selectedDeck !== 'ALL'
                      ? selectedDeckLabel
                      : currentCard.deckName || (direction === 'forward'
                          ? pickL(lang, 'Forward', 'Прямой', '正向')
                          : pickL(lang, 'Reverse', 'Обратный', '反向'))}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                  <div
                    className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] rounded-full transition-all duration-300"
                    style={{width: `${Math.round(((cardIndex + 1) / Math.max(1, sessionIds.length)) * 100)}%`}}
                  />
                </div>
              </div>

              {/* Fixed-Geometry Interactive Flashcard Canvas (Compact & Jump-Free on Mobile) */}
              {(() => {
                const memPct = currentCardMemory?.memoryPct ?? 0;
                const tier = getMemoryTier(memPct, lang);
                return (
                  <div
                    onClick={() => {
                      if (!typeRecallMode || flipped) handleFlip();
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (!typeRecallMode || flipped)) handleFlip();
                    }}
                    className="surface-card p-4 sm:p-6 min-h-[280px] sm:min-h-[330px] flex flex-col justify-between gap-3 cursor-pointer hover:border-[#2D6A4F]/60 transition-colors select-none"
                  >
                    {/* Fixed Card Header Row with Anki Memory Meter (0-100%) */}
                    <div className="h-8 shrink-0 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#6B766C] dark:text-[#98A69C]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] sm:text-[11px] font-bold tabular-nums shrink-0 ${tier.badgeClass}`}
                        >
                          <span>{memPct}%</span>
                          <span className="hidden sm:inline font-semibold">· {tier.label}</span>
                        </span>
                        <div className="w-10 sm:w-14 h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden shrink-0">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{width: `${memPct}%`, backgroundColor: tier.barColor}}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() =>
                            void speakRussian(currentRussianText || promptText, {
                              rate: settings.ttsRate,
                              voiceName: settings.ttsVoiceName,
                            })
                          }
                          className="btn-secondary p-1.5 min-h-[32px] min-w-[32px]"
                          title={pickL(lang, 'Listen (R)', 'Озвучить (R)', '朗读 (R)')}
                          aria-label={pickL(lang, 'Speak', 'Озвучить', '朗读')}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Spacious Center Stage: Zero Overlap & Zero Inner Wheel Scroll */}
                    <div className="flex-1 flex flex-col justify-between gap-3">
                      <div className="flex-1 flex items-center justify-center px-2 py-4 sm:py-6">
                        <div
                          className={`font-serif font-bold leading-snug text-center text-[#222B24] dark:text-[#F4EFE6] break-words w-full ${
                            promptText.length > 34
                              ? 'text-lg sm:text-2xl'
                              : promptText.length > 18
                                ? 'text-xl sm:text-3xl'
                                : 'text-2xl sm:text-4xl'
                          }`}
                        >
                          {promptText}
                        </div>
                      </div>

                      {/* Pre-Reserved Answer Compartment */}
                      <div className="min-h-[104px] sm:min-h-[126px] shrink-0 pt-3 pb-1 border-t border-[#E7DEC9] dark:border-[#27332C] flex flex-col items-center justify-center px-2">
                        {flipped ? (
                          <div className="w-full text-center space-y-1.5 transition-opacity duration-150 opacity-100">
                            <div
                              className={`font-serif font-bold text-[#2D6A4F] dark:text-[#66BA93] break-words leading-snug ${
                                answerText.length > 34
                                  ? 'text-base sm:text-xl'
                                  : answerText.length > 18
                                    ? 'text-lg sm:text-2xl'
                                    : 'text-xl sm:text-3xl'
                              }`}
                            >
                              {answerText}
                            </div>

                            {currentCard.thirdLang && (
                              <div className="text-xs sm:text-sm text-[#4F5B52] dark:text-[#C8D3CB] line-clamp-2">
                                <span className="text-[11px] font-semibold text-[#9A5E14] dark:text-[#F3C86B]">
                                  {getThirdLangLabel(currentCard.thirdLang, lang)}:
                                </span>{' '}
                                <span className="font-medium">{currentCard.thirdLang}</span>
                              </div>
                            )}

                            {currentCard.note && (
                              <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] line-clamp-1">
                                {currentCard.note}
                              </div>
                            )}
                          </div>
                        ) : typeRecallMode ? (
                          <div
                            className="w-full max-w-sm flex items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={typedRecall}
                              onChange={(e) => {
                                setTypedRecall(e.target.value);
                                setRecallChecked('idle');
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const cleanIn = typedRecall.trim().toLowerCase();
                                  const cleanTarget = answerText.trim().toLowerCase();
                                  const ok =
                                    Boolean(cleanIn) &&
                                    (cleanTarget.includes(cleanIn) || cleanIn === cleanTarget);
                                  setRecallChecked(ok ? 'ok' : 'close');
                                  setFlipped(true);
                                }
                              }}
                              placeholder={pickL(
                                lang,
                                'Type translation or tap Show...',
                                'Введите перевод или нажмите «Показать»...',
                                '输入释义或点击显示...'
                              )}
                              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-xs sm:text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const cleanIn = typedRecall.trim().toLowerCase();
                                const cleanTarget = answerText.trim().toLowerCase();
                                const ok =
                                  Boolean(cleanIn) &&
                                  (cleanTarget.includes(cleanIn) || cleanIn === cleanTarget);
                                setRecallChecked(ok ? 'ok' : 'close');
                                setFlipped(true);
                              }}
                              className="btn-secondary text-xs py-2 px-3 shrink-0"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5 text-[#8D968E] dark:text-[#7D8B81]">
                            <Eye className="w-3.5 h-3.5 opacity-60" />
                            <span className="text-xs">
                              {pickL(lang, 'Tap card to reveal translation', 'Нажмите на карточку для перевода', '点击卡片翻看释义')}
                            </span>
                          </div>
                        )}
                        {flipped && recallChecked !== 'idle' && (
                          <div
                            className={`mt-1 text-[10px] font-bold ${
                              recallChecked === 'ok'
                                ? 'text-[#2D6A4F] dark:text-[#66BA93]'
                                : 'text-[#9A5E14] dark:text-[#E7AD56]'
                            }`}
                          >
                            {recallChecked === 'ok'
                              ? pickL(lang, 'Input matched!', 'Точный ввод!', '拼写正确！')
                              : pickL(lang, `Your input: ${typedRecall}`, `Ваш ответ: ${typedRecall}`, `你的输入：${typedRecall}`)}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quiet Single-Line Card Footer */}
                    <div className="h-4 shrink-0 flex items-center justify-between text-[10px] sm:text-[11px] text-[#7D877E] dark:text-[#8E9C92] tabular-nums">
                      <span>
                        {pickL(
                          lang,
                          `Reviews: ${currentCard.reviewCount} · Streak: ${currentCardMemory?.streak ?? 0}`,
                          `Повт.: ${currentCard.reviewCount} · Серия: ${currentCardMemory?.streak ?? 0}`,
                          `复习 ${currentCard.reviewCount} · 连对 ${currentCardMemory?.streak ?? 0}`
                        )}
                      </span>
                      <span className="hidden sm:inline">
                        {pickL(
                          lang,
                          'Space: flip · ← Hard · → Good',
                          'Пробел: ответ · ← Трудно · → Хорошо',
                          '空格翻面 · ← 困难 · → 良好'
                        )}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Anchored 2-Button Anki Review Bar (Трудно ← / Хорошо →) */}
              <div className="h-[54px] sm:h-[58px]">
                {!flipped ? (
                  <button
                    type="button"
                    onClick={handleFlip}
                    className="btn-primary w-full h-full text-sm"
                    aria-label={pickL(lang, 'Show Answer', 'Показать перевод', '显示释义')}
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>{pickL(lang, 'Show Answer', 'Показать перевод', '显示释义')}</span>
                  </button>
                ) : currentAnkiPreviews ? (
                  <div className="grid grid-cols-2 gap-2.5 h-full">
                    <button
                      type="button"
                      onClick={() => handleAnkiGrade('hard')}
                      className="h-full px-3 rounded-xl border border-[#E7C88D] dark:border-[#5E4722] bg-[#FDF6E8] dark:bg-[#292013] text-[#9A5E14] dark:text-[#F3C86B] cursor-pointer hover:opacity-90 transition flex items-center justify-center gap-2 leading-tight"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                      <div className="flex flex-col items-start">
                        <span className="text-xs sm:text-sm font-bold">
                          {pickL(lang, 'Hard', 'Трудно', '困难')}
                        </span>
                        <span className="text-[10px] opacity-80 tabular-nums">
                          {currentAnkiPreviews.hard.intervalLabel}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAnkiGrade('good')}
                      className="h-full px-3 rounded-xl bg-[#2D6A4F] dark:bg-[#388663] text-white cursor-pointer hover:opacity-90 transition flex items-center justify-center gap-2 leading-tight shadow-xs"
                    >
                      <div className="flex flex-col items-end">
                        <span className="text-xs sm:text-sm font-bold">
                          {pickL(lang, 'Good', 'Хорошо', '良好')}
                        </span>
                        <span className="text-[10px] opacity-85 tabular-nums">
                          {currentAnkiPreviews.good.intervalLabel}
                        </span>
                      </div>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== VIEW 3: MANAGE WORD LIST ==================== */}
      {viewMode === 'manage' && (
        <section className="surface-card p-3 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#6B766C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setManageLimit(100);
                }}
                placeholder={pickL(lang, 'Search words...', 'Поиск слов...', '搜索单词...')}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              {allSubdecks.length > 0 && (
                <select
                  value={selectedDeck}
                  onChange={(e) => {
                    setSelectedDeck(e.target.value);
                    setManageLimit(100);
                  }}
                  aria-label={pickL(lang, 'Filter folder', 'Папка', '筛选文件夹')}
                  className="px-2.5 py-2 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] min-w-0 flex-1 sm:max-w-[205px]"
                >
                  {renderFolderSelectOptions()}
                </select>
              )}

              {customFlashcards.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    clearCustomFlashcards(
                      selectedDeck === 'ALL'
                        ? undefined
                        : selectedDeck === DEFAULT_DECK_KEY
                          ? DEFAULT_DECK_KEY
                          : selectedDeck
                    );
                    notify(pickL(lang, 'Cards cleared', 'Карточки удалены', '卡片已清除'), 'info');
                  }}
                  title={
                    selectedDeck === 'ALL'
                      ? pickL(lang, 'Clear All', 'Очистить всё', '清空全部')
                      : pickL(lang, `Delete "${selectedDeckLabel}"`, `Удалить «${selectedDeckLabel}»`, `删除“${selectedDeckLabel}”`)
                  }
                  aria-label={
                    selectedDeck === 'ALL'
                      ? pickL(lang, 'Clear All', 'Очистить всё', '清空全部')
                      : pickL(lang, `Delete "${selectedDeckLabel}"`, `Удалить «${selectedDeckLabel}»`, `删除“${selectedDeckLabel}”`)
                  }
                  className="btn-secondary p-2 text-rose-700 dark:text-rose-300 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {filteredManageCards.length === 0 ? (
            <p className="text-sm text-center py-6 text-[#6B766C] dark:text-[#98A69C]">
              {pickL(lang, 'No saved cards yet.', 'Нет сохранённых карточек.', '暂无已保存的卡片。')}
            </p>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {visibleManageCards.map((card) => {
                const isEditing = editingId === card.id;
                if (isEditing) {
                  return (
                    <div
                      key={card.id}
                      className="p-3 rounded-xl border border-[#2D6A4F] bg-[#FCF9F2] dark:bg-[#141A17] space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={editFront}
                          onChange={(e) => setEditFront(e.target.value)}
                          placeholder={pickL(lang, 'Front', 'Лицевая', '正面')}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs font-semibold"
                        />
                        <input
                          type="text"
                          value={editBack}
                          onChange={(e) => setEditBack(e.target.value)}
                          placeholder={pickL(lang, 'Back', 'Перевод', '背面')}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs"
                        />
                        <input
                          type="text"
                          value={editThirdLang}
                          onChange={(e) => setEditThirdLang(e.target.value)}
                          placeholder={pickL(lang, '3rd lang (EN / ZH)', '3-й язык (EN / ZH)', '第三语言 (英/中)')}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder={pickL(lang, 'Optional note', 'Заметка / пиньинь', '备注 / 拼音（选填）')}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const draft = {
                              front: editFront,
                              back: editBack,
                              thirdLang: editThirdLang,
                              note: editNote,
                            };
                            updateCustomFlashcard(card.id, {
                              front: applyOfflineRussianStress(draft.front),
                              back: applyOfflineRussianStress(draft.back),
                              thirdLang: draft.thirdLang,
                              note: draft.note,
                            });
                            setEditingId(null);
                            playCorrectSound();
                            const {items} = await enrichFlashcardDrafts([draft]);
                            if (items[0]) {
                              updateCustomFlashcard(card.id, {
                                front: items[0].front,
                                back: items[0].back,
                                thirdLang: items[0].thirdLang ?? draft.thirdLang,
                                note: items[0].note ?? draft.note,
                              });
                            }
                          }}
                          className="btn-primary text-xs py-1.5 px-3"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                const cardPct = getCardMemoryState(card).memoryPct;
                const cardTier = getMemoryTier(cardPct, lang);

                return (
                  <div
                    key={card.id}
                    className="px-3 py-2.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <span className="font-serif font-bold text-sm">{card.front}</span>
                        <span className="text-[#8D968E]">↔</span>
                        <span className="text-sm text-[#2D6A4F] dark:text-[#66BA93] font-medium">
                          {card.back}
                        </span>
                        {card.thirdLang && (
                          <span className="text-xs text-[#9A5E14] dark:text-[#F3C86B] font-medium">
                            · {card.thirdLang}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold tabular-nums shrink-0 ${cardTier.badgeClass}`}
                        >
                          {cardPct}%
                        </span>
                        <div className="w-16 h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden shrink-0">
                          <div
                            className="h-full rounded-full"
                            style={{width: `${cardPct}%`, backgroundColor: cardTier.barColor}}
                          />
                        </div>
                        {(card.note || card.deckName) && (
                          <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                            {[card.deckName, card.note].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {(hasRussianText(card.front) || hasRussianText(card.back)) && (
                        <button
                          type="button"
                          onClick={() => {
                            const ruSide = hasRussianText(card.front) ? card.front : card.back;
                            void speakRussian(ruSide, {
                              rate: settings.ttsRate,
                              voiceName: settings.ttsVoiceName,
                            });
                          }}
                          className="p-1.5 rounded-lg hover:bg-[#E9F5EE] dark:hover:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
                          title={pickL(lang, 'Speak', 'Озвучить', '朗读')}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(card.id);
                          setEditFront(card.front);
                          setEditBack(card.back);
                          setEditThirdLang(card.thirdLang ?? '');
                          setEditNote(card.note ?? '');
                        }}
                        className="p-1.5 rounded-lg hover:bg-[#EFE7D4] dark:hover:bg-[#222C26] text-[#6B766C] cursor-pointer"
                        title={pickL(lang, 'Edit', 'Изменить', '编辑')}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          removeCustomFlashcard(card.id);
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#8D968E] hover:text-rose-600 cursor-pointer"
                        title={pickL(lang, 'Delete', 'Удалить', '删除')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredManageCards.length > manageLimit && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setManageLimit((n) => n + 100)}
                    className="btn-secondary text-xs py-2 px-4"
                  >
                    {pickL(
                      lang,
                      `Show more (${filteredManageCards.length - manageLimit} left)`,
                      `Показать ещё (осталось ${filteredManageCards.length - manageLimit})`,
                      `加载更多（剩余 ${filteredManageCards.length - manageLimit}）`
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
