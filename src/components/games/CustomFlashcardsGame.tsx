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
  ParsedFlashcardDraft,
  parseFlashcardInput,
} from '../../utils/flashcardParser';
import {
  applyOfflineRussianStress,
  enrichFlashcardDrafts,
  hasUnstressedRussianWord,
  needsBridgeThirdLang,
} from '../../utils/flashcardEnricher';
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

const SAMPLE_IMPORT_TEXT = `Готовить 做饭
Учиться 学习
Любовь — 爱
Мир : peace
1. Благодать - Grace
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

  // Smart word-list import state
  const [rawInput, setRawInput] = useState('');
  const [deckNameInput, setDeckNameInput] = useState('');
  const [previewDrafts, setPreviewDrafts] = useState<ParsedFlashcardDraft[]>([]);
  const [unparsedCount, setUnparsedCount] = useState(0);
  const [enrichingImport, setEnrichingImport] = useState(false);
  const [enrichingSaved, setEnrichingSaved] = useState(false);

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

  // Manage search & inline edit
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editThirdLang, setEditThirdLang] = useState('');
  const [editNote, setEditNote] = useState('');

  const defaultDeckLabel = pickL(lang, 'General Deck', 'Общая колода', '默认词组');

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

  // Live smart parsing as user types or pastes any pack of words (with instant baseline Russian stress)
  useEffect(() => {
    const res = parseFlashcardInput(rawInput);
    setPreviewDrafts(
      res.cards.map((c) => ({
        ...c,
        front: applyOfflineRussianStress(c.front),
        back: applyOfflineRussianStress(c.back),
      }))
    );
    setUnparsedCount(res.unparsedLines.length);
  }, [rawInput]);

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
    if (previewDrafts.length === 0 || enrichingImport) return;
    playTapSound();
    setEnrichingImport(true);
    try {
      const {items, enrichedWithAi} = await enrichFlashcardDrafts(previewDrafts);
      setPreviewDrafts(items);
      notify(
        enrichedWithAi
          ? pickL(
              lang,
              'Applied Russian stress & 3rd language translations',
              'Ударения и переводы 3-го языка добавлены',
              '已自动标注俄语重音并补充第三语言释义'
            )
          : pickL(
              lang,
              'Applied offline Russian stress marks',
              'Применены базовые русские ударения',
              '已应用基础俄语重音'
            ),
        'success'
      );
    } finally {
      setEnrichingImport(false);
    }
  };

  const handleSaveImported = async () => {
    if (previewDrafts.length === 0 || enrichingImport) return;
    setEnrichingImport(true);
    try {
      const {items: enrichedDrafts} = await enrichFlashcardDrafts(previewDrafts);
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
      const deckClean = deckNameInput.trim();
      const added = addCustomFlashcards(
        readyCards.map((d) => ({
          front: d.front,
          back: d.back,
          thirdLang: d.thirdLang,
          note: d.note,
          deckName: deckClean || undefined,
        }))
      );
      if (added > 0) {
        notify(
          pickL(
            lang,
            `Saved ${added} stressed flashcards permanently`,
            `Создано ${added} карточ${added === 1 ? 'ка' : added < 5 ? 'ки' : 'ек'} с ударением и переводом`,
            `已永久保存 ${added} 张带重音与三语释义的闪卡`
          ),
          'success'
        );
        setRawInput('');
        setSelectedDeck(deckClean || DEFAULT_DECK_KEY);
        setViewMode('play');
      } else {
        notify(
          pickL(
            lang,
            'All these cards are already in your deck',
            'Эти карточки уже есть в вашей колоде',
            '这些卡片已存在于您的词组中'
          ),
          'info'
        );
      }
    } finally {
      setEnrichingImport(false);
    }
  };

  const handleEnrichExistingSaved = async () => {
    if (cardsNeedingEnrichment.length === 0 || enrichingSaved) return;
    playTapSound();
    setEnrichingSaved(true);
    try {
      const {items} = await enrichFlashcardDrafts(cardsNeedingEnrichment);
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
            `Обновлено ${updates.length} карт. (ударения и 3-й язык)`,
            `已为 ${updates.length} 张卡片更新重音与第三语言`
          ),
          'success'
        );
      } else {
        notify(
          pickL(lang, 'Cards are already up to date', 'Карточки уже актуальны', '所有卡片已是最新'),
          'info'
        );
      }
    } finally {
      setEnrichingSaved(false);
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
              `Колода «${cleanDeckName}» добавлена (${added} карт.)`,
              `已添加词组“${cleanDeckName}”（${added} 张卡片）`
            )
          : pickL(
              lang,
              'All cards from this deck are already saved',
              'Все карточки этой колоды уже есть у вас',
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

  const handleSwapAllPreview = () => {
    playTapSound();
    setPreviewDrafts((prev) => prev.map((d) => ({...d, front: d.back, back: d.front})));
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

  const masteredCount = useMemo(
    () => customFlashcards.filter((c) => c.mastered).length,
    [customFlashcards]
  );

  const selectedDeckLabel = useMemo(() => {
    if (selectedDeck === 'ALL') return pickL(lang, 'All Decks', 'Все колоды', '全部词组');
    if (selectedDeck === DEFAULT_DECK_KEY) return defaultDeckLabel;
    return selectedDeck;
  }, [selectedDeck, lang, defaultDeckLabel]);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Bar: Optional Back + Cloud Sync Status */}
      <div className={`flex flex-wrap items-center gap-3 ${onBack ? 'justify-between' : 'justify-end'}`}>
        {onBack && (
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              playTapSound();
              onBack();
            }}
            className="btn-ghost text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{pickL(lang, 'Back to Games', 'Назад в Игры', '返回游戏')}</span>
          </button>
        )}

        {!profile.isGuest ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] border border-[#2D6A4F]/30 text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {pickL(
                lang,
                'Saved permanently in Cloud',
                `Сохранено в аккаунте (${profile.email || 'Google'})`,
                `已永久保存至账号 (${profile.email || 'Google'})`
              )}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={!isCloudEnabled}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FDF4E2] dark:bg-[#2B2111] border border-[#D98A2B]/40 text-xs font-semibold text-[#9A5E14] dark:text-[#F3C86B] hover:opacity-90 transition cursor-pointer disabled:opacity-50"
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>
              {pickL(
                lang,
                'Local · Sign in to save forever',
                'Локально · Войти в аккаунт для сохранения навсегда',
                '本地保存 · 登录账号即可永久云端同步'
              )}
            </span>
            {isCloudEnabled && <LogIn className="w-3.5 h-3.5 ml-0.5" />}
          </button>
        )}
      </div>

      {/* Incoming Shared Deck Banner/Modal (from ?deck= link or file upload) */}
      {incomingSharedDeck && (
        <section className="surface-card p-5 border-2 border-[#2D6A4F]/50 bg-[#F4FAF6] dark:bg-[#12221B] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                  {pickL(lang, 'Shared Flashcard Deck', 'Поделились колодой карточек', '收到分享的单词词组')}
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
              placeholder={pickL(lang, 'Deck name', 'Название колоды', '词组名称')}
              className="flex-1 px-3.5 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] text-sm"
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
                {pickL(lang, 'Add to My Decks', 'Добавить себе для изучения', '添加到我的词组学习')}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Main Navigation Header + 4-Mode Switcher */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl sm:text-2xl font-bold leading-tight">
                {pickL(lang, 'Custom Multilingual Flashcards', 'Мои Флешкарточки', '我的多语种闪卡')}
              </h1>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                {pickL(
                  lang,
                  `${deckGroups.length} deck(s) · ${customFlashcards.length} cards (${masteredCount} mastered)`,
                  `Колод: ${deckGroups.length} · ${customFlashcards.length} карт. (${masteredCount} осв.)`,
                  `${deckGroups.length} 个词组 · ${customFlashcards.length} 张卡片（已掌握 ${masteredCount}）`
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#F3ECD9]/80 dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setViewMode('play');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'play'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Study', 'Учить', '学习')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('decks');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'decks'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>
                {pickL(
                  lang,
                  `Decks (${deckGroups.length})`,
                  `Колоды (${deckGroups.length})`,
                  `词组 (${deckGroups.length})`
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('import');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'import'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Add Words', 'Добавить', '添加单词')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('manage');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'manage'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'List', 'Список', '词表')}</span>
            </button>
          </div>
        </div>

        {/* Play Controls Bar */}
        {viewMode === 'play' && customFlashcards.length > 0 && (
          <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#27332C] flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32]">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setDirection('forward');
                  setFlipped(false);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  direction === 'forward'
                    ? 'bg-[#2D6A4F] text-white'
                    : 'text-[#556157] dark:text-[#A4B2A8]'
                }`}
              >
                {pickL(lang, 'Forward (1 → 2)', 'Прямой (1 → 2)', '正向 (1 → 2)')}
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setDirection('reverse');
                  setFlipped(false);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  direction === 'reverse'
                    ? 'bg-[#2D6A4F] text-white'
                    : 'text-[#556157] dark:text-[#A4B2A8]'
                }`}
              >
                {pickL(lang, 'Reverse (2 → 1)', 'Обратный (2 → 1)', '反向 (2 → 1)')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                if (autoSpeak) stopSpeech();
                setAutoSpeak((v) => !v);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                autoSpeak
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#2D6A4F] dark:text-[#66BA93]'
                  : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C] dark:text-[#98A69C]'
              }`}
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>
                {autoSpeak
                  ? pickL(lang, 'RU Audio: Auto', 'Озвучка РФ: Авто', '俄语朗读：自动')
                  : pickL(lang, 'RU Audio: Manual', 'Озвучка РФ: Вручную', '俄语朗读：手动')}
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
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                shuffled
                  ? 'bg-[#FDF4E2] dark:bg-[#2B2111] border-[#D98A2B]/50 text-[#9A5E14] dark:text-[#F3C86B]'
                  : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C] dark:text-[#98A69C]'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Shuffle', 'Вразброс', '随机乱序')}</span>
            </button>

            <select
              value={studyFilter}
              onChange={(e) => setStudyFilter(e.target.value as StudyFilter)}
              aria-label={pickL(lang, 'Filter cards', 'Фильтр карточек', '筛选卡片')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6]"
            >
              <option value="all">
                {pickL(
                  lang,
                  `All (${customFlashcards.length})`,
                  `Все (${customFlashcards.length})`,
                  `全部 (${customFlashcards.length})`
                )}
              </option>
              <option value="learning">{pickL(lang, 'Learning', 'К изучению', '学习中')}</option>
              <option value="mastered">{pickL(lang, 'Mastered', 'Освоенные', '已掌握')}</option>
            </select>

            {deckNames.length > 0 && (
              <select
                value={selectedDeck}
                onChange={(e) => setSelectedDeck(e.target.value)}
                aria-label={pickL(lang, 'Select deck', 'Выбор колоды', '选择词组')}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6]"
              >
                <option value="ALL">{pickL(lang, 'All Decks', 'Все колоды', '全部词组')}</option>
                {deckNames.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label} ({d.count})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </section>

      {/* ==================== VIEW 0: DECKS / SETS & SHARING ==================== */}
      {viewMode === 'decks' && (
        <div className="space-y-4">
          {/* Top Action Bar for Decks */}
          <section className="surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold">
                {pickL(lang, 'Your Saved Decks', 'Ваши колоды и наборы слов', '已保存的单词词组')}
              </h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  'Share decks via link/file or load decks sent by a friend.',
                  'Делитесь наборами ссылкой или файлом, а также загружайте колоды друзей.',
                  '通过链接、代码或文件分享词组，或导入好友分享的单词包。'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {cardsNeedingEnrichment.length > 0 && (
                <button
                  type="button"
                  disabled={enrichingSaved}
                  onClick={handleEnrichExistingSaved}
                  className="btn-secondary text-xs py-2 px-3 disabled:opacity-55"
                >
                  {enrichingSaved ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                  )}
                  <span>
                    {pickL(
                      lang,
                      `Auto-Stress & 3rd Lang (${cardsNeedingEnrichment.length})`,
                      `Ударения и 3-й язык (${cardsNeedingEnrichment.length})`,
                      `一键重音与三语 (${cardsNeedingEnrichment.length})`
                    )}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setFriendDeckModalOpen((v) => !v);
                }}
                className="btn-primary text-xs py-2 px-3.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{pickL(lang, 'Load Friend Deck', 'Загрузить колоду друга', '导入好友词组')}</span>
              </button>
            </div>
          </section>

          {/* Collapsible Load / Import Friend Deck Drawer */}
          {friendDeckModalOpen && (
            <section className="surface-card p-5 space-y-3 border border-[#2D6A4F]/40">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif font-bold text-base">
                  {pickL(
                    lang,
                    'Import Shared Deck (.json, link, or code)',
                    'Загрузка чужой колоды (файл .json, ссылка или код)',
                    '导入共享词组（.json 文件、链接或代码）'
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => setFriendDeckModalOpen(false)}
                  className="p-1 rounded-lg text-[#6B766C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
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
                  className="btn-primary text-xs py-2 px-4 shrink-0 disabled:opacity-45"
                >
                  <span>{pickL(lang, 'Preview Deck', 'Открыть', '解析预览')}</span>
                </button>
              </div>
            </section>
          )}

          {/* Deck Grid */}
          {deckGroups.length === 0 ? (
            <section className="surface-card p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center mx-auto">
                <BookMarked className="w-7 h-7" />
              </div>
              <h2 className="font-serif text-xl font-bold">
                {pickL(lang, 'No decks yet', 'У вас пока нет ни одной колоды', '还没有词组')}
              </h2>
              <p className="text-sm text-[#6B766C] dark:text-[#98A69C] max-w-md mx-auto">
                {pickL(
                  lang,
                  'Paste your words or import a .json deck from a friend to begin.',
                  'Вставьте пачку своих слов или загрузите готовую колоду друга.',
                  '粘贴单词列表或导入好友分享的词组即可开始学习。'
                )}
              </p>
              <button
                type="button"
                onClick={() => setViewMode('import')}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>{pickL(lang, 'Create First Deck', 'Создать первую колоду', '创建第一个词组')}</span>
              </button>
            </section>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deckGroups.map((deck) => {
                const pct = Math.round((deck.mastered / Math.max(1, deck.cards.length)) * 100);
                const isRenaming = renamingDeckKey === deck.key;
                const isConfirmDelete = confirmDeleteDeckKey === deck.key;

                return (
                  <article
                    key={deck.key}
                    className="surface-card p-5 flex flex-col justify-between gap-4 hover:border-[#2D6A4F]/50 transition"
                  >
                    <div className="space-y-3">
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
                              className="flex-1 px-2.5 py-1 rounded-lg border border-[#2D6A4F] bg-[#FCF9F2] dark:bg-[#141A17] text-sm font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameDeck(deck.key, renameDeckValue)}
                              className="p-1.5 rounded-lg bg-[#2D6A4F] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h3 className="font-serif text-lg font-bold truncate">{deck.label}</h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingDeckKey(deck.key);
                                  setRenameDeckValue(deck.key === DEFAULT_DECK_KEY ? '' : deck.label);
                                }}
                                className="p-1 rounded-lg text-[#7D877E] hover:text-[#2D6A4F] cursor-pointer"
                                title={pickL(lang, 'Rename deck', 'Переименовать колоду', '重命名词组')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                              {pickL(
                                lang,
                                `${deck.cards.length} cards · ${deck.mastered} mastered (${pct}%)`,
                                `${deck.cards.length} карт. · осв. ${deck.mastered} (${pct}%)`,
                                `${deck.cards.length} 张卡片 · 已掌握 ${deck.mastered} (${pct}%)`
                              )}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Clean Single Progress Bar */}
                      <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                        <div
                          className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] rounded-full transition-all"
                          style={{width: `${pct}%`}}
                        />
                      </div>

                      {/* Sample Words Preview */}
                      <div className="space-y-1 text-xs text-[#556157] dark:text-[#A4B2A8]">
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

                    {/* Deck Actions */}
                    <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setSelectedDeck(deck.key);
                          setStudyFilter('all');
                          setViewMode('play');
                        }}
                        className="btn-primary text-xs py-2 px-3.5"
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
                          className="btn-secondary text-xs py-1.5 px-2.5"
                          title={pickL(lang, 'Share deck', 'Поделиться колодой', '分享词组')}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>{pickL(lang, 'Share', 'Поделиться', '分享')}</span>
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
                                `Файл колоды «${deck.label}» скачан`,
                                `已下载词组文件“${deck.label}”`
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
                            title={pickL(lang, 'Delete deck', 'Удалить колоду', '删除词组')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              clearCustomFlashcards(
                                deck.key === DEFAULT_DECK_KEY ? 'Общая колода' : deck.key
                              );
                              setConfirmDeleteDeckKey(null);
                              if (selectedDeck === deck.key) setSelectedDeck('ALL');
                              notify(
                                pickL(lang, 'Deck deleted', 'Колода удалена', '已删除词组'),
                                'info'
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            {pickL(lang, 'Confirm', 'Удалить?', '确认删除')}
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                  {pickL(lang, 'Share Deck', 'Поделиться колодой', '分享单词词组')}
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
                      'Ссылка на колоду скопирована!',
                      '已复制词组分享链接！'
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
                    pickL(lang, 'Deck code copied!', 'Код колоды скопирован!', '已复制词组代码！'),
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

      {/* ==================== VIEW 1: SMART IMPORT ==================== */}
      {viewMode === 'import' && (
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                <Sparkles className="w-4 h-4" />
                <span>
                  {pickL(
                    lang,
                    'Auto-Stress + Auto 3rd Language (RU ↔ ZH ↔ EN)',
                    'Авто-ударение + авто-перевод на 3-й язык (RU ↔ ZH ↔ EN)',
                    '自动标注俄语重音 + 自动补充第三语言 (俄 ↔ 中 ↔ 英)'
                  )}
                </span>
              </div>
              <h2 className="font-serif text-lg font-bold">
                {pickL(
                  lang,
                  'Paste any word list to generate stressed multilingual flashcards',
                  'Вставьте пачку слов — ударения и 3-й язык добавятся сами',
                  '整批粘贴单词 — 自动识别、加俄语重音并补充第三语言'
                )}
              </h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  'RU+ZH cards automatically receive English; RU+EN cards automatically receive Chinese, with accurate Russian stress.',
                  'Если пара Русский + Китайский — добавится английский; если Русский + Английский — добавится китайский и точные ударения на все русские слова.',
                  '俄+中词卡自动补齐英文；俄+英词卡自动补齐中文，并为所有俄语词正确标注重音。'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setRawInput(SAMPLE_IMPORT_TEXT);
              }}
              className="btn-secondary text-xs py-1.5 px-3 shrink-0"
            >
              {pickL(lang, 'Try Sample', 'Вставить пример', '填入示例')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#556157] dark:text-[#A4B2A8] mb-1">
                {pickL(lang, 'Deck name (optional)', 'Название колоды (необязательно)', '词组名称（选填）')}
              </label>
              <input
                type="text"
                value={deckNameInput}
                onChange={(e) => setDeckNameInput(e.target.value)}
                maxLength={80}
                placeholder={pickL(lang, 'e.g. Chinese Vocab, Daily Verbs...', 'Например: Китайский HSK, Глаголы...', '例如：俄语动词、日常词汇...')}
                className="w-full px-3.5 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={previewDrafts.length === 0 || enrichingImport}
                onClick={handleSaveImported}
                className="btn-primary w-full py-2.5 text-xs sm:text-sm disabled:opacity-45"
              >
                {enrichingImport ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {enrichingImport
                    ? pickL(lang, 'Stressing & Translating...', 'Ударения и 3-й язык...', '正在加注与翻译...')
                    : pickL(
                        lang,
                        `Create (${previewDrafts.length})`,
                        `Создать (${previewDrafts.length})`,
                        `生成 (${previewDrafts.length})`
                      )}
                </span>
              </button>
            </div>
          </div>

          <textarea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            rows={7}
            placeholder={pickL(
              lang,
              'Paste words in any format:\nГотовить 做饭\nУчиться (lone Russian word -> auto ZH + EN)\nЛюбовь - 爱',
              'Вставьте слова в любом формате (можно даже просто русское слово):\nГотовить 做饭\nУчиться\nЛюбовь — 爱\nМир: peace',
              '以任意格式粘贴单词（也可仅输入单个俄语词自动双语翻译）：\nГотовить 做饭\nУчиться\nЛюбовь — 爱'
            )}
            className="w-full p-4 rounded-2xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-sm leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
          />

          {/* Live Parsed Cards Preview */}
          {previewDrafts.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                  {pickL(
                    lang,
                    `Detected ${previewDrafts.length} cards`,
                    `Распознано карточек: ${previewDrafts.length}`,
                    `已识别闪卡：${previewDrafts.length} 张`
                  )}
                  {unparsedCount > 0 && (
                    <span className="ml-2 font-normal text-[#9A5E14] dark:text-[#E7AD56]">
                      (
                      {pickL(
                        lang,
                        `${unparsedCount} unpaired line(s)`,
                        `пропущено строк без пары: ${unparsedCount}`,
                        `已跳过 ${unparsedCount} 条未配对行`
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
                    className="btn-secondary text-xs py-1 px-2.5 disabled:opacity-50"
                  >
                    {enrichingImport ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                    )}
                    <span>
                      {pickL(lang, 'Preview Stress & 3rd Lang', 'Показать ударения и 3-й язык', '预览重音与第三语言')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSwapAllPreview}
                    className="btn-secondary text-xs py-1 px-2.5"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>{pickL(lang, 'Swap All ↔', 'Поменять местами ↔', '全部对调 ↔')}</span>
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {previewDrafts.map((card, idx) => (
                  <div
                    key={`${idx}-${card.front}`}
                    className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32]"
                  >
                    <input
                      type="text"
                      value={card.front}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPreviewDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? {...item, front: val} : item))
                        );
                      }}
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={card.back}
                      placeholder={
                        hasRussianText(card.front)
                          ? pickL(lang, 'Auto ZH + EN...', 'Автоперевод ZH + EN...', '自动翻译中/英...')
                          : ''
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        setPreviewDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? {...item, back: val} : item))
                        );
                      }}
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs"
                    />
                    <input
                      type="text"
                      value={card.thirdLang ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPreviewDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? {...item, thirdLang: val} : item))
                        );
                      }}
                      placeholder={pickL(lang, 'Auto 3rd...', 'Авто 3-й...', '自动第3语...')}
                      className="col-span-3 px-2 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs text-[#6B766C] dark:text-[#98A69C]"
                    />
                    <button
                      type="button"
                      onClick={() => setPreviewDrafts((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove preview row"
                      className="col-span-1 flex items-center justify-center p-1.5 rounded-lg text-[#8D968E] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ==================== VIEW 2: PLAY FLASHCARDS ==================== */}
      {viewMode === 'play' && (
        <>
          {customFlashcards.length === 0 ? (
            <section className="surface-card p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center mx-auto">
                <Layers className="w-7 h-7" />
              </div>
              <h2 className="font-serif text-xl font-bold">
                {pickL(lang, 'Your custom deck is empty', 'Ваша колода пока пуста', '您的词组目前为空')}
              </h2>
              <p className="text-sm text-[#6B766C] dark:text-[#98A69C] max-w-md mx-auto">
                {pickL(
                  lang,
                  'Tap "Add Words" and drop in any vocabulary pairs across any languages.',
                  'Нажмите «Добавить» и вставьте список слов на любых языках — например «Готовить 做饭».',
                  '点击“添加单词”，粘贴任意语言的词对（例如 “Готовить 做饭”）即可开始学习。'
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
              <div className="w-14 h-14 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center mx-auto">
                <Check className="w-7 h-7" />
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
                  className="btn-primary text-xs py-2.5 px-4"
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
                  className="btn-secondary text-xs py-2.5 px-4"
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
            <div className="space-y-4">
              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                  <span>
                    {pickL(lang, 'Card', 'Карточка', '第')} {cardIndex + 1} / {sessionIds.length}
                  </span>
                  <span>
                    {selectedDeck !== 'ALL' ? `${selectedDeckLabel} · ` : currentCard.deckName ? `${currentCard.deckName} · ` : ''}
                    {direction === 'forward'
                      ? pickL(lang, 'Forward', 'Прямой режим', '正向模式')
                      : pickL(lang, 'Reverse', 'Обратный режим', '反向模式')}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                  <div
                    className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] rounded-full transition-all duration-300"
                    style={{width: `${Math.round(((cardIndex + 1) / Math.max(1, sessionIds.length)) * 100)}%`}}
                  />
                </div>
              </div>

              {/* Flashcard Canvas */}
              <div
                onClick={handleFlip}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFlip();
                }}
                className="surface-card p-6 sm:p-10 min-h-[260px] flex flex-col justify-between gap-6 cursor-pointer hover:border-[#2D6A4F]/60 transition select-none"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
                  <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                    {flipped
                      ? pickL(lang, 'Answer', 'Ответ', '释义')
                      : pickL(lang, 'Tap card to flip', 'Нажмите, чтобы перевернуть', '点击卡片翻面')}
                  </span>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() =>
                        speakAnyLanguage(
                          flipped ? answerText : promptText,
                          settings.ttsRate,
                          settings.ttsVoiceName
                        )
                      }
                      className="btn-secondary text-xs py-1 px-2.5"
                      title={pickL(lang, 'Listen (R)', 'Озвучить (клавиша R)', '朗读（快捷键 R）')}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{pickL(lang, 'Speak', 'Озвучить', '朗读')}</span>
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
                        className="btn-secondary text-xs py-1 px-2.5"
                      >
                        {pickL(lang, 'Slow', 'Медленно', '慢速')}
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-center space-y-4 py-2">
                  <div className="font-serif text-3xl sm:text-4xl font-bold leading-snug text-[#222B24] dark:text-[#F4EFE6] break-words">
                    {promptText}
                  </div>

                  {flipped && (
                    <div className="pt-5 border-t border-[#E7DEC9] dark:border-[#27332C] space-y-2.5 animate-fadeIn">
                      <div className="font-serif text-2xl sm:text-3xl font-bold text-[#2D6A4F] dark:text-[#66BA93] break-words">
                        {answerText}
                      </div>

                      {currentCard.thirdLang && (
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#F7F1E4] dark:bg-[#141C18] border border-[#E7DEC9] dark:border-[#2C3A32] text-sm">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#F3C86B]">
                            {getThirdLangLabel(currentCard.thirdLang, lang)}:
                          </span>
                          <span className="font-medium text-[#222B24] dark:text-[#F4EFE6]">
                            {currentCard.thirdLang}
                          </span>
                        </div>
                      )}

                      {currentCard.note && (
                        <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                          {currentCard.note}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#7D877E] dark:text-[#8E9C92]">
                  <span>
                    {currentCard.mastered
                      ? pickL(lang, '★ Mastered', '★ Освоено', '★ 已掌握')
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

              {/* Action Buttons */}
              {!flipped ? (
                <button
                  type="button"
                  onClick={handleFlip}
                  className="btn-primary w-full py-3.5 text-sm"
                >
                  <Eye className="w-4 h-4" />
                  <span>{pickL(lang, 'Show Translation', 'Показать перевод', '显示释义')}</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleGrade(false)}
                    className="py-3.5 px-4 rounded-2xl border border-[#DEB8B3] dark:border-[#5D2E2A] bg-[#FBF2F1] dark:bg-[#2A1716] text-[#9A382E] dark:text-[#F09A91] text-sm font-bold cursor-pointer hover:opacity-90 transition flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{pickL(lang, 'Repeat', 'Ещё раз (Повторить)', '再看一次')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrade(true)}
                    className="py-3.5 px-4 rounded-2xl bg-[#2D6A4F] dark:bg-[#388663] text-white text-sm font-bold cursor-pointer hover:opacity-90 transition flex items-center justify-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>{pickL(lang, 'Know It (+5 XP)', 'Знаю (+5 XP)', '记住了 (+5 XP)')}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ==================== VIEW 3: MANAGE SAVED CARDS ==================== */}
      {viewMode === 'manage' && (
        <section className="surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#6B766C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={pickL(lang, 'Search words...', 'Поиск по словам и переводам...', '搜索单词或释义...')}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-xs"
              />
            </div>

            {cardsNeedingEnrichment.length > 0 && (
              <button
                type="button"
                disabled={enrichingSaved}
                onClick={handleEnrichExistingSaved}
                className="btn-secondary text-xs py-2 px-3 disabled:opacity-55"
              >
                {enrichingSaved ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                )}
                <span>
                  {pickL(
                    lang,
                    `Auto-Stress & 3rd Lang (${cardsNeedingEnrichment.length})`,
                    `Ударения и 3-й язык (${cardsNeedingEnrichment.length})`,
                    `重音与三语 (${cardsNeedingEnrichment.length})`
                  )}
                </span>
              </button>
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
                        ? 'Общая колода'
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
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {filteredManageCards.map((card) => {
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
                            // Silently run full AI stress & 3rd-lang check if needed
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
                    className="p-3 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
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
            </div>
          )}
        </section>
      )}
    </div>
  );
};
