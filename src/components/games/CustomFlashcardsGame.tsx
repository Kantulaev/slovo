import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Cloud,
  Edit3,
  Eye,
  HardDrive,
  Layers,
  ListChecks,
  LogIn,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {CustomFlashcard} from '../../types';
import {
  guessBcp47Lang,
  hasRussianText,
  ParsedFlashcardDraft,
  parseFlashcardInput,
} from '../../utils/flashcardParser';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';

interface Props {
  onBack: () => void;
  initialView?: 'play' | 'import' | 'manage';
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

  const [viewMode, setViewMode] = useState<'play' | 'import' | 'manage'>(() => {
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

  // Import state
  const [rawInput, setRawInput] = useState('');
  const [deckNameInput, setDeckNameInput] = useState('');
  const [previewDrafts, setPreviewDrafts] = useState<ParsedFlashcardDraft[]>([]);
  const [unparsedCount, setUnparsedCount] = useState(0);

  // Manage search & inline edit
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editNote, setEditNote] = useState('');

  // Persist user play preferences
  useEffect(() => {
    try {
      localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify({direction, autoSpeak, shuffled}));
    } catch {
      // Ignore
    }
  }, [direction, autoSpeak, shuffled]);

  // Live smart parsing as user types or pastes any pack of words
  useEffect(() => {
    const res = parseFlashcardInput(rawInput);
    setPreviewDrafts(res.cards);
    setUnparsedCount(res.unparsedLines.length);
  }, [rawInput]);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const deckNames = useMemo(() => {
    const set = new Set<string>();
    for (const c of customFlashcards) {
      if (c.deckName?.trim()) set.add(c.deckName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [customFlashcards]);

  const deckFilteredCards = useMemo(() => {
    return customFlashcards.filter((c) => {
      if (selectedDeck !== 'ALL' && (c.deckName || '') !== selectedDeck) return false;
      if (studyFilter === 'learning' && c.mastered) return false;
      if (studyFilter === 'mastered' && !c.mastered) return false;
      return true;
    });
  }, [customFlashcards, selectedDeck, studyFilter]);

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
        // Gently push missed card to the end of this round so the learner sees it again
        const curId = currentCard.id;
        setSessionIds((prev) => {
          const next = [...prev];
          next.push(curId);
          return next;
        });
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
        const text = flipped && hasRussianText(answerText)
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

  const handleSaveImported = () => {
    if (previewDrafts.length === 0) return;
    playCorrectSound();
    const deckClean = deckNameInput.trim();
    const added = addCustomFlashcards(
      previewDrafts.map((d) => ({
        front: d.front,
        back: d.back,
        note: d.note,
        deckName: deckClean || undefined,
      }))
    );
    if (added > 0) {
      notify(
        pickL(
          lang,
          `Saved ${added} flashcards permanently`,
          `Создано ${added} карточ${added === 1 ? 'ка' : added < 5 ? 'ки' : 'ек'} и сохранено навсегда`,
          `已创建并永久保存 ${added} 张闪卡`
        ),
        'success'
      );
      setRawInput('');
      if (deckClean) setSelectedDeck(deckClean);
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
  };

  const handleSwapAllPreview = () => {
    playTapSound();
    setPreviewDrafts((prev) => prev.map((d) => ({...d, front: d.back, back: d.front})));
  };

  const filteredManageCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customFlashcards.filter((c) => {
      if (selectedDeck !== 'ALL' && (c.deckName || '') !== selectedDeck) return false;
      if (!q) return true;
      return (
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        (c.note ?? '').toLowerCase().includes(q) ||
        (c.deckName ?? '').toLowerCase().includes(q)
      );
    });
  }, [customFlashcards, selectedDeck, searchQuery]);

  const masteredCount = useMemo(
    () => customFlashcards.filter((c) => c.mastered).length,
    [customFlashcards]
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Bar: Back + Cloud Sync Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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

      {/* Main Navigation Header + Mode Switcher */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-serif text-xl sm:text-2xl font-bold leading-tight">
                  {pickL(lang, 'Custom Multilingual Flashcards', 'Мои Флешкарточки', '我的多语种闪卡')}
                </h1>
                <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                  {pickL(
                    lang,
                    `Any language pair · ${customFlashcards.length} cards (${masteredCount} mastered)`,
                    `Любые языки · ${customFlashcards.length} карт. (${masteredCount} осв.)`,
                    `任意语言组合 · ${customFlashcards.length} 张卡片（已掌握 ${masteredCount} 张）`
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#F3ECD9]/80 dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setViewMode('play');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'play'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Play', 'Учить', '学习')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('import');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'import'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Paste Words', 'Добавить слова', '添加单词')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                stopSpeech();
                setViewMode('manage');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'manage'
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>
                {pickL(
                  lang,
                  `List (${customFlashcards.length})`,
                  `Список (${customFlashcards.length})`,
                  `词表 (${customFlashcards.length})`
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Play Controls Bar: Прямой/Обратный + Автоозвучка + Перемешать + Фильтр колоды */}
        {viewMode === 'play' && customFlashcards.length > 0 && (
          <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#27332C] flex flex-wrap items-center gap-2">
            {/* Direct vs Reverse Toggle */}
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

            {/* Russian Voice Auto vs Manual */}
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
              title={pickL(
                lang,
                'Toggle Russian auto-pronunciation',
                'Переключить автоматическую озвучку русских слов',
                '切换俄语单词自动朗读'
              )}
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>
                {autoSpeak
                  ? pickL(lang, 'RU Audio: Auto', 'Озвучка РФ: Авто', '俄语朗读：自动')
                  : pickL(lang, 'RU Audio: Manual', 'Озвучка РФ: Вручную', '俄语朗读：手动')}
              </span>
            </button>

            {/* Shuffle */}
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

            {/* Status filter */}
            <select
              value={studyFilter}
              onChange={(e) => setStudyFilter(e.target.value as StudyFilter)}
              aria-label={pickL(lang, 'Filter cards', 'Фильтр карточек', '筛选卡片')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6]"
            >
              <option value="all">
                {pickL(lang, `All (${customFlashcards.length})`, `Все (${customFlashcards.length})`, `全部 (${customFlashcards.length})`)}
              </option>
              <option value="learning">{pickL(lang, 'Learning', 'К изучению', '学习中')}</option>
              <option value="mastered">{pickL(lang, 'Mastered', 'Освоенные', '已掌握')}</option>
            </select>

            {deckNames.length > 0 && (
              <select
                value={selectedDeck}
                onChange={(e) => setSelectedDeck(e.target.value)}
                aria-label={pickL(lang, 'Select deck', 'Выбор набора', '选择词组')}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#222B24] dark:text-[#F4EFE6]"
              >
                <option value="ALL">{pickL(lang, 'All Decks', 'Все наборы', '全部词组')}</option>
                {deckNames.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </section>

      {/* ==================== VIEW 1: SMART IMPORT ==================== */}
      {viewMode === 'import' && (
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                <Sparkles className="w-4 h-4" />
                <span>{pickL(lang, 'Smart Auto-Format Parser', 'Умное распознавание любого формата', '智能多格式自动识别')}</span>
              </div>
              <h2 className="font-serif text-lg font-bold">
                {pickL(
                  lang,
                  'Paste any word list to generate flashcards',
                  'Вставьте пачку слов целиком — карточки создадутся сами',
                  '整批粘贴单词列表 — 自动生成闪卡'
                )}
              </h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  'Automatically splits pairs across different scripts ("Готовить 做饭"), dashes, colons, tabs, lists, or Markdown tables.',
                  'Понимает пробелы между разными языками («Готовить 做饭»), тире, двоеточие, табы из Excel, списки с цифрами и таблицы.',
                  '支持空格分隔（如 “Готовить 做饭”）、破折号、冒号、Excel 制表符、序号列表和 Markdown 表格。'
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
                {pickL(lang, 'Deck name (optional)', 'Название набора (необязательно)', '词组名称（选填）')}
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
                disabled={previewDrafts.length === 0}
                onClick={handleSaveImported}
                className="btn-primary w-full py-2.5 text-xs sm:text-sm disabled:opacity-45"
              >
                <Check className="w-4 h-4" />
                <span>
                  {pickL(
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
              'Paste words in any format:\nГотовить 做饭\nЛюбовь - 爱\nPeace: Мир',
              'Вставьте слова в любом формате, например:\nГотовить 做饭\nПомогать 帮助\n1. Любовь — 爱\nМир: peace\nСлово\tПеревод',
              '以任意格式粘贴单词，例如：\nГотовить 做饭\nПомогать 帮助\n1. Любовь — 爱\nМир: peace\n单词\t释义'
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
                <button
                  type="button"
                  onClick={handleSwapAllPreview}
                  className="btn-secondary text-xs py-1 px-2.5"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{pickL(lang, 'Swap All ↔', 'Поменять местами все ↔', '全部对调正反面 ↔')}</span>
                </button>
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
                      className="col-span-5 px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={card.back}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPreviewDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? {...item, back: val} : item))
                        );
                      }}
                      className="col-span-6 px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs"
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
                  'Tap "Paste Words" and drop in any vocabulary pairs across any languages.',
                  'Нажмите «Добавить слова» и просто вставьте список слов на любых языках — например «Готовить 做饭».',
                  '点击“添加单词”，粘贴任意语言的词对（例如 “Готовить 做饭”）即可开始学习。'
                )}
              </p>
              <button
                type="button"
                onClick={() => setViewMode('import')}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>{pickL(lang, 'Paste Your Words', 'Добавить свои слова', '添加我的单词')}</span>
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
                    {currentCard.deckName ? `${currentCard.deckName} · ` : ''}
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
                    <div className="pt-5 border-t border-[#E7DEC9] dark:border-[#27332C] space-y-2 animate-fadeIn">
                      <div className="font-serif text-2xl sm:text-3xl font-bold text-[#2D6A4F] dark:text-[#66BA93] break-words">
                        {answerText}
                      </div>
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
          <div className="flex flex-wrap items-center justify-between gap-3">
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

            {customFlashcards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  clearCustomFlashcards(selectedDeck === 'ALL' ? undefined : selectedDeck);
                  notify(pickL(lang, 'Cards cleared', 'Карточки удалены', '卡片已清除'), 'info');
                }}
                className="btn-secondary text-xs py-2 px-3 text-rose-700 dark:text-rose-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {selectedDeck === 'ALL'
                    ? pickL(lang, 'Clear All', 'Очистить всё', '清空全部')
                    : pickL(lang, `Delete "${selectedDeck}"`, `Удалить набор «${selectedDeck}»`, `删除“${selectedDeck}”`)}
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
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editFront}
                          onChange={(e) => setEditFront(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs font-semibold"
                        />
                        <input
                          type="text"
                          value={editBack}
                          onChange={(e) => setEditBack(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder={pickL(lang, 'Optional note', 'Заметка / транскрипция', '备注 / 音标（选填）')}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1B231E] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            updateCustomFlashcard(card.id, {
                              front: editFront,
                              back: editBack,
                              note: editNote,
                            });
                            setEditingId(null);
                            playCorrectSound();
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
