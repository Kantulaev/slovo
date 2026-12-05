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
  Plus,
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
import {BRAIN_DOMAIN_META, GAMES_CATALOG} from '../../data/gamesCatalog';
import {SEED_VERSES} from '../../data/seedVerses';
import {formatVerseRef} from '../../data/books';
import {parseBollsVerseHtml} from '../../utils/htmlParser';
import {
  BrainDomain,
  computeStarRating,
  DIFFICULTY_CONFIGS,
  GameDifficulty,
} from '../../utils/gameLogic';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {MiniGameEngine, MiniGameOutcome} from './MiniGameEngine';
import {CustomFlashcardsGame} from './CustomFlashcardsGame';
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
  const {gameStats, recordGameResult, customFlashcards, settings, t} = useApp();
  const lang = settings.uiLang;
  const isRu = lang === 'ru';
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [flashcardsMode, setFlashcardsMode] = useState<'play' | 'import' | null>(null);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [activeVerses, setActiveVerses] = useState<BibleVerseItem[]>([]);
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
      brainRegion: pickL(lang, meta.brainRegionEn, meta.skillRu, meta.brainRegionZh),
      score: outcome.score,
      accuracyPct,
      stars,
      xp: baseXp,
    });
    setActiveGame(null);
  };

  if (flashcardsMode) {
    return (
      <CustomFlashcardsGame
        initialView={flashcardsMode}
        onBack={() => setFlashcardsMode(null)}
      />
    );
  }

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
            {pickL(lang, 'Back to Brain Gym', 'Назад в Тренажёр мозга', '返回大脑训练营')}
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
              {pickL(lang, activeMeta.brainDomainEn, activeMeta.skillRu, activeMeta.skillZh)}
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
        <section className="surface-card p-5 bg-[#E9F5EE]/75 dark:bg-[#142A20]/75 border-[#2D6A4F]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#D98A2B]" />
              <span className="font-serif text-lg font-bold">
                {pickL(
                  lang,
                  `${lastResult.title} Complete`,
                  `${lastResult.title}: завершено`,
                  `${lastResult.title} 完成`
                )}
              </span>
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
              {lastResult.brainRegion} · {pickL(lang, 'Score', 'Счёт', '得分')} <strong>{lastResult.score}</strong> ·{' '}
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

      {/* Standalone Featured Card at Top: Custom Multilingual Flashcards */}
      <section className="surface-card p-5 sm:p-6 bg-gradient-to-br from-[#FFFDF8] to-[#E9F5EE]/65 dark:from-[#19221D] dark:to-[#13291F] border-[#2D6A4F]/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
            <Layers className="w-4 h-4" />
            <span>
              {pickL(
                lang,
                'Any Languages · Forward & Reverse · Russian Voice',
                'Любые языки · Прямой и обратный режим · Автоозвучка РФ',
                '任意语言 · 正向与反向模式 · 俄语语音朗读'
              )}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#2D6A4F]/12 dark:bg-[#66BA93]/15 tabular-nums">
              {customFlashcards.length} {pickL(lang, 'cards', 'карт.', '张')}
            </span>
          </div>
          <h2 className="font-serif text-2xl font-bold">
            {pickL(lang, 'My Custom Flashcards', 'Флешкарточки по вашим словам', '我的自定义闪卡')}
          </h2>
          <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4]">
            {pickL(
              lang,
              'Paste word lists in any format (e.g. "Готовить 做饭") — cards auto-split and save permanently to your account.',
              'Вставьте список слов в любом формате (например «Готовить 做饭») — карточки создадутся сами и сохранятся в аккаунт навсегда.',
              '以任意格式粘贴词表（例如“Готовить 做饭”）— 系统会自动拆分生成闪卡并永久保存至您的账号。'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setFlashcardsMode('import');
            }}
            className="btn-secondary px-4 py-2.5 text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{pickL(lang, 'Paste Words', 'Добавить слова', '添加单词')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setFlashcardsMode(customFlashcards.length > 0 ? 'play' : 'import');
            }}
            className="btn-primary px-5 py-2.5 text-xs sm:text-sm"
          >
            <Play className="w-4 h-4" />
            <span>{pickL(lang, 'Open Flashcards', 'Открыть карточки', '打开闪卡')}</span>
          </button>
        </div>
      </section>

      {/* Compact Domain Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {DOMAIN_FILTERS.map((f) => {
          const active = domainFilter === f;
          const domainLabel =
            f === 'all'
              ? pickL(
                  lang,
                  `All ${GAMES_CATALOG.length} Games`,
                  `Все ${GAMES_CATALOG.length} игр`,
                  `全部 ${GAMES_CATALOG.length} 款游戏`
                )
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

      {/* Mini-Games Grid */}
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
                      {pickL(lang, game.brainDomainEn, game.skillRu, game.skillZh)}
                    </div>
                    <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                      {lang === 'zh' ? game.brainRegionZh : game.brainRegionEn}
                    </div>
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-lg font-bold">
                    {pickL(lang, game.titleEn, game.titleRu, game.titleZh)}
                  </h3>
                  <span className="text-xs font-medium text-[#6B766C] dark:text-[#98A69C] truncate">
                    {isRu ? game.titleEn : game.titleRu}
                  </span>
                </div>
                <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
                  {pickL(lang, game.descEn, game.descRu, game.descZh)}
                </p>
                <div className="flex items-start gap-1.5 text-[11px] text-[#556157] dark:text-[#A4B2A8] pt-0.5">
                  <Brain className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{color: game.accent}} />
                  <span>{lang === 'zh' ? game.cognitiveBenefitZh : game.cognitiveBenefitEn}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#27332C] flex items-center justify-between gap-2">
                <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                  {pickL(lang, 'Best', 'Рекорд', '最高')}:{' '}
                  <strong className="text-[#222B24] dark:text-[#F4EFE6]">{stat?.bestScore ?? 0}</strong> ·{' '}
                  {pickL(lang, 'Plays', 'Игр', '次数')}: {stat?.plays ?? 0}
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
              <div className="font-semibold text-sm">
                {pickL(lang, 'Cyrillic Sound Lab', 'Звуковая лаборатория', '西里尔字母发音实验室')}
              </div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  '33 Russian letters + Look-Alike Pairs',
                  '33 буквы алфавита + похожие пары',
                  '33 个俄语字母与易混字形对比'
                )}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#2D6A4F] dark:text-[#63C598] shrink-0">
            {pickL(lang, 'Open', 'Открыть', '打开')}
          </span>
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
              <div className="font-semibold text-sm">
                {pickL(lang, 'Shadowing Studio', 'Студия теневого чтения', '跟读录音工作室')}
              </div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  '0.75× echo & voice A/B comparison',
                  'Эхо 0.75× и сравнение голоса A/B',
                  '0.75× 慢速跟读与原声 A/B 对比'
                )}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#C67B1E] dark:text-[#F2B84B] shrink-0">
            {pickL(lang, 'Practice', 'Тренировка', '练习')}
          </span>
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
              <div className="font-semibold text-sm">
                {pickL(lang, 'Slavonic Bridge', 'Славянизмы', '教会斯拉夫语词桥')}
              </div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  'SYNOD archaic words ↔ Modern NRT/BTI',
                  'Слова SYNOD ↔ современный NRT/BTI',
                  'SYNOD 古雅词 ↔ NRT/BTI 现代俄语'
                )}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#9A5E14] dark:text-[#F2C16B] shrink-0">
            {pickL(lang, 'Explore', 'Изучить', '探索')}
          </span>
        </button>
      </section>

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
