import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Brain,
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
  Mic,
  PenTool,
  Play,
  Puzzle,
  RotateCcw,
  ScrollText,
  SearchCheck,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import {BibleVerseItem, MiniGameId} from '../../types';
import {BRAIN_DOMAIN_META, GAMES_CATALOG, getDailyMixGames} from '../../data/gamesCatalog';
import {SEED_VERSES} from '../../data/seedVerses';
import {formatVerseRef} from '../../data/books';
import {parseBollsVerseHtml} from '../../utils/htmlParser';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {
  BrainDomain,
  computeStarRating,
  DIFFICULTY_CONFIGS,
  GameDifficulty,
} from '../../utils/gameLogic';
import {useApp} from '../../store/AppContext';
import {MiniGameEngine, MiniGameOutcome} from './MiniGameEngine';
import {CyrillicSoundLab} from '../course/CyrillicSoundLab';
import {ShadowingStudioModal} from '../common/ShadowingStudioModal';
import {SlavonicBridgeModal} from '../reader/SlavonicBridgeModal';
import {SecretVerseRiddleCard} from '../gamification/GamificationShowcaseModals';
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
  const {gameStats, recordGameResult, profile, markDailyMixDone, settings, t} = useApp();
  const isRu = settings.uiLang === 'ru';
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [activeVerses, setActiveVerses] = useState<BibleVerseItem[]>([]);
  const [mixQueue, setMixQueue] = useState<MiniGameId[] | null>(null);
  const [mixStep, setMixStep] = useState(0);
  const [domainFilter, setDomainFilter] = useState<'all' | BrainDomain>('all');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('standard');
  const [lastResult, setLastResult] = useState<{
    gameId: MiniGameId | null;
    title: string;
    brainRegion: string;
    score: number;
    accuracyPct: number;
    stars: 1 | 2 | 3;
    xp: number;
  } | null>(null);
  const [showSoundLab, setShowSoundLab] = useState(false);
  const [showSlavonicBridge, setShowSlavonicBridge] = useState(false);
  const [shadowVerse, setShadowVerse] = useState<BibleVerseItem | null>(null);

  const today = getTodayKey();
  const dailyMixIds = useMemo(() => getDailyMixGames(today), [today]);
  const mixAlreadyDone = profile.dailyMixCompletedDate === today;

  const filteredGames = useMemo(
    () => (domainFilter === 'all' ? GAMES_CATALOG : GAMES_CATALOG.filter((g) => g.brainDomain === domainFilter)),
    [domainFilter]
  );

  // Track plays per brain domain so learners see whole-brain balance
  const domainProgress = useMemo(() => {
    const map: Record<BrainDomain, {plays: number; gamesCount: number}> = {
      memory: {plays: 0, gamesCount: 0},
      attention: {plays: 0, gamesCount: 0},
      auditory: {plays: 0, gamesCount: 0},
      logic: {plays: 0, gamesCount: 0},
    };
    for (const g of GAMES_CATALOG) {
      map[g.brainDomain].gamesCount += 1;
      map[g.brainDomain].plays += gameStats[g.id]?.plays ?? 0;
    }
    return map;
  }, [gameStats]);

  const launchSingle = (id: MiniGameId) => {
    playTapSound();
    setMixQueue(null);
    setLastResult(null);
    setActiveVerses(pickSampleVerses(12));
    setSessionSeed((s) => s + 1);
    setActiveGame(id);
  };

  const launchDailyMix = () => {
    playTapSound();
    setLastResult(null);
    setMixQueue([...dailyMixIds]);
    setMixStep(0);
    setActiveVerses(pickSampleVerses(12));
    setSessionSeed((s) => s + 1);
    setActiveGame(dailyMixIds[0]);
  };

  const handleComplete = (outcome: MiniGameOutcome) => {
    if (!activeGame) return;
    const isMix = Boolean(mixQueue);
    const baseXp = Math.max(15, Math.round(outcome.score * 0.25));
    const earnedXp = isMix ? Math.round(baseXp * 1.5) : baseXp;
    const accuracyPct = Math.round(
      (outcome.correctCount / Math.max(1, outcome.totalQuestions)) * 100
    );
    const stars = computeStarRating(accuracyPct);

    recordGameResult(activeGame, outcome.score, earnedXp);

    if (mixQueue) {
      if (mixStep + 1 < mixQueue.length) {
        const nextIdx = mixStep + 1;
        setMixStep(nextIdx);
        setActiveVerses(pickSampleVerses(12));
        setSessionSeed((s) => s + 1);
        setActiveGame(mixQueue[nextIdx]);
        return;
      }
      if (!mixAlreadyDone) markDailyMixDone();
      playLessonCompleteFanfare();
      setLastResult({
        gameId: null,
        title: 'Daily Whole-Brain Mix (3 Regions)',
        brainRegion: 'Memory · Speed · Listening · Logic',
        score: outcome.score,
        accuracyPct,
        stars,
        xp: earnedXp + 60,
      });
      setMixQueue(null);
      setActiveGame(null);
      return;
    }

    playLessonCompleteFanfare();
    const meta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    setLastResult({
      gameId: activeGame,
      title: isRu ? meta.titleRu : meta.titleEn,
      brainRegion: isRu ? meta.skillRu : meta.brainRegionEn,
      score: outcome.score,
      accuracyPct,
      stars,
      xp: earnedXp,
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
              setMixQueue(null);
            }}
            className="btn-ghost text-sm"
          >
            <ArrowLeft className="w-4 h-4" /> {isRu ? 'Назад в Тренажёр мозга' : 'Back to Brain Gym'}
          </button>

          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="text-[#6B766C] dark:text-[#98A69C]">
              {DIFFICULTY_CONFIGS[difficulty].label} Mode
            </span>
            {mixQueue ? (
              <span className="text-[#C7791C] dark:text-[#E7AD56] tabular-nums">
                Daily Mix · {mixStep + 1} / {mixQueue.length}
              </span>
            ) : (
              <span style={{color: activeMeta.accent}}>{isRu ? activeMeta.skillRu : activeMeta.brainDomainEn}</span>
            )}
          </div>
        </div>

        <div className="surface-card p-5 sm:p-6">
          <MiniGameEngine
            key={`${activeGame}-${mixStep}-${sessionSeed}`}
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
    <div className="space-y-6">
      {/* Header + Difficulty Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold">{t('games.title')}</h1>
          <p className="text-sm text-[#6B766C] dark:text-[#98A69C] mt-1">{t('games.subtitle')}</p>
        </div>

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
                title={cfg.desc}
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
        <section className="surface-card p-5 bg-[#E9F5EE]/75 dark:bg-[#142A20]/75 border-[#2D6A4F]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#D98A2B]" />
              <span className="font-serif text-lg font-bold">{lastResult.title} Complete</span>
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
              {lastResult.brainRegion} · Score <strong>{lastResult.score}</strong> · Accuracy{' '}
              <strong>{lastResult.accuracyPct}%</strong> · <strong className="text-[#2D6A4F] dark:text-[#66BA93]">+{lastResult.xp} XP</strong>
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
              Done
            </button>
          </div>
        </section>
      )}

      {/* Daily Whole-Brain Mix Banner (3 Distinct Cognitive Domains) */}
      <section className="surface-card p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7791C] dark:text-[#E7AD56]">
            <Sparkles className="w-4 h-4" />
            <span>3 Distinct Cognitive Areas · +50% XP</span>
          </div>
          <h2 className="font-serif text-2xl font-bold">{t('games.dailyMix')}</h2>
          <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4]">
            {dailyMixIds
              .map((id) => {
                const g = GAMES_CATALOG.find((item) => item.id === id);
                if (!g) return id;
                return isRu
                  ? `${g.titleRu} (${g.skillRu})`
                  : `${g.titleEn} (${g.brainDomainEn.split('&')[0].trim()})`;
              })
              .join('  →  ')}
          </p>
        </div>

        <button type="button" onClick={launchDailyMix} className="btn-gold px-6 py-3 shrink-0">
          <Play className="w-4 h-4" />
          <span>{t('games.playNow')}</span>
        </button>
      </section>

      {/* Daily Secret Verse Riddle */}
      <SecretVerseRiddleCard />

      {/* Whole-Brain Domain Coverage + Filter Bar */}
      <section className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(['memory', 'attention', 'auditory', 'logic'] as BrainDomain[]).map((dom) => {
            const info = BRAIN_DOMAIN_META[dom];
            const stats = domainProgress[dom];
            const active = domainFilter === dom;
            return (
              <button
                key={dom}
                type="button"
                onClick={() => {
                  playTapSound();
                  setDomainFilter(active ? 'all' : dom);
                }}
                className={`surface-card p-3.5 text-left transition cursor-pointer space-y-1 ${
                  active ? 'ring-2 ring-[#2D6A4F] dark:ring-[#66BA93]' : 'hover:border-[#2D6A4F]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{color: info.color}}>
                    {info.label}
                  </span>
                  <span className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                    {stats.plays} plays
                  </span>
                </div>
                <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] leading-snug">
                  {info.subtitle}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {DOMAIN_FILTERS.map((f) => {
            const active = domainFilter === f;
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
                {f === 'all' ? `All ${GAMES_CATALOG.length} Games` : BRAIN_DOMAIN_META[f].label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 10 Mini-Games Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredGames.map((game) => {
          const Icon = ICON_MAP[game.icon] ?? Puzzle;
          const stat = gameStats[game.id];
          return (
            <article
              key={game.id}
              className="surface-card p-5 flex flex-col justify-between gap-4 hover:border-[#2D6A4F]/50 transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                    style={{backgroundColor: game.accent}}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="text-right min-w-0">
                    <div className="text-xs font-semibold truncate" style={{color: game.accent}}>
                      {isRu ? game.skillRu : game.brainDomainEn}
                    </div>
                    <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                      {game.brainRegionEn}
                    </div>
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-lg font-bold">{isRu ? game.titleRu : game.titleEn}</h3>
                  <span className="text-xs font-medium text-[#6B766C] dark:text-[#98A69C] truncate">
                    {isRu ? game.titleEn : game.titleRu}
                  </span>
                </div>
                <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
                  {isRu ? game.descRu : game.descEn}
                </p>
                <div className="flex items-start gap-1.5 text-[11px] text-[#556157] dark:text-[#A4B2A8] pt-0.5">
                  <Brain className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{color: game.accent}} />
                  <span>{game.cognitiveBenefitEn}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#27332C] flex items-center justify-between gap-2">
                <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                  Best: <strong className="text-[#222B24] dark:text-[#F4EFE6]">{stat?.bestScore ?? 0}</strong> · Plays:{' '}
                  {stat?.plays ?? 0}
                </div>
                <button
                  type="button"
                  onClick={() => launchSingle(game.id)}
                  className="btn-primary text-xs py-1.5 px-3.5"
                >
                  <Play className="w-3.5 h-3.5" /> {t('games.playNow')}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Sound, Voice & Slavonic Labs Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowSoundLab(true);
          }}
          className="surface-card p-4 flex items-center justify-between gap-4 text-left hover:border-[#2D6A4F] transition cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] flex items-center justify-center shrink-0">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm">Cyrillic Sound Lab</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                33 Russian letters + Look-Alike Pairs
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#2D6A4F] dark:text-[#63C598] shrink-0">Open</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShadowVerse(pickSampleVerses(1)[0]);
          }}
          className="surface-card p-4 flex items-center justify-between gap-4 text-left hover:border-[#D98A2B] transition cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FDF2DF] dark:bg-[#2E2414] text-[#C67B1E] dark:text-[#F2B84B] flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm">Shadowing Studio</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                0.75× echo &amp; voice A/B comparison
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#C67B1E] dark:text-[#F2B84B] shrink-0">Practice</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowSlavonicBridge(true);
          }}
          className="surface-card p-4 flex items-center justify-between gap-4 text-left hover:border-[#9A5E14] transition cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FDF4E2] dark:bg-[#2A2213] text-[#9A5E14] dark:text-[#F2C16B] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm">Slavonic Bridge</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                SYNOD archaic words ↔ Modern NRT/BTI
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#9A5E14] dark:text-[#F2C16B] shrink-0">Explore</span>
        </button>
      </section>

      {showSoundLab && <CyrillicSoundLab onClose={() => setShowSoundLab(false)} />}
      {showSlavonicBridge && <SlavonicBridgeModal onClose={() => setShowSlavonicBridge(false)} />}
      {shadowVerse && (
        <ShadowingStudioModal
          ruText={shadowVerse.ruText}
          enText={shadowVerse.parallelText}
          refLabel={formatVerseRef(shadowVerse.book, shadowVerse.chapter, shadowVerse.verse, 'en')}
          onClose={() => setShadowVerse(null)}
        />
      )}
    </div>
  );
};
