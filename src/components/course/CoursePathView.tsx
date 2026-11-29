import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  Anchor,
  BookOpen,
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
  Layers,
  Leaf,
  MessageCircle,
  Mountain,
  Music,
  Play,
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
import {playTapSound} from '../../utils/soundEffects';
import {useApp} from '../../store/AppContext';
import {BiblicalThreeScene} from '../three/BiblicalThreeScene';
import {LessonPlayer} from './LessonPlayer';
import {MistakeBankView} from './MistakeBankView';
import {SrsReviewView} from './SrsReviewView';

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

// Gentle winding S-curve horizontal offsets (in px) for top-to-bottom Duolingo path feel
const WINDING_OFFSETS = [0, -72, -104, -52, 48, 98, 62, -24];

export const CoursePathView: React.FC = () => {
  const {profile, mistakes, srsCards, claimNodeChest, settings} = useApp();
  const [selectedLevel, setSelectedLevel] = useState<'ALL' | CEFRLevel>('ALL');
  const [openNodeId, setOpenNodeId] = useState<string | null>(COURSE_NODES[0]?.id ?? null);
  const [activeLesson, setActiveLesson] = useState<{node: CourseNodeDef; roundIndex: number} | null>(null);
  const [subView, setSubView] = useState<'path' | 'mistakes' | 'srs'>('path');

  const dueCount = useMemo(() => getDueCards(srsCards).length, [srsCards]);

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

  // Determine the learner's current frontier node (first node with unfinished lessons)
  const currentFrontierNodeId = useMemo(() => {
    const firstIncomplete = COURSE_NODES.find(
      (n) => (profile.completedRounds[n.id]?.length ?? 0) < n.lessonsCount
    );
    return firstIncomplete?.id ?? COURSE_NODES[COURSE_NODES.length - 1].id;
  }, [profile.completedRounds]);

  // Group visible nodes by CEFR Unit
  const groupedUnits = useMemo(() => {
    const levels: CEFRLevel[] = selectedLevel === 'ALL' ? ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'] : [selectedLevel];
    return levels.map((lvl) => ({
      level: lvl,
      meta: CEFR_META[lvl],
      nodes: COURSE_NODES.filter((n) => n.level === lvl),
    }));
  }, [selectedLevel]);

  if (activeLesson) {
    return (
      <LessonPlayer
        node={activeLesson.node}
        roundIndex={activeLesson.roundIndex}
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
    <div className="space-y-7">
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
          </div>
        </div>

        <BiblicalThreeScene />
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

                  // Find next uncompleted lesson inside this circle
                  const nextLessonIdx = Math.max(
                    0,
                    Array.from({length: node.lessonsCount}, (_, i) => i).find((i) => !doneSet.has(i)) ?? 0
                  );

                  return (
                    <div key={node.id} className="relative w-full max-w-xl flex flex-col items-center">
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

                      {/* Stepping-Stone Circle + Floating Start Callout */}
                      <div
                        className="relative z-10 flex flex-col items-center transition-transform"
                        style={{transform: `translateX(${offsetX}px)`}}
                      >
                        {isFrontier && !isOpen && (
                          <div className="mb-2 px-3 py-1 rounded-xl bg-[#FFFDF8] dark:bg-[#232B27] border-2 border-[#2D6A4F] dark:border-[#63C598] text-[#2D6A4F] dark:text-[#63C598] text-[11px] font-extrabold tracking-wide uppercase shadow-sm animate-gentle-bob">
                            Start Here
                          </div>
                        )}

                        <div className="relative flex items-center gap-4">
                          {/* Tactile 3D Stepping-Stone Medallion */}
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
                            {/* Outer Radial Progress Ring */}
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
                                strokeDasharray={ringCirc}
                                strokeDashoffset={ringOffset}
                                stroke={allDone ? '#D98A2B' : meta.accent}
                                className="transition-all duration-500"
                              />
                            </svg>

                            {/* Inner 3D Tactile Circle Button */}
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

                          {/* Side Blessing Chest Medallion */}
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

                        {/* Clean Unboxed Title Underneath Circle */}
                        <div className="mt-1.5 text-center max-w-[200px]">
                          <div className="font-serif text-sm font-bold leading-snug">{node.titleEn}</div>
                          <div className="text-[11px] text-[#6B6153] dark:text-[#A9A093] tabular-nums">
                            {node.lessonsCount} lessons · {node.verses.length} verses
                          </div>
                        </div>
                      </div>

                      {/* Expandable Cozy Duolingo-Style Lesson Popover Card (3–5 Lessons inside Circle) */}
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
                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  setActiveLesson({node, roundIndex: nextLessonIdx});
                                }}
                                className="btn-primary text-xs py-2 px-3.5 shrink-0"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>{doneSet.size === 0 ? 'Start' : allDone ? 'Replay' : `Lesson ${nextLessonIdx + 1}`}</span>
                              </button>
                            </div>

                            {/* Recurring Russian Vocabulary Preview */}
                            <div className="text-xs text-[#6B6153] dark:text-[#A9A093] flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-semibold text-[#24211C] dark:text-[#F3EFE6]">Key Russian words:</span>
                              <span className="font-serif text-sm text-[#2D6A4F] dark:text-[#63C598]">
                                {node.keyWordsRu.join(' · ')}
                              </span>
                            </div>

                            {/* 3–5 Interactive Lessons Grid */}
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

                            {/* Chest Claim Banner inside Popover */}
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
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
