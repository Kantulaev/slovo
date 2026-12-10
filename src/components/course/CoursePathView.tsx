import React, {useEffect, useMemo, useRef, useState} from 'react';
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
  Radio,
  RefreshCw,
  ScrollText,
  Shield,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Users,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import {CEFRLevel, Companion3DId, CourseNodeDef, PathStepKind} from '../../types';
import {
  CEFR_META,
  COURSE_NODES,
  COURSE_SECTIONS,
  getLocalizedNodeSubtitle,
  getLocalizedNodeTitle,
  getNodeRounds,
  getSectionForLevel,
  getUnitStepKinds,
  LESSON_STEPS_COUNT,
} from '../../data/curriculum365';
import {getLocalizedBreakthrough} from '../../data/russianBreakthroughsI18n';
import {getUnitVocab} from '../../data/courseVocabulary';
import {getStepKindLabel} from '../../data/courseStoriesRadio';
import {getDueCards} from '../../utils/srsAlgorithm';
import {isNodeDueForRefresh} from '../../utils/studyEnhancements';
import {playTapSound} from '../../utils/soundEffects';
import {fireChestConfetti} from '../../utils/celebrationFx';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {preloadRuAdaptiveCourse} from '../../services/ruNlpEngine';
import {AnimatedMascot} from '../avatar/AnimatedMascot';
import {COMPANIONS_3D} from '../../data/companionsCatalog';
import {LessonPlayer} from './LessonPlayer';
import {MistakeBankView} from './MistakeBankView';
import {SrsReviewView} from './SrsReviewView';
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
  const lang = settings.uiLang;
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
    stepKind?: PathStepKind;
    refreshMode?: boolean;
  } | null>(null);
  const [subView, setSubView] = useState<'path' | 'mistakes' | 'srs'>('path');
  const [showPlacement, setShowPlacement] = useState(false);
  const [showSoundLab, setShowSoundLab] = useState(false);
  const [showRootTree, setShowRootTree] = useState(false);
  const [showJourneys, setShowJourneys] = useState(false);
  const [guidebookLevel, setGuidebookLevel] = useState<CEFRLevel | null>(null);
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
    const nextLessonTarget = (() => {
      if (!activeLesson.refreshMode && activeLesson.roundIndex + 1 < activeLesson.node.lessonsCount) {
        const nextIdx = activeLesson.roundIndex + 1;
        return {
          node: activeLesson.node,
          roundIndex: nextIdx,
          stepKind: getUnitStepKinds(activeLesson.node)[nextIdx] ?? 'lesson',
          refreshMode: false,
        };
      }
      const nodeIdx = COURSE_NODES.findIndex((n) => n.id === activeLesson.node.id);
      if (nodeIdx >= 0 && nodeIdx + 1 < COURSE_NODES.length) {
        const nextNode = COURSE_NODES[nodeIdx + 1];
        return {
          node: nextNode,
          roundIndex: 0,
          stepKind: getUnitStepKinds(nextNode)[0] ?? 'lesson',
          refreshMode: false,
        };
      }
      return null;
    })();

    return (
      <LessonPlayer
        key={`${activeLesson.node.id}:${activeLesson.roundIndex}:${activeLesson.refreshMode ? 'r' : 's'}`}
        node={activeLesson.node}
        roundIndex={activeLesson.roundIndex}
        stepKind={activeLesson.stepKind}
        refreshMode={activeLesson.refreshMode}
        onNextLesson={
          nextLessonTarget
            ? () => {
                if (nextLessonTarget.node.id !== activeLesson.node.id) {
                  setSelectedLevel(nextLessonTarget.node.level);
                  setOpenNodeId(nextLessonTarget.node.id);
                }
                setActiveLesson(nextLessonTarget);
              }
            : undefined
        }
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
                {pickL(lang, 'Walk the Living Word', 'Путь Живого Слова', '漫步活道 · 俄语学习路径')}
              </h1>
              <span className="text-xs font-semibold text-[#6B6153] dark:text-[#A9A093] tabular-nums">
                {pickL(
                  lang,
                  `${completedLessonsCount} / ${totalLessons} steps · ${totalVerses} verses`,
                  `${completedLessonsCount} / ${totalLessons} этапов · ${totalVerses} стихов`,
                  `${completedLessonsCount} / ${totalLessons} 阶 · ${totalVerses} 节经文`
                )}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6B6153] dark:text-[#A9A093] mt-0.5 truncate">
              {pickL(lang, 'Current step:', 'Текущий шаг:', '当前进度：')}{' '}
              <strong className="text-[#222B24] dark:text-[#F4EFE6]">
                {currentFrontierNode.level} · {getLocalizedNodeTitle(currentFrontierNode, lang)}
              </strong>{' '}
              {lang !== 'ru' && `(${currentFrontierNode.titleRu})`}
            </p>
          </div>

          {selectedLevel !== currentFrontierNode.level && (
            <div className="flex items-center gap-1.5 shrink-0 self-start md:self-auto">
              <button
                type="button"
                onClick={focusCurrentProgress}
                title={pickL(
                  lang,
                  `My Progress (${currentFrontierNode.level})`,
                  `Мой прогресс (${currentFrontierNode.level})`,
                  `我的进度 (${currentFrontierNode.level})`
                )}
                aria-label={pickL(
                  lang,
                  `My Progress (${currentFrontierNode.level})`,
                  `Мой прогресс (${currentFrontierNode.level})`,
                  `我的进度 (${currentFrontierNode.level})`
                )}
                className="btn-secondary p-2"
              >
                <Compass className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Compact Unit Switcher + Icon-Only Quick Study Tools (Zero horizontal scroll) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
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
                  className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-[#2D6A4F] dark:bg-[#388663] text-white border-transparent shadow-xs'
                      : 'bg-[#FFFDF8] dark:bg-[#1A201D] text-[#5C5449] dark:text-[#B4ACA0] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                  }`}
                >
                  {lvl === 'ALL'
                    ? pickL(lang, 'All', 'Все', '全部')
                    : isCurrentUnit
                      ? `${lvl} · ★`
                      : lvl}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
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
              title={pickL(lang, 'Alphabet & Sounds', 'Алфавит и звуки', '字母与发音')}
              aria-label={pickL(lang, 'Alphabet & Sounds', 'Алфавит и звуки', '字母与发音')}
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
              title={pickL(
                lang,
                `7-Day Journeys (${totalJourneyDays}/28)`,
                `7-дневные маршруты (${totalJourneyDays}/28)`,
                `7日灵修路线 (${totalJourneyDays}/28)`
              )}
              aria-label={pickL(lang, '7-Day Journeys', '7-дневные маршруты', '7日灵修路线')}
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
              title={pickL(lang, 'Living Roots', 'Древо корней', '圣经词根树')}
              aria-label={pickL(lang, 'Living Roots', 'Древо корней', '圣经词根树')}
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
              title={
                profile.placementLevel
                  ? pickL(
                      lang,
                      `Placement: ${profile.placementLevel}`,
                      `Уровень: ${profile.placementLevel}`,
                      `当前定级：${profile.placementLevel}`
                    )
                  : pickL(lang, 'Level Check', 'Проверка уровня', '水平分级测试')
              }
              aria-label={pickL(lang, 'Level Check', 'Проверка уровня', '水平分级测试')}
              className="p-2 rounded-xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] hover:border-[#2D6A4F] shrink-0 cursor-pointer transition"
            >
              <Compass className="w-4 h-4 text-[#6B6153] dark:text-[#A9A093]" />
            </button>
          </div>
        </div>


        {/* Calm Inline Cloud Backup Prompt after Guest Completes First Lesson */}
        {profile.isGuest && completedLessonsCount >= 1 && isCloudEnabled && !syncHintDismissed && (
          <div className="surface-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-[#EBF5EE]/70 dark:bg-[#142A20]/60 border-[#2D6A4F]/30">
            <div className="flex items-center gap-2.5 text-[#1D4835] dark:text-[#A9E4C7]">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                <strong>
                  {pickL(
                    lang,
                    `Keep your ${profile.xp} XP & ${profile.streak}-day streak safe across devices.`,
                    `Сохраните ${profile.xp} XP и серию ${profile.streak} дн. на всех устройствах.`,
                    `跨设备安全同步您的 ${profile.xp} XP 与 ${profile.streak} 天连续记录。`
                  )}
                </strong>{' '}
                {pickL(
                  lang,
                  'Signing in with Google merges local progress automatically.',
                  'Вход через Google автоматически объединит локальный прогресс.',
                  '使用 Google 登录即可自动合并本地学习进度。'
                )}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={handleGoogleSignIn} className="btn-primary text-xs py-1.5 px-3">
                {pickL(lang, 'Save Free with Google', 'Сохранить с Google', '使用 Google 免费保存')}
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

      {/* Duolingo-Style Winding Top-to-Bottom Stepping-Stone Trail — Immediately Visible! */}
      <div className="space-y-10 pb-8">
        {groupedUnits.map(({level, meta, nodes}) => {
          const unitDone = nodes.reduce((s, n) => s + (profile.completedRounds[n.id]?.length ?? 0), 0);
          const unitTotal = nodes.reduce((s, n) => s + n.lessonsCount, 0);
          const sectionInfo = getSectionForLevel(level);
          const showSectionHeader =
            selectedLevel !== 'ALL' || level !== 'C1'; // C1 shares Section 5 with B2

          return (
            <section key={level} className="space-y-6">
              {/* Structured Duolingo Course Section Banner */}
              {showSectionHeader && (
                <div className="px-4 py-2.5 rounded-2xl bg-[#F6F1E5] dark:bg-[#171E1A] border border-[#EAE1CE] dark:border-[#2C3630] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-extrabold uppercase tracking-wider"
                      style={{color: sectionInfo.accent}}
                    >
                      {pickL(lang, sectionInfo.titleEn, sectionInfo.titleRu, sectionInfo.titleZh)}
                    </div>
                    <p className="text-xs text-[#6B6153] dark:text-[#A9A093] leading-snug">
                      {pickL(lang, sectionInfo.goalEn, sectionInfo.goalRu, sectionInfo.goalZh)}
                    </p>
                  </div>
                  <div className="text-[11px] font-bold text-[#6B6153] dark:text-[#A9A093] shrink-0">
                    {COURSE_SECTIONS.length > 0 &&
                      pickL(
                        lang,
                        `Section ${sectionInfo.order} of ${COURSE_SECTIONS.length}`,
                        `Раздел ${sectionInfo.order} из ${COURSE_SECTIONS.length}`,
                        `第 ${sectionInfo.order} / ${COURSE_SECTIONS.length} 阶段`
                      )}
                  </div>
                </div>
              )}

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
                    <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug">
                      {pickL(lang, meta.nameEn, meta.nameRu, meta.nameZh)}
                    </h2>
                    <p className="text-xs sm:text-sm text-white/90">
                      {pickL(lang, meta.subtitleEn, meta.subtitleRu, meta.subtitleZh)}
                    </p>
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
                    className="bg-white/18 hover:bg-white/28 border border-white/25 rounded-xl px-3 py-2 inline-flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span className="hidden sm:inline">{t('course.guidebook')}</span>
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
                  const stepKinds = getUnitStepKinds(node);
                  const unitVocab = getUnitVocab(node.id);
                  const allDone = doneSet.size >= node.lessonsCount;
                  const needsRefresh = isNodeDueForRefresh(
                    node,
                    profile.completedRounds,
                    profile.nodeLastPracticedAt ?? {}
                  );
                  const chestClaimed = profile.claimedChests.includes(node.id);
                  const isFrontier = node.id === currentFrontierNodeId;
                  const isOpen = openNodeId === node.id;
                  const nodeBreakthrough = getLocalizedBreakthrough(node.id, node.level, lang);
                  const nodeTitle = getLocalizedNodeTitle(node, lang);
                  const nodeSubtitle = getLocalizedNodeSubtitle(node, lang);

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
                              {pickL(lang, 'Start Here', 'Начать здесь', '从这里开始')}
                            </div>
                          )}

                          {needsRefresh && !isOpen && (
                            <div className="mb-2 px-3 py-1 rounded-xl bg-[#FDF2DF] dark:bg-[#2E2414] border border-[#D98A2B] text-[#B86A11] dark:text-[#F2B84B] text-[11px] font-bold flex items-center gap-1 shadow-xs">
                              <RefreshCw className="w-3 h-3" />
                              {pickL(lang, 'Gentle Refresh', 'Повторение', '温和复习')}
                            </div>
                          )}

                          <div className="relative flex items-center gap-4">
                            <motion.button
                              type="button"
                              whileHover={{scale: 1.07}}
                              whileTap={{scale: 0.94}}
                              transition={{type: 'spring', stiffness: 420, damping: 24}}
                              onClick={() => {
                                playTapSound();
                                setOpenNodeId((prev) => (prev === node.id ? null : node.id));
                              }}
                              aria-expanded={isOpen}
                              aria-label={`${node.titleEn} — ${doneSet.size} of ${node.lessonsCount} lessons completed`}
                              className={`relative w-24 h-24 flex items-center justify-center cursor-pointer focus:outline-none group ${
                                isFrontier && !allDone ? 'frontier-pulse' : ''
                              }`}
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
                              transition={{type: 'spring', stiffness: 420, damping: 24}}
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
                                  ? pickL(lang, 'Blessing Chest already claimed', 'Сундук благословения уже открыт', '祝福宝箱已领取')
                                  : allDone
                                  ? pickL(lang, 'Open Blessing Chest (+45 XP & gift)', 'Открыть сундук (+45 XP и подарок)', '开启祝福宝箱 (+45 XP 与礼物)')
                                  : pickL(
                                      lang,
                                      `Complete all ${node.lessonsCount} lessons to open this Blessing Chest`,
                                      `Пройдите все ${node.lessonsCount} уроков, чтобы открыть сундук`,
                                      `完成全部 ${node.lessonsCount} 课即可开启此祝福宝箱`
                                    )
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

                          <div className="mt-1.5 text-center max-w-[210px]">
                            <div className="font-serif text-sm font-bold leading-snug">{nodeTitle}</div>
                            <div className="text-[11px] text-[#6B6153] dark:text-[#A9A093] tabular-nums">
                              {pickL(
                                lang,
                                `${node.lessonsCount} steps · ${node.verses.length} verses`,
                                `${node.lessonsCount} этап. · ${node.verses.length} стих.`,
                                `${node.lessonsCount} 阶段 · ${node.verses.length} 节经文`
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Expandable Cozy Duolingo-Style Unit Step Popover Card */}
                        <AnimatePresence>
                          {isOpen && (
                            <motion.div
                              initial={{opacity: 0, y: -10, scale: 0.96}}
                              animate={{opacity: 1, y: 0, scale: 1}}
                              exit={{opacity: 0, y: -8, scale: 0.96}}
                              transition={{type: 'spring', stiffness: 380, damping: 28}}
                              className="relative z-20 mt-4 w-full max-w-lg surface-card p-5 space-y-4 border-2"
                              style={{borderColor: allDone ? '#D98A2B' : meta.accent}}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="text-xs font-semibold" style={{color: meta.accent}}>
                                    {pickL(
                                      lang,
                                      `${node.level} · ${node.lessonsCount} Steps · ${LESSON_STEPS_COUNT} Exercises`,
                                      `${node.level} · ${node.lessonsCount} этапов · структурированный урок`,
                                      `${node.level} · ${node.lessonsCount} 个路径阶段 · 科学进阶`
                                    )}
                                  </div>
                                  <h3 className="font-serif text-xl font-bold">{nodeTitle}</h3>
                                  <p className="text-xs text-[#6B6153] dark:text-[#A9A093]">{nodeSubtitle}</p>
                                </div>
                                <div className="flex flex-col gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playTapSound();
                                      setActiveLesson({
                                        node,
                                        roundIndex: nextLessonIdx,
                                        stepKind: stepKinds[nextLessonIdx] ?? 'lesson',
                                      });
                                    }}
                                    className="btn-primary text-xs py-2 px-3.5"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                    <span>
                                      {doneSet.size === 0
                                        ? pickL(lang, 'Start', 'Начать', '开始')
                                        : allDone
                                        ? pickL(lang, 'Replay', 'Повторить', '重温')
                                        : getStepKindLabel(stepKinds[nextLessonIdx] ?? 'lesson', lang)}
                                    </span>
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
                                      <span>{pickL(lang, '5-Step Refresh', 'Экспресс-повтор', '5步快速复习')}</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Targeted Russian Mastery Breakthrough Preview */}
                              <div className="p-3 rounded-xl bg-[#FDF4E2]/70 dark:bg-[#2A2213]/65 border border-[#E7C675]/60 dark:border-[#5C471E] flex items-start gap-2.5 text-xs">
                                <Lightbulb className="w-4 h-4 text-[#C7791C] dark:text-[#F2B84B] shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                  <div className="font-bold text-[#8A5412] dark:text-[#F2C36B]">
                                    {nodeBreakthrough.badge}
                                  </div>
                                  <div className="text-[#4F3B19] dark:text-[#F2DFB6] leading-snug mt-0.5">
                                    {nodeBreakthrough.title}
                                  </div>
                                </div>
                              </div>

                              {/* Curated Unit Target Lexicon (Tap to listen!) */}
                              <div className="space-y-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6153] dark:text-[#A9A093]">
                                  {pickL(
                                    lang,
                                    'Target Vocabulary (Tap to listen)',
                                    'Словарь юнита (нажмите, чтобы послушать)',
                                    '本单元核心词（点击发音）'
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {unitVocab.map((v) => (
                                    <button
                                      key={v.ru}
                                      type="button"
                                      onClick={() => {
                                        playTapSound();
                                        speakRussian(v.ru, {
                                          rate: settings.ttsRate,
                                          voiceName: settings.ttsVoiceName,
                                        });
                                      }}
                                      className="px-2.5 py-1 rounded-xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F] inline-flex items-center gap-1.5 text-xs cursor-pointer transition"
                                    >
                                      <span>{v.icon}</span>
                                      <span className="font-serif font-bold text-[#2D6A4F] dark:text-[#63C598]">
                                        {v.ru}
                                      </span>
                                      <span className="text-[#6B6153] dark:text-[#A9A093]">
                                        · {lang === 'zh' ? v.zh : lang === 'ru' ? (v.ruNote || v.en) : v.en}
                                      </span>
                                      <Volume2 className="w-3 h-3 opacity-65" />
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Ordered Path Steps: Lesson -> Story -> Radio / Practice -> Unit Review */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {rounds.map((rVerses, rIdx) => {
                                  const isDone = doneSet.has(rIdx);
                                  const kind = stepKinds[rIdx] ?? 'lesson';
                                  const StepIcon =
                                    kind === 'story'
                                      ? BookOpen
                                      : kind === 'radio'
                                      ? Radio
                                      : kind === 'practice'
                                      ? Sparkles
                                      : kind === 'review'
                                      ? Crown
                                      : Play;
                                  const stepDesc =
                                    kind === 'story'
                                      ? pickL(lang, 'Biblical dialogue', 'Библейский диалог', '圣经情景对话')
                                      : kind === 'radio'
                                      ? pickL(lang, 'Guided audio broadcast', 'Аудио-выпуск', '听力电台节目')
                                      : kind === 'practice'
                                      ? pickL(lang, 'Smart review & recall', 'Повторение и практика', '智能强化复习')
                                      : kind === 'review'
                                      ? pickL(lang, 'Unit mastery check', 'Итог юнита', '单元总检验')
                                      : pickL(
                                          lang,
                                          `${rVerses.length} verses · ${LESSON_STEPS_COUNT} steps`,
                                          `${rVerses.length} стих. · ${LESSON_STEPS_COUNT} шагов`,
                                          `${rVerses.length} 节经文 · ${LESSON_STEPS_COUNT} 步`
                                        );
                                  return (
                                    <motion.button
                                      key={rIdx}
                                      type="button"
                                      whileHover={{scale: 1.02}}
                                      whileTap={{scale: 0.98}}
                                      onClick={() => {
                                        playTapSound();
                                        setActiveLesson({node, roundIndex: rIdx, stepKind: kind});
                                      }}
                                      className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition cursor-pointer ${
                                        isDone
                                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]/40 text-[#1D4835] dark:text-[#9BE2C0]'
                                          : 'bg-[#FCF9F2] dark:bg-[#141917] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold flex items-center gap-1.5">
                                          <span className="truncate">
                                            {rIdx + 1}. {getStepKindLabel(kind, lang)}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-[#6B6153] dark:text-[#A9A093] truncate">
                                          {stepDesc}
                                        </div>
                                      </div>
                                      <div
                                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                                          isDone
                                            ? 'bg-[#2D6A4F] text-white'
                                            : kind === 'story'
                                            ? 'bg-[#FDF4E2] dark:bg-[#2E2414] text-[#C7791C]'
                                            : kind === 'radio'
                                            ? 'bg-[#E9F2F7] dark:bg-[#172630] text-[#2C678A]'
                                            : kind === 'review'
                                            ? 'bg-[#F1EFF7] dark:bg-[#241E34] text-[#64548C] dark:text-[#B4A3DB]'
                                            : 'bg-[#F3ECE0] dark:bg-[#232B27] text-[#2D6A4F] dark:text-[#63C598]'
                                        }`}
                                      >
                                        {isDone ? <Check className="w-3.5 h-3.5" /> : <StepIcon className="w-3.5 h-3.5" />}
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
                                  <span>
                                    {pickL(
                                      lang,
                                      'Open Your Blessing Chest (+45 XP & Gift)',
                                      'Открыть сундук благословения (+45 XP и подарок)',
                                      '开启祝福宝箱 (+45 XP 与礼物)'
                                    )}
                                  </span>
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
                                  ? pickL(lang, 'Trail Milestone Claimed', 'Награда этапа получена', '里程碑宝箱已领取')
                                  : milestoneReady
                                  ? pickL(lang, 'Open Trail Milestone Chest (+60 XP & Shield)', 'Открыть сундук этапа (+60 XP и Щит)', '开启里程碑宝箱 (+60 XP 与护盾)')
                                  : pickL(lang, 'Trail Milestone Blessing Chest', 'Сундук благословения этапа', '阶段里程碑祝福宝箱')}
                              </div>
                              <div className="text-[11px] opacity-80">
                                {milestoneClaimed
                                  ? pickL(lang, '+60 XP & 1 Grace Shield received', 'Получено +60 XP и 1 Щит благодати', '已获得 +60 XP 与 1 个恩典护盾')
                                  : pickL(
                                      lang,
                                      'Complete at least 1 lesson in each of the 3 circles above',
                                      'Пройдите хотя бы по 1 уроку в 3 кругах выше',
                                      '在上方连续 3 个学习节点中各完成至少 1 课'
                                    )}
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
      {guidebookLevel && (
        <UnitGuidebookModal level={guidebookLevel} onClose={() => setGuidebookLevel(null)} />
      )}
    </div>
  );
};
