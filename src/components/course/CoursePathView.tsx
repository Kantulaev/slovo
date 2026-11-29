import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  Anchor,
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  Cloud,
  Compass,
  Crown,
  Feather,
  Flame,
  Footprints,
  Gift,
  Globe,
  Heart,
  HeartHandshake,
  Languages,
  Layers,
  Leaf,
  MessageCircle,
  Mountain,
  Music,
  Play,
  RefreshCw,
  ScrollText,
  Shield,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Users,
  Waves,
} from 'lucide-react';
import {CEFRLevel, CourseNodeDef} from '../../types';
import {CEFR_META, COURSE_NODES, getNodeRounds, LESSON_STEPS_COUNT} from '../../data/curriculum365';
import {getDueCards} from '../../utils/srsAlgorithm';
import {isNodeDueForRefresh} from '../../utils/studyEnhancements';
import {playTapSound} from '../../utils/soundEffects';
import {useApp} from '../../store/AppContext';
import {BiblicalThreeScene} from '../three/BiblicalThreeScene';
import {LessonPlayer} from './LessonPlayer';
import {MistakeBankView} from './MistakeBankView';
import {SrsReviewView} from './SrsReviewView';
import {DailyMannaCard} from './DailyMannaCard';
import {PlacementModal} from './PlacementModal';
import {CyrillicSoundLab} from './CyrillicSoundLab';
import {RootTreeExplorer} from './RootTreeExplorer';
import {JourneysModal} from './JourneysModal';

const CEFR_FILTERS: Array<'ALL' | CEFRLevel> = ['ALL', 'A0', 'A1', 'A2', 'B1', 'B2', 'C1'];

const NODE_ICONS: Record<string, React.FC<{className?: string}>> = {
  Sun,
  Heart,
  Sparkles,
  Globe,
  Flame,
  Compass,
  Shield,
  Footprints,
  Waves,
  MessageCircle,
  Mountain,
  Sprout,
  HeartHandshake,
  Music,
  BookOpen,
  Users,
  Clock,
  Crown,
  Leaf,
  Anchor,
  Star,
  Feather,
  ScrollText,
  Cloud,
};

const WINDING_OFFSETS = [0, -72, -104, -52, 48, 98, 62, -24];

export const CoursePathView: React.FC = () => {
  const {profile, mistakes, srsCards, claimNodeChest, claimMilestoneChest, settings} = useApp();
  const [selectedLevel, setSelectedLevel] = useState<'ALL' | CEFRLevel>('ALL');
  const [openNodeId, setOpenNodeId] = useState<string | null>(COURSE_NODES[0]?.id ?? null);
  const [activeLesson, setActiveLesson] = useState<{
    node: CourseNodeDef;
    roundIndex: number;
    refreshMode?: boolean;
  } | null>(null);
  const [subView, setSubView] = useState<'path' | 'mistakes' | 'srs'>('path');
  const [showPlacement, setShowPlacement] = useState(false);
  const [showSoundLab, setShowSoundLab] = useState(false);
  const [showRootTree, setShowRootTree] = useState(false);
  const [showJourneys, setShowJourneys] = useState(false);

  const dueCount = useMemo(() => getDueCards(srsCards).length, [srsCards]);
  const totalJourneyDays = useMemo(
    () =>
      Object.values(profile.journeyProgress ?? {}).reduce((sum, arr) => sum + arr.length, 0),
    [profile.journeyProgress]
  );

  const totalLessons = useMemo(
    () => COURSE_NODES.reduce((sum, n) => sum + n.lessonsCount, 0),
    []
  );
  const totalVerses = useMemo(
    () => COURSE_NODES.reduce((sum, n) => sum + n.verses.length, 0),
    []
  );
  const completedLessonsCount = useMemo(
    () => Object.values(profile.completedRounds).reduce((sum, arr) => sum + arr.length, 0),
    [profile.completedRounds]
  );

  const currentFrontierNodeId = useMemo(() => {
    const firstIncomplete = COURSE_NODES.find(
      (n) => (profile.completedRounds[n.id]?.length ?? 0) < n.lessonsCount
    );
    return firstIncomplete?.id ?? COURSE_NODES[COURSE_NODES.length - 1].id;
  }, [profile.completedRounds]);

  const groupedUnits = useMemo(() => {
    const levels: CEFRLevel[] = selectedLevel === 'ALL' ? ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'] : [selectedLevel];
    return levels.map((lvl) => ({
      level: lvl,
      meta: CEFR_META[lvl],
      nodes: COURSE_NODES.filter((n) => n.level === lvl),
    }));
  }, [selectedLevel]);

  const handleJumpToLevel = (lvl: CEFRLevel) => {
    setSelectedLevel(lvl);
    const firstNode = COURSE_NODES.find((n) => n.level === lvl);
    if (firstNode) setOpenNodeId(firstNode.id);
  };

  if (activeLesson) {
    return (
      <LessonPlayer
        node={activeLesson.node}
        roundIndex={activeLesson.roundIndex}
        refreshMode={activeLesson.refreshMode}
        onExit={() => setActiveLesson(null)}
      />
    );
  }

  if (subView === 'mistakes') {
    return <MistakeBankView onBack={() => setSubView('path')} />;
  }

  if (subView === 'srs') {
    return <SrsReviewView onBack={() => setSubView('path')} />;
  }

  return (
    <div className="space-y-6">
      {/* Warm Sunlit Welcome Header + 3D Biblical Companions */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Walk the Living Word
            </h1>
            <p className="text-sm text-[#6B6153] dark:text-[#A9A093] mt-1">
              6 joyful units (A0–C1) · {totalLessons} lessons · {totalVerses} Scripture verses · {settings.ruTranslation} / {settings.parallelTranslation}
            </p>
          </div>
          <div className="text-xs font-semibold text-[#6B6153] dark:text-[#A9A093] tabular-nums whitespace-nowrap">
            Completed: <strong className="text-[#2D6A4F] dark:text-[#63C598]">{completedLessonsCount}</strong> / {totalLessons} lessons
            {profile.placementLevel && (
              <span className="ml-2 text-[#D98A2B] dark:text-[#F2B84B]">· Level {profile.placementLevel}</span>
            )}
          </div>
        </div>

        <BiblicalThreeScene />
      </section>

      {/* Daily Manna — 60-Second Verse of the Day Micro-Lesson */}
      <DailyMannaCard />

      {/* Study Studio Strip: Placement, Cyrillic Lab, 7-Day Journeys, Living Roots */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowPlacement(true);
          }}
          className="surface-card p-3.5 text-left hover:border-[#2D6A4F] transition cursor-pointer space-y-1"
        >
          <div className="flex items-center justify-between text-[#2D6A4F] dark:text-[#63C598]">
            <Compass className="w-4 h-4" />
            <span className="text-[11px] font-semibold">
              {profile.placementLevel ? `Placed: ${profile.placementLevel}` : '2 min'}
            </span>
          </div>
          <div className="font-semibold text-sm">Placement Check</div>
          <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Find your ideal unit</div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowSoundLab(true);
          }}
          className="surface-card p-3.5 text-left hover:border-[#D98A2B] transition cursor-pointer space-y-1"
        >
          <div className="flex items-center justify-between text-[#D98A2B] dark:text-[#F2B84B]">
            <Languages className="w-4 h-4" />
            <span className="text-[11px] font-semibold">33 letters</span>
          </div>
          <div className="font-semibold text-sm">Cyrillic Sound Lab</div>
          <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Audio alphabet & pairs</div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowJourneys(true);
          }}
          className="surface-card p-3.5 text-left hover:border-[#2D6A4F] transition cursor-pointer space-y-1"
        >
          <div className="flex items-center justify-between text-[#2D6A4F] dark:text-[#63C598]">
            <CalendarDays className="w-4 h-4" />
            <span className="text-[11px] font-semibold">{totalJourneyDays}/28 days</span>
          </div>
          <div className="font-semibold text-sm">7-Day Journeys</div>
          <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Psalms, Sermon & Parables</div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowRootTree(true);
          }}
          className="surface-card p-3.5 text-left hover:border-[#D98A2B] transition cursor-pointer space-y-1"
        >
          <div className="flex items-center justify-between text-[#D98A2B] dark:text-[#F2B84B]">
            <Sprout className="w-4 h-4" />
            <span className="text-[11px] font-semibold">8 families</span>
          </div>
          <div className="font-semibold text-sm">Living Roots</div>
          <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Slavic word trees</div>
        </button>
      </section>

      {/* Cozy Practice Cards: Mistake Bank & Spaced Repetition */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <motion.button
          whileHover={{y: -2}}
          whileTap={{scale: 0.99}}
          type="button"
          onClick={() => {
            playTapSound();
            setSubView('mistakes');
          }}
          className="surface-card p-4 flex items-center justify-between gap-4 text-left hover:border-[#D98A2B] dark:hover:border-[#E7A645] transition cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FDF2DF] dark:bg-[#2E2414] text-[#C67B1E] dark:text-[#F2B84B] flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm">Mistake Bank</div>
              <div className="text-xs text-[#6B6153] dark:text-[#A9A093] truncate">
                Gentle, stress-free practice — no hearts lost
              </div>
            </div>
          </div>
          <span className="text-sm font-bold tabular-nums text-[#C67B1E] dark:text-[#F2B84B] shrink-0">
            {mistakes.length}
          </span>
        </motion.button>

        <motion.button
          whileHover={{y: -2}}
          whileTap={{scale: 0.99}}
          type="button"
          onClick={() => {
            playTapSound();
            setSubView('srs');
          }}
          className="surface-card p-4 flex items-center justify-between gap-4 text-left hover:border-[#2D6A4F] dark:hover:border-[#63C598] transition cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm">Spaced Repetition (SRS)</div>
              <div className="text-xs text-[#6B6153] dark:text-[#A9A093] truncate">
                SM-2+ memory deck · {srsCards.length} saved cards
              </div>
            </div>
          </div>
          <span className="text-sm font-bold tabular-nums text-[#2D6A4F] dark:text-[#63C598] shrink-0">
            {dueCount} due
          </span>
        </motion.button>
      </section>

      {/* Level Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {CEFR_FILTERS.map((lvl) => {
          const active = selectedLevel === lvl;
          return (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                playTapSound();
                setSelectedLevel(lvl);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer border ${
                active
                  ? 'bg-[#2D6A4F] dark:bg-[#388663] text-white border-transparent shadow-xs'
                  : 'bg-[#FFFDF8] dark:bg-[#1A201D] text-[#5C5449] dark:text-[#B4ACA0] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
              }`}
            >
              {lvl === 'ALL' ? 'All Units (A0–C1)' : `${lvl} · ${CEFR_META[lvl].nameEn.split('·')[1]?.trim() ?? lvl}`}
            </button>
          );
        })}
      </div>

      {/* Duolingo-Style Winding Top-to-Bottom Stepping-Stone Trail */}
      <div className="space-y-10 pb-8">
        {groupedUnits.map(({level, meta, nodes}) => {
          const unitDone = nodes.reduce((s, n) => s + (profile.completedRounds[n.id]?.length ?? 0), 0);
          const unitTotal = nodes.reduce((s, n) => s + n.lessonsCount, 0);

          return (
            <section key={level} className="space-y-6">
              {/* Warm Unit Header Banner */}
              <div
                className="rounded-2xl p-5 sm:px-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{backgroundColor: meta.accent}}
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-white/80">
                    CEFR {level}
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl font-bold">{meta.nameEn}</h2>
                  <p className="text-xs sm:text-sm text-white/90">{meta.subtitleEn}</p>
                </div>
                <div className="text-xs font-semibold bg-black/15 rounded-xl px-3.5 py-2 tabular-nums whitespace-nowrap self-start sm:self-center">
                  {unitDone} / {unitTotal} lessons
                </div>
              </div>

              {/* Winding Vertical Stepping-Stone Column */}
              <div className="relative flex flex-col items-center gap-7 py-4">
                {nodes.map((node, nodeIdx) => {
                  const Icon = NODE_ICONS[node.themeIcon] ?? BookOpen;
                  const doneList = profile.completedRounds[node.id] ?? [];
                  const doneSet = new Set(doneList);
                  const rounds = getNodeRounds(node);
                  const allDone = doneSet.size >= node.lessonsCount;
                  const needsRefresh = isNodeDueForRefresh(
                    node,
                    profile.completedRounds,
                    profile.nodeLastPracticedAt ?? {}
                  );
                  const chestClaimed = profile.claimedChests.includes(node.id);
                  const isFrontier = node.id === currentFrontierNodeId;
                  const isOpen = openNodeId === node.id;

                  const offsetX = WINDING_OFFSETS[nodeIdx % WINDING_OFFSETS.length];
                  const nextOffsetX =
                    nodeIdx + 1 < nodes.length ? WINDING_OFFSETS[(nodeIdx + 1) % WINDING_OFFSETS.length] : offsetX;

                  const ringRadius = 42;
                  const ringCirc = 2 * Math.PI * ringRadius;
                  const ringPct = Math.min(1, doneSet.size / Math.max(1, node.lessonsCount));
                  const ringOffset = ringCirc * (1 - ringPct);

                  const nextLessonIdx = Math.max(
                    0,
                    Array.from({length: node.lessonsCount}, (_, i) => i).find((i) => !doneSet.has(i)) ?? 0
                  );

                  // Dedicated Trail Milestone Chest after every 3rd circle
                  const showTrailMilestone = (nodeIdx + 1) % 3 === 0;
                  const milestoneId = `milestone-${level}-${Math.floor((nodeIdx + 1) / 3)}`;
                  const milestoneClaimed = profile.claimedChests.includes(milestoneId);
                  const prevThree = nodes.slice(Math.max(0, nodeIdx - 2), nodeIdx + 1);
                  const milestoneReady = prevThree.every(
                    (pn) => (profile.completedRounds[pn.id]?.length ?? 0) >= 1
                  );

                  return (
                    <React.Fragment key={node.id}>
                      <div className="relative w-full max-w-xl flex flex-col items-center">
                        {/* Dotted Path Connector to Next Circle */}
                        {nodeIdx + 1 < nodes.length && (
                          <svg
                            className="pointer-events-none absolute top-[54px] left-1/2 -translate-x-1/2 w-[300px] h-[112px] overflow-visible z-0"
                            viewBox="-150 0 300 112"
                            aria-hidden="true"
                          >
                            <path
                              d={`M ${offsetX} 16 C ${offsetX} 68, ${nextOffsetX} 54, ${nextOffsetX} 106`}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="4"
                              strokeDasharray="7 8"
                              strokeLinecap="round"
                              className="text-[#DDD2BC] dark:text-[#2F3B34]"
                            />
                          </svg>
                        )}

                        {/* Stepping-Stone Circle + Floating Start / Refresh Callout */}
                        <div
                          className="relative z-10 flex flex-col items-center transition-transform"
                          style={{transform: `translateX(${offsetX}px)`}}
                        >
                          {isFrontier && !isOpen && (
                            <div className="mb-2 px-3 py-1 rounded-xl bg-[#FFFDF8] dark:bg-[#232B27] border-2 border-[#2D6A4F] dark:border-[#63C598] text-[#2D6A4F] dark:text-[#63C598] text-[11px] font-extrabold tracking-wide uppercase shadow-sm animate-gentle-bob">
                              Start Here
                            </div>
                          )}

                          {needsRefresh && !isOpen && (
                            <div className="mb-2 px-3 py-1 rounded-xl bg-[#FDF2DF] dark:bg-[#2E2414] border border-[#D98A2B] text-[#B86A11] dark:text-[#F2B84B] text-[11px] font-bold flex items-center gap-1 shadow-xs">
                              <RefreshCw className="w-3 h-3" />
                              Gentle Refresh
                            </div>
                          )}

                          <div className="relative flex items-center gap-4">
                            <motion.button
                              type="button"
                              whileHover={{scale: 1.07}}
                              whileTap={{scale: 0.94}}
                              onClick={() => {
                                playTapSound();
                                setOpenNodeId((prev) => (prev === node.id ? null : node.id));
                              }}
                              aria-expanded={isOpen}
                              aria-label={`${node.titleEn} — ${doneSet.size} of ${node.lessonsCount} lessons completed`}
                              className="relative w-24 h-24 flex items-center justify-center cursor-pointer focus:outline-none group"
                            >
                              <svg
                                className="absolute inset-0 w-24 h-24 -rotate-90"
                                viewBox="0 0 96 96"
                                aria-hidden="true"
                              >
                                <circle
                                  cx="48"
                                  cy="48"
                                  r={ringRadius}
                                  fill="none"
                                  strokeWidth="6"
                                  className="stroke-[#EAE1CE] dark:stroke-[#2C3630]"
                                />
                                <circle
                                  cx="48"
                                  cy="48"
                                  r={ringRadius}
                                  fill="none"
                                  strokeWidth="6"
                                  strokeLinecap="round"
                                  strokeDasharray={needsRefresh ? '8 6' : ringCirc}
                                  strokeDashoffset={needsRefresh ? 0 : ringOffset}
                                  stroke={needsRefresh ? '#E0922B' : allDone ? '#D98A2B' : meta.accent}
                                  className="transition-all duration-500"
                                />
                              </svg>

                              <div
                                className={`w-[72px] h-[72px] rounded-full flex flex-col items-center justify-center text-white border-b-[5px] shadow-md transition ${
                                  allDone
                                    ? 'bg-[#D98A2B] border-[#9E5F15]'
                                    : isOpen || isFrontier
                                    ? 'border-black/25'
                                    : 'border-black/20 opacity-95'
                                }`}
                                style={{backgroundColor: allDone ? '#D98A2B' : meta.accent}}
                              >
                                {allDone ? <Crown className="w-7 h-7" /> : <Icon className="w-7 h-7" />}
                                <span className="text-[10px] font-bold tabular-nums mt-0.5 text-white/95">
                                  {doneSet.size}/{node.lessonsCount}
                                </span>
                              </div>
                            </motion.button>

                            <motion.button
                              type="button"
                              whileHover={{scale: 1.08}}
                              whileTap={{scale: 0.94}}
                              onClick={() => {
                                if (allDone && !chestClaimed) {
                                  claimNodeChest(node.id, node.rewardType, node.rewardId);
                                } else {
                                  playTapSound();
                                  setOpenNodeId(node.id);
                                }
                              }}
                              title={
                                chestClaimed
                                  ? 'Blessing Chest already claimed'
                                  : allDone
                                  ? 'Open Blessing Chest (+45 XP & gift)'
                                  : `Complete all ${node.lessonsCount} lessons to open this Blessing Chest`
                              }
                              aria-label={`Blessing Chest for ${node.titleEn}`}
                              className={`w-12 h-12 rounded-2xl flex items-center justify-center border-b-[3px] transition cursor-pointer ${
                                chestClaimed
                                  ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]/40 text-[#2D6A4F] dark:text-[#63C598]'
                                  : allDone
                                  ? 'bg-[#F2B84B] border-[#B87A1D] text-[#3B2606] shadow-md animate-gentle-bob'
                                  : 'bg-[#F3ECE0] dark:bg-[#232B27] border-[#D8CCB6] dark:border-[#34403A] text-[#9A8F7D]'
                              }`}
                            >
                              {chestClaimed ? <Check className="w-5 h-5" /> : <Gift className="w-5 h-5" />}
                            </motion.button>
                          </div>

                          <div className="mt-1.5 text-center max-w-[200px]">
                            <div className="font-serif text-sm font-bold leading-snug">{node.titleEn}</div>
                            <div className="text-[11px] text-[#6B6153] dark:text-[#A9A093] tabular-nums">
                              {node.lessonsCount} lessons · {node.verses.length} verses
                            </div>
                          </div>
                        </div>

                        {/* Expandable Cozy Duolingo-Style Lesson Popover Card */}
                        <AnimatePresence>
                          {isOpen && (
                            <motion.div
                              initial={{opacity: 0, y: -10, scale: 0.97}}
                              animate={{opacity: 1, y: 0, scale: 1}}
                              exit={{opacity: 0, y: -8, scale: 0.97}}
                              transition={{duration: 0.2}}
                              className="relative z-20 mt-4 w-full max-w-lg surface-card p-5 space-y-4 border-2"
                              style={{borderColor: allDone ? '#D98A2B' : meta.accent}}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="text-xs font-semibold" style={{color: meta.accent}}>
                                    {node.level} · {node.lessonsCount} Lessons · {LESSON_STEPS_COUNT} Steps Each
                                  </div>
                                  <h3 className="font-serif text-xl font-bold">{node.titleEn}</h3>
                                  <p className="text-xs text-[#6B6153] dark:text-[#A9A093]">{node.subtitleEn}</p>
                                </div>
                                <div className="flex flex-col gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playTapSound();
                                      setActiveLesson({node, roundIndex: nextLessonIdx});
                                    }}
                                    className="btn-primary text-xs py-2 px-3.5"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                    <span>{doneSet.size === 0 ? 'Start' : allDone ? 'Replay' : `Lesson ${nextLessonIdx + 1}`}</span>
                                  </button>
                                  {allDone && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playTapSound();
                                        setActiveLesson({node, roundIndex: 0, refreshMode: true});
                                      }}
                                      className="btn-secondary text-[11px] py-1.5 px-3"
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      <span>5-Step Refresh</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="text-xs text-[#6B6153] dark:text-[#A9A093] flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="font-semibold text-[#24211C] dark:text-[#F3EFE6]">Key Russian words:</span>
                                <span className="font-serif text-sm text-[#2D6A4F] dark:text-[#63C598]">
                                  {node.keyWordsRu.join(' · ')}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {rounds.map((rVerses, rIdx) => {
                                  const isDone = doneSet.has(rIdx);
                                  return (
                                    <motion.button
                                      key={rIdx}
                                      type="button"
                                      whileHover={{scale: 1.02}}
                                      whileTap={{scale: 0.98}}
                                      onClick={() => {
                                        playTapSound();
                                        setActiveLesson({node, roundIndex: rIdx});
                                      }}
                                      className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition cursor-pointer ${
                                        isDone
                                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]/40 text-[#1D4835] dark:text-[#9BE2C0]'
                                          : 'bg-[#FCF9F2] dark:bg-[#141917] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                                      }`}
                                    >
                                      <div>
                                        <div className="text-xs font-bold">Lesson {rIdx + 1}</div>
                                        <div className="text-[11px] text-[#6B6153] dark:text-[#A9A093] tabular-nums">
                                          {rVerses.length} verses · {LESSON_STEPS_COUNT} steps · 5 games
                                        </div>
                                      </div>
                                      <div
                                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                                          isDone
                                            ? 'bg-[#2D6A4F] text-white'
                                            : 'bg-[#F3ECE0] dark:bg-[#232B27] text-[#2D6A4F] dark:text-[#63C598]'
                                        }`}
                                      >
                                        {isDone ? <Check className="w-3.5 h-3.5" /> : <Play className="w-3 h-3 ml-0.5" />}
                                      </div>
                                    </motion.button>
                                  );
                                })}
                              </div>

                              {allDone && !chestClaimed && (
                                <button
                                  type="button"
                                  onClick={() => claimNodeChest(node.id, node.rewardType, node.rewardId)}
                                  className="btn-gold w-full text-xs py-2.5"
                                >
                                  <Gift className="w-4 h-4" />
                                  <span>Open Your Blessing Chest (+45 XP & Gift)</span>
                                </button>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Trail Milestone Blessing Chest between every 3 stepping-stone circles */}
                      {showTrailMilestone && (
                        <div className="relative z-10 flex items-center justify-center my-1">
                          <motion.button
                            type="button"
                            whileHover={{scale: 1.04}}
                            whileTap={{scale: 0.97}}
                            disabled={!milestoneReady || milestoneClaimed}
                            onClick={() => claimMilestoneChest(milestoneId, 60)}
                            className={`px-4 py-2.5 rounded-2xl border flex items-center gap-3 text-left transition ${
                              milestoneClaimed
                                ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]/40 text-[#2D6A4F] dark:text-[#63C598]'
                                : milestoneReady
                                ? 'bg-[#FDF2DF] dark:bg-[#2E2414] border-[#D98A2B] text-[#7A4212] dark:text-[#F2B84B] shadow-md cursor-pointer animate-gentle-bob'
                                : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#EAE1CE] dark:border-[#2C3630] text-[#6B6153] dark:text-[#A9A093] opacity-80 cursor-not-allowed'
                            }`}
                          >
                            <div className="w-9 h-9 rounded-xl bg-[#D98A2B]/15 text-[#D98A2B] dark:text-[#F2B84B] flex items-center justify-center shrink-0">
                              {milestoneClaimed ? <Check className="w-5 h-5" /> : <Gift className="w-5 h-5" />}
                            </div>
                            <div>
                              <div className="text-xs font-bold">
                                {milestoneClaimed
                                  ? 'Trail Milestone Claimed'
                                  : milestoneReady
                                  ? 'Open Trail Milestone Chest (+60 XP & Shield)'
                                  : 'Trail Milestone Blessing Chest'}
                              </div>
                              <div className="text-[11px] opacity-80">
                                {milestoneClaimed
                                  ? '+60 XP & 1 Grace Shield received'
                                  : 'Complete at least 1 lesson in each of the 3 circles above'}
                              </div>
                            </div>
                          </motion.button>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Study Modals */}
      {showPlacement && (
        <PlacementModal
          onClose={() => setShowPlacement(false)}
          onJumpToLevel={handleJumpToLevel}
        />
      )}
      {showSoundLab && <CyrillicSoundLab onClose={() => setShowSoundLab(false)} />}
      {showRootTree && <RootTreeExplorer onClose={() => setShowRootTree(false)} />}
      {showJourneys && <JourneysModal onClose={() => setShowJourneys(false)} />}
    </div>
  );
};
