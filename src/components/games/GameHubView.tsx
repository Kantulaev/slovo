import React, {useState} from 'react';
import {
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
  ArrowLeft,
  Play,
  Trophy,
} from 'lucide-react';
import {BibleVerseItem, MiniGameId} from '../../types';
import {GAMES_CATALOG, getDailyMixGames} from '../../data/gamesCatalog';
import {SEED_VERSES} from '../../data/seedVerses';
import {parseBollsVerseHtml} from '../../utils/htmlParser';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {useApp} from '../../store/AppContext';
import {MiniGameEngine, MiniGameOutcome} from './MiniGameEngine';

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
};

function pickSampleVerses(): BibleVerseItem[] {
  const shuffled = [...SEED_VERSES].sort(() => Math.random() - 0.5).slice(0, 4);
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

export const GameHubView: React.FC = () => {
  const {gameStats, recordGameResult, profile, markDailyMixDone} = useApp();
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [activeVerses, setActiveVerses] = useState<BibleVerseItem[]>([]);
  const [mixQueue, setMixQueue] = useState<MiniGameId[] | null>(null);
  const [mixStep, setMixStep] = useState(0);
  const [lastResult, setLastResult] = useState<{title: string; score: number; xp: number} | null>(null);

  const today = getTodayKey();
  const dailyMixIds = getDailyMixGames(today);
  const mixAlreadyDone = profile.dailyMixCompletedDate === today;

  const launchSingle = (id: MiniGameId) => {
    setMixQueue(null);
    setLastResult(null);
    setActiveVerses(pickSampleVerses());
    setActiveGame(id);
  };

  const launchDailyMix = () => {
    setLastResult(null);
    setMixQueue([...dailyMixIds]);
    setMixStep(0);
    setActiveVerses(pickSampleVerses());
    setActiveGame(dailyMixIds[0]);
  };

  const handleComplete = (outcome: MiniGameOutcome) => {
    if (!activeGame) return;
    const isMix = Boolean(mixQueue);
    const baseXp = Math.max(15, Math.round(outcome.score * 0.25));
    const earnedXp = isMix ? Math.round(baseXp * 1.5) : baseXp;
    recordGameResult(activeGame, outcome.score, earnedXp);

    if (mixQueue) {
      if (mixStep + 1 < mixQueue.length) {
        const nextIdx = mixStep + 1;
        setMixStep(nextIdx);
        setActiveVerses(pickSampleVerses());
        setActiveGame(mixQueue[nextIdx]);
        return;
      }
      if (!mixAlreadyDone) markDailyMixDone();
      setLastResult({title: 'Ежедневный микс (3 игры)', score: outcome.score, xp: earnedXp + 60});
      setMixQueue(null);
      setActiveGame(null);
      return;
    }

    const meta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    setLastResult({title: meta.titleRu, score: outcome.score, xp: earnedXp});
    setActiveGame(null);
  };

  if (activeGame) {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setActiveGame(null);
              setMixQueue(null);
            }}
            className="btn-ghost text-sm"
          >
            <ArrowLeft className="w-4 h-4" /> К списку игр
          </button>
          {mixQueue && (
            <span className="text-xs font-medium text-[#B87A24] dark:text-[#E3AD54] tabular-nums">
              Ежедневный микс · Игра {mixStep + 1} из {mixQueue.length}
            </span>
          )}
        </div>

        <div className="surface-card p-6">
          <MiniGameEngine
            key={`${activeGame}-${mixStep}`}
            gameId={activeGame}
            verses={activeVerses}
            onComplete={handleComplete}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold">Игровой хаб</h1>
          <p className="text-sm text-[#596460] dark:text-[#98A6A1] mt-1">
            10 тренировок для памяти, аудирования, корней слов и орфографии
          </p>
        </div>
      </div>

      {/* Daily Mix Featured Banner (Single Primary Anchor) */}
      <section className="surface-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#B87A24] dark:text-[#E3AD54]">
            <Sparkles className="w-4 h-4" />
            <span>Подборка дня · +50% XP</span>
          </div>
          <h2 className="font-serif text-2xl font-bold">Ежедневный микс</h2>
          <p className="text-sm text-[#4C5652] dark:text-[#A9B5B0]">
            Сегодня:{' '}
            {dailyMixIds
              .map((id) => GAMES_CATALOG.find((g) => g.id === id)?.titleRu)
              .join(' · ')}
          </p>
        </div>

        <button type="button" onClick={launchDailyMix} className="btn-primary px-6 py-3">
          <Play className="w-4 h-4" />
          <span>{mixAlreadyDone ? 'Сыграть снова' : 'Запустить микс'}</span>
        </button>
      </section>

      {lastResult && (
        <div className="p-4 rounded-xl bg-[#EAF5F2] dark:bg-[#122925] border border-[#145F57]/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-[#B87A24]" />
            <span className="text-sm font-medium">
              {lastResult.title} завершена · Счёт {lastResult.score} · +{lastResult.xp} XP
            </span>
          </div>
          <button type="button" onClick={() => setLastResult(null)} className="text-xs underline cursor-pointer">
            Скрыть
          </button>
        </div>
      )}

      {/* 10 Mini-Games Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {GAMES_CATALOG.map((game) => {
          const Icon = ICON_MAP[game.icon] ?? Puzzle;
          const stat = gameStats[game.id];
          return (
            <article key={game.id} className="surface-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{backgroundColor: game.accent}}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs text-[#596460] dark:text-[#98A6A1]">{game.skillRu}</span>
                </div>
                <h3 className="font-serif text-lg font-bold">{game.titleRu}</h3>
                <p className="text-sm text-[#4C5652] dark:text-[#A9B5B0] leading-relaxed">{game.descRu}</p>
              </div>

              <div className="pt-3 border-t border-[#E5E2DA] dark:border-[#26323A] flex items-center justify-between gap-2">
                <div className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
                  Рекорд: <strong className="text-[#1A201E] dark:text-[#EEF1EE]">{stat?.bestScore ?? 0}</strong> ·
                  Партий: {stat?.plays ?? 0}
                </div>
                <button
                  type="button"
                  onClick={() => launchSingle(game.id)}
                  className="btn-secondary text-xs py-1.5 px-3.5"
                >
                  Играть
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
