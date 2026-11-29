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
  Languages,
  Mic,
  Play,
  Trophy,
} from 'lucide-react';
import {BibleVerseItem, MiniGameId} from '../../types';
import {GAMES_CATALOG, getDailyMixGames} from '../../data/gamesCatalog';
import {SEED_VERSES} from '../../data/seedVerses';
import {formatVerseRef} from '../../data/books';
import {parseBollsVerseHtml} from '../../utils/htmlParser';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {useApp} from '../../store/AppContext';
import {MiniGameEngine, MiniGameOutcome} from './MiniGameEngine';
import {CyrillicSoundLab} from '../course/CyrillicSoundLab';
import {ShadowingStudioModal} from '../common/ShadowingStudioModal';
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
};

function pickSampleVerses(): BibleVerseItem[] {
  const shuffled = [...SEED_VERSES].sort(() => Math.random() - 0.5).slice(0, 5);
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
  const [showSoundLab, setShowSoundLab] = useState(false);
  const [shadowVerse, setShadowVerse] = useState<BibleVerseItem | null>(null);

  const today = getTodayKey();
  const dailyMixIds = getDailyMixGames(today);
  const mixAlreadyDone = profile.dailyMixCompletedDate === today;

  const launchSingle = (id: MiniGameId) => {
    playTapSound();
    setMixQueue(null);
    setLastResult(null);
    setActiveVerses(pickSampleVerses());
    setActiveGame(id);
  };

  const launchDailyMix = () => {
    playTapSound();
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
      playLessonCompleteFanfare();
      setLastResult({title: 'Daily Mix (3 Games)', score: outcome.score, xp: earnedXp + 60});
      setMixQueue(null);
      setActiveGame(null);
      return;
    }

    playLessonCompleteFanfare();
    const meta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    setLastResult({title: meta.titleEn, score: outcome.score, xp: earnedXp});
    setActiveGame(null);
  };

  if (activeGame) {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveGame(null);
              setMixQueue(null);
            }}
            className="btn-ghost text-sm"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Games
          </button>
          {mixQueue && (
            <span className="text-xs font-semibold text-[#C7791C] dark:text-[#E7AD56] tabular-nums">
              Daily Mix · Game {mixStep + 1} of {mixQueue.length}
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
          <h1 className="font-serif text-3xl font-bold">Scripture Games</h1>
          <p className="text-sm text-[#6B766C] dark:text-[#98A69C] mt-1">
            10 joyful brain workouts for Russian Bible vocabulary, listening, roots, and spelling
          </p>
        </div>
      </div>

      {/* Daily Mix Featured Banner */}
      <section className="surface-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7791C] dark:text-[#E7AD56]">
            <Sparkles className="w-4 h-4" />
            <span>Today&apos;s Blessing Challenge · +50% XP</span>
          </div>
          <h2 className="font-serif text-2xl font-bold">Daily Mix</h2>
          <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4]">
            Today:{' '}
            {dailyMixIds
              .map((id) => GAMES_CATALOG.find((g) => g.id === id)?.titleEn)
              .join(' · ')}
          </p>
        </div>

        <button type="button" onClick={launchDailyMix} className="btn-gold px-6 py-3">
          <Play className="w-4 h-4" />
          <span>{mixAlreadyDone ? 'Play Again' : 'Start Daily Mix'}</span>
        </button>
      </section>

      {/* Sound & Voice Labs Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                33 interactive Russian letters + Look-Alike Pair Trainer
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#2D6A4F] dark:text-[#63C598] shrink-0">Open</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShadowVerse(pickSampleVerses()[0]);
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
                Slow 0.75× phrase echo &amp; gentle pronunciation coach
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#C67B1E] dark:text-[#F2B84B] shrink-0">Practice</span>
        </button>
      </section>

      {lastResult && (
        <div className="p-4 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] border border-[#2D6A4F]/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-[#D98A2B]" />
            <span className="text-sm font-semibold">
              {lastResult.title} complete · Score {lastResult.score} · +{lastResult.xp} XP
            </span>
          </div>
          <button type="button" onClick={() => setLastResult(null)} className="text-xs underline cursor-pointer">
            Dismiss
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
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                    style={{backgroundColor: game.accent}}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-[#6B766C] dark:text-[#98A69C]">{game.skillEn}</span>
                </div>
                <h3 className="font-serif text-lg font-bold">{game.titleEn}</h3>
                <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">{game.descEn}</p>
              </div>

              <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#27332C] flex items-center justify-between gap-2">
                <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                  Best: <strong className="text-[#222B24] dark:text-[#F4EFE6]">{stat?.bestScore ?? 0}</strong> · Plays:{' '}
                  {stat?.plays ?? 0}
                </div>
                <button
                  type="button"
                  onClick={() => launchSingle(game.id)}
                  className="btn-secondary text-xs py-1.5 px-3.5"
                >
                  Play
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {showSoundLab && <CyrillicSoundLab onClose={() => setShowSoundLab(false)} />}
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
