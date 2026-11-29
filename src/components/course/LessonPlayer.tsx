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
  Sparkles,
  Volume2,
} from 'lucide-react';
import {BibleVerseItem, CourseNodeDef, ParsedWordToken} from '../../types';
import {CEFR_META, getNodeRoundMiniGames, getNodeRounds} from '../../data/curriculum365';
import {formatVerseRef} from '../../data/books';
import {fetchBatchVerses} from '../../services/bollsApi';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {addRussianStress} from '../../utils/russianLinguistics';
import {useApp} from '../../store/AppContext';
import {WordInspectorSheet} from '../common/WordInspectorSheet';
import {PronunciationModal} from '../common/PronunciationModal';
import {MiniGameEngine, MiniGameOutcome} from '../games/MiniGameEngine';

interface Props {
  node: CourseNodeDef;
  roundIndex: number;
  onExit: () => void;
}

export const LessonPlayer: React.FC<Props> = ({node, roundIndex, onExit}) => {
  const {settings, srsCards, addOrUpdateSrsCard, completeCourseRound} = useApp();
  const [verses, setVerses] = useState<BibleVerseItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Flow steps: 0..(verses.length-1) = verse immersion, verses.length = game 1, verses.length+1 = game 2, verses.length+2 = done
  const [step, setStep] = useState(0);
  const [gameScores, setGameScores] = useState<number[]>([]);
  const [inspected, setInspected] = useState<{token: ParsedWordToken; verse: BibleVerseItem} | null>(null);
  const [pronounceVerse, setPronounceVerse] = useState<BibleVerseItem | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [completedSaved, setCompletedSaved] = useState(false);

  const rounds = useMemo(() => getNodeRounds(node), [node]);
  const roundCoords = rounds[roundIndex] ?? rounds[0];
  const [gameA, gameB] = useMemo(() => getNodeRoundMiniGames(node.id, roundIndex), [node.id, roundIndex]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setStep(0);
    setGameScores([]);
    setCompletedSaved(false);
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

  const totalSteps = verses.length + 2;
  const isVersePhase = step < verses.length;
  const isGame1Phase = step === verses.length;
  const isGame2Phase = step === verses.length + 1;
  const isCompletePhase = step >= totalSteps;

  const progressPct = totalSteps > 0 ? Math.min(100, Math.round((step / totalSteps) * 100)) : 0;

  const handleSpeak = async (text: string, slow = false, key = 'main') => {
    setSpeakingKey(key);
    await speakRussian(text, {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      slow,
      onEnd: () => setSpeakingKey(null),
    });
  };

  const handleGameComplete = (outcome: MiniGameOutcome) => {
    const nextScores = [...gameScores, outcome.score];
    setGameScores(nextScores);
    const nextStep = step + 1;
    setStep(nextStep);

    if (nextStep >= totalSteps && !completedSaved) {
      const avg = nextScores.length > 0 ? Math.round(nextScores.reduce((a, b) => a + b, 0) / nextScores.length) : 85;
      const earnedXp = 35 + Math.round(avg * 0.25);
      completeCourseRound(node.id, roundIndex, earnedXp);
      setCompletedSaved(true);
    }
  };

  const avgScore =
    gameScores.length > 0 ? Math.round(gameScores.reduce((a, b) => a + b, 0) / gameScores.length) : 100;
  const finalXp = 35 + Math.round(avgScore * 0.25);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#145F57] dark:text-[#34B3A0] mx-auto" />
        <p className="text-sm text-[#596460] dark:text-[#98A6A1]">
          Загружаем стихи ({settings.ruTranslation} / {settings.parallelTranslation})...
        </p>
      </div>
    );
  }

  const currentVerse = isVersePhase ? verses[step] : null;
  const verseSrsId = currentVerse
    ? `verse:${currentVerse.book}:${currentVerse.chapter}:${currentVerse.verse}`
    : '';
  const isVerseSaved = Boolean(verseSrsId && srsCards.some((c) => c.id === verseSrsId));

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Lesson Progress Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            onExit();
          }}
          className="btn-secondary px-3 py-2 text-xs"
          aria-label="Выйти из урока"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Курс</span>
        </button>

        <div className="flex-1">
          <div className="flex items-center justify-between text-xs text-[#596460] dark:text-[#98A6A1] mb-1.5">
            <span className="font-medium truncate">
              {node.level} · {node.titleRu} · Раунд {roundIndex + 1}
            </span>
            <span className="tabular-nums font-medium shrink-0 ml-2">
              {Math.min(step + 1, totalSteps)} / {totalSteps}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#EFECE5] dark:bg-[#222E35] overflow-hidden">
            <div
              className="h-full bg-[#145F57] dark:bg-[#238D7E] rounded-full transition-all duration-300"
              style={{width: `${isCompletePhase ? 100 : progressPct}%`}}
            />
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* Phase 1: Interactive Verse Immersion */}
        {isVersePhase && currentVerse && (
          <motion.div
            key={`verse-${step}`}
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -10}}
            transition={{duration: 0.2}}
            className="surface-card p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-[#596460] dark:text-[#98A6A1]">
              <span className="font-semibold text-[#145F57] dark:text-[#34B3A0]">
                Стих {step + 1} из {verses.length} · {formatVerseRef(currentVerse.book, currentVerse.chapter, currentVerse.verse)}
              </span>
              <span className="font-mono">
                {settings.ruTranslation} · {settings.parallelTranslation}
              </span>
            </div>

            {/* Clickable Russian Verse Tokens */}
            <div className="space-y-3">
              <p className="font-serif text-2xl sm:text-[28px] leading-[1.6] text-[#1A201E] dark:text-[#EEF1EE]">
                {currentVerse.ruTokens.map((tok, idx) => {
                  const displayWord = settings.showStressMarks ? addRussianStress(tok.clean) : tok.clean;
                  return (
                    <React.Fragment key={`${idx}-${tok.clean}`}>
                      {tok.leadingPunct}
                      {tok.clean ? (
                        <button
                          type="button"
                          onClick={() => setInspected({token: tok, verse: currentVerse})}
                          className="inline rounded-md px-0.5 -mx-0.5 hover:bg-[#EAF5F2] dark:hover:bg-[#19332F] hover:text-[#145F57] dark:hover:text-[#57D3C2] underline decoration-dotted decoration-[#C9C3B4] dark:decoration-[#3A4A53] underline-offset-4 transition cursor-pointer"
                          title="Нажмите для разбора слова"
                        >
                          {displayWord}
                        </button>
                      ) : null}
                      {tok.trailingPunct}{' '}
                    </React.Fragment>
                  );
                })}
              </p>

              <p
                dir={currentVerse.parallelDir ?? settings.parallelDir}
                className="text-base sm:text-lg leading-relaxed text-[#4C5652] dark:text-[#A9B5B0] pt-3 border-t border-[#EFECE5] dark:border-[#243038]"
              >
                {currentVerse.parallelText}
              </p>
            </div>

            <p className="text-xs text-[#596460] dark:text-[#98A6A1]">
              Нажмите на любое русское слово, чтобы увидеть ударение, корень Стронга и разбор.
            </p>

            {/* Audio, Pronunciation, SRS Action Row */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleSpeak(currentVerse.ruText, false, `v-${step}`)}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Volume2 className={`w-4 h-4 ${speakingKey === `v-${step}` ? 'text-[#B87A24]' : ''}`} />
                <span>Озвучить</span>
              </button>

              <button
                type="button"
                onClick={() => handleSpeak(currentVerse.ruText, true, `vs-${step}`)}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>Медленно</span>
              </button>

              <button
                type="button"
                onClick={() => setPronounceVerse(currentVerse)}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Mic className="w-4 h-4 text-[#145F57] dark:text-[#34B3A0]" />
                <span>Произношение</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  addOrUpdateSrsCard({
                    id: verseSrsId,
                    type: 'verse',
                    frontRu: currentVerse.ruText,
                    backTranslation: currentVerse.parallelText,
                    contextRef: formatVerseRef(currentVerse.book, currentVerse.chapter, currentVerse.verse),
                  })
                }
                disabled={isVerseSaved}
                className="btn-secondary text-xs py-2 px-3.5 disabled:opacity-60"
              >
                {isVerseSaved ? (
                  <BookmarkCheck className="w-4 h-4 text-[#145F57] dark:text-[#34B3A0]" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
                <span>{isVerseSaved ? 'В словаре SRS' : 'В повторение'}</span>
              </button>
            </div>

            {/* Footer Next */}
            <div className="flex items-center justify-between pt-4 border-t border-[#E5E2DA] dark:border-[#26323A]">
              <button
                type="button"
                disabled={step === 0}
                onClick={() => {
                  stopSpeech();
                  setStep((s) => Math.max(0, s - 1));
                }}
                className="btn-secondary text-xs px-3.5 py-2 disabled:opacity-40"
              >
                Назад
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setStep((s) => s + 1);
                }}
                className="btn-primary text-sm px-5 py-2.5"
              >
                <span>{step + 1 === verses.length ? 'Перейти к практике' : 'Следующий стих'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* Phase 2: Embedded Non-Repeating Mini-Game #1 */}
        {isGame1Phase && (
          <motion.div
            key={`game1-${gameA}`}
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -10}}
            transition={{duration: 0.2}}
          >
            <div className="text-xs text-[#596460] dark:text-[#98A6A1] mb-2">
              Практика 1 из 2 · Закрепление стихов раунда
            </div>
            <MiniGameEngine gameId={gameA} verses={verses} compactInLesson onComplete={handleGameComplete} />
          </motion.div>
        )}

        {/* Phase 3: Embedded Non-Repeating Mini-Game #2 */}
        {isGame2Phase && (
          <motion.div
            key={`game2-${gameB}`}
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -10}}
            transition={{duration: 0.2}}
          >
            <div className="text-xs text-[#596460] dark:text-[#98A6A1] mb-2">
              Практика 2 из 2 · Новый тип задания без повторов
            </div>
            <MiniGameEngine
              gameId={gameB}
              verses={[...verses].reverse()}
              compactInLesson
              onComplete={handleGameComplete}
            />
          </motion.div>
        )}

        {/* Phase 4: Lesson Complete */}
        {isCompletePhase && (
          <motion.div
            key="complete"
            initial={{opacity: 0, scale: 0.97}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.25}}
            className="surface-card p-8 text-center space-y-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-[#EAF5F2] dark:bg-[#14302C] text-[#145F57] dark:text-[#34B3A0] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold">
                Раунд {roundIndex + 1} завершён!
              </h2>
              <p className="text-sm text-[#596460] dark:text-[#98A6A1]">
                {CEFR_META[node.level].nameRu} · {node.titleRu}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
              <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A]">
                <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Награда</div>
                <div className="text-xl font-bold text-[#B87A24] dark:text-[#E3AD54] tabular-nums mt-0.5">
                  +{finalXp} XP
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A]">
                <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Точность</div>
                <div className="text-xl font-bold text-[#145F57] dark:text-[#34B3A0] tabular-nums mt-0.5">
                  {avgScore}%
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A]">
                <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Стихов</div>
                <div className="text-xl font-bold tabular-nums mt-0.5">{verses.length}</div>
              </div>
            </div>

            <div className="flex justify-center pt-2">
              <button type="button" onClick={onExit} className="btn-primary px-7 py-3">
                <Sparkles className="w-4 h-4" />
                <span>Вернуться к пути курса</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      {inspected && (
        <WordInspectorSheet
          token={inspected.token}
          verseRef={formatVerseRef(inspected.verse.book, inspected.verse.chapter, inspected.verse.verse)}
          verseRuText={inspected.verse.ruText}
          parallelHint={inspected.verse.parallelText}
          onClose={() => setInspected(null)}
        />
      )}

      {pronounceVerse && (
        <PronunciationModal
          ruText={pronounceVerse.ruText}
          verseRef={formatVerseRef(pronounceVerse.book, pronounceVerse.chapter, pronounceVerse.verse)}
          onClose={() => setPronounceVerse(null)}
        />
      )}
    </div>
  );
};
