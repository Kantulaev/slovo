import React, {Suspense, lazy, useEffect, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Clock,
  Compass,
  Crosshair,
  Flame,
  FlaskConical,
  GitBranch,
  Grid2X2,
  Grid3X3,
  Headphones,
  HelpCircle,
  Languages,
  Layers,
  Lightbulb,
  Loader2,
  Map as MapIcon,
  MapPin,
  Mic,
  PenTool,
  Puzzle,
  RotateCcw,
  ScrollText,
  SearchCheck,
  Shield,
  Shuffle,
  Smile,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {BibleVerseItem, MiniGameId} from '../../types';
import {FLASHCARD_WORD_GAME_IDS, GAMES_CATALOG} from '../../data/gamesCatalog';
import {SEED_VERSES} from '../../data/seedVerses';
import {formatVerseRef} from '../../data/books';
import {parseBollsVerseHtml} from '../../utils/htmlParser';
import {fetchRandomVerse} from '../../services/bollsApi';
import {applyStressToSentence, stripStress} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';
import {
  computeStarRating,
  GameDifficulty,
} from '../../utils/gameLogic';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {
  buildFolderHierarchy,
  cardMatchesDeckSelection,
  splitDeckPath,
} from '../../utils/flashcardFolders';
import {
  getFolderMemorySummary,
  getMemoryTier,
  onFlashcardMemoryChanged,
} from '../../utils/flashcardAnkiEngine';
import type {MiniGameOutcome} from './MiniGameEngine';
import {playLessonCompleteFanfare, playTapSound} from '../../utils/soundEffects';

const MiniGameEngine = lazy(() =>
  import('./MiniGameEngine').then((m) => ({default: m.MiniGameEngine}))
);
const CyrillicSoundLab = lazy(() =>
  import('../course/CyrillicSoundLab').then((m) => ({default: m.CyrillicSoundLab}))
);
const ShadowingStudioModal = lazy(() =>
  import('../common/ShadowingStudioModal').then((m) => ({default: m.ShadowingStudioModal}))
);
const SlavonicBridgeModal = lazy(() =>
  import('../reader/SlavonicBridgeModal').then((m) => ({default: m.SlavonicBridgeModal}))
);

const ICON_MAP: Record<string, React.FC<{className?: string}>> = {
  Puzzle,
  Headphones,
  Zap,
  Grid2X2,
  ScrollText,
  GitBranch,
  PenTool,
  Volume2,
  Target,
  SearchCheck,
  Sparkles,
  Flame,
  Shield,
  Layers,
  Clock,
  HelpCircle,
  Compass,
  Lightbulb,
  Building2,
  Map: MapIcon,
  Grid3X3,
  FlaskConical,
  Crosshair,
  Smile,
};

function pickSampleVerses(count = 12): BibleVerseItem[] {
  const shuffled = [...SEED_VERSES].sort(() => Math.random() - 0.5).slice(0, count);
  return shuffled.map((s) => {
    const parsed = parseBollsVerseHtml(s.ru);
    return {
      book: s.book,
      chapter: s.chapter,
      verse: s.verse,
      ruText: parsed.plainText,
      ruTokens: parsed.tokens,
      parallelText: s.en,
      parallelDir: 'ltr',
    };
  });
}

const GAMES_SOURCE_KEY = 'slovo_games_deck_source_v1';

export const GameHubView: React.FC = () => {
  const {ready, customFlashcards, recordGameResult, jumpToBibleChapter, setActiveTab, settings, t} = useApp();
  const lang = settings.uiLang;
  const isRu = lang === 'ru';
  const defaultDifficulty: GameDifficulty = 'standard'; // Now defaults to 10 rounds everywhere
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [activeVerses, setActiveVerses] = useState<BibleVerseItem[]>([]);
  const [memoryVersion, setMemoryVersion] = useState(0);
  const [selectedSource, setSelectedSource] = useState<string>(() => {
    try {
      return localStorage.getItem(GAMES_SOURCE_KEY) || 'BIBLE';
    } catch {
      return 'BIBLE';
    }
  });
  const [lastResult, setLastResult] = useState<{
    gameId: MiniGameId | null;
    title: string;
    score: number;
    accuracyPct: number;
    stars: 1 | 2 | 3;
    xp: number;
    memoryGain?: number;
  } | null>(null);
  const [preGameAvgPct, setPreGameAvgPct] = useState<number | null>(null);
  const [showSoundLab, setShowSoundLab] = useState(false);
  const [showSlavonicBridge, setShowSlavonicBridge] = useState(false);
  const [shadowVerse, setShadowVerse] = useState<BibleVerseItem | null>(null);
  const [randomVerse, setRandomVerse] = useState<BibleVerseItem | null>(null);
  const [loadingRandom, setLoadingRandom] = useState(false);

  const defaultDeckLabel = pickL(lang, 'General Deck', 'Общая колода', '默认词组');

  useEffect(() => {
    return onFlashcardMemoryChanged(() => setMemoryVersion((v) => v + 1));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(GAMES_SOURCE_KEY, selectedSource);
    } catch {
      // Ignore storage error
    }
  }, [selectedSource]);

  const {topFolders} = React.useMemo(
    () => buildFolderHierarchy(customFlashcards, defaultDeckLabel),
    [customFlashcards, defaultDeckLabel]
  );

  const selectedSourceCards = React.useMemo(() => {
    if (selectedSource === 'BIBLE') return [];
    if (selectedSource === 'ALL') return customFlashcards;
    return customFlashcards.filter((c) => cardMatchesDeckSelection(c, selectedSource));
  }, [customFlashcards, selectedSource]);

  // Only reset if app finished loading flashcards and chosen folder truly no longer exists
  useEffect(() => {
    if (!ready || customFlashcards.length === 0) return;
    if (selectedSource !== 'BIBLE' && selectedSource !== 'ALL' && selectedSourceCards.length === 0) {
      setSelectedSource('BIBLE');
    }
  }, [ready, customFlashcards.length, selectedSource, selectedSourceCards.length]);

  const isFlashcardWordMode = selectedSource !== 'BIBLE' && selectedSourceCards.length > 0;
  const part1Games = React.useMemo(
    () =>
      isFlashcardWordMode
        ? GAMES_CATALOG.filter((g) => g.part !== 2 && FLASHCARD_WORD_GAME_IDS.has(g.id))
        : GAMES_CATALOG.filter((g) => g.part !== 2),
    [isFlashcardWordMode]
  );
  const part2Games = React.useMemo(
    () => (isFlashcardWordMode ? GAMES_CATALOG.filter((g) => g.part === 2) : []),
    [isFlashcardWordMode]
  );

  const sourceMemorySummary = React.useMemo(() => {
    void memoryVersion;
    if (selectedSourceCards.length === 0) return null;
    return getFolderMemorySummary(selectedSourceCards);
  }, [selectedSourceCards, memoryVersion]);

  const selectedSourceLabel = React.useMemo(() => {
    if (selectedSource === 'BIBLE') return pickL(lang, 'Bible Vocabulary', 'Библейский словарь', '圣经词汇');
    if (selectedSource === 'ALL') return pickL(lang, 'All Flashcards', 'Все карточки', '全部闪卡');
    if (selectedSource.startsWith('FOLDER:')) return selectedSource.slice('FOLDER:'.length);
    return splitDeckPath(selectedSource).child || selectedSource;
  }, [selectedSource, lang]);

  const handleOpenRandomVerse = async () => {
    playTapSound();
    setLoadingRandom(true);
    try {
      const parCode =
        settings.parallelTranslation === 'NONE' ? settings.ruTranslation : settings.parallelTranslation;
      const v = await fetchRandomVerse(settings.ruTranslation, parCode);
      setRandomVerse(v);
    } finally {
      setLoadingRandom(false);
    }
  };

  const launchSingle = (id: MiniGameId) => {
    playTapSound();
    setLastResult(null);
    setPreGameAvgPct(
      selectedSourceCards.length > 0 ? getFolderMemorySummary(selectedSourceCards).avgPct : null
    );
    setActiveVerses(pickSampleVerses(12));
    setSessionSeed((s) => s + 1);
    setActiveGame(id);
  };

  useEffect(() => {
    try {
      const pending = window.sessionStorage.getItem('slovo_pending_game_id') as MiniGameId | null;
      if (pending && GAMES_CATALOG.some((g) => g.id === pending)) {
        window.sessionStorage.removeItem('slovo_pending_game_id');
        setLastResult(null);
        setActiveVerses(pickSampleVerses(12));
        setSessionSeed((s) => s + 1);
        setActiveGame(pending);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleComplete = (outcome: MiniGameOutcome) => {
    if (!activeGame) return;
    const baseXp = Math.max(15, Math.round(outcome.score * 0.25));
    const accuracyPct = Math.round(
      (outcome.correctCount / Math.max(1, outcome.totalQuestions)) * 100
    );
    const stars = computeStarRating(accuracyPct);

    recordGameResult(activeGame, outcome.score, baseXp);

    let memoryGain: number | undefined;
    if (preGameAvgPct !== null && selectedSourceCards.length > 0) {
      const postAvg = getFolderMemorySummary(selectedSourceCards).avgPct;
      memoryGain = postAvg - preGameAvgPct;
    }

    playLessonCompleteFanfare();
    const meta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    setLastResult({
      gameId: activeGame,
      title: pickL(lang, meta.titleEn, meta.titleRu, meta.titleZh),
      score: outcome.score,
      accuracyPct,
      stars,
      xp: baseXp,
      memoryGain,
    });
    setActiveGame(null);
  };

  if (activeGame) {
    const activeMeta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveGame(null);
            }}
            className="btn-ghost text-sm"
          >
            <ArrowLeft className="w-4 h-4" />{' '}
            {pickL(lang, 'Back to Games', 'Назад к играм', '返回游戏')}
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
            {selectedSourceCards.length > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] truncate max-w-[160px]">
                {selectedSourceLabel}
              </span>
            )}
            <span style={{color: activeMeta.accent}} className="truncate">
              {pickL(lang, activeMeta.titleEn, activeMeta.titleRu, activeMeta.titleZh)}
            </span>
          </div>
        </div>

        <div className="surface-card p-4 sm:p-6">
          <Suspense
            fallback={
              <div className="py-12 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#2D6A4F] dark:text-[#66BA93]" />
              </div>
            }
          >
            <MiniGameEngine
              key={`${activeGame}-${sessionSeed}-${selectedSource}`}
              gameId={activeGame}
              verses={activeVerses}
              customCards={selectedSourceCards}
              difficulty={defaultDifficulty}
              onComplete={handleComplete}
            />
          </Suspense>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Top Flashcard Folder / Subfolder Source Selector */}
      <section className="surface-card p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <label
              htmlFor="games-deck-source"
              className="block text-[10px] sm:text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C]"
            >
              {pickL(lang, 'Word Source (syncs 0–100% memory)', 'Слова для игр (качают % памяти)', '游戏词库来源（同步 0–100% 记忆）')}
            </label>
            <select
              id="games-deck-source"
              value={selectedSource}
              onChange={(e) => {
                playTapSound();
                setSelectedSource(e.target.value);
              }}
              className="w-full sm:max-w-md mt-0.5 px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-[#222B24] dark:text-[#F4EFE6]"
            >
              <option value="BIBLE">
                📖 {pickL(lang, 'Bible Vocabulary (Default)', 'Библейский словарь (по умолчанию)', '圣经词汇（默认）')}
              </option>
              {customFlashcards.length > 0 && (
                <option value="ALL">
                  🗂️ {pickL(lang, `All Flashcards (${customFlashcards.length})`, `Все карточки (${customFlashcards.length})`, `全部闪卡 (${customFlashcards.length})`)}
                </option>
              )}
              {topFolders.map((folder) =>
                folder.isParentFolder ? (
                  <optgroup key={folder.id} label={`📁 ${folder.label}`}>
                    <option value={folder.id}>
                      {pickL(
                        lang,
                        `Whole folder: ${folder.label} (${folder.cards.length})`,
                        `Вся папка: ${folder.label} (${folder.cards.length})`,
                        `整个文件夹：${folder.label} (${folder.cards.length})`
                      )}
                    </option>
                    {folder.subdecks.map((sub, idx) => (
                      <option key={sub.key} value={sub.key}>
                        {'  '}└ {idx + 1}. {sub.label} ({sub.cards.length})
                      </option>
                    ))}
                  </optgroup>
                ) : (
                  <option key={folder.id} value={folder.subdecks[0]?.key ?? folder.id}>
                    📁 {folder.label} ({folder.cards.length})
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        {sourceMemorySummary ? (
          <div className="flex items-center gap-2 shrink-0 pl-10 sm:pl-0">
            {(() => {
              const tier = getMemoryTier(sourceMemorySummary.avgPct, lang);
              return (
                <div className="flex items-center gap-2">
                  <div className="text-right tabular-nums">
                    <div className="text-xs font-bold text-[#222B24] dark:text-[#F4EFE6]">
                      {pickL(lang, 'Memory', 'Память', '记忆')}: {sourceMemorySummary.avgPct}%
                    </div>
                    <div className="text-[10px] text-[#6B766C] dark:text-[#98A69C]">
                      {pickL(
                        lang,
                        `${selectedSourceCards.length} words · ${sourceMemorySummary.dueCount} due`,
                        `${selectedSourceCards.length} сл. · повторить ${sourceMemorySummary.dueCount}`,
                        `${selectedSourceCards.length} 词 · 待巩固 ${sourceMemorySummary.dueCount}`
                      )}
                    </div>
                  </div>
                  <div className="w-16 sm:w-20 h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{width: `${sourceMemorySummary.avgPct}%`, backgroundColor: tier.barColor}}
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C] pl-10 sm:pl-0 shrink-0 tabular-nums">
            {pickL(lang, '10 rounds / game', '10 раундов', '每局 10 轮')}
          </div>
        )}
      </section>

      {/* Post-Game Victory Summary Card */}
      {lastResult && (
        <section className="surface-card p-4 bg-[#E9F5EE]/75 dark:bg-[#142A20]/75 border-[#2D6A4F]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#D98A2B]" />
              <span className="font-serif text-base font-bold">{lastResult.title}</span>
              <span className="flex items-center gap-0.5 text-[#D98A2B]" aria-label={`${lastResult.stars} of 3 stars`}>
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${n <= lastResult.stars ? 'fill-[#D98A2B] text-[#D98A2B]' : 'opacity-25'}`}
                  />
                ))}
              </span>
            </div>
            <div className="text-xs text-[#4F5B52] dark:text-[#B1BDB4] tabular-nums">
              {pickL(lang, 'Score', 'Счёт', '得分')} <strong>{lastResult.score}</strong> ·{' '}
              {pickL(lang, 'Accuracy', 'Точность', '准确率')} <strong>{lastResult.accuracyPct}%</strong> ·{' '}
              <strong className="text-[#2D6A4F] dark:text-[#66BA93]">+{lastResult.xp} XP</strong>
              {typeof lastResult.memoryGain === 'number' && lastResult.memoryGain !== 0 && (
                <>
                  {' '}
                  ·{' '}
                  <strong className="text-[#2D6A4F] dark:text-[#66BA93]">
                    {pickL(lang, 'Folder memory', 'Память папки', '词组记忆')}{' '}
                    {lastResult.memoryGain > 0 ? `+${lastResult.memoryGain}%` : `${lastResult.memoryGain}%`}
                  </strong>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {lastResult.gameId && (
              <button
                type="button"
                onClick={() => launchSingle(lastResult.gameId!)}
                className="btn-primary text-xs py-2 px-3.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {t('games.playAgain')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setLastResult(null)}
              className="btn-secondary text-xs py-2 px-3"
            >
              {pickL(lang, 'Done', 'Готово', '完成')}
            </button>
          </div>
        </section>
      )}

      {/* Compact Icon + Title Cards Grid Immediately at Top (Part 1) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {part1Games.map((game) => {
          const Icon = ICON_MAP[game.icon] ?? Puzzle;
          const title = pickL(lang, game.titleEn, game.titleRu, game.titleZh);
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => launchSingle(game.id)}
              className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-left hover:border-[#2D6A4F]/60 hover:-translate-y-0.5 transition cursor-pointer group min-h-[82px] sm:min-h-[68px] min-w-0"
            >
              <div
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                style={{backgroundColor: game.accent}}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <span className="font-serif text-[13px] sm:text-sm lg:text-base font-bold leading-tight text-[#222B24] dark:text-[#F4EFE6] break-words w-full min-w-0">
                {title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Part 2: New Creative Flashcard Word Games (shown cleanly below Part 1 in Flashcard Mode) */}
      {isFlashcardWordMode && part2Games.length > 0 && (
        <section className="space-y-2.5 pt-2 border-t border-[#E7DEC9] dark:border-[#27332C]">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D98A2B] shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-[#222B24] dark:text-[#F4EFE6]">
                {pickL(
                  lang,
                  'Part 2 · Flashcard Arcade',
                  'Часть 2 · Аркада для карточек',
                  '第二部分 · 词卡创意挑战'
                )}
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C] tabular-nums">
              {part2Games.length}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {part2Games.map((game) => {
              const Icon = ICON_MAP[game.icon] ?? Sparkles;
              const title = pickL(lang, game.titleEn, game.titleRu, game.titleZh);
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => launchSingle(game.id)}
                  className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-left hover:border-[#D98A2B]/70 hover:-translate-y-0.5 transition cursor-pointer group min-h-[82px] sm:min-h-[68px] min-w-0"
                >
                  <div
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                    style={{backgroundColor: game.accent}}
                  >
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="font-serif text-[13px] sm:text-sm lg:text-base font-bold leading-tight text-[#222B24] dark:text-[#F4EFE6] break-words w-full min-w-0">
                    {title}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Bottom Discovery Strip: Bible Labs & Random Verse (Bible mode only) */}
      {!isFlashcardWordMode && (
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowSoundLab(true);
          }}
          className="surface-card p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-left hover:border-[#2D6A4F] transition cursor-pointer min-w-0"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] flex items-center justify-center shrink-0">
            <Languages className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="font-serif font-bold text-[13px] sm:text-sm leading-tight break-words w-full min-w-0">
            {pickL(lang, 'Cyrillic Sound Lab', 'Звуковая лаборатория', '西里尔字母发音室')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShadowVerse(pickSampleVerses(1)[0]);
          }}
          className="surface-card p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-left hover:border-[#D98A2B] transition cursor-pointer min-w-0"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#FDF2DF] dark:bg-[#2E2414] text-[#C67B1E] dark:text-[#F2B84B] flex items-center justify-center shrink-0">
            <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="font-serif font-bold text-[13px] sm:text-sm leading-tight break-words w-full min-w-0">
            {pickL(lang, 'Shadowing Studio', 'Теневое чтение', '跟读录音室')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowSlavonicBridge(true);
          }}
          className="surface-card p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-left hover:border-[#9A5E14] transition cursor-pointer min-w-0"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#FDF4E2] dark:bg-[#2A2213] text-[#9A5E14] dark:text-[#F2C16B] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="font-serif font-bold text-[13px] sm:text-sm leading-tight break-words w-full min-w-0">
            {pickL(lang, 'Slavonic Bridge', 'Славянизмы', '教会斯拉夫语词桥')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setActiveTab('map');
          }}
          className="surface-card p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-left hover:border-[#2D6A4F] transition cursor-pointer min-w-0"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="font-serif font-bold text-[13px] sm:text-sm leading-tight break-words w-full min-w-0">
            {pickL(lang, 'Bible Map', 'Карта Библии', '圣经地图')}
          </span>
        </button>

        <button
          type="button"
          disabled={loadingRandom}
          onClick={handleOpenRandomVerse}
          className="surface-card p-3 sm:p-3.5 flex flex-row items-center gap-2.5 sm:gap-3 text-left hover:border-[#2D6A4F] transition cursor-pointer disabled:opacity-60 col-span-2 sm:col-span-1 min-w-0"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#EDF5FA] dark:bg-[#15232E] text-[#256787] dark:text-[#7CC4E8] flex items-center justify-center shrink-0">
            {loadingRandom ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> : <Shuffle className="w-4 h-4 sm:w-5 sm:h-5" />}
          </div>
          <span className="font-serif font-bold text-[13px] sm:text-sm leading-tight break-words min-w-0">
            {pickL(lang, 'Random Verse', 'Случайный стих', '随机经文')}
          </span>
        </button>
      </section>
      )}

      {randomVerse && (
        <section className="surface-card p-5 bg-[#FDF4E2]/70 dark:bg-[#261F13] border-[#E7AD56]/60 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#9A5E14] dark:text-[#E7AD56]">
              {pickL(lang, 'Random Verse', 'Случайный стих', '随机经文')} ·{' '}
              {formatVerseRef(
                randomVerse.book,
                randomVerse.chapter,
                randomVerse.verse,
                lang === 'zh' ? 'zh' : isRu ? 'ru' : 'en'
              )}
            </span>
            <button
              type="button"
              onClick={() => setRandomVerse(null)}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              aria-label="Hide random verse"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="font-serif text-lg leading-relaxed">
            {settings.showStressMarks
              ? applyStressToSentence(randomVerse.ruText)
              : stripStress(randomVerse.ruText)}
          </p>
          {settings.parallelTranslation !== 'NONE' && randomVerse.parallelText && (
            <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4]">{randomVerse.parallelText}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleOpenRandomVerse}
              disabled={loadingRandom}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Another', 'Ещё стих', '换一条')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                void speakRussian(randomVerse.ruText, {
                  rate: settings.ttsRate,
                  voiceName: settings.ttsVoiceName,
                });
              }}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Listen', 'Слушать', '朗读')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                jumpToBibleChapter(randomVerse.book, randomVerse.chapter, randomVerse.verse);
              }}
              className="btn-primary text-xs py-1.5 px-3"
            >
              <span>{pickL(lang, 'Open in Bible', 'Открыть в Библии', '在圣经中打开')}</span>
            </button>
          </div>
        </section>
      )}

      <Suspense fallback={null}>
        {showSoundLab && <CyrillicSoundLab onClose={() => setShowSoundLab(false)} />}
        {showSlavonicBridge && <SlavonicBridgeModal onClose={() => setShowSlavonicBridge(false)} />}
        {shadowVerse && (
          <ShadowingStudioModal
            ruText={shadowVerse.ruText}
            enText={shadowVerse.parallelText}
            refLabel={formatVerseRef(
              shadowVerse.book,
              shadowVerse.chapter,
              shadowVerse.verse,
              lang === 'zh' ? 'zh' : isRu ? 'ru' : 'en'
            )}
            onClose={() => setShadowVerse(null)}
          />
        )}
      </Suspense>
    </div>
  );
};
