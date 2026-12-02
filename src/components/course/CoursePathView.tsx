import React, {Suspense, lazy, useEffect, useMemo, useRef, useState} from 'react';
import {ErrorBoundary} from '../common/ErrorBoundary';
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
  Lightbulb,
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
  X,
} from 'lucide-react';
import {CEFRLevel, Companion3DId, CourseNodeDef} from '../../types';
import {CEFR_META, COURSE_NODES, getNodeRounds, LESSON_STEPS_COUNT} from '../../data/curriculum365';
import {getBreakthroughForNode} from '../../data/russianBreakthroughs';
import {getDueCards} from '../../utils/srsAlgorithm';
import {isNodeDueForRefresh} from '../../utils/studyEnhancements';
import {playTapSound} from '../../utils/soundEffects';
import {fireChestConfetti} from '../../utils/celebrationFx';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {getAdaptiveNodeMeta, preloadRuAdaptiveCourse} from '../../services/ruNlpEngine';
import {AnimatedMascot} from '../avatar/AnimatedMascot';
import {COMPANIONS_3D} from '../../data/companionsCatalog';
const BiblicalThreeScene = lazy(() =>
  import('../three/BiblicalThreeScene').then((m) => ({default: m.BiblicalThreeScene}))
);
import {LessonPlayer} from './LessonPlayer';
import {MistakeBankView} from './MistakeBankView';
import {SrsReviewView} from './SrsReviewView';
import {DailyMannaCard} from './DailyMannaCard';
import {GamificationPanel} from '../gamification/GamificationPanel';
import {PlacementModal} from './PlacementModal';
import {CyrillicSoundLab} from './CyrillicSoundLab';
import {RootTreeExplorer} from './RootTreeExplorer';
import {JourneysModal} from './JourneysModal';
import {UnitGuidebookModal} from './UnitGuidebookModal';

const CEFR_FILTERS: Array<CEFRLevel | 'ALL'> = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'ALL'];

const UNIT_MASCOT_MAP: Record<CEFRLevel, Companion3DId> = {
  A0: 'dove',
  A1: 'david',
  A2: 'scribe',
  B1: 'david',
  B2: 'scribe',
  C1: 'dove',
};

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
  const {
    profile,
    mistakes,
    srsCards,
    claimNodeChest,
    claimMilestoneChest,
    settings,
    handleGoogleSignIn,
    isCloudEnabled,
    t,
  } = useApp();
  const [, setAdaptiveCourseReady] = useState(false);

  useEffect(() => {
    let active = true;
    void preloadRuAdaptiveCourse().then((res) => {
      if (active && res) setAdaptiveCourseReady(true);
    });
    return () => {
      active = false;
    };
  }, []);
  const currentFrontierNode = useMemo(() => {
    const firstIncomplete = COURSE_NODES.find(
      (n) => (profile.completedRounds[n.id]?.length ?? 0) < n.lessonsCount
    );
    return firstIncomplete ?? COURSE_NODES[COURSE_NODES.length - 1];
  }, [profile.completedRounds]);
  const currentFrontierNodeId = currentFrontierNode.id;

  const [selectedLevel, setSelectedLevel] = useState<'ALL' | CEFRLevel>(
    () => profile.placementLevel ?? currentFrontierNode.level
  );
  const [openNodeId, setOpenNodeId] = useState<string | null>(currentFrontierNodeId);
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
  const [guidebookLevel, setGuidebookLevel] = useState<CEFRLevel | null>(null);
  const [showSanctuaryDrawer, setShowSanctuaryDrawer] = useState(false);
  const [syncHintDismissed, setSyncHintDismissed] = useState(false);
  const frontierNodeRef = useRef<HTMLDivElement | null>(null);
  const didInitialAutoFocus = useRef(false);

  // Responsive trail offset scale so winding stepping stones NEVER clip on 320px–390px iPhones or large text sizes
  const [trailScale, setTrailScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    if (window.innerWidth < 430) return 0.34;
    if (window.innerWidth < 640) return 0.62;
    return 1;
  });

  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth < 430) setTrailScale(0.34);
      else if (window.innerWidth < 640) setTrailScale(0.62);
      else setTrailScale(1);
    };
    window.addEventListener('resize', updateScale, {passive: true});
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const cheerUnitMascot = (companionId: Companion3DId) => {
    const info = COMPANIONS_3D.find((c) => c.id === companionId) ?? COMPANIONS_3D[0];
    speakRussian(info.greetingRu, {
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
    });
  };

  // Keep active frontier node opened and smoothly scrolled into view if learner has progressed past the first node
  useEffect(() => {
    if (didInitialAutoFocus.current) return;
    didInitialAutoFocus.current = true;
    setOpenNodeId(currentFrontierNodeId);
    const frontierIdxInUnit = COURSE_NODES.filter((n) => n.level === currentFrontierNode.level).findIndex(
      (n) => n.id === currentFrontierNodeId
    );
    if (frontierIdxInUnit > 0) {
      window.setTimeout(() => {
        frontierNodeRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
      }, 180);
    }
  }, [currentFrontierNodeId, currentFrontierNode.level]);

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

  const nextFrontierRoundIndex = useMemo(() => {
    const doneSet = new Set(profile.completedRounds[currentFrontierNode.id] ?? []);
    const rounds = getNodeRounds(currentFrontierNode);
    const nextIdx = rounds.findIndex((_, idx) => !doneSet.has(idx));
    return nextIdx >= 0 ? nextIdx : 0;
  }, [currentFrontierNode, profile.completedRounds]);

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

  const focusCurrentProgress = () => {
    playTapSound();
    setSelectedLevel(currentFrontierNode.level);
    setOpenNodeId(currentFrontierNodeId);
    window.setTimeout(() => {
      frontierNodeRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }, 80);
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
    <div className="space-y-5">
      {/* Compact Duolingo-Style Top Bar — Active Path Starts Immediately Above the Fold */}
      <section className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
                Walk the Living Word
              </h1>
              <span className="text-xs font-semibold text-[#6B6153] dark:text-[#A9A093] tabular-nums">
                {completedLessonsCount} / {totalLessons} lessons · {totalVerses} verses
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6B6153] dark:text-[#A9A093] mt-0.5 truncate">
              Current step: <strong className="text-[#222B24] dark:text-[#F4EFE6]">{currentFrontierNode.level} · {currentFrontierNode.titleEn}</strong> ({currentFrontierNode.titleRu})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {selectedLevel !== currentFrontierNode.level && (
              <button
                type="button"
                onClick={focusCurrentProgress}
                title={`My Progress (${currentFrontierNode.level})`}
                aria-label={`My Progress (${currentFrontierNode.level})`}
                className="btn-secondary p-2"
              >
                <Compass className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowSanctuaryDrawer((v) => !v);
              }}
              title={showSanctuaryDrawer ? 'Hide 3D' : t('course.sanctuary3d')}
              aria-label={t('course.sanctuary3d')}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                showSanctuaryDrawer
                  ? 'bg-[#FDF4E2] dark:bg-[#2C2212] border-[#D98A2B] text-[#D98A2B]'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] text-[#D98A2B] hover:border-[#D98A2B]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setActiveLesson({node: currentFrontierNode, roundIndex: nextFrontierRoundIndex});
              }}
              title={completedLessonsCount === 0 ? t('course.startLesson') : t('course.continuePath')}
              aria-label={completedLessonsCount === 0 ? t('course.startLesson') : t('course.continuePath')}
              className="btn-primary p-2.5"
            >
              <Play className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Single-Row Unit Switcher + Icon-Only Quick Study Tools */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-0.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {CEFR_FILTERS.map((lvl) => {
              const active = selectedLevel === lvl;
              const isCurrentUnit = lvl === currentFrontierNode.level;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setSelectedLevel(lvl);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer border ${
                    active
                      ? 'bg-[#2D6A4F] dark:bg-[#388663] text-white border-transparent shadow-xs'
                      : 'bg-[#FFFDF8] dark:bg-[#1A201D] text-[#5C5449] dark:text-[#B4ACA0] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                  }`}
                >
                  {lvl === 'ALL' ? 'All' : isCurrentUnit ? `${lvl} · ★` : lvl}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 text-xs">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSubView('srs');
              }}
              title={`${t('course.srs')} (${dueCount})`}
              aria-label={t('course.srs')}
              className="p-2 rounded-xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#2D6A4F] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
            >
              <Layers className="w-4 h-4 text-[#2D6A4F] dark:text-[#63C598]" />
              {dueCount > 0 && <span className="tabular-nums text-[11px] text-[#2D6A4F] dark:text-[#63C598]">{dueCount}</span>}
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSubView('mistakes');
              }}
              title={`${t('course.mistakes')} (${mistakes.length})`}
              aria-label={t('course.mistakes')}
              className="p-2 rounded-xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#D98A2B] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
            >
              <HeartHandshake className="w-4 h-4 text-[#C67B1E] dark:text-[#F2B84B]" />
              {mistakes.length > 0 && <span className="tabular-nums text-[11px] text-[#C67B1E] dark:text-[#F2B84B]">{mistakes.length}</span>}
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowSoundLab(true);
              }}
              title="Alphabet & Sounds"
              aria-label="Alphabet & Sounds"
              className="p-2 rounded-xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#2D6A4F] shrink-0 cursor-pointer transition"
            >
              <Languages className="w-4 h-4 text-[#D98A2B]" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowJourneys(true);
              }}
              title={`7-Day Journeys (${totalJourneyDays}/28)`}
              aria-label="7-Day Journeys"
              className="p-2 rounded-xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#2D6A4F] shrink-0 cursor-pointer transition"
            >
              <CalendarDays className="w-4 h-4 text-[#2D6A4F] dark:text-[#63C598]" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowRootTree(true);
              }}
              title="Living Roots"
              aria-label="Living Roots"
              className="p-2 rounded-xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#2D6A4F] shrink-0 cursor-pointer transition"
            >
              <Sprout className="w-4 h-4 text-[#2D6A4F] dark:text-[#63C598]" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowPlacement(true);
              }}
              title={profile.placementLevel ? `Placement: ${profile.placementLevel}` : 'Level Check'}
              aria-label="Level Check"
              className="p-2 rounded-xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#2D6A4F] shrink-0 cursor-pointer transition"
            >
              <Compass className="w-4 h-4 text-[#6B6153] dark:text-[#A9A093]" />
            </button>
          </div>
        </div>

        {/* Optional Collapsible 3D Companions Sanctuary Drawer right at top on demand */}
        <AnimatePresence>
          {showSanctuaryDrawer && (
            <motion.div
              initial={{opacity: 0, height: 0}}
              animate={{opacity: 1, height: 'auto'}}
              exit={{opacity: 0, height: 0}}
              className="overflow-hidden"
            >
              <ErrorBoundary name="3D Sanctuary">
                <Suspense fallback={<div className="h-64 rounded-2xl skeleton-shimmer" />}>
                  <BiblicalThreeScene />
                </Suspense>
              </ErrorBoundary>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Calm Inline Cloud Backup Prompt after Guest Completes First Lesson */}
        {profile.isGuest && completedLessonsCount >= 1 && isCloudEnabled && !syncHintDismissed && (
          <div className="surface-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-[#EBF5EE]/70 dark:bg-[#142A20]/60 border-[#2D6A4F]/30">
            <div className="flex items-center gap-2.5 text-[#1D4835] dark:text-[#A9E4C7]">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                <strong>Keep your {profile.xp} XP &amp; {profile.streak}-day streak safe across devices.</strong>{' '}
                Signing in with Google merges local progress automatically.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={handleGoogleSignIn} className="btn-primary text-xs py-1.5 px-3">
                Save Free with Google
              </button>
              <button
                type="button"
                onClick={() => setSyncHintDismissed(true)}
                aria-label="Dismiss backup hint"
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Daily Quests, League & Talents Summary */}
      <GamificationPanel compact />

      {/* Duolingo-Style Winding Top-to-Bottom Stepping-Stone Trail — Immediately Visible! */}
      <div className="space-y-10 pb-8">
        {groupedUnits.map(({level, meta, nodes}) => {
          const unitDone = nodes.reduce((s, n) => s + (profile.completedRounds[n.id]?.length ?? 0), 0);
          const unitTotal = nodes.reduce((s, n) => s + n.lessonsCount, 0);

          return (
            <section key={level} className="space-y-6">
              {/* Warm Unit Header Banner with Expressive Animated Companion */}
              <div
                className="rounded-2xl p-4 sm:px-6 sm:py-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                style={{backgroundColor: meta.accent}}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <AnimatedMascot
                    character={UNIT_MASCOT_MAP[level]}
                    mood={unitDone >= unitTotal && unitTotal > 0 ? 'celebrate' : 'idle'}
                    size={52}
                    onTapCheer={() => cheerUnitMascot(UNIT_MASCOT_MAP[level])}
                    className="shrink-0"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-semibold uppercase tracking-wider text-white/80">
                      CEFR {level}
                    </div>
                    <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug">{meta.nameEn}</h2>
                    <p className="text-xs sm:text-sm text-white/90">{meta.subtitleEn}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setGuidebookLevel(level);
                    }}
                    title={t('course.guidebook')}
                    aria-label={t('course.guidebook')}
                    className="bg-white/18 hover:bg-white/28 border border-white/25 rounded-xl p-2 inline-flex items-center justify-center transition cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                  <div className="text-xs font-semibold bg-black/15 rounded-xl px-3 py-2 tabular-nums whitespace-nowrap">
                    {unitDone} / {unitTotal}
                  </div>
                </div>
              </div>

              {/* Winding Vertical Stepping-Stone Column (overflow-x-clip safe for Safari/iPhone) */}
              <div className="relative flex flex-col items-center gap-7 py-4 overflow-x-clip">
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
                  const nodeBreakthrough = getBreakthroughForNode(node.id, node.level);

                  const offsetX = Math.round(WINDING_OFFSETS[nodeIdx % WINDING_OFFSETS.length] * trailScale);
                  const nextOffsetX =
                    nodeIdx + 1 < nodes.length
                      ? Math.round(WINDING_OFFSETS[(nodeIdx + 1) % WINDING_OFFSETS.length] * trailScale)
                      : offsetX;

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
                      <div
                        ref={isFrontier ? frontierNodeRef : undefined}
                        className="relative w-full max-w-xl flex flex-col items-center"
                      >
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
                                  fireChestConfetti();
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

                              {/* Targeted Russian Mastery Breakthrough Preview */}
                              <div className="p-3 rounded-xl bg-[#FDF4E2]/70 dark:bg-[#2A2213]/65 border border-[#E7C675]/60 dark:border-[#5C471E] flex items-start gap-2.5 text-xs">
                                <Lightbulb className="w-4 h-4 text-[#C7791C] dark:text-[#F2B84B] shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                  <div className="font-bold text-[#8A5412] dark:text-[#F2C36B]">
                                    {nodeBreakthrough.badgeEn}
                                  </div>
                                  <div className="text-[#4F3B19] dark:text-[#F2DFB6] leading-snug mt-0.5">
                                    {nodeBreakthrough.titleEn}
                                  </div>
                                </div>
                              </div>

                              {(() => {
                                const adaptiveMeta = getAdaptiveNodeMeta(node.id);
                                const kws =
                                  adaptiveMeta && adaptiveMeta.keywords.length > 0
                                    ? adaptiveMeta.keywords
                                    : node.keyWordsRu;
                                return (
                                  <div className="text-xs text-[#6B6153] dark:text-[#A9A093] flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                      <span className="font-semibold text-[#24211C] dark:text-[#F3EFE6]">Key Russian words:</span>
                                      <span className="font-serif text-sm text-[#2D6A4F] dark:text-[#63C598]">
                                        {kws.join(' · ')}
                                      </span>
                                    </div>
                                    {adaptiveMeta && (
                                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]">
                                        ~{adaptiveMeta.avgWords} w/verse · {adaptiveMeta.everydayPct}% everyday
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}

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
                                  onClick={() => {
                                    claimNodeChest(node.id, node.rewardType, node.rewardId);
                                    fireChestConfetti();
                                  }}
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
                        <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 my-1 px-2">
                          <AnimatedMascot
                            character={UNIT_MASCOT_MAP[level]}
                            mood={milestoneReady && !milestoneClaimed ? 'celebrate' : 'idle'}
                            size={46}
                            onTapCheer={() => cheerUnitMascot(UNIT_MASCOT_MAP[level])}
                          />
                          <motion.button
                            type="button"
                            whileHover={{scale: 1.04}}
                            whileTap={{scale: 0.97}}
                            disabled={!milestoneReady || milestoneClaimed}
                            onClick={() => {
                              claimMilestoneChest(milestoneId, 60);
                              fireChestConfetti();
                            }}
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

      {/* Daily Manna & 3D Companions Sanctuary (neatly beneath the active trail) */}
      <section className="space-y-4 pt-2 border-t border-[#E7DEC9] dark:border-[#27332C]">
        <DailyMannaCard />
        {!showSanctuaryDrawer && (
          <ErrorBoundary name="3D Sanctuary">
            <Suspense fallback={<div className="h-64 rounded-2xl skeleton-shimmer" />}>
              <BiblicalThreeScene />
            </Suspense>
          </ErrorBoundary>
        )}
      </section>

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
      {guidebookLevel && (
        <UnitGuidebookModal level={guidebookLevel} onClose={() => setGuidebookLevel(null)} />
      )}
    </div>
  );
};
