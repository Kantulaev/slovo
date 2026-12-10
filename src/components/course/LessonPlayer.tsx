import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Delete,
  Eye,
  EyeOff,
  Headphones,
  Lightbulb,
  Loader2,
  Mic,
  Music,
  Radio,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  Turtle,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  AmbientSoundType,
  BibleVerseItem,
  CompanionMood,
  CourseNodeDef,
  ParsedWordToken,
  PathStepKind,
  UILanguage,
} from '../../types';
import {
  CEFR_META,
  getLocalizedNodeTitle,
  getNodeRounds,
  getUnitStepKinds,
} from '../../data/curriculum365';
import {getBreakthroughForNode} from '../../data/russianBreakthroughs';
import {getLocalizedBreakthrough} from '../../data/russianBreakthroughsI18n';
import {
  getRadioForNode,
  getStepKindLabel,
  getStoryForNode,
} from '../../data/courseStoriesRadio';
import {formatVerseRef} from '../../data/books';
import {fetchBatchVerses} from '../../services/bollsApi';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {
  evaluatePronunciation,
  stressSentenceTokens,
  stripStress,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {splitRussianSyllables} from '../../utils/russianGrammar';
import {
  playCorrectSound,
  playGentleWrongSound,
  playStepSound,
  playTapSound,
} from '../../utils/soundEffects';
import {fireBreakthroughSpark, fireLessonConfetti} from '../../utils/celebrationFx';
import {
  buildStructuredLessonSteps,
  deterministicShuffle,
  isTypedRussianAnswerCorrect,
  LessonPhase,
} from '../../utils/structuredLessonBuilder';
import {pickL} from '../../utils/i18n';
import {useApp} from '../../store/AppContext';
import {AnimatedMascot, MascotMood} from '../avatar/AnimatedMascot';
import {COMPANIONS_3D} from '../../data/companionsCatalog';
import {WordInspectorSheet} from '../common/WordInspectorSheet';
import {VerseCardModal} from '../common/VerseCardModal';

interface Props {
  node: CourseNodeDef;
  roundIndex: number;
  refreshMode?: boolean;
  stepKind?: PathStepKind;
  onNextLesson?: () => void;
  onExit: () => void;
}

const CONFETTI_SPOTS = [
  {x: -110, y: -55, color: '#2D6A4F', delay: 0.02},
  {x: -65, y: -85, color: '#D98A2B', delay: 0.06},
  {x: 0, y: -96, color: '#E7A645', delay: 0.04},
  {x: 68, y: -82, color: '#388663', delay: 0.08},
  {x: 112, y: -50, color: '#D96B43', delay: 0.05},
  {x: -88, y: 12, color: '#F2B84B', delay: 0.1},
  {x: 92, y: 14, color: '#2D6A4F', delay: 0.12},
];

const AMBIENT_MODES: Array<{id: AmbientSoundType; en: string; ru: string; zh: string}> = [
  {id: 'off', en: 'Quiet', ru: 'Тихо', zh: '静音'},
  {id: 'harp', en: 'Harp', ru: 'Арфа', zh: '竖琴'},
  {id: 'rain', en: 'Rain', ru: 'Дождь', zh: '雨声'},
  {id: 'sanctuary', en: 'Sanctuary', ru: 'Храм', zh: '圣所'},
];

function getPhaseLabel(phase: LessonPhase, lang: UILanguage): string {
  switch (phase) {
    case 'recognition':
      return pickL(lang, 'Phase 1 · Word Discovery', 'Этап 1 · Узнавание слов', '阶段 1 · 词汇初识');
    case 'comprehension':
      return pickL(lang, 'Phase 2 · Meaning & Context', 'Этап 2 · Понимание в стихе', '阶段 2 · 语境理解');
    case 'listening':
      return pickL(lang, 'Phase 3 · Listening Ear', 'Этап 3 · Аудирование', '阶段 3 · 听力辨音');
    case 'production':
      return pickL(lang, 'Phase 4 · Active Writing', 'Этап 4 · Активное письмо', '阶段 4 · 主动拼写');
    case 'speaking':
      return pickL(lang, 'Phase 5 · Speak Aloud', 'Этап 5 · Произношение вслух', '阶段 5 · 开口朗读');
  }
}

export const LessonPlayer: React.FC<Props> = ({
  node,
  roundIndex,
  refreshMode = false,
  stepKind: explicitStepKind,
  onNextLesson,
  onExit,
}) => {
  const {
    settings,
    updateSettings,
    srsCards,
    mistakes,
    addOrUpdateSrsCard,
    completeCourseRound,
    recordPerfectLesson,
  } = useApp();
  const lang = settings.uiLang;

  const unitStepKinds = useMemo(() => getUnitStepKinds(node), [node]);
  const effectiveStepKind: PathStepKind = refreshMode
    ? 'practice'
    : explicitStepKind ?? unitStepKinds[roundIndex] ?? 'lesson';

  // Ensure Chinese learners see Chinese parallel Bible text (CUV/CNV) & English learners see English (BSB/NIV/ESV)
  const effectiveParallelCode = useMemo(() => {
    if (lang === 'zh') {
      if (settings.parallelTranslation === 'CUV' || settings.parallelTranslation === 'CNV') {
        return settings.parallelTranslation;
      }
      if (settings.thirdTranslation === 'CUV' || settings.thirdTranslation === 'CNV') {
        return settings.thirdTranslation;
      }
      return 'CUV';
    }
    if (lang === 'en') {
      if (['BSB', 'NIV', 'ESV'].includes(settings.parallelTranslation)) {
        return settings.parallelTranslation;
      }
      return 'BSB';
    }
    return settings.parallelTranslation !== 'NONE' ? settings.parallelTranslation : 'BSB';
  }, [lang, settings.parallelTranslation, settings.thirdTranslation]);

  const [verses, setVerses] = useState<BibleVerseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [attemptSeed, setAttemptSeed] = useState<number>(() => Date.now());

  const [stepIdx, setStepIdx] = useState(0);
  const [stepScores, setStepScores] = useState<number[]>([]);
  const [inspected, setInspected] = useState<{token: ParsedWordToken; verse: BibleVerseItem} | null>(null);
  const [cardVerse, setCardVerse] = useState<BibleVerseItem | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [completedSaved, setCompletedSaved] = useState(false);
  const [companionMood, setCompanionMood] = useState<CompanionMood>('idle');
  const [companionMessage, setCompanionMessage] = useState<string>(() =>
    pickL(
      lang,
      'Step by step — focus on listening first, then meaning, then speaking!',
      'Шаг за шагом: сначала слушаем, затем понимаем смысл и говорим вслух!',
      '循序渐进：先听辨发音，再理解经文，最后大声开口说出来！'
    )
  );
  const [showBreakthrough, setShowBreakthrough] = useState(false);
  const [checkPickedIdx, setCheckPickedIdx] = useState<number | null>(null);

  // Per-step interactive state (reset cleanly when stepIdx changes)
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState('');
  const [selectedBankIndices, setSelectedBankIndices] = useState<number[]>([]);
  const [stepOutcome, setStepOutcome] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [stepFeedbackMsg, setStepFeedbackMsg] = useState<string>('');

  // Match Pairs step state
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [pickedLeftId, setPickedLeftId] = useState<string | null>(null);
  const [wrongPairFlash, setWrongPairFlash] = useState<{left: string; right: string} | null>(null);
  const [pairMistakesCount, setPairMistakesCount] = useState(0);

  // Speaking step inline state
  const [micListening, setMicListening] = useState(false);
  const [micHeard, setMicHeard] = useState('');
  const [micScore, setMicScore] = useState<number | null>(null);
  const recognitionRef = useRef<any>(null);

  // Story player state
  const storyDef = useMemo(() => getStoryForNode(node.id), [node.id]);
  const [storyLineCount, setStoryLineCount] = useState(1);
  const [storyShowTrans, setStoryShowTrans] = useState(true);
  const [storyPickedIdx, setStoryPickedIdx] = useState<number | null>(null);
  const [storyAnswerState, setStoryAnswerState] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [storyAnsweredQIds, setStoryAnsweredQIds] = useState<string[]>([]);

  // Radio player state
  const radioDef = useMemo(() => getRadioForNode(node.id), [node.id]);
  const [radioTranscriptOpen, setRadioTranscriptOpen] = useState(false);
  const [radioQIdx, setRadioQIdx] = useState(0);
  const [radioPickedIdx, setRadioPickedIdx] = useState<number | null>(null);
  const [radioAnswerState, setRadioAnswerState] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const timerIdsRef = useRef<number[]>([]);
  const registerTimer = useCallback((id: number) => {
    timerIdsRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeech();
      timerIdsRef.current.forEach((id) => window.clearTimeout(id));
      timerIdsRef.current = [];
      try {
        recognitionRef.current?.abort?.();
      } catch {
        // ignore
      }
    };
  }, []);

  const breakthrough = useMemo(
    () => getBreakthroughForNode(node.id, node.level),
    [node.id, node.level]
  );
  const locBreakthrough = useMemo(
    () => getLocalizedBreakthrough(node.id, node.level, lang),
    [node.id, node.level, lang]
  );

  const activeCompanion = useMemo(
    () => COMPANIONS_3D.find((c) => c.id === settings.selectedCompanion3D) ?? COMPANIONS_3D[0],
    [settings.selectedCompanion3D]
  );
  const liveMascotMood: MascotMood = speakingKey ? 'speaking' : companionMood;

  const rounds = useMemo(() => getNodeRounds(node), [node]);
  const roundCoords = rounds[roundIndex] ?? rounds[0];

  useEffect(() => {
    let cancelled = false;
    setVerses([]);
    setLoading(true);
    setAttemptSeed(Date.now());
    setStepIdx(0);
    setStepScores([]);
    setCompletedSaved(false);
    setStoryLineCount(1);
    setStoryAnsweredQIds([]);
    setStoryPickedIdx(null);
    setStoryAnswerState('idle');
    setRadioQIdx(0);
    setRadioPickedIdx(null);
    setRadioAnswerState('idle');
    setRadioTranscriptOpen(false);

    fetchBatchVerses(roundCoords, settings.ruTranslation, effectiveParallelCode)
      .then((loaded) => {
        if (!cancelled) {
          setVerses(loaded);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVerses([]);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [roundCoords, settings.ruTranslation, effectiveParallelCode]);

  const structuredSteps = useMemo(
    () =>
      buildStructuredLessonSteps({
        node,
        roundIndex,
        stepKind: effectiveStepKind,
        verses,
        lang,
        refreshMode,
        srsCards,
        mistakes,
        attemptSeed,
      }),
    [node, roundIndex, effectiveStepKind, verses, lang, refreshMode, srsCards, mistakes, attemptSeed]
  );

  // Determine total progress steps cleanly across Story / Radio / Standard Lesson
  const isStoryMode = !refreshMode && effectiveStepKind === 'story';
  const isRadioMode = !refreshMode && effectiveStepKind === 'radio';

  const storyTotalUnits = storyDef.lines.length + storyDef.questions.length;
  const radioTotalUnits = radioDef.questions.length;

  const totalSteps = isStoryMode
    ? storyTotalUnits
    : isRadioMode
    ? radioTotalUnits
    : structuredSteps.length;

  const isCompleted = isStoryMode
    ? stepIdx >= 1
    : isRadioMode
    ? radioQIdx >= radioTotalUnits
    : stepIdx >= structuredSteps.length;

  const currentStructuredStep = !isStoryMode && !isRadioMode ? structuredSteps[stepIdx] : undefined;

  // Reset per-step interaction state whenever stepIdx changes
  useEffect(() => {
    stopSpeech();
    setSelectedChoiceId(null);
    setTypedInput('');
    setSelectedBankIndices([]);
    setStepOutcome('idle');
    setStepFeedbackMsg('');
    setMatchedPairIds([]);
    setPickedLeftId(null);
    setWrongPairFlash(null);
    setPairMistakesCount(0);
    setMicListening(false);
    setMicHeard('');
    setMicScore(null);
    setActiveWordIdx(-1);

    // Auto-play listening or vocab discovery prompt nicely after a tiny settle delay
    if (
      !isStoryMode &&
      !isRadioMode &&
      currentStructuredStep &&
      (currentStructuredStep.kind === 'vocab-visual' ||
        currentStructuredStep.kind === 'listen-pick' ||
        currentStructuredStep.kind === 'listen-build')
    ) {
      const textToPlay =
        currentStructuredStep.kind === 'vocab-visual'
          ? currentStructuredStep.item.ru
          : currentStructuredStep.audioTextRu;
      const tid = window.setTimeout(() => {
        speakRussian(textToPlay, {
          rate: settings.ttsRate,
          voiceName: settings.ttsVoiceName,
        });
      }, 220);
      registerTimer(tid);
      return () => window.clearTimeout(tid);
    }
  }, [stepIdx, isStoryMode, isRadioMode, currentStructuredStep, settings.ttsRate, settings.ttsVoiceName, registerTimer]);

  const shuffledRightPairs = useMemo(() => {
    if (currentStructuredStep?.kind !== 'match-pairs') return [];
    const leftList = currentStructuredStep.pairs;
    const list = deterministicShuffle(leftList, `mp:${attemptSeed}:${roundIndex}:${stepIdx}`);
    // Enforce derangement so no right-column card begins aligned on the exact same row as its left pair
    if (list.length > 1) {
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === leftList[i].id) {
          const swapIdx = (i + 1) % list.length;
          [list[i], list[swapIdx]] = [list[swapIdx], list[i]];
        }
      }
      if (list[list.length - 1].id === leftList[list.length - 1].id) {
        [list[0], list[list.length - 1]] = [list[list.length - 1], list[0]];
      }
    }
    return list;
  }, [currentStructuredStep, stepIdx, roundIndex, attemptSeed]);

  const progressCurrent = isStoryMode
    ? Math.min(storyTotalUnits, storyLineCount + storyAnsweredQIds.length)
    : isRadioMode
    ? Math.min(radioTotalUnits, radioQIdx)
    : Math.min(structuredSteps.length, stepIdx);

  const progressPct = totalSteps > 0 ? Math.min(100, Math.round((progressCurrent / totalSteps) * 100)) : 0;

  const avgAccuracy = useMemo(() => {
    if (stepScores.length === 0) return 100;
    return Math.round(stepScores.reduce((a, b) => a + b, 0) / stepScores.length);
  }, [stepScores]);

  const earnedXp = useMemo(() => {
    const base = refreshMode ? 18 : isStoryMode || isRadioMode ? 32 : 28;
    const bonus = Math.round((avgAccuracy / 100) * (refreshMode ? 10 : 18));
    return base + bonus;
  }, [avgAccuracy, refreshMode, isStoryMode, isRadioMode]);

  useEffect(() => {
    if (isCompleted && !completedSaved) {
      setCompletedSaved(true);
      fireLessonConfetti();
      if (avgAccuracy >= 95 && !refreshMode) {
        recordPerfectLesson();
      }
      if (!refreshMode) {
        completeCourseRound(node.id, roundIndex, earnedXp);
      } else {
        completeCourseRound(node.id, roundIndex, Math.round(earnedXp * 0.7));
      }
    }
  }, [isCompleted, completedSaved, node.id, roundIndex, earnedXp, completeCourseRound, avgAccuracy, refreshMode, recordPerfectLesson]);

  const playAudio = useCallback(
    (key: string, text: string, slow = false) => {
      playTapSound();
      if (speakingKey === key) {
        stopSpeech();
        setSpeakingKey(null);
        setActiveWordIdx(-1);
        return;
      }
      setSpeakingKey(key);
      setActiveWordIdx(-1);
      speakRussian(text, {
        rate: settings.ttsRate,
        voiceName: settings.ttsVoiceName,
        slow,
        onWordIndex: (idx) => setActiveWordIdx(idx),
        onEnd: () => {
          setSpeakingKey(null);
          setActiveWordIdx(-1);
        },
      });
    },
    [speakingKey, settings.ttsRate, settings.ttsVoiceName]
  );

  const advanceStep = useCallback((score?: number) => {
    if (typeof score === 'number') {
      setStepScores((prev) => [...prev, score]);
    }
    playStepSound();
    stopSpeech();
    setSpeakingKey(null);
    setStepIdx((s) => s + 1);
  }, []);

  // Auto-advance structured steps 2.4s after a correct answer unless modal/inspector is open
  useEffect(() => {
    if (
      isStoryMode ||
      isRadioMode ||
      stepOutcome !== 'correct' ||
      !currentStructuredStep ||
      inspected ||
      cardVerse
    ) {
      return;
    }
    const score =
      currentStructuredStep.kind === 'match-pairs'
        ? Math.max(60, 100 - pairMistakesCount * 12)
        : 100;
    const tid = window.setTimeout(() => {
      advanceStep(score);
    }, 2400);
    return () => window.clearTimeout(tid);
  }, [
    isStoryMode,
    isRadioMode,
    stepOutcome,
    currentStructuredStep,
    pairMistakesCount,
    inspected,
    cardVerse,
    stepIdx,
    advanceStep,
  ]);

  // Auto-advance Story checkpoint 2.4s after answering correctly
  useEffect(() => {
    if (!isStoryMode || storyAnswerState !== 'correct' || inspected || cardVerse) return;
    const activeQ = storyDef.questions.find(
      (q) => q.afterLineIdx === storyLineCount - 1 && !storyAnsweredQIds.includes(q.id)
    );
    if (!activeQ) return;
    const tid = window.setTimeout(() => {
      playStepSound();
      setStoryAnsweredQIds((prev) => [...prev, activeQ.id]);
      setStoryPickedIdx(null);
      setStoryAnswerState('idle');
      if (storyLineCount < storyDef.lines.length) {
        const nextIdx = storyLineCount;
        setStoryLineCount((c) => c + 1);
        speakRussian(storyDef.lines[nextIdx].ru, {
          rate: settings.ttsRate,
          voiceName: settings.ttsVoiceName,
        });
      } else {
        setStepIdx(1);
      }
    }, 2400);
    return () => window.clearTimeout(tid);
  }, [
    isStoryMode,
    storyAnswerState,
    storyDef,
    storyLineCount,
    storyAnsweredQIds,
    inspected,
    cardVerse,
    settings.ttsRate,
    settings.ttsVoiceName,
  ]);

  // Auto-advance Radio checkpoint 2.4s after answering correctly
  useEffect(() => {
    if (!isRadioMode || radioAnswerState !== 'correct' || inspected || cardVerse) return;
    const tid = window.setTimeout(() => {
      playStepSound();
      setRadioPickedIdx(null);
      setRadioAnswerState('idle');
      setRadioQIdx((i) => i + 1);
    }, 2400);
    return () => window.clearTimeout(tid);
  }, [isRadioMode, radioAnswerState, radioQIdx, inspected, cardVerse]);

  // ==================== CHECK HANDLERS ====================
  const handleCheckAnswer = () => {
    if (!currentStructuredStep || stepOutcome !== 'idle') return;

    if (currentStructuredStep.kind === 'vocab-visual') {
      if (!selectedChoiceId) return;
      const picked = currentStructuredStep.options.find((o) => o.id === selectedChoiceId);
      const ok = Boolean(picked?.isCorrect);
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(
          pickL(
            lang,
            `Great! «${currentStructuredStep.item.ru}» (${currentStructuredStep.item.phonetic ?? ''})`,
            `Отлично! «${currentStructuredStep.item.ru}»`,
            `太棒了！「${currentStructuredStep.item.ru}」`
          )
        );
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        const rightOpt = currentStructuredStep.options.find((o) => o.isCorrect);
        setStepFeedbackMsg(
          pickL(
            lang,
            `Correct answer: ${rightOpt?.gloss ?? ''}`,
            `Правильно: ${rightOpt?.gloss ?? ''}`,
            `正确答案：${rightOpt?.gloss ?? ''}`
          )
        );
      }
      speakRussian(currentStructuredStep.item.ru, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
      return;
    }

    if (currentStructuredStep.kind === 'meaning-choice') {
      if (!selectedChoiceId) return;
      const picked = currentStructuredStep.options.find((o) => o.id === selectedChoiceId);
      const ok = Boolean(picked?.isCorrect);
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(currentStructuredStep.explain);
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        const rightOpt = currentStructuredStep.options.find((o) => o.isCorrect);
        setStepFeedbackMsg(
          pickL(
            lang,
            `Correct meaning: ${rightOpt?.label ?? ''}`,
            `Правильный перевод: ${rightOpt?.label ?? ''}`,
            `正确意思：${rightOpt?.label ?? ''}`
          )
        );
      }
      speakRussian(currentStructuredStep.audioTextRu, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
      return;
    }

    if (currentStructuredStep.kind === 'cloze-verse') {
      if (!selectedChoiceId) return;
      const ok =
        stripStress(selectedChoiceId).toLowerCase() ===
        stripStress(currentStructuredStep.correctWord).toLowerCase();
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(currentStructuredStep.fullRu);
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        setStepFeedbackMsg(
          pickL(
            lang,
            `Missing word: «${currentStructuredStep.correctWord}»`,
            `Пропущено слово: «${currentStructuredStep.correctWord}»`,
            `空格处应为：「${currentStructuredStep.correctWord}」`
          )
        );
      }
      speakRussian(currentStructuredStep.fullRu, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
      return;
    }

    if (currentStructuredStep.kind === 'listen-pick') {
      if (!selectedChoiceId) return;
      const picked = currentStructuredStep.options.find((o) => o.id === selectedChoiceId);
      const ok = Boolean(picked?.isCorrect);
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(`${currentStructuredStep.correctLabel} — ${currentStructuredStep.correctGloss}`);
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        setStepFeedbackMsg(
          pickL(
            lang,
            `You heard: «${currentStructuredStep.correctLabel}» (${currentStructuredStep.correctGloss})`,
            `Прозвучало: «${currentStructuredStep.correctLabel}»`,
            `你听到的是：「${currentStructuredStep.correctLabel}」（${currentStructuredStep.correctGloss}）`
          )
        );
      }
      speakRussian(currentStructuredStep.audioTextRu, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
      return;
    }

    if (currentStructuredStep.kind === 'listen-build') {
      if (selectedBankIndices.length === 0) return;
      const builtWords = selectedBankIndices.map((idx) =>
        stripStress(currentStructuredStep.bankTokens[idx] ?? '').toLowerCase()
      );
      const targetWords = currentStructuredStep.expectedTokens.map((w) => stripStress(w).toLowerCase());
      const ok =
        builtWords.length === targetWords.length &&
        builtWords.every((w, i) => w === targetWords[i]);
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(currentStructuredStep.audioTextRu);
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        setStepFeedbackMsg(
          pickL(
            lang,
            `Expected phrase: «${currentStructuredStep.audioTextRu}»`,
            `Верная фраза: «${currentStructuredStep.audioTextRu}»`,
            `正确句子：「${currentStructuredStep.audioTextRu}」`
          )
        );
      }
      speakRussian(currentStructuredStep.audioTextRu, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
      return;
    }

    if (currentStructuredStep.kind === 'type-produce') {
      if (!typedInput.trim()) return;
      const ok = isTypedRussianAnswerCorrect(typedInput, currentStructuredStep.expectedRu);
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(
          `${currentStructuredStep.expectedDisplay} — ${currentStructuredStep.promptTarget}`
        );
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        setStepFeedbackMsg(
          pickL(
            lang,
            `Correct spelling: «${currentStructuredStep.expectedDisplay}»`,
            `Правильное написание: «${currentStructuredStep.expectedDisplay}»`,
            `正确拼写：「${currentStructuredStep.expectedDisplay}」`
          )
        );
      }
      speakRussian(currentStructuredStep.expectedDisplay, {
        rate: settings.ttsRate,
        voiceName: settings.ttsVoiceName,
      });
      return;
    }

    if (currentStructuredStep.kind === 'stress-drill') {
      if (!selectedChoiceId) return;
      const picked = currentStructuredStep.options.find((o) => o.id === selectedChoiceId);
      const ok = Boolean(picked?.isCorrect);
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(`${currentStructuredStep.correctRu} — ${currentStructuredStep.gloss}`);
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        setStepFeedbackMsg(
          pickL(
            lang,
            `Correct stress: «${currentStructuredStep.correctRu}»`,
            `Верное ударение: «${currentStructuredStep.correctRu}»`,
            `正确重音：「${currentStructuredStep.correctRu}」`
          )
        );
      }
      speakRussian(currentStructuredStep.audioTextRu, {
        rate: settings.ttsRate,
        voiceName: settings.ttsVoiceName,
      });
      return;
    }

    if (currentStructuredStep.kind === 'blitz-tf') {
      if (!selectedChoiceId) return;
      const userThinksTrue = selectedChoiceId === 'true';
      const ok = userThinksTrue === currentStructuredStep.isTrue;
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(
          `${currentStructuredStep.wordRu} — ${currentStructuredStep.actualGloss}`
        );
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        setStepFeedbackMsg(
          pickL(
            lang,
            `«${currentStructuredStep.wordRu}» actually means «${currentStructuredStep.actualGloss}»`,
            `«${currentStructuredStep.wordRu}» означает «${currentStructuredStep.actualGloss}»`,
            `「${currentStructuredStep.wordRu}」的意思是「${currentStructuredStep.actualGloss}」`
          )
        );
      }
      speakRussian(currentStructuredStep.wordRu, {
        rate: settings.ttsRate,
        voiceName: settings.ttsVoiceName,
      });
      return;
    }

    if (currentStructuredStep.kind === 'word-scramble') {
      if (selectedBankIndices.length === 0) return;
      const builtWord = selectedBankIndices
        .map((idx) => currentStructuredStep.tiles[idx] ?? '')
        .join('');
      const ok = isTypedRussianAnswerCorrect(builtWord, currentStructuredStep.expectedRu);
      setStepOutcome(ok ? 'correct' : 'wrong');
      if (ok) {
        playCorrectSound();
        setCompanionMood('celebrate');
        setStepFeedbackMsg(
          `${currentStructuredStep.expectedDisplay} — ${currentStructuredStep.promptGloss}`
        );
      } else {
        playGentleWrongSound();
        setCompanionMood('encourage');
        setStepFeedbackMsg(
          pickL(
            lang,
            `Correct word: «${currentStructuredStep.expectedDisplay}»`,
            `Правильное слово: «${currentStructuredStep.expectedDisplay}»`,
            `正确拼写：「${currentStructuredStep.expectedDisplay}」`
          )
        );
      }
      speakRussian(currentStructuredStep.expectedDisplay, {
        rate: settings.ttsRate,
        voiceName: settings.ttsVoiceName,
      });
    }
  };

  // ==================== MATCH PAIRS HANDLER ====================
  const handlePairRightPick = (rightId: string) => {
    if (!pickedLeftId || currentStructuredStep?.kind !== 'match-pairs') return;
    if (matchedPairIds.includes(rightId)) return;

    if (pickedLeftId === rightId) {
      playCorrectSound();
      const nextMatched = [...matchedPairIds, rightId];
      setMatchedPairIds(nextMatched);
      setPickedLeftId(null);
      if (nextMatched.length >= currentStructuredStep.pairs.length) {
        setStepOutcome('correct');
        setCompanionMood('celebrate');
        setStepFeedbackMsg(
          pickL(
            lang,
            'All pairs matched! These words will return in context next.',
            'Все пары соединены! Теперь встретим эти слова в стихах.',
            '全部配对完成！接下来我们将在经文中运用这些词。'
          )
        );
      }
    } else {
      playGentleWrongSound();
      setPairMistakesCount((m) => m + 1);
      setWrongPairFlash({left: pickedLeftId, right: rightId});
      setPickedLeftId(null);
      const tid = window.setTimeout(() => setWrongPairFlash(null), 550);
      registerTimer(tid);
    }
  };

  // ==================== SPEAK CHECK HANDLER ====================
  const startInlineMicCheck = (targetRu: string) => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStepFeedbackMsg(
        pickL(
          lang,
          'Microphone speech recognition is not supported in this browser — tap "Listen & Confirm" below.',
          'Распознавание речи не поддерживается браузером — нажмите «Прослушать и подтвердить» ниже.',
          '此浏览器不支持语音识别——请点击下方的“听读确认”完成练习。'
        )
      );
      return;
    }
    try {
      stopSpeech();
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'ru-RU';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setMicListening(true);
      setMicHeard('');
      setMicScore(null);

      rec.onresult = (evt: any) => {
        const transcript: string = evt?.results?.[0]?.[0]?.transcript ?? '';
        setMicListening(false);
        setMicHeard(transcript);
        const evalRes = evaluatePronunciation(targetRu, transcript);
        setMicScore(evalRes.score);
        if (evalRes.score >= 55) {
          playCorrectSound();
          setStepOutcome('correct');
          setCompanionMood('celebrate');
          setStepFeedbackMsg(
            pickL(
              lang,
              `Clear Russian pronunciation (${evalRes.score}% match)!`,
              `Отличное произношение (${evalRes.score}% совпадение)!`,
              `发音清晰准确（匹配度 ${evalRes.score}%）！`
            )
          );
        } else {
          playGentleWrongSound();
          setStepOutcome('wrong');
          setCompanionMood('encourage');
          setStepFeedbackMsg(
            pickL(
              lang,
              `We heard «${transcript || '...'}» (${evalRes.score}%). Listen once more or continue!`,
              `Услышано: «${transcript || '...'}» (${evalRes.score}%). Прослушайте ещё раз или продолжайте!`,
              `识别到：「${transcript || '...'}」（${evalRes.score}%）。可再试一次或继续！`
            )
          );
        }
      };

      rec.onerror = () => {
        setMicListening(false);
        setStepFeedbackMsg(
          pickL(
            lang,
            'Could not hear microphone clearly. You can tap "Listen & Confirm" below.',
            'Микрофон недоступен. Можно нажать «Прослушать и подтвердить» ниже.',
            '未检测到清晰语音，您也可以点击下方的“听读确认”。'
          )
        );
      };

      rec.onend = () => {
        setMicListening(false);
      };
      rec.start();
    } catch {
      setMicListening(false);
    }
  };

  // ==================== LOADING & COMPLETION SCREENS ====================
  if (loading && !isStoryMode && !isRadioMode) {
    return (
      <div className="surface-card p-10 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#2D6A4F]" />
        <p className="text-sm text-[#6B6153] dark:text-[#A9A093]">
          {pickL(
            lang,
            'Preparing your structured Russian lesson...',
            'Готовим ваш структурированный урок...',
            '正在准备结构化俄语课程...'
          )}
        </p>
      </div>
    );
  }

  if (isCompleted) {
    const firstVerse = verses[0];
    return (
      <motion.div
        initial={{opacity: 0, scale: 0.96, y: 12}}
        animate={{opacity: 1, scale: 1, y: 0}}
        transition={{type: 'spring', stiffness: 320, damping: 24}}
        className="relative surface-card p-7 sm:p-10 text-center space-y-6 max-w-xl mx-auto overflow-hidden"
      >
        <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center" aria-hidden="true">
          {CONFETTI_SPOTS.map((spot, idx) => (
            <motion.span
              key={idx}
              initial={{opacity: 0, x: 0, y: 0, scale: 0.2}}
              animate={{opacity: [0, 1, 0], x: spot.x, y: spot.y, scale: [0.4, 1.2, 0.7]}}
              transition={{duration: 1.35, delay: spot.delay, ease: 'easeOut'}}
              className="absolute w-3 h-3 rounded-full"
              style={{backgroundColor: spot.color}}
            />
          ))}
        </div>

        <motion.div
          initial={{scale: 0.6, rotate: -8}}
          animate={{scale: 1, rotate: 0}}
          transition={{type: 'spring', stiffness: 360, damping: 18}}
          className="flex justify-center"
        >
          <AnimatedMascot character={activeCompanion.id} mood="celebrate" size={108} />
        </motion.div>

        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598]">
            {getStepKindLabel(effectiveStepKind, lang)} · {getLocalizedNodeTitle(node, lang)}
          </div>
          <h2 className="font-serif text-3xl font-bold">
            {pickL(lang, 'Lesson Complete!', 'Урок пройден!', '本课完成！')}
          </h2>
          <p className="text-sm text-[#6B6153] dark:text-[#A9A093]">
            {lang === 'ru'
              ? activeCompanion.greetingRu
              : pickL(
                  lang,
                  `Great focus! Your ${node.level} vocabulary & rhythm just grew stronger.`,
                  `Отлично! Ваш словарный запас уровня ${node.level} стал крепче.`,
                  `太棒了！您的 ${node.level} 级别俄语词汇与语感已成功巩固。`
                )}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
          <div className="p-3 rounded-xl bg-[#FDF2DF] dark:bg-[#2E2414]">
            <div className="text-[11px] uppercase tracking-wider text-[#9A6010] dark:text-[#F2B84B] font-semibold">
              {pickL(lang, 'XP Earned', 'Опыт XP', '获得 XP')}
            </div>
            <div className="text-2xl font-bold text-[#9A6010] dark:text-[#F2B84B] tabular-nums">
              +{refreshMode ? Math.round(earnedXp * 0.7) : earnedXp}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#EBF5EE] dark:bg-[#172D23]">
            <div className="text-[11px] uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598] font-semibold">
              {pickL(lang, 'Accuracy', 'Точность', '准确率')}
            </div>
            <div className="text-2xl font-bold text-[#2D6A4F] dark:text-[#63C598] tabular-nums">
              {avgAccuracy}%
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630]">
            <div className="text-[11px] uppercase tracking-wider text-[#6B6153] dark:text-[#A9A093] font-semibold">
              {pickL(lang, 'Talents', 'Таланты', '银币奖励')}
            </div>
            <div className="text-2xl font-bold tabular-nums">+20</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {firstVerse && (
            <button
              type="button"
              onClick={() => setCardVerse(firstVerse)}
              className="btn-secondary text-sm px-4 py-2.5"
            >
              <Share2 className="w-4 h-4" />
              <span>{pickL(lang, 'Share Verse Card', 'Открытка стиха', '分享经文卡片')}</span>
            </button>
          )}
          {onNextLesson ? (
            <>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  onExit();
                }}
                className="btn-secondary text-sm px-4 py-2.5"
              >
                <span>{pickL(lang, 'Course Path', 'На карту', '返回路径')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  playStepSound();
                  onNextLesson();
                }}
                className="btn-primary text-sm px-7 py-2.5"
              >
                <span>{pickL(lang, 'Next Lesson', 'Следующий урок', '下一课')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onExit();
              }}
              className="btn-primary text-sm px-7 py-2.5"
            >
              <span>{pickL(lang, 'Back to Course Path', 'Вернуться на карту', '返回学习路径')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {cardVerse && (
          <VerseCardModal
            ruText={cardVerse.ruText}
            enText={cardVerse.parallelText || ''}
            refLabel={formatVerseRef(cardVerse.book, cardVerse.chapter, cardVerse.verse)}
            verseCoord={{book: cardVerse.book, chapter: cardVerse.chapter, verse: cardVerse.verse}}
            onClose={() => setCardVerse(null)}
          />
        )}
      </motion.div>
    );
  }

  // ==================== SHARED TOP BAR ====================
  const renderTopBar = (subtitleLabel: string) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            onExit();
          }}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B6153] hover:text-[#24211C] dark:hover:text-[#F3EFE6] cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{pickL(lang, 'Path', 'Карта', '路径')}</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#6B6153] dark:text-[#A9A093] min-w-0 truncate">
          <span
            className="px-2 py-0.5 rounded-lg text-white font-bold shrink-0"
            style={{backgroundColor: CEFR_META[node.level].accent}}
          >
            {node.level}
          </span>
          <span className="truncate">{subtitleLabel}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => updateSettings({showStressMarks: !settings.showStressMarks})}
            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              settings.showStressMarks
                ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]/40 text-[#2D6A4F] dark:text-[#63C598]'
                : 'border-[#EAE1CE] dark:border-[#2C3630] text-[#6B6153]'
            }`}
            title={pickL(lang, 'Toggle Russian Stress Marks', 'Ударения в словах', '切换俄语重音符号')}
          >
            а́/а
          </button>
          <button
            type="button"
            onClick={() => setShowBreakthrough((v) => !v)}
            className="p-1.5 rounded-lg border border-[#EAE1CE] dark:border-[#2C3630] text-[#B86A11] dark:text-[#F2B84B] cursor-pointer"
            title={pickL(lang, 'Grammar Tip', 'Подсказка по грамматике', '语法突破提示')}
          >
            <Lightbulb className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Duolingo-style segmented/smooth Progress Bar */}
      <div className="w-full h-3 bg-[#EAE1CE] dark:bg-[#242C27] rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.max(8, progressPct)}%`,
            backgroundColor: CEFR_META[node.level].accent,
          }}
        />
      </div>

      {/* Optional Collapsible Grammar Breakthrough Drawer */}
      <AnimatePresence>
        {showBreakthrough && (
          <motion.section
            initial={{opacity: 0, y: -8}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -8}}
            className="surface-card p-4 border-2 border-[#D98A2B]/55 bg-[#FDF7EA] dark:bg-[#231D13] space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A6010] dark:text-[#F2B84B]">
                  {locBreakthrough.badge}
                </div>
                <h3 className="font-serif text-base font-bold">{locBreakthrough.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBreakthrough(false)}
                className="text-xs font-semibold text-[#6B6153] px-2 py-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                {showBreakthrough ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-[#4F5B52] dark:text-[#D5CCC0] leading-relaxed">
              {locBreakthrough.rule}
            </p>
            <div className="flex flex-wrap gap-2">
              {breakthrough.examples.slice(0, 2).map((ex) => (
                <button
                  key={ex.ru}
                  type="button"
                  onClick={() => playAudio(`bt-${ex.ru}`, ex.ru)}
                  className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-[#191E1B] border border-[#E7DEC9] dark:border-[#2C3A32] text-left inline-flex items-center gap-2 text-xs cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#63C598]" />
                  <span className="font-serif font-bold">{ex.ru}</span>
                </button>
              ))}
            </div>
            {/* Quick micro-check */}
            <div className="pt-1 border-t border-[#E7DEC9] dark:border-[#34403A] space-y-1.5">
              <div className="text-xs font-bold text-[#7A4212] dark:text-[#F2B84B]">
                {locBreakthrough.quickPrompt}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {locBreakthrough.quickOptions.map((opt, idx) => {
                  const isPicked = checkPickedIdx === idx;
                  const isRight = idx === breakthrough.quickCheck.correctIndex;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setCheckPickedIdx(idx);
                        if (isRight) {
                          playCorrectSound();
                          fireBreakthroughSpark();
                        } else {
                          playGentleWrongSound();
                        }
                      }}
                      className={`p-2 rounded-xl border text-left text-[11px] font-semibold cursor-pointer transition ${
                        isPicked && isRight
                          ? 'bg-[#DDF3E4] dark:bg-[#183828] border-[#2D6A4F]'
                          : isPicked
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : 'bg-white/80 dark:bg-[#171C19] border-[#E7DEC9] dark:border-[#2C3A32]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {checkPickedIdx !== null && (
                <p className="text-[11px] text-[#2D6A4F] dark:text-[#63C598] font-medium">
                  {locBreakthrough.quickExplain}
                </p>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );

  // ==================== STORY PLAYER VIEW ====================
  if (isStoryMode) {
    const visibleLines = storyDef.lines.slice(0, storyLineCount);
    const activeQuestion = storyDef.questions.find(
      (q) => q.afterLineIdx === storyLineCount - 1 && !storyAnsweredQIds.includes(q.id)
    );
    const allLinesRevealed = storyLineCount >= storyDef.lines.length;
    const isStoryDoneButton = allLinesRevealed && !activeQuestion;

    const storyPrompt = activeQuestion
      ? lang === 'ru'
        ? activeQuestion.promptRu
        : lang === 'zh'
        ? activeQuestion.promptZh
        : activeQuestion.promptEn
      : '';
    const storyOptions = activeQuestion
      ? lang === 'ru'
        ? activeQuestion.optionsRu
        : lang === 'zh'
        ? activeQuestion.optionsZh
        : activeQuestion.optionsEn
      : [];
    const storyExplain = activeQuestion
      ? lang === 'ru'
        ? activeQuestion.explainRu
        : lang === 'zh'
        ? activeQuestion.explainZh
        : activeQuestion.explainEn
      : '';

    return (
      <div className="space-y-4 max-w-3xl mx-auto pb-8">
        {renderTopBar(getStepKindLabel('story', lang))}

        <div className="surface-card p-5 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#EAE1CE] dark:border-[#2C3630] pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D6A4F] dark:text-[#63C598]">
                <BookOpen className="w-4 h-4" />
                <span>{storyDef.refLabel}</span>
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold">
                {lang === 'ru' ? storyDef.titleRu : lang === 'zh' ? storyDef.titleZh : storyDef.titleEn}
              </h2>
              <p className="text-xs text-[#6B6153] dark:text-[#A9A093]">
                {lang === 'ru'
                  ? storyDef.settingRu
                  : lang === 'zh'
                  ? storyDef.settingZh
                  : storyDef.settingEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStoryShowTrans((s) => !s)}
              className="btn-secondary text-xs py-1.5 px-3 shrink-0"
            >
              {storyShowTrans ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {pickL(lang, 'Translation', 'Перевод', '译文')}
              </span>
            </button>
          </div>

          {/* Progressive Story Dialogue Feed */}
          <div className="space-y-3">
            {visibleLines.map((line, lIdx) => {
              const speakerLabel =
                lang === 'ru' ? line.speakerRu : lang === 'zh' ? line.speakerZh : line.speakerEn;
              const transText = lang === 'zh' ? line.zh : line.en;
              const displayRu = settings.showStressMarks ? line.ru : stripStress(line.ru);
              const isSpeakingLine = speakingKey === `story-${lIdx}`;

              return (
                <motion.div
                  key={lIdx}
                  initial={{opacity: 0, y: 10}}
                  animate={{opacity: 1, y: 0}}
                  className="p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] flex items-start gap-3"
                >
                  <div className="w-10 h-10 rounded-full bg-[#EBF5EE] dark:bg-[#172D23] flex items-center justify-center text-xl shrink-0">
                    {line.speakerAvatar}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#2D6A4F] dark:text-[#63C598]">
                        {speakerLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => playAudio(`story-${lIdx}`, line.ru)}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          isSpeakingLine
                            ? 'bg-[#2D6A4F] text-white'
                            : 'bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598]'
                        }`}
                        aria-label={line.ru}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="font-serif text-lg sm:text-xl leading-relaxed font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                      {displayRu}
                    </p>
                    {storyShowTrans && lang !== 'ru' && (
                      <p className="text-xs sm:text-sm text-[#6B6153] dark:text-[#A9A093]">{transText}</p>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Inline Story Comprehension Question */}
          {activeQuestion && (
            <motion.div
              initial={{opacity: 0, y: 8}}
              animate={{opacity: 1, y: 0}}
              className="p-4 sm:p-5 rounded-2xl bg-[#FDF4E2] dark:bg-[#272013] border-2 border-[#D98A2B]/55 space-y-3"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#9A6010] dark:text-[#F2B84B]">
                {pickL(lang, 'Story Checkpoint', 'Вопрос по истории', '故事理解测验')}
              </div>
              <div className="font-semibold text-sm sm:text-base">{storyPrompt}</div>
              <div className="grid grid-cols-1 gap-2">
                {storyOptions.map((opt, idx) => {
                  const picked = storyPickedIdx === idx;
                  const isCorrectOpt = idx === activeQuestion.correctIndex;
                  const locked = storyAnswerState !== 'idle';
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        setStoryPickedIdx(idx);
                        if (isCorrectOpt) {
                          playCorrectSound();
                          setStoryAnswerState('correct');
                          setStepScores((prev) => [...prev, 100]);
                        } else {
                          playGentleWrongSound();
                          setStoryAnswerState('wrong');
                          setStepScores((prev) => [...prev, 55]);
                        }
                      }}
                      className={`p-3 rounded-xl border text-left text-sm font-medium transition cursor-pointer ${
                        locked && isCorrectOpt
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F] text-[#1D4835] dark:text-[#A9E4C7]'
                          : locked && picked && !isCorrectOpt
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : 'bg-white dark:bg-[#191F1C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {storyAnswerState !== 'idle' && (
                <div className="text-xs font-medium text-[#2D6A4F] dark:text-[#63C598] pt-1">
                  {storyExplain}
                </div>
              )}
            </motion.div>
          )}

          {/* Story Advance Button */}
          <div className="pt-2 flex justify-end">
            {activeQuestion ? (
              storyAnswerState !== 'idle' && (
                <button
                  type="button"
                  onClick={() => {
                    playStepSound();
                    setStoryAnsweredQIds((prev) => [...prev, activeQuestion.id]);
                    setStoryPickedIdx(null);
                    setStoryAnswerState('idle');
                    if (storyLineCount < storyDef.lines.length) {
                      const nextIdx = storyLineCount;
                      setStoryLineCount((c) => c + 1);
                      speakRussian(storyDef.lines[nextIdx].ru, {
                        rate: settings.ttsRate,
                        voiceName: settings.ttsVoiceName,
                      });
                    } else {
                      setStepIdx(1);
                    }
                  }}
                  className="btn-primary text-sm px-6 py-2.5 w-full sm:w-auto"
                >
                  <span>{pickL(lang, 'Continue Story', 'Продолжить историю', '继续故事')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => {
                  playStepSound();
                  if (isStoryDoneButton) {
                    setStepIdx(1);
                  } else {
                    const nextIdx = storyLineCount;
                    setStoryLineCount((c) => c + 1);
                    speakRussian(storyDef.lines[nextIdx].ru, {
                      rate: settings.ttsRate,
                      voiceName: settings.ttsVoiceName,
                    });
                  }
                }}
                className="btn-primary text-sm px-6 py-2.5 w-full sm:w-auto"
              >
                <span>
                  {isStoryDoneButton
                    ? pickL(lang, 'Finish Story', 'Завершить историю', '完成故事')
                    : pickL(lang, 'Next Line', 'Следующая реплика', '下一句')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== RADIO PLAYER VIEW ====================
  if (isRadioMode) {
    const q = radioDef.questions[radioQIdx];
    const qPrompt = q ? (lang === 'ru' ? q.promptRu : lang === 'zh' ? q.promptZh : q.promptEn) : '';
    const qOpts = q ? (lang === 'ru' ? q.optionsRu : lang === 'zh' ? q.optionsZh : q.optionsEn) : [];

    return (
      <div className="space-y-4 max-w-3xl mx-auto pb-8">
        {renderTopBar(getStepKindLabel('radio', lang))}

        <div className="surface-card p-5 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2C678A] dark:text-[#74B4D8]">
                <Radio className="w-4 h-4" />
                <span>{radioDef.hostName} · {radioDef.refLabel}</span>
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold">
                {lang === 'ru' ? radioDef.titleRu : lang === 'zh' ? radioDef.titleZh : radioDef.titleEn}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B6153] dark:text-[#A9A093]">
                {lang === 'ru' ? radioDef.introRu : lang === 'zh' ? radioDef.introZh : radioDef.introEn}
              </p>
            </div>
          </div>

          {/* Studio Audio Console */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-[#EEF5F9] to-[#F7F1E4] dark:from-[#172630] dark:to-[#18201D] border border-[#EAE1CE] dark:border-[#2C3630] space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => playAudio('radio-norm', radioDef.audioTextRu, false)}
                className="btn-primary text-sm px-5 py-2.5"
              >
                {speakingKey === 'radio-norm' ? <Square className="w-4 h-4" /> : <Headphones className="w-4 h-4" />}
                <span>
                  {speakingKey === 'radio-norm'
                    ? pickL(lang, 'Stop', 'Стоп', '停止')
                    : pickL(lang, 'Listen (1.0×)', 'Слушать (1.0×)', '正常语速收听')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => playAudio('radio-slow', radioDef.audioTextRu, true)}
                className="btn-secondary text-sm px-4 py-2.5"
              >
                <Turtle className="w-4 h-4" />
                <span>{pickL(lang, 'Slow (0.7×)', 'Медленно', '慢速收听')}</span>
              </button>
              <button
                type="button"
                onClick={() => setRadioTranscriptOpen((v) => !v)}
                className="btn-secondary text-xs px-3.5 py-2 ml-auto"
              >
                {radioTranscriptOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>
                  {radioTranscriptOpen
                    ? pickL(lang, 'Hide Script', 'Скрыть текст', '隐藏原文')
                    : pickL(lang, 'Transcript', 'Текст эфира', '查看原文')}
                </span>
              </button>
            </div>

            {radioTranscriptOpen && (
              <div className="p-4 rounded-xl bg-white/85 dark:bg-[#141917]/90 border border-[#EAE1CE] dark:border-[#2C3630] space-y-2">
                <p className="font-serif text-base sm:text-lg leading-relaxed">
                  {settings.showStressMarks ? radioDef.audioTextRu : stripStress(radioDef.audioTextRu)}
                </p>
                {lang !== 'ru' && (
                  <p className="text-xs sm:text-sm text-[#6B6153] dark:text-[#A9A093]">
                    {lang === 'zh' ? radioDef.transcriptZh : radioDef.transcriptEn}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {radioDef.keyWordsRu.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => playAudio(`rkw-${kw}`, kw)}
                  className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-[#19201D] border border-[#EAE1CE] dark:border-[#2C3630] text-xs font-serif font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3 h-3 text-[#2D6A4F]" />
                  {kw}
                </button>
              ))}
            </div>
          </div>

          {q && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598]">
                {pickL(
                  lang,
                  `Listening Question ${radioQIdx + 1} / ${radioTotalUnits}`,
                  `Вопрос ${radioQIdx + 1} из ${radioTotalUnits}`,
                  `听力问题 ${radioQIdx + 1} / ${radioTotalUnits}`
                )}
              </div>
              <div className="font-semibold text-base">{qPrompt}</div>
              <div className="grid grid-cols-1 gap-2">
                {qOpts.map((opt, idx) => {
                  const picked = radioPickedIdx === idx;
                  const isCorrectOpt = idx === q.correctIndex;
                  const locked = radioAnswerState !== 'idle';
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        setRadioPickedIdx(idx);
                        if (isCorrectOpt) {
                          playCorrectSound();
                          setRadioAnswerState('correct');
                          setStepScores((prev) => [...prev, 100]);
                        } else {
                          playGentleWrongSound();
                          setRadioAnswerState('wrong');
                          setStepScores((prev) => [...prev, 55]);
                        }
                      }}
                      className={`p-3 rounded-xl border text-left text-sm font-medium transition cursor-pointer ${
                        locked && isCorrectOpt
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]'
                          : locked && picked && !isCorrectOpt
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : 'bg-white dark:bg-[#191F1C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {radioAnswerState !== 'idle' && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      playStepSound();
                      setRadioPickedIdx(null);
                      setRadioAnswerState('idle');
                      setRadioQIdx((i) => i + 1);
                    }}
                    className="btn-primary text-sm px-6 py-2.5 w-full sm:w-auto"
                  >
                    <span>{pickL(lang, 'Continue', 'Дальше', '继续')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== STRUCTURED 10-STEP LESSON / PRACTICE / REVIEW ====================
  if (!currentStructuredStep) return null;

  const canCheckNow =
    stepOutcome === 'idle' &&
    ((currentStructuredStep.kind === 'vocab-visual' && selectedChoiceId !== null) ||
      (currentStructuredStep.kind === 'stress-drill' && selectedChoiceId !== null) ||
      (currentStructuredStep.kind === 'blitz-tf' && selectedChoiceId !== null) ||
      (currentStructuredStep.kind === 'meaning-choice' && selectedChoiceId !== null) ||
      (currentStructuredStep.kind === 'cloze-verse' && selectedChoiceId !== null) ||
      (currentStructuredStep.kind === 'listen-pick' && selectedChoiceId !== null) ||
      (currentStructuredStep.kind === 'listen-build' && selectedBankIndices.length > 0) ||
      (currentStructuredStep.kind === 'word-scramble' && selectedBankIndices.length > 0) ||
      (currentStructuredStep.kind === 'type-produce' && typedInput.trim().length > 0));

  return (
    <div className="space-y-4 max-w-3xl mx-auto pb-8">
      {renderTopBar(`${getStepKindLabel(effectiveStepKind, lang)} · ${stepIdx + 1}/${totalSteps}`)}

      {/* Companion + Phase + Ambient Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="inline-flex items-center gap-2">
          <AnimatedMascot character={activeCompanion.id} mood={liveMascotMood} size={36} />
          <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#63C598]">
            {getPhaseLabel(currentStructuredStep.phase, lang)}
          </div>
        </div>
        <div className="inline-flex items-center gap-1 text-[11px]">
          <Music className="w-3.5 h-3.5 text-[#6B6153]" />
          {AMBIENT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => updateSettings({ambientSound: m.id})}
              className={`px-2 py-0.5 rounded-lg border cursor-pointer transition ${
                settings.ambientSound === m.id
                  ? 'bg-[#2D6A4F] text-white border-transparent'
                  : 'border-[#EAE1CE] dark:border-[#2C3630] text-[#6B6153]'
              }`}
            >
              {pickL(lang, m.en, m.ru, m.zh)}
            </button>
          ))}
        </div>
      </div>

      {/* Main Exercise Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`step-${stepIdx}-${currentStructuredStep.kind}`}
          initial={{opacity: 0, y: 10}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0, y: -8}}
          transition={{duration: 0.18}}
          className="surface-card p-5 sm:p-7 space-y-5"
        >
          {/* STEP TYPE 1: VOCAB VISUAL DISCOVERY */}
          {currentStructuredStep.kind === 'vocab-visual' && (
            <div className="space-y-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598]">
                {pickL(
                  lang,
                  'New Word · Listen & Match the Meaning',
                  'Новое слово · Послушайте и выберите значение',
                  '新词汇 · 听发音并选出词义'
                )}
              </div>

              <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-serif text-3xl sm:text-4xl font-bold text-[#222B24] dark:text-[#F4EFE6]">
                    {settings.showStressMarks
                      ? currentStructuredStep.item.ru
                      : stripStress(currentStructuredStep.item.ru)}
                  </div>
                  <div className="text-xs text-[#6B6153] dark:text-[#A9A093] font-medium">
                    {currentStructuredStep.item.phonetic || transliterateRussian(currentStructuredStep.item.ru)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playAudio('vis-norm', currentStructuredStep.item.ru)}
                    className="btn-primary p-3 rounded-2xl"
                    aria-label={currentStructuredStep.item.ru}
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => playAudio('vis-slow', currentStructuredStep.item.ru, true)}
                    className="btn-secondary p-3 rounded-2xl"
                    aria-label="Slow audio"
                  >
                    <Turtle className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {currentStructuredStep.options.map((opt) => {
                  const picked = selectedChoiceId === opt.id;
                  const locked = stepOutcome !== 'idle';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTapSound();
                        setSelectedChoiceId(opt.id);
                      }}
                      className={`p-4 rounded-2xl border-2 text-center space-y-2 transition cursor-pointer ${
                        locked && opt.isCorrect
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]'
                          : locked && picked && !opt.isCorrect
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : picked
                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]'
                          : 'bg-[#FFFDF8] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      <div className="text-3xl">{opt.icon}</div>
                      <div className="text-sm font-bold leading-snug">{opt.gloss}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP TYPE 2: MATCH PAIRS (THIS UNIT ONLY) */}
          {currentStructuredStep.kind === 'match-pairs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598]">
                  {pickL(
                    lang,
                    'Tap matching Russian & meaning pairs',
                    'Соедините русские слова и их значения',
                    '配对俄语词与释义'
                  )}
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#6B6153]">
                  {matchedPairIds.length} / {currentStructuredStep.pairs.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  {currentStructuredStep.pairs.map((p) => {
                    const matched = matchedPairIds.includes(p.id);
                    const picked = pickedLeftId === p.id;
                    const bad = wrongPairFlash?.left === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={matched}
                        onClick={() => {
                          setPickedLeftId(p.id);
                          speakRussian(p.ru, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
                        }}
                        className={`w-full p-3 rounded-xl border-2 text-left font-serif text-sm sm:text-base font-bold transition cursor-pointer flex items-center justify-between gap-2 ${
                          matched
                            ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]/50 text-[#2D6A4F] opacity-65'
                            : bad
                            ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                            : picked
                            ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F] shadow-sm'
                            : 'bg-[#FCF9F2] dark:bg-[#141917] border-[#EAE1CE] dark:border-[#2C3630]'
                        }`}
                      >
                        <span className="truncate">{settings.showStressMarks ? p.ru : stripStress(p.ru)}</span>
                        <Volume2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  {shuffledRightPairs.map((p) => {
                    const matched = matchedPairIds.includes(p.id);
                    const bad = wrongPairFlash?.right === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={matched || !pickedLeftId}
                        onClick={() => handlePairRightPick(p.id)}
                        className={`w-full p-3 rounded-xl border-2 text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
                          matched
                            ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]/50 text-[#2D6A4F] opacity-65'
                            : bad
                            ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                            : pickedLeftId
                            ? 'bg-white dark:bg-[#1A211D] border-[#EAE1CE] dark:border-[#34403A] hover:border-[#2D6A4F]'
                            : 'bg-[#FCF9F2] dark:bg-[#141917] border-[#EAE1CE] dark:border-[#2C3630] opacity-85'
                        }`}
                      >
                        <span className="line-clamp-2">{p.target}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP TYPE 3: SCRIPTURE DISCOVERY VERSE */}
          {currentStructuredStep.kind === 'verse-discover' && (() => {
            const verse = currentStructuredStep.verse;
            const tokens: ParsedWordToken[] = verse.ruTokens.length
              ? verse.ruTokens
              : verse.ruText.split(/\s+/).map((w) => ({
                  raw: w,
                  clean: w.replace(/[^\p{L}\p{N}-]/gu, ''),
                  leadingPunct: '',
                  trailingPunct: '',
                }));
            const stressedWords = stressSentenceTokens(tokens);
            const verseId = `verse:${verse.book}:${verse.chapter}:${verse.verse}`;
            const saved = srsCards.some((c) => c.id === verseId);
            const refLabel = formatVerseRef(verse.book, verse.chapter, verse.verse);

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598]">
                      {pickL(
                        lang,
                        'Living Scripture · Tap any word to inspect',
                        'Живой стих · Нажмите на слово для разбора',
                        '活道经文 · 点击任意俄语词查看解析'
                      )}
                    </div>
                    <div className="text-xs text-[#6B6153] dark:text-[#A9A093] font-semibold mt-0.5">
                      {refLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => playAudio('vd-norm', verse.ruText)}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{pickL(lang, 'Listen', 'Слушать', '听读')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playAudio('vd-slow', verse.ruText, true)}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      <Turtle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addOrUpdateSrsCard({
                          id: verseId,
                          type: 'verse',
                          frontRu: verse.ruText,
                          backTranslation: verse.parallelText || refLabel,
                          contextRef: refLabel,
                        });
                      }}
                      className="btn-secondary text-xs py-1.5 px-2.5"
                      title={pickL(lang, 'Save verse card', 'Сохранить в карточки', '收藏卡片')}
                    >
                      {saved ? (
                        <BookmarkCheck className="w-4 h-4 text-[#2D6A4F]" />
                      ) : (
                        <BookmarkPlus className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-3">
                  <div className="font-serif text-xl sm:text-2xl leading-[1.85] flex flex-wrap gap-x-1.5 gap-y-1">
                    {tokens.map((tok, idx) => {
                      const cleanLower = stripStress(tok.clean).toLowerCase();
                      const isUnitKw = currentStructuredStep.highlightWords.some(
                        (kw) => cleanLower.startsWith(kw.slice(0, 4)) && kw.length >= 3
                      );
                      const isActive = activeWordIdx === idx;
                      const displayWord = settings.showStressMarks
                        ? `${tok.leadingPunct}${stressedWords[idx] || tok.clean}${tok.trailingPunct}`
                        : stripStress(tok.raw);
                      return (
                        <button
                          key={`${tok.clean}-${idx}`}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            if (tok.clean) setInspected({token: tok, verse});
                          }}
                          className={`px-1 rounded-lg transition cursor-pointer ${
                            isActive
                              ? 'bg-[#D98A2B] text-white'
                              : isUnitKw
                              ? 'bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] font-bold underline decoration-dotted'
                              : 'hover:bg-[#EAE1CE]/50 dark:hover:bg-white/10'
                          }`}
                        >
                          {displayWord}
                        </button>
                      );
                    })}
                  </div>
                  {verse.parallelText && (
                    <p className="text-sm sm:text-base text-[#5C5449] dark:text-[#B4ACA0] border-t border-[#EAE1CE] dark:border-[#2C3630] pt-2.5">
                      {verse.parallelText}
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => advanceStep(100)}
                    className="btn-primary text-sm px-6 py-2.5 w-full sm:w-auto"
                  >
                    <span>{pickL(lang, 'I’ve Read This · Continue', 'Прочитано · Дальше', '已读懂 · 继续')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* STEP TYPE 4: MEANING CHOICE */}
          {currentStructuredStep.kind === 'meaning-choice' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598]">
                {currentStructuredStep.direction === 'ru-to-ui'
                  ? pickL(
                      lang,
                      'Choose the accurate meaning',
                      'Выберите точный перевод фразы',
                      '选出该俄语短句的准确意思'
                    )
                  : pickL(
                      lang,
                      'Choose the matching Russian phrase',
                      'Выберите подходящую русскую фразу',
                      '选出对应的俄语短句'
                    )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] flex items-center justify-between gap-3">
                <div className="font-serif text-xl sm:text-2xl font-bold">
                  {settings.showStressMarks
                    ? currentStructuredStep.promptDisplay
                    : stripStress(currentStructuredStep.promptDisplay)}
                </div>
                {currentStructuredStep.direction === 'ru-to-ui' && (
                  <button
                    type="button"
                    onClick={() => playAudio('mc-play', currentStructuredStep.audioTextRu)}
                    className="btn-secondary p-2.5 rounded-xl shrink-0"
                    aria-label="Listen"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {currentStructuredStep.options.map((opt) => {
                  const picked = selectedChoiceId === opt.id;
                  const locked = stepOutcome !== 'idle';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTapSound();
                        setSelectedChoiceId(opt.id);
                        if (currentStructuredStep.direction === 'ui-to-ru') {
                          speakRussian(opt.label, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
                        }
                      }}
                      className={`p-3.5 rounded-xl border-2 text-left text-sm sm:text-base font-semibold transition cursor-pointer ${
                        locked && opt.isCorrect
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]'
                          : locked && picked && !opt.isCorrect
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : picked
                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]'
                          : 'bg-[#FFFDF8] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      {settings.showStressMarks ? opt.label : stripStress(opt.label)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP TYPE 5: CLOZE VERSE BLANK */}
          {currentStructuredStep.kind === 'cloze-verse' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#63C598]">
                {pickL(
                  lang,
                  'Fill in the missing Russian word',
                  'Вставьте пропущенное слово в стих',
                  '在经文中填入所缺的俄语词'
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-2.5">
                <p className="font-serif text-lg sm:text-xl leading-relaxed font-semibold">
                  {stepOutcome !== 'idle'
                    ? settings.showStressMarks
                      ? currentStructuredStep.fullRu
                      : stripStress(currentStructuredStep.fullRu)
                    : currentStructuredStep.blankedRu}
                </p>
                {currentStructuredStep.parallelHint && (
                  <p className="text-xs sm:text-sm text-[#6B6153] dark:text-[#A9A093]">
                    {currentStructuredStep.parallelHint}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {currentStructuredStep.options.map((w) => {
                  const picked = selectedChoiceId === w;
                  const isCorrectOpt =
                    stripStress(w).toLowerCase() ===
                    stripStress(currentStructuredStep.correctWord).toLowerCase();
                  const locked = stepOutcome !== 'idle';
                  return (
                    <button
                      key={w}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTapSound();
                        setSelectedChoiceId(w);
                        speakRussian(w, {rate: settings.ttsRate, voiceName: settings.ttsVoiceName});
                      }}
                      className={`p-3.5 rounded-xl border-2 font-serif text-base font-bold text-center transition cursor-pointer ${
                        locked && isCorrectOpt
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]'
                          : locked && picked && !isCorrectOpt
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : picked
                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]'
                          : 'bg-[#FFFDF8] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP TYPE 6: LISTEN & PICK */}
          {currentStructuredStep.kind === 'listen-pick' && (
            <div className="space-y-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2C678A] dark:text-[#74B4D8]">
                {pickL(
                  lang,
                  'Tap to listen, then choose what you heard',
                  'Послушайте запись и выберите услышанное слово',
                  '点击播放，选出你听到的俄语词'
                )}
              </div>

              <div className="flex items-center justify-center gap-3 py-2">
                <button
                  type="button"
                  onClick={() => playAudio('lp-norm', currentStructuredStep.audioTextRu)}
                  className="btn-primary px-6 py-4 rounded-2xl text-base"
                >
                  <Volume2 className="w-6 h-6" />
                  <span>{pickL(lang, 'Listen', 'Слушать', '听发音')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => playAudio('lp-slow', currentStructuredStep.audioTextRu, true)}
                  className="btn-secondary px-4 py-4 rounded-2xl"
                  title={pickL(lang, 'Slow speed', 'Медленно', '慢速')}
                >
                  <Turtle className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentStructuredStep.options.map((opt) => {
                  const picked = selectedChoiceId === opt.id;
                  const locked = stepOutcome !== 'idle';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTapSound();
                        setSelectedChoiceId(opt.id);
                      }}
                      className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer ${
                        locked && opt.isCorrect
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]'
                          : locked && picked && !opt.isCorrect
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : picked
                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]'
                          : 'bg-[#FFFDF8] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      <div className="font-serif text-lg font-bold">
                        {settings.showStressMarks ? opt.ru : stripStress(opt.ru)}
                      </div>
                      {locked && (
                        <div className="text-xs text-[#6B6153] dark:text-[#A9A093] mt-0.5">{opt.gloss}</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP TYPE 7: LISTEN & BUILD PHRASE */}
          {currentStructuredStep.kind === 'listen-build' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2C678A] dark:text-[#74B4D8]">
                {pickL(
                  lang,
                  'Listen and assemble the Russian phrase in order',
                  'Прослушайте и соберите фразу из слов по порядку',
                  '听录音并按顺序拼出听到的俄语句子'
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playAudio('lb-norm', currentStructuredStep.audioTextRu)}
                    className="btn-primary text-xs py-2 px-4"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{pickL(lang, 'Play Audio', 'Прослушать', '播放句子')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => playAudio('lb-slow', currentStructuredStep.audioTextRu, true)}
                    className="btn-secondary text-xs py-2 px-3"
                  >
                    <Turtle className="w-4 h-4" />
                  </button>
                </div>
                <span className="text-xs text-[#6B6153] dark:text-[#A9A093] italic">
                  {currentStructuredStep.meaningHint}
                </span>
              </div>

              {/* Assembly Tray */}
              <div className="min-h-[64px] p-3 rounded-2xl border-2 border-dashed border-[#D8CCB6] dark:border-[#34403A] bg-[#FFFDF8] dark:bg-[#131815] flex flex-wrap gap-2 items-center">
                {selectedBankIndices.length === 0 ? (
                  <span className="text-xs text-[#9A8F7D]">
                    {pickL(lang, 'Tap words below...', 'Нажимайте на слова ниже...', '点击下方词语按顺序组合...')}
                  </span>
                ) : (
                  selectedBankIndices.map((bankIdx, pos) => (
                    <button
                      key={`${bankIdx}-${pos}`}
                      type="button"
                      disabled={stepOutcome !== 'idle'}
                      onClick={() => {
                        playTapSound();
                        setSelectedBankIndices((prev) => prev.filter((_, i) => i !== pos));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#2D6A4F] text-white font-serif text-sm font-bold cursor-pointer"
                    >
                      {settings.showStressMarks
                        ? currentStructuredStep.bankTokens[bankIdx]
                        : stripStress(currentStructuredStep.bankTokens[bankIdx])}
                    </button>
                  ))
                )}
              </div>

              {/* Word Bank */}
              <div className="flex flex-wrap gap-2">
                {currentStructuredStep.bankTokens.map((tok, idx) => {
                  const used = selectedBankIndices.includes(idx);
                  return (
                    <button
                      key={`${tok}-${idx}`}
                      type="button"
                      disabled={used || stepOutcome !== 'idle'}
                      onClick={() => {
                        playTapSound();
                        setSelectedBankIndices((prev) => [...prev, idx]);
                      }}
                      className={`px-3.5 py-2 rounded-xl border-2 font-serif text-sm font-bold transition ${
                        used
                          ? 'opacity-30 border-dashed border-[#EAE1CE] cursor-default'
                          : 'bg-[#FCF9F2] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F] cursor-pointer'
                      }`}
                    >
                      {settings.showStressMarks ? tok : stripStress(tok)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP TYPE 8: ACTIVE TYPING PRODUCTION + CYRILLIC HELPER */}
          {currentStructuredStep.kind === 'type-produce' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#B97822] dark:text-[#F2B84B]">
                {pickL(
                  lang,
                  'Write this word in Russian',
                  'Напишите это слово по-русски',
                  '用俄语拼写这个词'
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-1">
                <div className="text-xl sm:text-2xl font-bold">{currentStructuredStep.promptTarget}</div>
                {currentStructuredStep.contextHint && (
                  <p className="text-xs text-[#6B6153] dark:text-[#A9A093]">
                    {currentStructuredStep.contextHint}
                  </p>
                )}
              </div>

              <input
                type="text"
                value={typedInput}
                disabled={stepOutcome !== 'idle'}
                onChange={(e) => setTypedInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && typedInput.trim() && stepOutcome === 'idle') {
                    handleCheckAnswer();
                  }
                }}
                placeholder={pickL(
                  lang,
                  'Type Russian letters or tap keypad below...',
                  'Введите слово по-русски...',
                  '输入俄语字母或点击下方字母键盘...'
                )}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#EAE1CE] dark:border-[#34403A] bg-white dark:bg-[#121714] font-serif text-lg font-bold focus:outline-none focus:border-[#2D6A4F]"
              />

              {/* Accessible Built-In Cyrillic Letter Bank so EN/ZH users don't need OS Russian keyboard */}
              {stepOutcome === 'idle' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {currentStructuredStep.letterHints.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setTypedInput((v) => v + ch);
                      }}
                      className="min-w-[38px] h-10 px-2.5 rounded-xl bg-[#FCF9F2] dark:bg-[#1B221E] border border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F] font-serif text-base font-bold cursor-pointer"
                    >
                      {ch}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setTypedInput((v) => v.slice(0, -1))}
                    className="h-10 px-3 rounded-xl bg-[#F3ECE0] dark:bg-[#242B27] border border-[#EAE1CE] dark:border-[#2C3630] inline-flex items-center justify-center cursor-pointer"
                    aria-label="Backspace"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* INLINE MINI-GAME 1: STRESS DRILL */}
          {currentStructuredStep.kind === 'stress-drill' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#B86A11] dark:text-[#F2B84B]">
                {pickL(
                  lang,
                  'Mini-Game · Stress Hunter (Tap the right accent)',
                  'Мини-игра · Охотник за ударением',
                  '小游戏 · 重音猎手（选出正确的重音位置）'
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[#6B6153] dark:text-[#A9A093] font-semibold">
                    {pickL(lang, 'Meaning:', 'Значение:', '词义：')}
                  </div>
                  <div className="text-lg sm:text-xl font-bold mt-0.5">{currentStructuredStep.gloss}</div>
                </div>
                <button
                  type="button"
                  onClick={() => playAudio('sd-norm', currentStructuredStep.audioTextRu)}
                  className="btn-secondary p-2.5 rounded-xl shrink-0"
                  aria-label="Listen"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {currentStructuredStep.options.map((opt) => {
                  const picked = selectedChoiceId === opt.id;
                  const locked = stepOutcome !== 'idle';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTapSound();
                        setSelectedChoiceId(opt.id);
                      }}
                      className={`p-4 rounded-xl border-2 font-serif text-xl sm:text-2xl font-bold text-center transition cursor-pointer ${
                        locked && opt.isCorrect
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]'
                          : locked && picked && !opt.isCorrect
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : picked
                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]'
                          : 'bg-[#FFFDF8] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      {opt.text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* INLINE MINI-GAME 2: TRUE / FALSE BLITZ */}
          {currentStructuredStep.kind === 'blitz-tf' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2C678A] dark:text-[#74B4D8]">
                {pickL(
                  lang,
                  'Mini-Game · True or False Match',
                  'Мини-игра · Правда или ложь',
                  '小游戏 · 闪电判断（配对是否正确）'
                )}
              </div>

              <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  <span className="font-serif text-2xl sm:text-3xl font-bold">
                    {settings.showStressMarks
                      ? currentStructuredStep.wordRu
                      : stripStress(currentStructuredStep.wordRu)}
                  </span>
                  <button
                    type="button"
                    onClick={() => playAudio('tf-play', currentStructuredStep.wordRu)}
                    className="p-1.5 rounded-lg bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] cursor-pointer"
                    aria-label="Listen"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-sm text-[#9A8F7D]">=</div>
                <div className="text-lg sm:text-xl font-bold text-[#2D6A4F] dark:text-[#63C598]">
                  {currentStructuredStep.shownGloss}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  {id: 'true', label: pickL(lang, 'True', 'Правда', '正确'), val: true},
                  {id: 'false', label: pickL(lang, 'False', 'Ложь', '错误'), val: false},
                ].map((btn) => {
                  const picked = selectedChoiceId === btn.id;
                  const isCorrectOpt = btn.val === currentStructuredStep.isTrue;
                  const locked = stepOutcome !== 'idle';
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTapSound();
                        setSelectedChoiceId(btn.id);
                      }}
                      className={`p-4 rounded-xl border-2 text-base font-bold text-center transition cursor-pointer ${
                        locked && isCorrectOpt
                          ? 'bg-[#DDF3E4] dark:bg-[#173526] border-[#2D6A4F]'
                          : locked && picked && !isCorrectOpt
                          ? 'bg-[#FCEAEA] dark:bg-[#3A1E1E] border-[#C94A4A]'
                          : picked
                          ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F]'
                          : 'bg-[#FFFDF8] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* INLINE MINI-GAME 3: WORD SCRAMBLE */}
          {currentStructuredStep.kind === 'word-scramble' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64548C] dark:text-[#B5A5DC]">
                {pickL(
                  lang,
                  'Mini-Game · Assemble the Russian Word',
                  'Мини-игра · Соберите слово из букв',
                  '小游戏 · 拼词重组'
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-1">
                <div className="text-xl sm:text-2xl font-bold">{currentStructuredStep.promptGloss}</div>
                {currentStructuredStep.contextHint && (
                  <p className="text-xs text-[#6B6153] dark:text-[#A9A093]">
                    {currentStructuredStep.contextHint}
                  </p>
                )}
              </div>

              <div className="min-h-[60px] p-3 rounded-2xl border-2 border-dashed border-[#D8CCB6] dark:border-[#34403A] bg-[#FFFDF8] dark:bg-[#131815] flex flex-wrap gap-1.5 items-center">
                {selectedBankIndices.length === 0 ? (
                  <span className="text-xs text-[#9A8F7D]">
                    {pickL(lang, 'Tap letter tiles below...', 'Нажимайте на плитки ниже...', '点击下方字母块拼出单词...')}
                  </span>
                ) : (
                  selectedBankIndices.map((tileIdx, pos) => (
                    <button
                      key={`${tileIdx}-${pos}`}
                      type="button"
                      disabled={stepOutcome !== 'idle'}
                      onClick={() => {
                        playTapSound();
                        setSelectedBankIndices((prev) => prev.filter((_, i) => i !== pos));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#2D6A4F] text-white font-serif text-base font-bold cursor-pointer"
                    >
                      {currentStructuredStep.tiles[tileIdx]}
                    </button>
                  ))
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {currentStructuredStep.tiles.map((tile, idx) => {
                  const used = selectedBankIndices.includes(idx);
                  return (
                    <button
                      key={`${tile}-${idx}`}
                      type="button"
                      disabled={used || stepOutcome !== 'idle'}
                      onClick={() => {
                        playTapSound();
                        setSelectedBankIndices((prev) => [...prev, idx]);
                      }}
                      className={`min-w-[42px] px-3.5 py-2 rounded-xl border-2 font-serif text-base font-bold transition ${
                        used
                          ? 'opacity-30 border-dashed border-[#EAE1CE] cursor-default'
                          : 'bg-[#FCF9F2] dark:bg-[#19201C] border-[#EAE1CE] dark:border-[#2C3630] hover:border-[#2D6A4F] cursor-pointer'
                      }`}
                    >
                      {tile}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP TYPE 9: SPEAK ALOUD / SHADOWING CHECK */}
          {currentStructuredStep.kind === 'speak-check' && (
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#A14A3B] dark:text-[#EA8E7E]">
                {pickL(
                  lang,
                  'Speak Aloud · Shadow the Native Rhythm',
                  'Произнесите вслух · Повторяйте за диктором',
                  '开口朗读 · 跟读标准俄语韵律'
                )}
              </div>

              <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-2.5">
                <div className="font-serif text-xl sm:text-2xl font-bold leading-relaxed">
                  {settings.showStressMarks
                    ? currentStructuredStep.targetRu
                    : stripStress(currentStructuredStep.targetRu)}
                </div>
                <div className="text-xs text-[#2D6A4F] dark:text-[#63C598] font-medium">
                  {splitRussianSyllables(currentStructuredStep.targetRu)}
                </div>
                {currentStructuredStep.translationHint && (
                  <div className="text-xs sm:text-sm text-[#6B6153] dark:text-[#A9A093]">
                    {currentStructuredStep.translationHint}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => playAudio('sp-model', currentStructuredStep.targetRu)}
                  className="btn-secondary text-sm px-4 py-2.5"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{pickL(lang, 'Hear Model', 'Образец', '先听示范')}</span>
                </button>

                <button
                  type="button"
                  disabled={micListening || stepOutcome === 'correct'}
                  onClick={() => startInlineMicCheck(currentStructuredStep.targetRu)}
                  className={`btn-primary text-sm px-5 py-2.5 ${micListening ? 'animate-pulse' : ''}`}
                >
                  <Mic className="w-4 h-4" />
                  <span>
                    {micListening
                      ? pickL(lang, 'Listening...', 'Слушаем...', '正在聆听...')
                      : pickL(lang, 'Tap & Speak Russian', 'Нажмите и скажите', '点击说出俄语')}
                  </span>
                </button>

                {stepOutcome === 'idle' && (
                  <button
                    type="button"
                    onClick={() => {
                      playAudio('sp-confirm', currentStructuredStep.targetRu);
                      setStepOutcome('correct');
                      setStepFeedbackMsg(
                        pickL(
                          lang,
                          'Listening confirmed! Great job completing this lesson.',
                          'Прослушивание отмечено! Отличное завершение урока.',
                          '已完成听读确认！本课收获满满。'
                        )
                      );
                    }}
                    className="btn-secondary text-xs px-3.5 py-2.5 ml-auto"
                  >
                    <span>
                      {pickL(
                        lang,
                        'Can’t speak now · Listen & Confirm',
                        'Не могу говорить · Подтвердить',
                        '不便开口 · 听读确认'
                      )}
                    </span>
                  </button>
                )}
              </div>

              {micHeard && (
                <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">
                  {pickL(lang, 'Heard:', 'Распознано:', '识别到：')} «{micHeard}»{' '}
                  {micScore !== null ? `(${micScore}%)` : ''}
                </div>
              )}
            </div>
          )}

          {/* STICKY DUOLINGO CHECK / FEEDBACK / CONTINUE BAR */}
          {currentStructuredStep.kind !== 'verse-discover' && (
            <div className="pt-2 border-t border-[#EAE1CE] dark:border-[#2C3630]">
              {stepOutcome === 'idle' ? (
                currentStructuredStep.kind !== 'match-pairs' &&
                currentStructuredStep.kind !== 'speak-check' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!canCheckNow}
                      onClick={handleCheckAnswer}
                      className="btn-primary text-sm px-7 py-2.5 w-full sm:w-auto disabled:opacity-40"
                    >
                      <span>{pickL(lang, 'Check', 'Проверить', '检查')}</span>
                    </button>
                  </div>
                )
              ) : (
                <motion.div
                  initial={{opacity: 0, y: 6}}
                  animate={{opacity: 1, y: 0}}
                  className={`p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    stepOutcome === 'correct'
                      ? 'bg-[#DDF3E4] dark:bg-[#163324] text-[#174630] dark:text-[#A9E4C7]'
                      : 'bg-[#FCEAEA] dark:bg-[#3A1E1E] text-[#8F2424] dark:text-[#F4B4B4]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {stepOutcome === 'correct' ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold flex flex-wrap items-center gap-2">
                        <span>
                          {stepOutcome === 'correct'
                            ? pickL(lang, 'Correct!', 'Правильно!', '回答正确！')
                            : pickL(lang, 'Keep going — review this:', 'Обратите внимание:', '加油——记住这里：')}
                        </span>
                        {stepOutcome === 'correct' && (
                          <span className="text-[11px] font-medium opacity-75">
                            · {pickL(lang, 'Next in 2s…', 'Далее через 2 сек…', '2秒后自动继续…')}
                          </span>
                        )}
                      </div>
                      {stepFeedbackMsg && <div className="text-xs leading-snug mt-0.5">{stepFeedbackMsg}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {stepOutcome === 'wrong' && currentStructuredStep.kind === 'speak-check' && (
                      <button
                        type="button"
                        onClick={() => {
                          setStepOutcome('idle');
                          setStepFeedbackMsg('');
                        }}
                        className="btn-secondary text-xs px-3 py-2"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{pickL(lang, 'Retry', 'Повтор', '重试')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const score =
                          currentStructuredStep.kind === 'match-pairs'
                            ? Math.max(60, 100 - pairMistakesCount * 12)
                            : stepOutcome === 'correct'
                            ? 100
                            : 55;
                        advanceStep(score);
                      }}
                      className="btn-primary text-sm px-6 py-2.5"
                    >
                      <span>{pickL(lang, 'Continue', 'Дальше', '继续')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Companion encouragement footer */}
      <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#F6F1E5] dark:bg-[#19201C] text-xs text-[#6B6153] dark:text-[#A9A093]">
        <Sparkles className="w-3.5 h-3.5 text-[#C7791C] shrink-0" />
        <span className="truncate">{companionMessage}</span>
      </div>

      {inspected && (
        <WordInspectorSheet
          token={inspected.token}
          bookId={inspected.verse.book}
          chapterNumber={inspected.verse.chapter}
          verseNumber={inspected.verse.verse}
          verseRef={formatVerseRef(inspected.verse.book, inspected.verse.chapter, inspected.verse.verse)}
          verseRuText={inspected.verse.ruText}
          parallelHint={inspected.verse.parallelText || ''}
          onClose={() => setInspected(null)}
        />
      )}
      {cardVerse && (
        <VerseCardModal
          ruText={cardVerse.ruText}
          enText={cardVerse.parallelText || ''}
          refLabel={formatVerseRef(cardVerse.book, cardVerse.chapter, cardVerse.verse)}
          verseCoord={{book: cardVerse.book, chapter: cardVerse.chapter, verse: cardVerse.verse}}
          onClose={() => setCardVerse(null)}
        />
      )}
    </div>
  );
};
