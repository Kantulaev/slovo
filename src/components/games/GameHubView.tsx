import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Compass,
  Flame,
  GitBranch,
  Grid2X2,
  Headphones,
  HelpCircle,
  Languages,
  Layers,
  Lightbulb,
  Loader2,
  MapPin,
  Mic,
  PenTool,
  Puzzle,
  RotateCcw,
  ScrollText,
  SearchCheck,
  Shield,
  Shuffle,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {BibleVerseItem, MiniGameId} from '../../types';
import {BRAIN_DOMAIN_META, GAMES_CATALOG} from '../../data/gamesCatalog';
import {SEED_VERSES} from '../../data/seedVerses';
import {formatVerseRef} from '../../data/books';
import {parseBollsVerseHtml} from '../../utils/htmlParser';
import {fetchRandomVerse} from '../../services/bollsApi';
import {applyStressToSentence, stripStress} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';
import {
  BrainDomain,
  computeStarRating,
  DIFFICULTY_CONFIGS,
  GameDifficulty,
} from '../../utils/gameLogic';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {MiniGameEngine, MiniGameOutcome} from './MiniGameEngine';
import {CyrillicSoundLab} from '../course/CyrillicSoundLab';
import {ShadowingStudioModal} from '../common/ShadowingStudioModal';
import {SlavonicBridgeModal} from '../reader/SlavonicBridgeModal';
import {playLessonCompleteFanfare, playTapSound} from '../../utils/soundEffects';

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

const DOMAIN_FILTERS: Array<'all' | BrainDomain> = ['all', 'memory', 'attention', 'auditory', 'logic'];
const DIFFICULTIES: GameDifficulty[] = ['gentle', 'standard', 'scholar'];

export const GameHubView: React.FC = () => {
  const {recordGameResult, jumpToBibleChapter, setActiveTab, settings, t} = useApp();
  const lang = settings.uiLang;
  const isRu = lang === 'ru';
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [activeVerses, setActiveVerses] = useState<BibleVerseItem[]>([]);
  const [domainFilter, setDomainFilter] = useState<'all' | BrainDomain>('all');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('standard');
  const [lastResult, setLastResult] = useState<{
    gameId: MiniGameId | null;
    title: string;
    score: number;
    accuracyPct: number;
    stars: 1 | 2 | 3;
    xp: number;
  } | null>(null);
  const [showSoundLab, setShowSoundLab] = useState(false);
  const [showSlavonicBridge, setShowSlavonicBridge] = useState(false);
  const [shadowVerse, setShadowVerse] = useState<BibleVerseItem | null>(null);
  const [randomVerse, setRandomVerse] = useState<BibleVerseItem | null>(null);
  const [loadingRandom, setLoadingRandom] = useState(false);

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

  const filteredGames = useMemo(
    () => (domainFilter === 'all' ? GAMES_CATALOG : GAMES_CATALOG.filter((g) => g.brainDomain === domainFilter)),
    [domainFilter]
  );

  const launchSingle = (id: MiniGameId) => {
    playTapSound();
    setLastResult(null);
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

    playLessonCompleteFanfare();
    const meta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    setLastResult({
      gameId: activeGame,
      title: pickL(lang, meta.titleEn, meta.titleRu, meta.titleZh),
      score: outcome.score,
      accuracyPct,
      stars,
      xp: baseXp,
    });
    setActiveGame(null);
  };

  if (activeGame) {
    const activeMeta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    const activeDiffCfg = DIFFICULTY_CONFIGS[difficulty];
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

          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="text-[#6B766C] dark:text-[#98A69C]">
              {pickL(
                lang,
                `${activeDiffCfg.label} Mode`,
                `Режим: ${t(`games.${difficulty}`)}`,
                `${activeDiffCfg.labelZh}模式`
              )}
            </span>
            <span style={{color: activeMeta.accent}}>
              {pickL(lang, activeMeta.titleEn, activeMeta.titleRu, activeMeta.titleZh)}
            </span>
          </div>
        </div>

        <div className="surface-card p-5 sm:p-6">
          <MiniGameEngine
            key={`${activeGame}-${sessionSeed}`}
            gameId={activeGame}
            verses={activeVerses}
            difficulty={difficulty}
            onComplete={handleComplete}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + Difficulty Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">{t('games.title')}</h1>

        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#F3ECD9]/80 dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C] self-start md:self-auto">
          {DIFFICULTIES.map((d) => {
            const cfg = DIFFICULTY_CONFIGS[d];
            const active = difficulty === d;
            const diffLabel = d === 'gentle' ? t('games.gentle') : d === 'scholar' ? t('games.scholar') : t('games.standard');
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  playTapSound();
                  setDifficulty(d);
                }}
                title={lang === 'zh' ? cfg.descZh : cfg.desc}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                    : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
                }`}
              >
                {diffLabel} ({cfg.roundsPerSession})
              </button>
            );
          })}
        </div>
      </div>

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

      {/* Compact Domain Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {DOMAIN_FILTERS.map((f) => {
          const active = domainFilter === f;
          const domainLabel =
            f === 'all'
              ? pickL(lang, `All (${GAMES_CATALOG.length})`, `Все (${GAMES_CATALOG.length})`, `全部 (${GAMES_CATALOG.length})`)
              : lang === 'zh'
                ? BRAIN_DOMAIN_META[f].labelZh
                : BRAIN_DOMAIN_META[f].label;
          return (
            <button
              key={f}
              type="button"
              onClick={() => {
                playTapSound();
                setDomainFilter(f);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer border ${
                active
                  ? 'bg-[#2D6A4F] dark:bg-[#388663] text-white border-transparent'
                  : 'bg-[#FFFDF8] dark:bg-[#1A201D] text-[#556157] dark:text-[#A4B2A8] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F]'
              }`}
            >
              {domainLabel}
            </button>
          );
        })}
      </div>

      {/* Compact Icon + Title Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {filteredGames.map((game) => {
          const Icon = ICON_MAP[game.icon] ?? Puzzle;
          const title = pickL(lang, game.titleEn, game.titleRu, game.titleZh);
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => launchSingle(game.id)}
              className="surface-card p-3.5 sm:p-4 flex items-center gap-3 text-left hover:border-[#2D6A4F]/60 hover:-translate-y-0.5 transition cursor-pointer group min-h-[68px]"
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                style={{backgroundColor: game.accent}}
              >
                <Icon className="w-5 h-5" />
              </div>
              <span className="font-serif text-sm sm:text-base font-bold leading-snug line-clamp-2 text-[#222B24] dark:text-[#F4EFE6]">
                {title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact Bottom Discovery Strip: Labs, Slavonic Bridge, Map & Random Verse */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowSoundLab(true);
          }}
          className="surface-card p-3.5 flex items-center gap-3 text-left hover:border-[#2D6A4F] transition cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] flex items-center justify-center shrink-0">
            <Languages className="w-5 h-5" />
          </div>
          <span className="font-serif font-bold text-sm leading-snug">
            {pickL(lang, 'Cyrillic Sound Lab', 'Звуковая лаборатория', '西里尔字母发音室')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShadowVerse(pickSampleVerses(1)[0]);
          }}
          className="surface-card p-3.5 flex items-center gap-3 text-left hover:border-[#D98A2B] transition cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-[#FDF2DF] dark:bg-[#2E2414] text-[#C67B1E] dark:text-[#F2B84B] flex items-center justify-center shrink-0">
            <Mic className="w-5 h-5" />
          </div>
          <span className="font-serif font-bold text-sm leading-snug">
            {pickL(lang, 'Shadowing Studio', 'Теневое чтение', '跟读录音室')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowSlavonicBridge(true);
          }}
          className="surface-card p-3.5 flex items-center gap-3 text-left hover:border-[#9A5E14] transition cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-[#FDF4E2] dark:bg-[#2A2213] text-[#9A5E14] dark:text-[#F2C16B] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <span className="font-serif font-bold text-sm leading-snug">
            {pickL(lang, 'Slavonic Bridge', 'Славянизмы', '教会斯拉夫语词桥')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setActiveTab('map');
          }}
          className="surface-card p-3.5 flex items-center gap-3 text-left hover:border-[#2D6A4F] transition cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <span className="font-serif font-bold text-sm leading-snug">
            {pickL(lang, 'Bible Map', 'Карта Библии', '圣经地图')}
          </span>
        </button>

        <button
          type="button"
          disabled={loadingRandom}
          onClick={handleOpenRandomVerse}
          className="surface-card p-3.5 flex items-center gap-3 text-left hover:border-[#2D6A4F] transition cursor-pointer disabled:opacity-60 col-span-2 sm:col-span-1"
        >
          <div className="w-10 h-10 rounded-xl bg-[#EDF5FA] dark:bg-[#15232E] text-[#256787] dark:text-[#7CC4E8] flex items-center justify-center shrink-0">
            {loadingRandom ? <Loader2 className="w-5 h-5 animate-spin" /> : <Shuffle className="w-5 h-5" />}
          </div>
          <span className="font-serif font-bold text-sm leading-snug">
            {pickL(lang, 'Random Verse', 'Случайный стих', '随机经文')}
          </span>
        </button>
      </section>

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
    </div>
  );
};
