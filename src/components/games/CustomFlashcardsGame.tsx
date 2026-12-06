import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookMarked,
  Check,
  Cloud,
  Copy,
  Download,
  Edit3,
  Eye,
  FolderOpen,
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
  guessBcp47Lang,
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
  buildDeckShareUrl,
  decodeSharedDeckInput,
  DEFAULT_DECK_KEY,
  encodeDeckShareCode,
  PortableDeckFile,
  triggerDeckJsonDownload,
} from '../../utils/flashcardDeckShare';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';

interface Props {
  onBack?: () => void;
  initialView?: 'play' | 'decks' | 'import' | 'manage';
}

type DirectionMode = 'forward' | 'reverse';
type StudyFilter = 'all' | 'learning' | 'mastered';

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

function speakAnyLanguage(
  text: string,
  ttsRate: number,
  voiceName: string,
  slow = false
): void {
  if (hasRussianText(text)) {
    void speakRussian(text, {rate: ttsRate, voiceName, slow});
    return;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  stopSpeech();
  const synth = window.speechSynthesis;
  const utter = new SpeechSynthesisUtterance(text.trim());
  utter.lang = guessBcp47Lang(text);
  utter.rate = slow ? 0.72 : Math.max(0.65, Math.min(1.4, ttsRate));
  const voices = synth.getVoices();
  const prefix = utter.lang.slice(0, 2).toLowerCase();
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (match) utter.voice = match;
  synth.speak(utter);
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
    return customFlashcards.length === 0 ? 'import' : 'play';
  });

  const [direction, setDirection] = useState<DirectionMode>(initialPrefs.direction);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(initialPrefs.autoSpeak);
  const [shuffled, setShuffled] = useState<boolean>(initialPrefs.shuffled);
  const [studyFilter, setStudyFilter] = useState<StudyFilter>('all');
  const [selectedDeck, setSelectedDeck] = useState<string>('ALL');

  // Study session queue state
  const [sessionIds, setSessionIds] = useState<string[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionKnown, setSessionKnown] = useState(0);
  const [sessionRepeat, setSessionRepeat] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);

  // Smart multi-folder word-list import state
  const [rawInput, setRawInput] = useState('');
  const [deckNameInput, setDeckNameInput] = useState('');
  const [previewDecks, setPreviewDecks] = useState<ParsedFlashcardDeck[]>([]);
  const [activePreviewDeckIdx, setActivePreviewDeckIdx] = useState(0);
  const [unparsedCount, setUnparsedCount] = useState(0);
  const [enrichingImport, setEnrichingImport] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState<FlashcardEnrichProgress | null>(null);
  const [enrichingSaved, setEnrichingSaved] = useState(false);
  const [dictVersion, setDictVersion] = useState(0);

  // Deck share & friend-deck import state
  const [shareModalDeck, setShareModalDeck] = useState<{
    key: string;
    label: string;
    cards: CustomFlashcard[];
  } | null>(null);
  const [renamingDeckKey, setRenamingDeckKey] = useState<string | null>(null);
  const [renameDeckValue, setRenameDeckValue] = useState('');
  const [confirmDeleteDeckKey, setConfirmDeleteDeckKey] = useState<string | null>(null);
  const [friendDeckModalOpen, setFriendDeckModalOpen] = useState(false);
  const [friendDeckRaw, setFriendDeckRaw] = useState('');
  const [incomingSharedDeck, setIncomingSharedDeck] = useState<PortableDeckFile | null>(null);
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

  // Eagerly warm up 78k+ offline Russian stress dictionary when entering Flashcards
  useEffect(() => {
    const unsub = onRuntimeStressDictLoaded(() => setDictVersion((v) => v + 1));
    void loadRussianStressDictionary();
    return unsub;
  }, []);

  // Persist user play preferences
  useEffect(() => {
    try {
      localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify({direction, autoSpeak, shuffled}));
    } catch {
      // Ignore
    }
  }, [direction, autoSpeak, shuffled]);

  // Listen for incoming shared deck from ?tab=cards&deck=... deep link
  const consumeSharedDeckToken = useCallback((token: string) => {
    const decoded = decodeSharedDeckInput(token);
    if (decoded && decoded.cards.length > 0) {
      setIncomingSharedDeck(decoded);
      setIncomingDeckNameOverride(decoded.name);
      setViewMode('decks');
    }
  }, []);

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem('slovo_pending_shared_deck');
      if (pending) {
        sessionStorage.removeItem('slovo_pending_shared_deck');
        consumeSharedDeckToken(pending);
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
        consumeSharedDeckToken(detail);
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

  // Group all saved cards into Decks (including cards with no deckName under DEFAULT_DECK_KEY)
  const deckGroups = useMemo(() => {
    const map = new Map<string, CustomFlashcard[]>();
    for (const c of customFlashcards) {
      const key = c.deckName?.trim() ? c.deckName.trim() : DEFAULT_DECK_KEY;
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .map(([key, cards]) => {
        const label = key === DEFAULT_DECK_KEY ? defaultDeckLabel : key;
        const mastered = cards.filter((c) => c.mastered).length;
        const latestAt = cards.reduce((acc, c) => Math.max(acc, c.updatedAt), 0);
        return {key, label, cards, mastered, latestAt};
      })
      .sort((a, b) => b.latestAt - a.latestAt || a.label.localeCompare(b.label));
  }, [customFlashcards, defaultDeckLabel]);

  const deckNames = useMemo(() => {
    return deckGroups.map((g) => ({key: g.key, label: g.label, count: g.cards.length}));
  }, [deckGroups]);

  const deckFilteredCards = useMemo(() => {
    return customFlashcards.filter((c) => {
      const cKey = c.deckName?.trim() ? c.deckName.trim() : DEFAULT_DECK_KEY;
      if (selectedDeck !== 'ALL' && cKey !== selectedDeck) return false;
      if (studyFilter === 'learning' && c.mastered) return false;
      if (studyFilter === 'mastered' && !c.mastered) return false;
      return true;
    });
  }, [customFlashcards, selectedDeck, studyFilter]);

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

  const totalPreviewCards = useMemo(
    () => previewDecks.reduce((sum, d) => sum + d.cards.length, 0),
    [previewDecks]
  );

  const activePreviewDeck = previewDecks[activePreviewDeckIdx] ?? previewDecks[0] ?? null;

  const rebuildQueue = useCallback(
    (cardsSource: CustomFlashcard[], shouldShuffle: boolean) => {
      const ids = cardsSource.map((c) => c.id);
      if (shouldShuffle) {
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
      }
      setSessionIds(ids);
      setCardIndex(0);
      setFlipped(false);
      setSessionKnown(0);
      setSessionRepeat(0);
      setSessionDone(false);
    },
    []
  );

  // Sync queue when entering play mode or changing filters/deck
  useEffect(() => {
    if (viewMode === 'play') {
      rebuildQueue(deckFilteredCards, shuffled);
    }
  }, [viewMode, selectedDeck, studyFilter, shuffled, deckFilteredCards.length]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Auto-speak Russian words on card reveal or flip when autoSpeak is enabled
  const lastSpokenKeyRef = useRef<string>('');
  useEffect(() => {
    if (viewMode !== 'play' || sessionDone || !currentCard || !autoSpeak) return;
    const activeSideText = flipped ? answerText : promptText;
    if (!activeSideText || !hasRussianText(activeSideText)) return;
    const key = `${currentCard.id}:${cardIndex}:${flipped ? 'back' : 'front'}:${direction}`;
    if (lastSpokenKeyRef.current === key) return;
    lastSpokenKeyRef.current = key;
    void speakRussian(activeSideText, {
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
    });
  }, [
    viewMode,
    sessionDone,
    currentCard,
    cardIndex,
    flipped,
    direction,
    autoSpeak,
    promptText,
    answerText,
    settings.ttsRate,
    settings.ttsVoiceName,
  ]);

  const handleFlip = useCallback(() => {
    playTapSound();
    setFlipped((f) => !f);
  }, []);

  const handleGrade = useCallback(
    (knewIt: boolean) => {
      if (!currentCard) return;
      if (knewIt) {
        playCorrectSound();
        setSessionKnown((n) => n + 1);
      } else {
        playGentleWrongSound();
        setSessionRepeat((n) => n + 1);
      }
      recordCustomFlashcardReview(currentCard.id, knewIt);

      setFlipped(false);
      lastSpokenKeyRef.current = '';

      if (!knewIt && sessionIds.length > 1) {
        const curId = currentCard.id;
        setSessionIds((prev) => [...prev, curId]);
      }

      if (cardIndex + 1 >= sessionIds.length + (!knewIt && sessionIds.length > 1 ? 1 : 0)) {
        setSessionDone(true);
      } else {
        setCardIndex((i) => i + 1);
      }
    },
    [currentCard, cardIndex, sessionIds.length, recordCustomFlashcardReview]
  );

  // Keyboard shortcuts during Play mode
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
        handleGrade(false);
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleGrade(true);
      } else if (e.key.toLowerCase() === 'r') {
        const text =
          flipped && hasRussianText(answerText)
            ? answerText
            : hasRussianText(promptText)
              ? promptText
              : hasRussianText(answerText)
                ? answerText
                : promptText;
        speakAnyLanguage(text, settings.ttsRate, settings.ttsVoiceName);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    viewMode,
    sessionDone,
    currentCard,
    flipped,
    promptText,
    answerText,
    settings.ttsRate,
    settings.ttsVoiceName,
    handleFlip,
    handleGrade,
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

  const handleSaveImported = async () => {
    if (totalPreviewCards === 0 || enrichingImport) return;
    setEnrichingImport(true);
    setEnrichProgress({done: 0, total: totalPreviewCards, stage: 'dict'});
    try {
      const flattened = previewDecks.flatMap((d) =>
        d.cards.map((c) => ({
          ...c,
          deckName: d.deckName?.trim() || deckNameInput.trim() || undefined,
        }))
      );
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
            `Saved ${added} cards across ${createdDeckCount} deck(s)`,
            `Создано ${added} карт. в ${createdDeckCount} папк${createdDeckCount === 1 ? 'е' : 'ах'} с ударениями и переводами`,
            `已永久保存 ${added} 张卡片到 ${createdDeckCount} 个词组`
          ),
          'success'
        );
        setRawInput('');
        if (createdDeckCount === 1 && readyCards[0].deckName) {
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
    if (cardsNeedingEnrichment.length === 0 || enrichingSaved) return;
    playTapSound();
    setEnrichingSaved(true);
    setEnrichProgress({done: 0, total: cardsNeedingEnrichment.length, stage: 'dict'});
    try {
      const {items} = await enrichFlashcardDrafts(cardsNeedingEnrichment, setEnrichProgress);
      const updates: Array<{
        id: string;
        patch: Partial<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>;
      }> = [];
      for (let i = 0; i < cardsNeedingEnrichment.length; i++) {
        const orig = cardsNeedingEnrichment[i];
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
        }
      }
      if (updates.length > 0) {
        batchUpdateCustomFlashcards(updates);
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
      const {items: enriched} = await enrichFlashcardDrafts(incomingSharedDeck.cards);
      const cleanDeckName = (incomingDeckNameOverride.trim() || incomingSharedDeck.name).slice(0, 80);
      const added = addCustomFlashcards(
        enriched.map((c) => ({
          front: c.front,
          back: c.back,
          thirdLang: c.thirdLang,
          note: c.note,
          deckName: cleanDeckName,
        }))
      );
      playCorrectSound();
      notify(
        added > 0
          ? pickL(
              lang,
              `Added deck "${cleanDeckName}" (${added} cards)`,
              `Папка «${cleanDeckName}» добавлена (${added} карт.)`,
              `已添加词组“${cleanDeckName}”（${added} 张卡片）`
            )
          : pickL(
              lang,
              'All cards from this deck are already saved',
              'Все карточки этой папки уже есть у вас',
              '此词组中的所有卡片您已拥有'
            ),
        added > 0 ? 'success' : 'info'
      );
      setSelectedDeck(cleanDeckName);
      setIncomingSharedDeck(null);
      setFriendDeckModalOpen(false);
      setFriendDeckRaw('');
      setViewMode(added > 0 ? 'play' : 'decks');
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

  const handleRenameDeck = (oldKey: string, nextNameRaw: string) => {
    const nextName = nextNameRaw.trim().slice(0, 80);
    setRenamingDeckKey(null);
    if (!nextName) return;
    const targetCards = customFlashcards.filter(
      (c) => (c.deckName?.trim() ? c.deckName.trim() : DEFAULT_DECK_KEY) === oldKey
    );
    if (targetCards.length === 0) return;
    batchUpdateCustomFlashcards(
      targetCards.map((c) => ({id: c.id, patch: {deckName: nextName}}))
    );
    if (selectedDeck === oldKey) setSelectedDeck(nextName);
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
      const cKey = c.deckName?.trim() ? c.deckName.trim() : DEFAULT_DECK_KEY;
      if (selectedDeck !== 'ALL' && cKey !== selectedDeck) return false;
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

  const masteredCount = useMemo(
    () => customFlashcards.filter((c) => c.mastered).length,
    [customFlashcards]
  );

  const selectedDeckLabel = useMemo(() => {
    if (selectedDeck === 'ALL') return pickL(lang, 'All Folders', 'Все папки', '全部词组');
    if (selectedDeck === DEFAULT_DECK_KEY) return defaultDeckLabel;
    return selectedDeck;
  }, [selectedDeck, lang, defaultDeckLabel]);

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
      {/* Compact Header Bar: Back / Title / Sync + Single-Line Segmented Tabs */}
      <section className="surface-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  playTapSound();
                  onBack();
                }}
                className="p-2 -ml-1 rounded-xl text-[#556157] dark:text-[#A4B2A8] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer shrink-0"
                aria-label={pickL(lang, 'Back to Games', 'Назад в Игры', '返回游戏')}
                title={pickL(lang, 'Back to Games', 'Назад в Игры', '返回游戏')}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="w-9 h-9 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-lg sm:text-xl font-bold leading-tight truncate">
                {pickL(lang, 'Flashcards', 'Карточки слов', '多语种闪卡')}
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums truncate">
                <span>
                  {pickL(lang, `${deckGroups.length} folders`, `${deckGroups.length} папок`, `${deckGroups.length} 个文件夹`)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {pickL(lang, `${customFlashcards.length} words`, `${customFlashcards.length} слов`, `${customFlashcards.length} 词`)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {pickL(lang, `${masteredCount} mastered`, `${masteredCount} осв.`, `已掌握 ${masteredCount}`)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!profile.isGuest ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D6A4F] dark:text-[#66BA93]">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline max-w-[180px] truncate">{profile.email || 'Cloud'}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={!isCloudEnabled}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FDF4E2] dark:bg-[#2B2111] border border-[#D98A2B]/35 text-xs font-semibold text-[#9A5E14] dark:text-[#F3C86B] hover:opacity-90 transition cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {pickL(lang, 'Sign in to sync', 'Войти для сохранения', '登录同步云端')}
                </span>
                {isCloudEnabled && <LogIn className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Segmented Mode Tabs + Study Controls (Zero horizontal scroll) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2.5 border-t border-[#EFE7D4] dark:border-[#25312A]">
          <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3ECD9]/80 dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C]">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setViewMode('play');
              }}
              title={pickL(lang, 'Study', 'Учить', '学习')}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition cursor-pointer ${
                viewMode === 'play'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Layers className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate max-w-full">{pickL(lang, 'Study', 'Учить', '学习')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('decks');
              }}
              title={pickL(lang, `Folders (${deckGroups.length})`, `Папки (${deckGroups.length})`, `文件夹 (${deckGroups.length})`)}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition cursor-pointer ${
                viewMode === 'decks'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <FolderOpen className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate max-w-full">
                {pickL(lang, `Folders (${deckGroups.length})`, `Папки (${deckGroups.length})`, `文件夹 (${deckGroups.length})`)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('import');
              }}
              title={pickL(lang, 'Add Words', 'Добавить', '批量添加')}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition cursor-pointer ${
                viewMode === 'import'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate max-w-full">{pickL(lang, 'Add', 'Добавить', '添加')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('manage');
              }}
              title={pickL(lang, 'Word List', 'Список', '词表')}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition cursor-pointer ${
                viewMode === 'manage'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <ListChecks className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate max-w-full">{pickL(lang, 'List', 'Список', '词表')}</span>
            </button>
          </div>

          {/* Quick Study Settings Strip (Clean wrap, icon-compact on phone) */}
          {viewMode === 'play' && customFlashcards.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setDirection((d) => (d === 'forward' ? 'reverse' : 'forward'));
                  setFlipped(false);
                }}
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#2D6A4F] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                title={pickL(lang, 'Toggle forward/reverse', 'Сменить направление', '切换正反方向')}
                aria-label={pickL(lang, 'Toggle forward/reverse', 'Сменить направление', '切换正反方向')}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                <span className="hidden sm:inline">
                  {direction === 'forward'
                    ? pickL(lang, '1 → 2', 'Прямой', '正向')
                    : pickL(lang, '2 → 1', 'Обратный', '反向')}
                </span>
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
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  autoSpeak
                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                    : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C] dark:text-[#98A69C]'
                }`}
              >
                {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">
                  {autoSpeak
                    ? pickL(lang, 'Auto', 'Авто', '自动')
                    : pickL(lang, 'Manual', 'Ручн.', '手动')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  const next = !shuffled;
                  setShuffled(next);
                  rebuildQueue(deckFilteredCards, next);
                }}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  shuffled
                    ? 'bg-[#FDF4E2] dark:bg-[#2B2111] border-[#D98A2B]/50 text-[#9A5E14] dark:text-[#F3C86B]'
                    : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C] dark:text-[#98A69C]'
                }`}
                title={pickL(lang, 'Shuffle deck', 'Перемешать', '随机排序')}
                aria-label={pickL(lang, 'Shuffle deck', 'Перемешать', '随机排序')}
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{pickL(lang, 'Shuffle', 'Микс', '乱序')}</span>
              </button>

              <select
                value={studyFilter}
                onChange={(e) => setStudyFilter(e.target.value as StudyFilter)}
                aria-label={pickL(lang, 'Filter cards', 'Фильтр карточек', '筛选卡片')}
                className="min-h-[38px] px-2 py-1 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6]"
              >
                <option value="all">{pickL(lang, 'All', 'Все', '全部')}</option>
                <option value="learning">{pickL(lang, 'Learning', 'Учу', '学习中')}</option>
                <option value="mastered">{pickL(lang, 'Mastered', 'Знаю', '已掌握')}</option>
              </select>

              {deckNames.length > 0 && (
                <select
                  value={selectedDeck}
                  onChange={(e) => setSelectedDeck(e.target.value)}
                  aria-label={pickL(lang, 'Select folder', 'Выбор папки', '选择文件夹')}
                  className="min-h-[38px] max-w-[140px] sm:max-w-[165px] px-2 py-1 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6] min-w-0 flex-1 sm:flex-initial"
                >
                  <option value="ALL">{pickL(lang, 'All Folders', 'Все папки', '全部文件夹')}</option>
                  {deckNames.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label} ({d.count})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </section>

      {/* One-Tap Auto-Fix Banner for Any Saved Cards Missing Russian Stress or 3rd-Lang Translation */}
      {cardsNeedingEnrichment.length > 0 && (
        <section className="surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#FDF4E2]/70 dark:bg-[#241E12] border-[#D98A2B]/40">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#9A5E14] dark:text-[#F3C86B]">
              {enrichingSaved && progressText
                ? progressText
                : pickL(
                    lang,
                    `${cardsNeedingEnrichment.length} saved card(s) missing stress or EN/ZH bridge translation`,
                    `У ${cardsNeedingEnrichment.length} сохранённых карт. нет ударения или перевода на англ./кит.`,
                    `有 ${cardsNeedingEnrichment.length} 张已保存词卡缺少俄语重音或第三语言翻译`
                  )}
            </div>
          </div>
          <button
            type="button"
            disabled={enrichingSaved}
            onClick={handleEnrichExistingSaved}
            className="btn-accent text-xs py-2 px-3.5 whitespace-nowrap shrink-0 disabled:opacity-60"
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
                    `Fix ${cardsNeedingEnrichment.length} Cards`,
                    `Добавить ударения и EN/ZH (${cardsNeedingEnrichment.length})`,
                    `一键补全 (${cardsNeedingEnrichment.length})`
                  )}
            </span>
          </button>
        </section>
      )}

      {/* Incoming Shared Deck Banner (from ?deck= link or file upload) */}
      {incomingSharedDeck && (
        <section className="surface-card p-5 border-2 border-[#2D6A4F]/50 bg-[#F4FAF6] dark:bg-[#12221B] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                  {pickL(lang, 'Shared Flashcard Folder', 'Поделились папкой карточек', '收到分享的单词词组')}
                </p>
                <h2 className="font-serif text-lg font-bold">
                  {incomingSharedDeck.name} ·{' '}
                  <span className="tabular-nums font-sans text-sm font-semibold text-[#6B766C] dark:text-[#98A69C]">
                    {pickL(
                      lang,
                      `${incomingSharedDeck.cards.length} cards`,
                      `${incomingSharedDeck.cards.length} карт.`,
                      `${incomingSharedDeck.cards.length} 张`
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
            {incomingSharedDeck.cards.slice(0, 8).map((c, idx) => (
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

      {/* ==================== VIEW 0: FOLDERS / DECKS & SHARING ==================== */}
      {viewMode === 'decks' && (
        <div className="space-y-4">
          <section className="surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold">
                {pickL(lang, 'Folders & Decks', 'Папки и наборы слов', '我的单词文件夹')}
              </h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  'Share folders via link/file or load decks sent by a friend.',
                  'Делитесь папками по ссылке или файлом, а также загружайте наборы друзей.',
                  '通过链接、代码或文件分享文件夹，或导入好友分享的单词包。'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setViewMode('import');
                }}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{pickL(lang, 'Batch Add', 'Добавить пачкой', '批量添加')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setFriendDeckModalOpen((v) => !v);
                }}
                className="btn-primary text-xs py-2 px-3.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{pickL(lang, 'Load Friend Deck', 'Загрузить чужую', '导入好友词组')}</span>
              </button>
            </div>
          </section>

          {friendDeckModalOpen && (
            <section className="surface-card p-4 sm:p-5 space-y-3 border border-[#2D6A4F]/40">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif font-bold text-base">
                  {pickL(
                    lang,
                    'Import Shared Deck (.json, link, or code)',
                    'Загрузка чужой папки (файл .json, ссылка или код)',
                    '导入共享词组（.json 文件、链接或代码）'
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
                    'or paste a share link / SLOVO1 code below:',
                    'или вставьте ссылку / код SLOVO1 ниже:',
                    '或在下方粘贴分享链接 / SLOVO1 代码：'
                  )}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <textarea
                  value={friendDeckRaw}
                  onChange={(e) => setFriendDeckRaw(e.target.value)}
                  rows={2}
                  placeholder="https://.../?tab=cards&deck=SLOVO1:...  |  SLOVO1:...  |  JSON"
                  className="flex-1 p-3 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={!friendDeckRaw.trim()}
                  onClick={() => {
                    const decoded = decodeSharedDeckInput(friendDeckRaw);
                    if (!decoded) {
                      notify(
                        pickL(
                          lang,
                          'Could not recognize deck code or JSON',
                          'Не удалось распознать код или JSON колоды',
                          '无法识别该词组链接或代码'
                        ),
                        'info'
                      );
                      return;
                    }
                    playCorrectSound();
                    setIncomingSharedDeck(decoded);
                    setIncomingDeckNameOverride(decoded.name);
                  }}
                  className="btn-primary text-xs py-2.5 px-4 shrink-0 disabled:opacity-45"
                >
                  <span>{pickL(lang, 'Preview Deck', 'Открыть', '解析预览')}</span>
                </button>
              </div>
            </section>
          )}

          {deckGroups.length === 0 ? (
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
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {deckGroups.map((deck) => {
                const pct = Math.round((deck.mastered / Math.max(1, deck.cards.length)) * 100);
                const isRenaming = renamingDeckKey === deck.key;
                const isConfirmDelete = confirmDeleteDeckKey === deck.key;

                return (
                  <article
                    key={deck.key}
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
                              maxLength={80}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameDeck(deck.key, renameDeckValue);
                                if (e.key === 'Escape') setRenamingDeckKey(null);
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#2D6A4F] bg-[#FCF9F2] dark:bg-[#141A17] text-sm font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameDeck(deck.key, renameDeckValue)}
                              className="p-2 rounded-lg bg-[#2D6A4F] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h3 className="font-serif text-base font-bold truncate">{deck.label}</h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingDeckKey(deck.key);
                                  setRenameDeckValue(deck.key === DEFAULT_DECK_KEY ? '' : deck.label);
                                }}
                                className="p-1 rounded-lg text-[#7D877E] hover:text-[#2D6A4F] cursor-pointer shrink-0"
                                title={pickL(lang, 'Rename folder', 'Переименовать папку', '重命名文件夹')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                              {pickL(
                                lang,
                                `${deck.cards.length} words · ${deck.mastered} mastered · ${pct}%`,
                                `${deck.cards.length} слов · осв. ${deck.mastered} · ${pct}%`,
                                `${deck.cards.length} 词 · 已掌握 ${deck.mastered} · ${pct}%`
                              )}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                        <div
                          className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] rounded-full transition-all"
                          style={{width: `${pct}%`}}
                        />
                      </div>

                      <div className="space-y-0.5 text-xs text-[#556157] dark:text-[#A4B2A8]">
                        {deck.cards.slice(0, 3).map((c) => (
                          <div key={c.id} className="truncate">
                            <span className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                              {c.front}
                            </span>{' '}
                            <span className="text-[#8D968E]">—</span>{' '}
                            <span className="text-[#2D6A4F] dark:text-[#66BA93]">{c.back}</span>
                            {c.thirdLang && (
                              <span className="text-[#7D877E]"> · {c.thirdLang}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#EFE7D4] dark:border-[#25312A] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setSelectedDeck(deck.key);
                          setStudyFilter('all');
                          setViewMode('play');
                        }}
                        className="btn-primary text-xs py-2 px-3.5 min-h-[36px]"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>{pickL(lang, 'Study', 'Учить', '开始学习')}</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setShareModalDeck({key: deck.key, label: deck.label, cards: deck.cards});
                          }}
                          className="btn-secondary text-xs py-1.5 px-2.5 min-h-[36px]"
                          title={pickL(lang, 'Share folder', 'Поделиться папкой', '分享词组')}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{pickL(lang, 'Share', 'Поделиться', '分享')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            triggerDeckJsonDownload(deck.label, deck.cards);
                            notify(
                              pickL(
                                lang,
                                `Downloaded ${deck.label}.json`,
                                `Файл «${deck.label}» скачан`,
                                `已下载“${deck.label}”.json`
                              ),
                              'success'
                            );
                          }}
                          className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
                          title={pickL(lang, 'Download .json', 'Скачать .json', '下载 .json')}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {!isConfirmDelete ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDeckKey(deck.key)}
                            className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#8D968E] hover:text-rose-600 cursor-pointer"
                            title={pickL(lang, 'Delete folder', 'Удалить папку', '删除文件夹')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              clearCustomFlashcards(
                                deck.key === DEFAULT_DECK_KEY ? DEFAULT_DECK_KEY : deck.key
                              );
                              setConfirmDeleteDeckKey(null);
                              if (selectedDeck === deck.key) setSelectedDeck('ALL');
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
        </div>
      )}

      {/* ==================== SHARE DECK MODAL ==================== */}
      {shareModalDeck && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setShareModalDeck(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md surface-card p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                  {pickL(lang, 'Share Folder', 'Поделиться папкой', '分享单词文件夹')}
                </p>
                <h3 className="font-serif text-lg font-bold">
                  {shareModalDeck.label} ({shareModalDeck.cards.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareModalDeck(null)}
                className="p-1.5 rounded-xl text-[#6B766C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              {pickL(
                lang,
                'Send the link, code, or .json file to a friend so they can add this deck in 1 tap.',
                'Отправьте другу ссылку, код или файл .json — он откроет его и добавит себе в 1 клик.',
                '将链接、分享代码或 .json 文件发给朋友，对方可一键导入学习。'
              )}
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  const url = buildDeckShareUrl(shareModalDeck.label, shareModalDeck.cards);
                  await navigator.clipboard?.writeText(url);
                  playCorrectSound();
                  notify(
                    pickL(
                      lang,
                      'Share link copied!',
                      'Ссылка на папку скопирована!',
                      '已复制分享链接！'
                    ),
                    'success'
                  );
                }}
                className="btn-primary w-full py-2.5 text-xs sm:text-sm"
              >
                <Link2 className="w-4 h-4" />
                <span>{pickL(lang, 'Copy Share Link', 'Скопировать ссылку-приглашение', '复制分享链接')}</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const code = encodeDeckShareCode(shareModalDeck.label, shareModalDeck.cards);
                  await navigator.clipboard?.writeText(code);
                  playCorrectSound();
                  notify(
                    pickL(lang, 'Deck code copied!', 'Код набора скопирован!', '已复制词组代码！'),
                    'success'
                  );
                }}
                className="btn-secondary w-full py-2.5 text-xs sm:text-sm"
              >
                <Copy className="w-4 h-4" />
                <span>{pickL(lang, 'Copy Share Code (SLOVO1)', 'Скопировать код набора', '复制词组代码 (SLOVO1)')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerDeckJsonDownload(shareModalDeck.label, shareModalDeck.cards);
                  playCorrectSound();
                  notify(
                    pickL(lang, 'Deck .json downloaded', 'Файл .json скачан', '已下载 .json 文件'),
                    'success'
                  );
                }}
                className="btn-secondary w-full py-2.5 text-xs sm:text-sm"
              >
                <Download className="w-4 h-4" />
                <span>{pickL(lang, 'Download .json File', 'Скачать файл (.json)', '下载 .json 文件')}</span>
              </button>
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
                  'Paste one or many lessons in a single message',
                  'Вставьте слова сразу по папкам или списком',
                  '一次粘贴多个课程或整批单词'
                )}
              </h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C] leading-relaxed">
                {pickL(
                  lang,
                  'Split folders automatically with headings like "Lesson 1", "Unit 2: Food", or "---". Russian stress (80k+ offline + dictionary) and EN/ZH translations are added automatically.',
                  'Начните блок с «Урок 1», «Урок 2 - Семья», «Тема: ...» или «===» — папки создадутся сами. Ударения (оффлайн-словарь 80 000+ слов) и перевод на английский/китайский добавятся автоматически.',
                  '使用“Урок 1 / Lesson 2 / 第一课 / ===”自动分文件夹；8万+离线俄语重音词库与英/中文释义自动补齐。'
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
              {pickL(lang, 'Try Multi-Folder Sample', 'Пример с папками', '填入多课示例')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#556157] dark:text-[#A4B2A8] mb-1">
                {pickL(
                  lang,
                  'Default folder name (if no lesson headings in text)',
                  'Название папки (если в тексте нет заголовков «Урок 1...»)',
                  '默认文件夹名（文本无课程标题时使用）'
                )}
              </label>
              <input
                type="text"
                value={deckNameInput}
                onChange={(e) => setDeckNameInput(e.target.value)}
                maxLength={80}
                placeholder={pickL(lang, 'e.g. HSK 3, Daily Verbs...', 'Например: Китайский HSK 2, Глаголы...', '例如：日常词汇、俄语动词...')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-sm"
              />
            </div>
            <div className="flex items-end">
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
                          `Create ${previewDecks.length} Folders (${totalPreviewCards})`,
                          `Создать ${previewDecks.length} папок (${totalPreviewCards})`,
                          `生成 ${previewDecks.length} 个词组 (${totalPreviewCards})`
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
            <div className="max-w-2xl mx-auto space-y-3.5">
              {/* Progress Line */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                  <span>
                    {pickL(lang, 'Card', 'Карточка', '第')} {cardIndex + 1} / {sessionIds.length}
                  </span>
                  <span className="truncate max-w-[65%]">
                    {selectedDeck !== 'ALL'
                      ? `${selectedDeckLabel} · `
                      : currentCard.deckName
                        ? `${currentCard.deckName} · `
                        : ''}
                    {direction === 'forward'
                      ? pickL(lang, 'Forward', 'Прямой', '正向')
                      : pickL(lang, 'Reverse', 'Обратный', '反向')}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                  <div
                    className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] rounded-full transition-all duration-300"
                    style={{width: `${Math.round(((cardIndex + 1) / Math.max(1, sessionIds.length)) * 100)}%`}}
                  />
                </div>
              </div>

              {/* Fixed-Geometry Interactive Flashcard Canvas (Zero Height Jump on Flip) */}
              <div
                onClick={handleFlip}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFlip();
                }}
                className="surface-card p-4 sm:p-7 h-[340px] sm:h-[370px] flex flex-col justify-between cursor-pointer hover:border-[#2D6A4F]/60 transition-colors select-none overflow-hidden"
              >
                {/* Fixed Card Header Row */}
                <div className="h-9 shrink-0 flex items-center justify-between gap-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
                  <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93] truncate">
                    {flipped
                      ? pickL(lang, 'Translation', 'Перевод', '释义')
                      : pickL(lang, 'Tap card to reveal', 'Нажмите, чтобы раскрыть', '点击卡片查看释义')}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() =>
                        speakAnyLanguage(
                          flipped ? answerText : promptText,
                          settings.ttsRate,
                          settings.ttsVoiceName
                        )
                      }
                      className="btn-secondary text-xs py-1.5 px-2.5 min-h-[36px]"
                      title={pickL(lang, 'Listen (R)', 'Озвучить (клавиша R)', '朗读（快捷键 R）')}
                      aria-label={pickL(lang, 'Speak', 'Озвучить', '朗读')}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{pickL(lang, 'Speak', 'Озвучить', '朗读')}</span>
                    </button>
                    {hasRussianText(flipped ? answerText : promptText) && (
                      <button
                        type="button"
                        onClick={() =>
                          speakAnyLanguage(
                            flipped ? answerText : promptText,
                            settings.ttsRate,
                            settings.ttsVoiceName,
                            true
                          )
                        }
                        className="btn-secondary text-xs py-1.5 px-2.5 min-h-[36px]"
                        title={pickL(lang, 'Speak slowly', 'Произнести медленно', '慢速朗读')}
                      >
                        {pickL(lang, 'Slow', 'Медл.', '慢速')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Fixed Center Stage: Upper Prompt + Pre-Reserved Lower Answer Slot */}
                <div className="flex-1 min-h-0 flex flex-col justify-between py-1 overflow-hidden">
                  <div className="flex-1 min-h-0 flex items-center justify-center px-2 overflow-y-auto no-scrollbar">
                    <div
                      className={`font-serif font-bold leading-snug text-center text-[#222B24] dark:text-[#F4EFE6] break-words ${
                        promptText.length > 34
                          ? 'text-xl sm:text-2xl'
                          : promptText.length > 18
                            ? 'text-2xl sm:text-3xl'
                            : 'text-3xl sm:text-4xl'
                      }`}
                    >
                      {promptText}
                    </div>
                  </div>

                  {/* Pre-Reserved Answer Compartment (exact fixed height prevents jumping buttons) */}
                  <div className="h-[132px] sm:h-[144px] shrink-0 pt-3 border-t border-[#E7DEC9] dark:border-[#27332C] flex flex-col items-center justify-center px-2 overflow-y-auto no-scrollbar">
                    {flipped ? (
                      <div className="w-full text-center space-y-1.5 transition-opacity duration-150 opacity-100">
                        <div
                          className={`font-serif font-bold text-[#2D6A4F] dark:text-[#66BA93] break-words leading-snug ${
                            answerText.length > 34
                              ? 'text-lg sm:text-xl'
                              : answerText.length > 18
                                ? 'text-xl sm:text-2xl'
                                : 'text-2xl sm:text-3xl'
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
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1 text-[#8D968E] dark:text-[#7D8B81]">
                        <Eye className="w-4 h-4 opacity-50" />
                        <span className="text-xs">
                          {pickL(lang, 'Translation hidden', 'Перевод скрыт', '释义已隐藏')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Fixed Card Footer Row */}
                <div className="h-5 shrink-0 flex items-center justify-between text-[11px] text-[#7D877E] dark:text-[#8E9C92] tabular-nums">
                  <span>
                    {currentCard.mastered
                      ? pickL(lang, 'Mastered', 'Освоено', '已掌握')
                      : pickL(
                          lang,
                          `Reviews: ${currentCard.reviewCount}`,
                          `Повторений: ${currentCard.reviewCount}`,
                          `复习次数：${currentCard.reviewCount}`
                        )}
                  </span>
                  <span className="hidden sm:inline">
                    {pickL(
                      lang,
                      'Space: flip · 1: Repeat · 2: Know',
                      'Пробел — перевернуть · 1 Повторить · 2 Знаю',
                      '空格翻面 · 1 需重温 · 2 认识'
                    )}
                  </span>
                </div>
              </div>

              {/* Anchored Fixed-Height Action Bar (Same Y-position before and after flip) */}
              <div className="h-[52px]">
                {!flipped ? (
                  <button
                    type="button"
                    onClick={handleFlip}
                    className="btn-primary w-full h-full text-sm"
                  >
                    <Eye className="w-4 h-4" />
                    <span>{pickL(lang, 'Show Translation', 'Показать перевод', '显示释义')}</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-3 h-full">
                    <button
                      type="button"
                      onClick={() => handleGrade(false)}
                      className="h-full px-3 sm:px-4 rounded-2xl border border-[#DEB8B3] dark:border-[#5D2E2A] bg-[#FBF2F1] dark:bg-[#2A1716] text-[#9A382E] dark:text-[#F09A91] text-sm font-bold cursor-pointer hover:opacity-90 transition flex items-center justify-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>{pickL(lang, 'Repeat', 'Повторить', '再看一次')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGrade(true)}
                      className="h-full px-3 sm:px-4 rounded-2xl bg-[#2D6A4F] dark:bg-[#388663] text-white text-sm font-bold cursor-pointer hover:opacity-90 transition flex items-center justify-center gap-2"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{pickL(lang, 'Know It (+5 XP)', 'Знаю (+5 XP)', '记住了 (+5 XP)')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== VIEW 3: MANAGE WORD LIST ==================== */}
      {viewMode === 'manage' && (
        <section className="surface-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#6B766C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setManageLimit(100);
                }}
                placeholder={pickL(lang, 'Search words...', 'Поиск по словам и переводам...', '搜索单词或释义...')}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-xs"
              />
            </div>

            {deckNames.length > 0 && (
              <select
                value={selectedDeck}
                onChange={(e) => {
                  setSelectedDeck(e.target.value);
                  setManageLimit(100);
                }}
                aria-label={pickL(lang, 'Filter folder', 'Папка', '筛选文件夹')}
                className="px-2.5 py-2 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] max-w-[170px]"
              >
                <option value="ALL">{pickL(lang, 'All Folders', 'Все папки', '全部文件夹')}</option>
                {deckNames.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label} ({d.count})
                  </option>
                ))}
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
                className="btn-secondary text-xs py-2 px-3 text-rose-700 dark:text-rose-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {selectedDeck === 'ALL'
                    ? pickL(lang, 'Clear All', 'Очистить всё', '清空全部')
                    : pickL(
                        lang,
                        `Delete "${selectedDeckLabel}"`,
                        `Удалить «${selectedDeckLabel}»`,
                        `删除“${selectedDeckLabel}”`
                      )}
                </span>
              </button>
            )}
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

                return (
                  <div
                    key={card.id}
                    className="px-3 py-2.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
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
                      {(card.note || card.deckName) && (
                        <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] mt-0.5 truncate">
                          {[card.deckName, card.note].filter(Boolean).join(' · ')}
                        </div>
                      )}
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
