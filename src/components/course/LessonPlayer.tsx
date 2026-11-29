import React, {useEffect, useMemo, useState} from 'react';
import {motion, AnimatePresence} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Loader2,
  Mic,
  Music,
  Share2,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  AmbientSoundType,
  BibleVerseItem,
  CompanionMood,
  CourseNodeDef,
  MiniGameId,
  ParsedWordToken,
} from '../../types';
import {CEFR_META, getNodeRoundMiniGames, getNodeRounds, LESSON_STEPS_COUNT} from '../../data/curriculum365';
import {formatVerseRef} from '../../data/books';
import {fetchBatchVerses} from '../../services/bollsApi';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {stressSentenceTokens, transliterateRussian} from '../../utils/russianLinguistics';
import {playStepSound, playTapSound} from '../../utils/soundEffects';
import {useApp} from '../../store/AppContext';
import {WordInspectorSheet} from '../common/WordInspectorSheet';
import {PronunciationModal} from '../common/PronunciationModal';
import {ShadowingStudioModal} from '../common/ShadowingStudioModal';
import {VerseCardModal} from '../common/VerseCardModal';
import {MiniGameEngine, MiniGameOutcome} from '../games/MiniGameEngine';
import {COMPANIONS_3D} from '../three/BiblicalThreeScene';

interface Props {
  node: CourseNodeDef;
  roundIndex: number;
  refreshMode?: boolean;
  onExit: () => void;
}

type LessonStep =
  | {kind: 'verse'; verseIdx: number; contextNote: string}
  | {kind: 'game'; gameId: MiniGameId; gameNum: number; verseSliceStart: number};

const CONFETTI_SPOTS = [
  {x: -110, y: -55, color: '#2D6A4F', delay: 0.02},
  {x: -65, y: -85, color: '#D98A2B', delay: 0.06},
  {x: 0, y: -96, color: '#E7A645', delay: 0.04},
  {x: 68, y: -82, color: '#388663', delay: 0.08},
  {x: 112, y: -50, color: '#D96B43', delay: 0.05},
  {x: -88, y: 12, color: '#F2B84B', delay: 0.1},
  {x: 92, y: 14, color: '#2D6A4F', delay: 0.12},
];

const GEMINI_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
const AMBIENT_MODES: Array<{id: AmbientSoundType; label: string}> = [
  {id: 'off', label: 'Quiet'},
  {id: 'harp', label: 'Harp'},
  {id: 'rain', label: 'Rain'},
  {id: 'sanctuary', label: 'Sanctuary'},
];

export const LessonPlayer: React.FC<Props> = ({
  node,
  roundIndex,
  refreshMode = false,
  onExit,
}) => {
  const {settings, updateSettings, srsCards, addOrUpdateSrsCard, completeCourseRound} = useApp();
  const [verses, setVerses] = useState<BibleVerseItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [stepIdx, setStepIdx] = useState(0);
  const [gameScores, setGameScores] = useState<number[]>([]);
  const [inspected, setInspected] = useState<{token: ParsedWordToken; verse: BibleVerseItem} | null>(null);
  const [pronounceVerse, setPronounceVerse] = useState<BibleVerseItem | null>(null);
  const [shadowVerse, setShadowVerse] = useState<BibleVerseItem | null>(null);
  const [cardVerse, setCardVerse] = useState<BibleVerseItem | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [completedSaved, setCompletedSaved] = useState(false);
  const [companionMood, setCompanionMood] = useState<CompanionMood>('idle');
  const [companionMessage, setCompanionMessage] = useState<string>(
    'Take a peaceful breath — tap any Russian word to discover its root.'
  );

  const activeCompanion =
    COMPANIONS_3D.find((c) => c.id === settings.selectedCompanion3D) ?? COMPANIONS_3D[0];

  const rounds = useMemo(() => getNodeRounds(node), [node]);
  const roundCoords = rounds[roundIndex] ?? rounds[0];
  const fiveGames = useMemo(() => getNodeRoundMiniGames(node.id, roundIndex), [node.id, roundIndex]);

  const steps: LessonStep[] = useMemo(() => {
    const vCount = Math.max(1, verses.length);
    const vIdx = (i: number) => i % vCount;
    if (refreshMode) {
      return [
        {kind: 'verse', verseIdx: vIdx(0), contextNote: 'Gentle Refresh: reconnect with this anchor verse.'},
        {kind: 'game', gameId: fiveGames[0], gameNum: 1, verseSliceStart: 0},
        {kind: 'verse', verseIdx: vIdx(1), contextNote: 'Listen with karaoke highlighting to cement rhythm.'},
        {kind: 'game', gameId: fiveGames[1], gameNum: 2, verseSliceStart: 1},
        {kind: 'game', gameId: fiveGames[2], gameNum: 3, verseSliceStart: 0},
      ];
    }
    return [
      {kind: 'verse', verseIdx: vIdx(0), contextNote: 'Discover the opening verse and tap any Russian word.'},
      {kind: 'verse', verseIdx: vIdx(1), contextNote: 'See how familiar Russian words shine in a fresh context.'},
      {kind: 'game', gameId: fiveGames[0], gameNum: 1, verseSliceStart: 0},
      {kind: 'verse', verseIdx: vIdx(2), contextNote: 'Listen aloud and follow the glowing karaoke words.'},
      {kind: 'game', gameId: fiveGames[1], gameNum: 2, verseSliceStart: 1},
      {kind: 'verse', verseIdx: vIdx(3), contextNote: 'Compare the Russian BTI phrasing with your parallel BSB text.'},
      {kind: 'game', gameId: fiveGames[2], gameNum: 3, verseSliceStart: 2},
      {kind: 'verse', verseIdx: vIdx(4), contextNote: 'Try Shadowing Studio to echo this verse aloud slowly.'},
      {kind: 'game', gameId: fiveGames[3], gameNum: 4, verseSliceStart: 3},
      {kind: 'game', gameId: fiveGames[4], gameNum: 5, verseSliceStart: 0},
    ];
  }, [verses.length, fiveGames, refreshMode]);

  const totalSteps = refreshMode ? 5 : LESSON_STEPS_COUNT;
  const totalGamesInLesson = refreshMode ? 3 : 5;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setStepIdx(0);
    setGameScores([]);
    setCompletedSaved(false);
    setActiveWordIdx(-1);
    fetchBatchVerses(roundCoords, settings.ruTranslation, settings.parallelTranslation, settings.parallelDir)
      .then((loaded) => {
        if (!alive) return;
        setVerses(loaded);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      stopSpeech();
    };
  }, [roundCoords, settings.ruTranslation, settings.parallelTranslation, settings.parallelDir]);

  const isComplete = stepIdx >= totalSteps;
  const activeStep = !isComplete ? steps[stepIdx] : null;
  const progressPct = Math.min(100, Math.round((stepIdx / totalSteps) * 100));

  const handleSpeak = async (text: string, slow = false, key = 'main') => {
    setSpeakingKey(key);
    setActiveWordIdx(0);
    await speakRussian(text, {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      slow,
      onWordIndex: (idx) => setActiveWordIdx(idx),
      onEnd: () => {
        setSpeakingKey(null);
        setActiveWordIdx(-1);
      },
    });
  };

  const advanceStep = () => {
    stopSpeech();
    setActiveWordIdx(-1);
    playStepSound();
    setCompanionMood('celebrate');
    setCompanionMessage('Beautiful steady step! Let’s see these words again in action.');
    setStepIdx((s) => s + 1);
  };

  const handleGameComplete = (outcome: MiniGameOutcome) => {
    const nextScores = [...gameScores, outcome.score];
    setGameScores(nextScores);
    const nextStep = stepIdx + 1;
    setStepIdx(nextStep);

    if (outcome.score >= 80) {
      setCompanionMood('celebrate');
      setCompanionMessage(`Radiant work (${outcome.score}%)! Your Russian intuition is growing strong.`);
    } else {
      setCompanionMood('encourage');
      setCompanionMessage('Grace over perfection — every quiet repetition plants the Word deeper.');
    }

    if (nextStep >= totalSteps && !completedSaved) {
      const avg =
        nextScores.length > 0 ? Math.round(nextScores.reduce((a, b) => a + b, 0) / nextScores.length) : 90;
      const earnedXp = (refreshMode ? 30 : 45) + Math.round(avg * 0.3);
      completeCourseRound(node.id, roundIndex, earnedXp);
      setCompletedSaved(true);
    } else {
      playStepSound();
    }
  };

  const avgScore =
    gameScores.length > 0 ? Math.round(gameScores.reduce((a, b) => a + b, 0) / gameScores.length) : 100;
  const finalXp = (refreshMode ? 30 : 45) + Math.round(avgScore * 0.3);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#2D6A4F] dark:text-[#63C598] mx-auto" />
        <p className="text-sm text-[#6B6153] dark:text-[#A9A093]">
          Opening Scripture ({settings.ruTranslation} / {settings.parallelTranslation})...
        </p>
      </div>
    );
  }

  const currentVerse = activeStep?.kind === 'verse' ? verses[activeStep.verseIdx] : null;
  const bonusVerses =
    !refreshMode && activeStep?.kind === 'verse' && activeStep.verseIdx === 4 && verses.length > 5
      ? verses.slice(5)
      : [];

  const verseSrsId = currentVerse
    ? `verse:${currentVerse.book}:${currentVerse.chapter}:${currentVerse.verse}`
    : '';
  const isVerseSaved = Boolean(verseSrsId && srsCards.some((c) => c.id === verseSrsId));
  const highlightVerseForCard = verses[0] ?? null;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Top Progress Bar */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            stopSpeech();
            onExit();
          }}
          className="btn-secondary px-3 py-2 text-xs"
          aria-label="Exit lesson"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Path</span>
        </button>

        <div className="flex-1">
          <div className="flex items-center justify-between text-xs text-[#6B6153] dark:text-[#A9A093] mb-1.5">
            <span className="font-semibold truncate">
              {node.level} · {node.titleEn} · {refreshMode ? 'Gentle Refresh' : `Lesson ${roundIndex + 1}`}
            </span>
            <span className="tabular-nums font-bold text-[#2D6A4F] dark:text-[#63C598] shrink-0 ml-2">
              Step {Math.min(stepIdx + 1, totalSteps)} / {totalSteps}
            </span>
          </div>
          <div className="h-3 rounded-full bg-[#EFE7D8] dark:bg-[#232B27] overflow-hidden p-0.5">
            <motion.div
              className="h-full bg-[#2D6A4F] dark:bg-[#49A078] rounded-full"
              initial={false}
              animate={{width: `${isComplete ? 100 : Math.max(8, progressPct)}%`}}
              transition={{type: 'spring', stiffness: 260, damping: 28}}
            />
          </div>
        </div>
      </div>

      {/* Inline Reading & Audio Comfort Toolbar (Stress, Phonetics, Voice, Ambient Sanctuary) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateSettings({showStressMarks: !settings.showStressMarks})}
            className={`px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
              settings.showStressMarks
                ? 'border-[#2D6A4F] bg-[#2D6A4F]/10 text-[#2D6A4F] dark:text-[#63C598]'
                : 'border-[#EAE1CE] dark:border-[#2C3630] text-[#6B6153] dark:text-[#A9A093]'
            }`}
          >
            Stress Marks {settings.showStressMarks ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => updateSettings({showPhonetics: !settings.showPhonetics})}
            className={`px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
              settings.showPhonetics
                ? 'border-[#2D6A4F] bg-[#2D6A4F]/10 text-[#2D6A4F] dark:text-[#63C598]'
                : 'border-[#EAE1CE] dark:border-[#2C3630] text-[#6B6153] dark:text-[#A9A093]'
            }`}
          >
            Phonetics {settings.showPhonetics ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[#6B6153] dark:text-[#A9A093]">
            <Volume2 className="w-3.5 h-3.5" />
            <select
              value={settings.geminiVoice}
              onChange={(e) => updateSettings({geminiVoice: e.target.value as typeof settings.geminiVoice})}
              className="rounded-lg border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FCF9F2] dark:bg-[#141A17] px-2 py-1 text-xs font-medium text-[#24211C] dark:text-[#F3EFE6]"
              aria-label="Voice narrator"
            >
              {GEMINI_VOICES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-[#6B6153] dark:text-[#A9A093]">
            <Music className="w-3.5 h-3.5" />
            <select
              value={settings.ambientSound}
              onChange={(e) => updateSettings({ambientSound: e.target.value as AmbientSoundType})}
              className="rounded-lg border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FCF9F2] dark:bg-[#141A17] px-2 py-1 text-xs font-medium text-[#24211C] dark:text-[#F3EFE6]"
              aria-label="Sanctuary ambient sound"
            >
              {AMBIENT_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Live Companion Reaction Strip */}
      {!isComplete && (
        <motion.div
          key={companionMessage}
          initial={{opacity: 0.7, y: -3}}
          animate={{opacity: 1, y: 0}}
          className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl border text-xs ${
            companionMood === 'celebrate'
              ? 'border-[#2D6A4F]/35 bg-[#EBF5EE]/80 dark:bg-[#172D23]/70 text-[#1D4835] dark:text-[#A9E4C7]'
              : companionMood === 'encourage'
              ? 'border-[#D98A2B]/40 bg-[#FDF2DF]/80 dark:bg-[#2E2414]/70 text-[#7A4212] dark:text-[#F2C97D]'
              : 'border-[#EAE1CE] dark:border-[#2C3630] bg-[#FFFDF8] dark:bg-[#1A201D] text-[#5C5449] dark:text-[#B4ACA0]'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0 text-[#D98A2B] dark:text-[#F2B84B]" />
          <span>
            <strong className="text-[#24211C] dark:text-[#F3EFE6]">{activeCompanion.nameEn}:</strong>{' '}
            {companionMessage}
          </span>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {/* Scripture Discovery Step */}
        {activeStep?.kind === 'verse' && currentVerse && (
          <motion.div
            key={`step-verse-${stepIdx}`}
            initial={{opacity: 0, x: 24}}
            animate={{opacity: 1, x: 0}}
            exit={{opacity: 0, x: -24}}
            transition={{duration: 0.22}}
            className="surface-card p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B6153] dark:text-[#A9A093]">
              <span className="font-semibold text-[#2D6A4F] dark:text-[#63C598]">
                Scripture Discovery · {formatVerseRef(currentVerse.book, currentVerse.chapter, currentVerse.verse, 'en')}
              </span>
              <span className="font-mono">
                {settings.ruTranslation} · {settings.parallelTranslation}
              </span>
            </div>

            {/* Interactive Russian Verse Words with Karaoke Word Sync & Optional Phonetics */}
            <div className="space-y-3">
              <p className="font-serif text-2xl sm:text-[28px] leading-[1.7] text-[#24211C] dark:text-[#F3EFE6]">
                {(() => {
                  const stressedList = settings.showStressMarks
                    ? stressSentenceTokens(currentVerse.ruTokens)
                    : null;
                  return currentVerse.ruTokens.map((tok, idx) => {
                    const displayWord = stressedList ? stressedList[idx] : tok.clean;
                    const isSpokenWord = activeWordIdx === idx;
                  return (
                    <React.Fragment key={`${idx}-${tok.clean}`}>
                      {tok.leadingPunct}
                      {tok.clean ? (
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setInspected({token: tok, verse: currentVerse});
                          }}
                          className={`inline rounded-md px-1 -mx-0.5 transition-all cursor-pointer underline decoration-dotted underline-offset-4 ${
                            isSpokenWord
                              ? 'bg-[#D98A2B]/25 text-[#2D6A4F] dark:text-[#F2C97D] decoration-[#D98A2B] scale-[1.03]'
                              : 'hover:bg-[#EBF5EE] dark:hover:bg-[#193327] hover:text-[#2D6A4F] dark:hover:text-[#74D9AA] decoration-[#CFC3AE] dark:decoration-[#3E4C44]'
                          }`}
                          title="Tap to inspect Russian word, stress & Strong's root"
                        >
                          {displayWord}
                        </button>
                      ) : null}
                      {tok.trailingPunct}{' '}
                    </React.Fragment>
                  );
                });
                })()}
              </p>

              {settings.showPhonetics && (
                <p className="text-xs sm:text-sm text-[#2D6A4F] dark:text-[#66BA93] font-medium tracking-wide">
                  {transliterateRussian(currentVerse.ruText)}
                </p>
              )}

              <p
                dir={currentVerse.parallelDir ?? settings.parallelDir}
                className="text-base sm:text-lg leading-relaxed text-[#5C5449] dark:text-[#B4ACA0] pt-3 border-t border-[#EFE7D8] dark:border-[#2C3630]"
              >
                {currentVerse.parallelText}
              </p>
            </div>

            {bonusVerses.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-2.5">
                <div className="text-xs font-semibold text-[#C67B1E] dark:text-[#F2B84B]">
                  Companion Verses in Today&apos;s Reading
                </div>
                {bonusVerses.map((bv) => (
                  <div key={`${bv.book}-${bv.chapter}-${bv.verse}`} className="space-y-0.5 text-sm">
                    <div className="font-serif text-[#24211C] dark:text-[#F3EFE6]">
                      <span className="text-xs font-mono text-[#2D6A4F] dark:text-[#63C598] mr-1.5">
                        {formatVerseRef(bv.book, bv.chapter, bv.verse, 'en')}
                      </span>
                      {bv.ruText}
                    </div>
                    <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">{bv.parallelText}</div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-[#6B6153] dark:text-[#A9A093]">{activeStep.contextNote}</p>

            {/* Audio, Shadowing, Pronunciation, Verse Card & SRS Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSpeak(currentVerse.ruText, false, `v-${stepIdx}`)}
                className="btn-secondary text-xs py-2 px-3"
              >
                <Volume2 className={`w-4 h-4 ${speakingKey === `v-${stepIdx}` ? 'text-[#D98A2B]' : ''}`} />
                <span>Listen</span>
              </button>

              <button
                type="button"
                onClick={() => handleSpeak(currentVerse.ruText, true, `vs-${stepIdx}`)}
                className="btn-secondary text-xs py-2 px-3"
              >
                <Volume2 className="w-4 h-4" />
                <span>Slow</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShadowVerse(currentVerse);
                }}
                className="btn-secondary text-xs py-2 px-3"
              >
                <Mic className="w-4 h-4 text-[#2D6A4F] dark:text-[#63C598]" />
                <span>Shadowing</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setCardVerse(currentVerse);
                }}
                className="btn-secondary text-xs py-2 px-3"
              >
                <Share2 className="w-4 h-4 text-[#D98A2B]" />
                <span>Verse Card</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  addOrUpdateSrsCard({
                    id: verseSrsId,
                    type: 'verse',
                    frontRu: currentVerse.ruText,
                    backTranslation: currentVerse.parallelText,
                    contextRef: formatVerseRef(currentVerse.book, currentVerse.chapter, currentVerse.verse, 'en'),
                  });
                }}
                disabled={isVerseSaved}
                className="btn-secondary text-xs py-2 px-3 disabled:opacity-60"
              >
                {isVerseSaved ? (
                  <BookmarkCheck className="w-4 h-4 text-[#2D6A4F] dark:text-[#63C598]" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{isVerseSaved ? 'In SRS' : 'Save SRS'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#EAE1CE] dark:border-[#2C3630]">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => {
                  playTapSound();
                  stopSpeech();
                  setActiveWordIdx(-1);
                  setStepIdx((s) => Math.max(0, s - 1));
                }}
                className="btn-secondary text-xs px-3.5 py-2 disabled:opacity-40"
              >
                Back
              </button>
              <button type="button" onClick={advanceStep} className="btn-primary text-sm px-6 py-2.5">
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* Embedded Mini-Game Step */}
        {activeStep?.kind === 'game' && (
          <motion.div
            key={`step-game-${stepIdx}-${activeStep.gameId}`}
            initial={{opacity: 0, x: 24}}
            animate={{opacity: 1, x: 0}}
            exit={{opacity: 0, x: -24}}
            transition={{duration: 0.22}}
          >
            <div className="text-xs font-semibold text-[#6B6153] dark:text-[#A9A093] mb-2">
              Interactive Challenge {activeStep.gameNum} of {totalGamesInLesson} · Practice what you just read
            </div>
            <div className="surface-card p-5 sm:p-6">
              <MiniGameEngine
                key={`${activeStep.gameId}-${stepIdx}`}
                gameId={activeStep.gameId}
                verses={[
                  ...verses.slice(activeStep.verseSliceStart % Math.max(1, verses.length)),
                  ...verses.slice(0, activeStep.verseSliceStart % Math.max(1, verses.length)),
                ]}
                compactInLesson
                onComplete={handleGameComplete}
              />
            </div>
          </motion.div>
        )}

        {/* Joyful Celebratory Completion Screen */}
        {isComplete && (
          <motion.div
            key="lesson-complete"
            initial={{opacity: 0, scale: 0.94}}
            animate={{opacity: 1, scale: 1}}
            transition={{type: 'spring', stiffness: 260, damping: 22}}
            className="relative surface-card p-8 sm:p-10 text-center space-y-6 overflow-hidden"
          >
            <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
              {CONFETTI_SPOTS.map((dot, idx) => (
                <motion.span
                  key={idx}
                  initial={{x: 0, y: 0, scale: 0, opacity: 1}}
                  animate={{x: dot.x, y: dot.y, scale: [0, 1.3, 0.8], opacity: [1, 1, 0]}}
                  transition={{duration: 1.1, delay: dot.delay, ease: 'easeOut'}}
                  className="absolute w-3 h-3 rounded-full pointer-events-none"
                  style={{backgroundColor: dot.color}}
                />
              ))}
              <motion.div
                initial={{scale: 0.5, rotate: -14}}
                animate={{scale: 1, rotate: 0}}
                transition={{type: 'spring', stiffness: 300, damping: 16}}
                className="w-20 h-20 rounded-3xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] flex items-center justify-center shadow-sm"
              >
                <CheckCircle2 className="w-11 h-11" />
              </motion.div>
            </div>

            <div className="space-y-2">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold">
                Well done! {refreshMode ? 'Gentle Refresh Complete!' : `Lesson ${roundIndex + 1} Complete!`}
              </h2>
              <p className="text-sm text-[#6B6153] dark:text-[#A9A093]">
                {CEFR_META[node.level].nameEn} · {node.titleEn}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
              <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630]">
                <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">XP Earned</div>
                <div className="text-xl font-bold text-[#D98A2B] dark:text-[#F2B84B] tabular-nums mt-0.5">
                  +{finalXp} XP
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630]">
                <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Accuracy</div>
                <div className="text-xl font-bold text-[#2D6A4F] dark:text-[#63C598] tabular-nums mt-0.5">
                  {avgScore}%
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630]">
                <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Verses</div>
                <div className="text-xl font-bold tabular-nums mt-0.5">{verses.length}</div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {highlightVerseForCard && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setCardVerse(highlightVerseForCard);
                  }}
                  className="btn-secondary px-5 py-3"
                >
                  <Share2 className="w-4 h-4 text-[#D98A2B]" />
                  <span>Create Verse Card</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onExit();
                }}
                className="btn-primary px-7 py-3"
              >
                <Sparkles className="w-4 h-4" />
                <span>Continue on the Path</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      {inspected && (
        <WordInspectorSheet
          token={inspected.token}
          verseRef={formatVerseRef(inspected.verse.book, inspected.verse.chapter, inspected.verse.verse, 'en')}
          verseRuText={inspected.verse.ruText}
          parallelHint={inspected.verse.parallelText}
          onClose={() => setInspected(null)}
        />
      )}

      {pronounceVerse && (
        <PronunciationModal
          ruText={pronounceVerse.ruText}
          verseRef={formatVerseRef(pronounceVerse.book, pronounceVerse.chapter, pronounceVerse.verse, 'en')}
          onClose={() => setPronounceVerse(null)}
        />
      )}

      {shadowVerse && (
        <ShadowingStudioModal
          ruText={shadowVerse.ruText}
          enText={shadowVerse.parallelText}
          refLabel={formatVerseRef(shadowVerse.book, shadowVerse.chapter, shadowVerse.verse, 'en')}
          onClose={() => setShadowVerse(null)}
        />
      )}

      {cardVerse && (
        <VerseCardModal
          ruText={cardVerse.ruText}
          enText={cardVerse.parallelText}
          refLabel={formatVerseRef(cardVerse.book, cardVerse.chapter, cardVerse.verse, 'en')}
          onClose={() => setCardVerse(null)}
        />
      )}
    </div>
  );
};
