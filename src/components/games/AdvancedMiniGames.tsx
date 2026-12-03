import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Heart,
  Keyboard,
  Shield,
  Sparkles,
  Timer,
  Volume2,
  Zap,
} from 'lucide-react';
import {BibleVerseItem} from '../../types';
import {
  gradeAudioClozeAnswer,
  getExpandedHomographChallenges,
  STRONGS_ROOT_QUIZ_ITEMS,
  VERB_ASPECT_CHALLENGES,
  CASE_ARCHITECT_CHALLENGES,
  CHRONICLE_TIMELINE_CHALLENGES,
  PARABLE_RIDDLE_CHALLENGES,
} from '../../data/advancedGamesData';
import {CORE_WORD_PAIRS} from '../../data/seedVerses';
import {addRussianStress, stripStress} from '../../utils/russianLinguistics';
import {computeComboBonus, GameDifficulty, getDifficultyParams} from '../../utils/gameLogic';
import {useApp} from '../../store/AppContext';
import {RussianVirtualKeyboard} from '../common/RussianVirtualKeyboard';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';
import type {MiniGameOutcome} from './MiniGameEngine';

export interface AdvancedGameProps {
  verses: BibleVerseItem[];
  compactInLesson: boolean;
  difficulty: GameDifficulty;
  speak: (txt: string, slow?: boolean) => void;
  recordGentleMistake: (promptEn: string, expectedAnswer: string, parallelHint: string) => void;
  onComplete: (outcome: MiniGameOutcome) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ==================== 11. VERB ASPECT DUEL (СВ ⚡ vs НСВ 🌊) ====================
export const AspectDuelGame: React.FC<AdvancedGameProps> = ({
  compactInLesson,
  difficulty,
  speak,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const diff = getDifficultyParams(difficulty);
  const totalRounds = compactInLesson ? 2 : Math.min(diff.roundsPerSession, VERB_ASPECT_CHALLENGES.length);
  const items = useMemo(() => shuffle(VERB_ASPECT_CHALLENGES).slice(0, totalRounds), [totalRounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const cur = items[roundIdx] ?? VERB_ASPECT_CHALLENGES[0];
  const shuffledOpts = useMemo(() => shuffle([...cur.options]), [cur]);
  const isCorrect = picked === cur.correctForm;

  const handlePick = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const fullSentence = cur.sentenceWithBlank.replace('____', cur.correctForm);
    if (opt === cur.correctForm) {
      playCorrectSound();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + computeComboBonus(nextStreak, 30).points);
      setCorrectCount((c) => c + 1);
      speak(fullSentence);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake(cur.sentenceWithBlank, cur.correctForm, `${cur.svPair} / ${cur.nsvPair}`);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
      setPicked(null);
      setRoundIdx((r) => r + 1);
    } else {
      onComplete({
        score: Math.round(score * diff.xpMultiplier) || 40,
        correctCount,
        totalQuestions: totalRounds,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <span className="font-bold text-[#2D6A4F] dark:text-[#66BA93]">
          {isRu ? 'Виды глагола · СВ ⚡ vs НСВ 🌊' : 'Verb Aspect Duel · СВ ⚡ vs НСВ 🌊'}
        </span>
        <span className="font-semibold tabular-nums">
          Round {roundIdx + 1} / {totalRounds} · {score} pts
        </span>
      </div>

      {/* Visual SV vs NSV Legend */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="p-2.5 rounded-xl bg-[#FDF4E2]/70 dark:bg-[#272013] border border-[#E7AD56]/45">
          <div className="font-bold text-[#9A5E14] dark:text-[#F2C16B]">⚡ {cur.svPair}</div>
          <div className="text-[#6B766C] dark:text-[#98A69C]">
            {isRu ? 'Точечный результат, завершено' : 'Completed single result'}
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#EDF5FA]/80 dark:bg-[#15232E] border border-[#B2D3E8]/60 dark:border-[#27465E]">
          <div className="font-bold text-[#256787] dark:text-[#7CC4E8]">🌊 {cur.nsvPair}</div>
          <div className="text-[#6B766C] dark:text-[#98A69C]">
            {isRu ? 'Длительный процесс или повтор' : 'Ongoing process or habit'}
          </div>
        </div>
      </div>

      {/* Verse Card */}
      <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2 text-center">
        <div className="text-[11px] font-semibold text-[#7A857C]">{cur.verseRef}</div>
        <p className="font-serif text-xl sm:text-2xl font-bold leading-snug text-[#222B24] dark:text-[#F4EFE6]">
          {picked
            ? cur.sentenceWithBlank.replace('____', cur.correctForm)
            : cur.sentenceWithBlank}
        </p>
        <p className="text-xs text-[#556157] dark:text-[#A4B2A8] italic">{cur.enTranslation}</p>
      </div>

      {/* Options */}
      <div className="grid grid-cols-2 gap-3">
        {shuffledOpts.map((opt) => {
          const isRightOpt = opt === cur.correctForm;
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#2D6A4F]';
          if (picked) {
            if (isRightOpt) {
              cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            } else if (picked === opt) {
              cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
            }
          }
          return (
            <button
              key={opt}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handlePick(opt)}
              className={`p-4 rounded-2xl border-2 font-serif text-xl font-bold transition cursor-pointer ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div
              className={`text-xs font-bold ${
                isCorrect ? 'text-[#2D6A4F] dark:text-[#66BA93]' : 'text-[#C7791C] dark:text-[#E7AD56]'
              }`}
            >
              {isCorrect
                ? isRu
                  ? `Верно! (${cur.correctAspect === 'SV' ? 'СВ ⚡' : 'НСВ 🌊'})`
                  : `Spot on! (${cur.correctAspect === 'SV' ? 'Perfective СВ ⚡' : 'Imperfective НСВ 🌊'})`
                : isRu
                ? `Правильно: «${cur.correctForm}»`
                : `Expected: «${cur.correctForm}»`}
            </div>
            <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">
              {isRu ? cur.whyRu : cur.whyEn}
            </p>
          </div>
          <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4 shrink-0">
            {roundIdx + 1 < totalRounds ? (isRu ? 'Дальше' : 'Next') : isRu ? 'Завершить' : 'Finish'}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== 12. AUDIO CLOZE DICTATION (Слух + «ё» + Падежи) ====================
export const AudioClozeGame: React.FC<AdvancedGameProps> = ({
  verses,
  compactInLesson,
  difficulty,
  speak,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const diff = getDifficultyParams(difficulty);
  const totalRounds = compactInLesson ? 2 : Math.min(diff.roundsPerSession, 8);

  const rounds = useMemo(() => {
    const built: Array<{
      fullRu: string;
      maskedRu: string;
      targetWord: string;
      en: string;
    }> = [];
    for (const v of shuffle(verses)) {
      const candidates = v.ruTokens.filter((t) => stripStress(t.clean).length >= 4);
      if (candidates.length === 0) continue;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const plainTarget = stripStress(pick.clean);
      const masked = v.ruText.replace(
        new RegExp(plainTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
        '________'
      );
      if (masked === v.ruText) continue;
      built.push({
        fullRu: v.ruText,
        maskedRu: masked,
        targetWord: plainTarget,
        en: v.parallelText,
      });
      if (built.length >= totalRounds) break;
    }
    return built;
  }, [verses, totalRounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [input, setInput] = useState('');
  const [showPad, setShowPad] = useState(true);
  const [grade, setGrade] = useState<ReturnType<typeof gradeAudioClozeAnswer> | null>(null);

  const cur = rounds[roundIdx] ?? {
    fullRu: 'В начале было Слово, и Слово было у Бога.',
    maskedRu: 'В начале было ________, и Слово было у Бога.',
    targetWord: 'Слово',
    en: 'In the beginning was the Word, and the Word was with God.',
  };

  useEffect(() => {
    setInput('');
    setGrade(null);
    speak(cur.fullRu);
  }, [roundIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (grade || !input.trim()) return;
    const res = gradeAudioClozeAnswer(input, cur.targetWord);
    setGrade(res);
    if (res.isAcceptable) {
      playCorrectSound();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + computeComboBonus(nextStreak, res.exact ? 35 : 28).points);
      setCorrectCount((c) => c + 1);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake(cur.maskedRu, cur.targetWord, cur.en);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < rounds.length) {
      setRoundIdx((r) => r + 1);
    } else {
      onComplete({
        score: Math.round(score * diff.xpMultiplier) || 40,
        correctCount,
        totalQuestions: Math.max(1, rounds.length),
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <span className="font-bold text-[#1E6A7C] dark:text-[#7CC4E8]">
          {isRu ? 'Диктант по аудио · Орфография + «ё» + Падежи' : 'Audio Cloze · Spelling + «ё» + Cases'}
        </span>
        <span className="font-semibold tabular-nums">
          Round {roundIdx + 1} / {Math.max(1, rounds.length)} · {score} pts
        </span>
      </div>

      {/* Audio buttons */}
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            speak(cur.fullRu, false);
          }}
          className="btn-primary text-xs py-2 px-4"
        >
          <Volume2 className="w-4 h-4" />
          <span>{isRu ? 'Прослушать стих' : 'Listen to Verse'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTapSound();
            speak(cur.fullRu, true);
          }}
          className="btn-secondary text-xs py-2 px-3.5"
        >
          <span>0.75× {isRu ? 'Медленно' : 'Slow'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTapSound();
            speak(cur.targetWord, true);
          }}
          className="btn-ghost text-xs py-2 px-3"
        >
          <span>{isRu ? 'Только слово' : 'Word Hint'}</span>
        </button>
      </div>

      {/* Masked Verse */}
      <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] text-center space-y-2">
        <p className="font-serif text-xl sm:text-2xl font-bold leading-snug">
          {grade ? cur.fullRu : cur.maskedRu}
        </p>
        <p className="text-xs text-[#6B766C] dark:text-[#98A69C] italic">{cur.en}</p>
      </div>

      <form onSubmit={handleCheck} className="space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            disabled={Boolean(grade)}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isRu
                ? `Введите слово (${cur.targetWord.length} букв)...`
                : `Type missing Russian word (${cur.targetWord.length} letters)...`
            }
            className="flex-1 px-4 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] font-serif text-lg"
            autoFocus
          />
          {!grade && (
            <button type="submit" disabled={!input.trim()} className="btn-primary text-xs px-5 disabled:opacity-45">
              {isRu ? 'Проверить' : 'Check'}
            </button>
          )}
        </div>

        {!grade && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowPad((p) => !p)}
              className="text-xs text-[#6B766C] hover:text-[#2D6A4F] inline-flex items-center gap-1 cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>{showPad ? (isRu ? 'Скрыть клавиатуру' : 'Hide Cyrillic Pad') : (isRu ? 'Открыть клавиатуру' : 'Show Cyrillic Pad')}</span>
            </button>
            {showPad && (
              <RussianVirtualKeyboard
                onInsert={(ch) => setInput((v) => v + ch)}
                onBackspace={() => setInput((v) => v.slice(0, -1))}
              />
            )}
          </div>
        )}
      </form>

      {grade && (
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            grade.isAcceptable
              ? 'bg-[#E9F5EE]/80 dark:bg-[#142A20] border-[#2D6A4F]/45'
              : 'bg-[#FDF4E2]/80 dark:bg-[#272013] border-[#E7AD56]/55'
          }`}
        >
          <div className="space-y-0.5">
            <div className="text-xs font-bold">
              {grade.issueType === 'perfect'
                ? '✓ '
                : grade.issueType === 'yo-missing'
                ? '★ '
                : grade.issueType === 'case-ending'
                ? '⚖️ '
                : '• '}
              {isRu ? grade.feedbackRu : grade.feedbackEn}
            </div>
            <div className="text-xs text-[#556157] dark:text-[#A4B2A8]">
              {isRu ? 'Ударение:' : 'Stressed form:'}{' '}
              <strong className="font-serif text-sm">{addRussianStress(cur.targetWord)}</strong>
            </div>
          </div>
          <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4 shrink-0">
            {roundIdx + 1 < rounds.length ? (isRu ? 'Следующий' : 'Next Verse') : isRu ? 'Завершить' : 'Finish'}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== 13. STRONG'S ROOT MATCH (Греческий / Иврит → Русский) ====================
export const StrongsMatchGame: React.FC<AdvancedGameProps> = ({
  compactInLesson,
  difficulty,
  speak,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const diff = getDifficultyParams(difficulty);
  const totalRounds = compactInLesson ? 2 : Math.min(diff.roundsPerSession, STRONGS_ROOT_QUIZ_ITEMS.length);
  const items = useMemo(() => shuffle(STRONGS_ROOT_QUIZ_ITEMS).slice(0, totalRounds), [totalRounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const cur = items[roundIdx] ?? STRONGS_ROOT_QUIZ_ITEMS[0];
  const opts = useMemo(() => shuffle([...cur.optionsRu]), [cur]);

  const handlePick = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    if (opt === cur.correctRu) {
      playCorrectSound();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + computeComboBonus(nextStreak, 30).points);
      setCorrectCount((c) => c + 1);
      speak(cur.correctRu);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake(`${cur.original} (${cur.strongs})`, cur.correctRu, cur.verseSnippetEn);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
      setPicked(null);
      setRoundIdx((r) => r + 1);
    } else {
      onComplete({
        score: Math.round(score * diff.xpMultiplier) || 40,
        correctCount,
        totalQuestions: totalRounds,
      });
    }
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex items-center justify-between text-xs pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <span className="font-bold text-[#9A5E14] dark:text-[#F2C16B]">
          {isRu ? 'Корень Стронга → Русский перевод' : 'Strong’s Root → Russian Translation'}
        </span>
        <span className="font-semibold tabular-nums">
          Round {roundIdx + 1} / {totalRounds} · {score} pts
        </span>
      </div>

      {/* Glowing Original Root Hero Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-[#FFFDF8] to-[#FDF4E2]/80 dark:from-[#1A251F] dark:to-[#292013] border border-[#E7AD56]/60 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFDF8]/90 dark:bg-[#19221D] border border-[#E7DEC9] dark:border-[#2C3A32] text-xs font-mono font-bold text-[#9A5E14] dark:text-[#F2C16B]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            Strong’s {cur.strongs} · {cur.language}
          </span>
        </div>
        <div
          dir={cur.language === 'Hebrew' ? 'rtl' : 'ltr'}
          className="font-serif text-4xl sm:text-5xl font-bold text-[#222B24] dark:text-[#F4EFE6] py-1"
        >
          {cur.original}
        </div>
        <div className="text-sm italic text-[#6B766C] dark:text-[#98A69C]">{cur.translit}</div>
        <p className="text-xs sm:text-sm text-[#3F4A41] dark:text-[#D1DACF] pt-2 max-w-md mx-auto">
          «{cur.verseSnippetEn}» — <span className="text-[#7A857C]">{cur.verseRef}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {opts.map((opt) => {
          const isRight = opt === cur.correctRu;
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#2D6A4F]';
          if (picked) {
            if (isRight) cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            else if (picked === opt) cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-700';
          }
          return (
            <button
              key={opt}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handlePick(opt)}
              className={`p-4 rounded-2xl border-2 font-serif text-xl font-bold transition cursor-pointer ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
              {cur.original} → {cur.correctRu}
            </div>
            <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">
              {isRu ? cur.insightRu : cur.insightEn}
            </p>
          </div>
          <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4 shrink-0">
            {roundIdx + 1 < totalRounds ? (isRu ? 'Следующий корень' : 'Next Root') : isRu ? 'Завершить' : 'Finish'}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== 14. 60-SECOND BLITZ (Блиц на 60 секунд · ×4 комбо) ====================
interface QuickQuestion {
  prompt: string;
  sub: string;
  correct: string;
  options: string[];
}

function buildBlitzDeck(): QuickQuestion[] {
  const qs: QuickQuestion[] = [];
  for (const p of shuffle(CORE_WORD_PAIRS)) {
    const distractors = shuffle(CORE_WORD_PAIRS.filter((x) => x.ru !== p.ru))
      .slice(0, 2)
      .map((x) => x.en);
    qs.push({
      prompt: addRussianStress(p.ru),
      sub: 'Translate to English',
      correct: p.en,
      options: shuffle([p.en, ...distractors]),
    });
  }
  for (const h of shuffle(getExpandedHomographChallenges())) {
    qs.push({
      prompt: h.sentenceRu.replace(h.targetStressed, h.baseWord.toUpperCase()),
      sub: `Stress for: ${h.targetMeaningEn}`,
      correct: h.targetStressed,
      options: shuffle([h.targetStressed, h.contrastStressed]),
    });
  }
  return shuffle(qs);
}

export const Blitz60Game: React.FC<AdvancedGameProps> = ({speak, onComplete}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const deck = useMemo(() => buildBlitzDeck(), []);

  const [secondsLeft, setSecondsLeft] = useState(60);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState<'none' | 'ok' | 'miss'>('none');

  const multiplier = streak >= 9 ? 4 : streak >= 5 ? 3 : streak >= 2 ? 2 : 1;
  const cur = deck[idx % deck.length];

  useEffect(() => {
    if (secondsLeft <= 0) {
      onComplete({
        score: Math.max(score, 20),
        correctCount: correct,
        totalQuestions: Math.max(1, answered),
      });
      return;
    }
    const id = window.setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft, score, correct, answered, onComplete]);

  const handlePick = (opt: string) => {
    setAnswered((a) => a + 1);
    if (opt === cur.correct) {
      playCorrectSound();
      const nextStreak = streak + 1;
      const mult = nextStreak >= 9 ? 4 : nextStreak >= 5 ? 3 : nextStreak >= 2 ? 2 : 1;
      setStreak(nextStreak);
      setCorrect((c) => c + 1);
      setScore((s) => s + 15 * mult);
      setFlash('ok');
      if (/[а-яё]/i.test(cur.prompt) && cur.prompt.length <= 16) speak(cur.prompt);
    } else {
      playGentleWrongSound();
      setStreak(0);
      setFlash('miss');
    }
    window.setTimeout(() => {
      setFlash('none');
      setIdx((i) => i + 1);
    }, 180);
  };

  return (
    <div className="space-y-5 text-center">
      {/* Live 60s Blitz HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="flex items-center gap-2 font-bold text-sm text-[#C95A2B]">
          <Timer className="w-4 h-4" />
          <span className="tabular-nums text-lg">{secondsLeft}s</span>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-black tabular-nums ${
              multiplier >= 3
                ? 'bg-[#D98A2B] text-white'
                : 'bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F2C16B]'
            }`}
          >
            <Zap className="w-3 h-3 inline mr-0.5" />×{multiplier}
          </span>
          <span className="font-bold text-sm tabular-nums">{score} pts</span>
        </div>
      </div>

      {/* Countdown Progress Bar */}
      <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ${
            secondsLeft <= 10 ? 'bg-rose-500' : 'bg-gradient-to-r from-[#2D6A4F] to-[#D98A2B]'
          }`}
          style={{width: `${(secondsLeft / 60) * 100}%`}}
        />
      </div>

      {/* Question Card */}
      <div
        className={`p-6 rounded-3xl border-2 transition ${
          flash === 'ok'
            ? 'border-[#2D6A4F] bg-[#E9F5EE]/70 dark:bg-[#142A20]'
            : flash === 'miss'
            ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30'
            : 'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17]'
        }`}
      >
        <div className="text-xs font-semibold text-[#7A857C] mb-1">{cur.sub}</div>
        <div className="font-serif text-2xl sm:text-3xl font-bold leading-snug">{cur.prompt}</div>
      </div>

      <div className={`grid gap-2.5 ${cur.options.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {cur.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handlePick(opt)}
            className="p-4 rounded-2xl border-2 border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#2D6A4F] font-serif text-lg font-bold transition active:scale-95 cursor-pointer"
          >
            {opt}
          </button>
        ))}
      </div>

      <div className="text-xs text-[#6B766C] dark:text-[#98A69C] flex items-center justify-center gap-3">
        <span>
          <Flame className="w-3.5 h-3.5 inline text-[#D98A2B]" /> {isRu ? 'Серия:' : 'Streak:'} <strong>{streak}</strong>
        </span>
        <span>
          {isRu ? 'Верно:' : 'Correct:'} <strong>{correct}</strong> / {answered}
        </span>
      </div>
    </div>
  );
};

// ==================== 15. SURVIVAL MODE (3 ЖИЗНИ · Бесконечный вызов) ====================
function buildSurvivalDeck(): QuickQuestion[] {
  const list: QuickQuestion[] = [];
  for (const h of shuffle(getExpandedHomographChallenges())) {
    list.push({
      prompt: h.sentenceRu.replace(h.targetStressed, h.baseWord.toUpperCase()),
      sub: `Homograph Stress · ${h.targetMeaningEn}`,
      correct: h.targetStressed,
      options: shuffle([h.targetStressed, h.contrastStressed]),
    });
  }
  for (const a of shuffle(VERB_ASPECT_CHALLENGES)) {
    list.push({
      prompt: a.sentenceWithBlank,
      sub: `Verb Aspect · ${a.enTranslation}`,
      correct: a.correctForm,
      options: shuffle([...a.options]),
    });
  }
  for (const s of shuffle(STRONGS_ROOT_QUIZ_ITEMS)) {
    list.push({
      prompt: `${s.original} (${s.strongs})`,
      sub: `${s.language} Root · ${s.verseRef}`,
      correct: s.correctRu,
      options: shuffle([...s.optionsRu]),
    });
  }
  return shuffle(list);
}

export const Survival3Game: React.FC<AdvancedGameProps> = ({onComplete}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const deck = useMemo(() => buildSurvivalDeck(), []);

  const [lives, setLives] = useState(3);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [fiftyFiftyLeft, setFiftyFiftyLeft] = useState(2);
  const [hiddenOpts, setHiddenOpts] = useState<string[]>([]);

  const stage = Math.floor(correct / 5) + 1;
  const cur = deck[idx % deck.length];

  const handleUseFiftyFifty = () => {
    if (fiftyFiftyLeft <= 0 || hiddenOpts.length > 0 || cur.options.length <= 2) return;
    playTapSound();
    const wrongOpts = cur.options.filter((o) => o !== cur.correct);
    if (wrongOpts.length > 0) {
      setHiddenOpts([wrongOpts[0]]);
      setFiftyFiftyLeft((n) => n - 1);
    }
  };

  const handlePick = (opt: string) => {
    setHiddenOpts([]);
    if (opt === cur.correct) {
      playCorrectSound();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setCorrect((c) => c + 1);
      setScore((s) => s + 20 * stage + (nextStreak >= 3 ? 10 : 0));
      // Every 5 streak restores 1 heart up to 3!
      if (nextStreak > 0 && nextStreak % 5 === 0 && lives < 3) {
        setLives((l) => Math.min(3, l + 1));
        setLastFeedback(isRu ? 'Серия 5×! Восстановлено +1 сердце!' : '5× Streak! +1 Heart Restored!');
      } else {
        setLastFeedback(null);
      }
      setIdx((i) => i + 1);
    } else {
      playGentleWrongSound();
      const nextLives = lives - 1;
      setLives(nextLives);
      setStreak(0);
      setLastFeedback(isRu ? `Верный ответ: ${cur.correct}` : `Correct answer: ${cur.correct}`);
      if (nextLives <= 0) {
        onComplete({
          score: Math.max(score, 20),
          correctCount: correct,
          totalQuestions: idx + 1,
        });
      } else {
        setIdx((i) => i + 1);
      }
    }
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="flex items-center gap-1.5" aria-label={`${lives} lives left`}>
          {[1, 2, 3].map((n) => (
            <Heart
              key={n}
              className={`w-5 h-5 transition ${
                n <= lives ? 'fill-rose-500 text-rose-500 scale-105' : 'text-[#C8C2B4] dark:text-[#3A4640]'
              }`}
            />
          ))}
          <span className="ml-2 text-xs font-bold text-[#7D3C5C] dark:text-[#E2A3C0]">
            <Shield className="w-3.5 h-3.5 inline mr-0.5" />
            {isRu ? `Волна ${stage}` : `Stage ${stage}`}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-bold tabular-nums">
          {fiftyFiftyLeft > 0 && cur.options.length > 2 && (
            <button
              type="button"
              onClick={handleUseFiftyFifty}
              disabled={hiddenOpts.length > 0}
              className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold cursor-pointer disabled:opacity-40"
            >
              50/50 ({fiftyFiftyLeft})
            </button>
          )}
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{correct} ✓</span>
          <span>{score} pts</span>
          <button
            type="button"
            onClick={() =>
              onComplete({
                score: Math.max(score, 15),
                correctCount: correct,
                totalQuestions: Math.max(1, idx),
              })
            }
            className="btn-ghost text-[11px] py-1 px-2"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> {isRu ? 'Забрать счёт' : 'Bank Score'}
          </button>
        </div>
      </div>

      {lastFeedback && (
        <div className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {lastFeedback}
        </div>
      )}

      <div className="p-6 rounded-3xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
        <div className="text-xs font-semibold text-[#7A857C]">{cur.sub}</div>
        <div className="font-serif text-xl sm:text-2xl font-bold leading-snug">{cur.prompt}</div>
      </div>

      <div className={`grid gap-2.5 ${cur.options.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {cur.options
          .filter((opt) => !hiddenOpts.includes(opt))
          .map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => handlePick(opt)}
              className="p-4 rounded-2xl border-2 border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#7D3C5C] font-serif text-lg font-bold transition active:scale-95 cursor-pointer"
            >
              {opt}
            </button>
          ))}
      </div>
    </div>
  );
};

// ==================== 16. CASE ARCHITECT (Russian 6-Case Forge) ====================
export const CaseArchitectGame: React.FC<AdvancedGameProps> = ({
  compactInLesson,
  difficulty,
  speak,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const totalRounds = compactInLesson ? 2 : difficulty === 'scholar' ? 7 : 5;
  const rounds = useMemo(() => shuffle(CASE_ARCHITECT_CHALLENGES).slice(0, totalRounds), [totalRounds]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [eliminated, setEliminated] = useState<string[]>([]);

  const cur = rounds[idx] ?? rounds[0];
  const shuffledOptions = useMemo(() => shuffle([...cur.options]), [cur]);

  const handleEliminateTwo = () => {
    if (picked || eliminated.length > 0) return;
    playTapSound();
    const wrongs = shuffledOptions.filter((o) => o !== cur.correctForm).slice(0, 2);
    setEliminated(wrongs);
  };

  const handlePick = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt === cur.correctForm;
    const fullSentence = cur.sentenceWithBlank.replace('____', cur.correctForm);
    speak(fullSentence);
    if (ok) {
      playCorrectSound();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      setScore((s) => s + (eliminated.length > 0 ? 18 : 25) + (nextStreak >= 2 ? 5 : 0));
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake(cur.sentenceWithBlank, cur.correctForm, cur.clueEn);
    }
  };

  const nextRound = () => {
    playTapSound();
    if (idx + 1 >= rounds.length) {
      onComplete({
        score: Math.max(25, score),
        correctCount,
        totalQuestions: rounds.length,
      });
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
      setShowBlueprint(false);
      setEliminated([]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2.5 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="flex items-center gap-2 font-bold text-[#0E7490] dark:text-[#38BDF8]">
          <Sparkles className="w-4 h-4" />
          <span>{isRu ? 'Зодчий Падежей · 6 Падежей' : 'Case Architect · Russian 6-Case Forge'}</span>
        </div>
        <div className="flex items-center gap-3 font-semibold tabular-nums">
          <span>
            {idx + 1} / {rounds.length}
          </span>
          {streak >= 2 && (
            <span className="text-[#C7791C] dark:text-[#E7AD56]">
              <Flame className="w-3.5 h-3.5 inline" /> {streak}×
            </span>
          )}
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{score} pts</span>
        </div>
      </div>

      {/* Case Blueprint Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-bold uppercase tracking-wider text-[#0E7490] dark:text-[#38BDF8]">
              {isRu ? cur.caseNameRu : cur.caseNameEn}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#9A5E14] dark:text-[#F2C16B]">
              {isRu ? `Вопрос: ${cur.questionRu}` : `Question: ${cur.questionRu}`}
            </span>
          </div>
          <span className="text-xs font-mono text-[#6B766C] dark:text-[#98A69C]">{cur.verseRef}</span>
        </div>

        <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
          {isRu ? 'Начальная форма (лемма): ' : 'Dictionary Lemma: '}
          <strong className="text-[#222B24] dark:text-[#F4EFE6]">
            {cur.lemmaRu} ({cur.lemmaEn})
          </strong>
        </div>

        <p className="font-serif text-xl sm:text-2xl font-bold leading-relaxed text-[#222B24] dark:text-[#F4EFE6]">
          {cur.sentenceWithBlank.split('____').map((part, i, arr) => (
            <React.Fragment key={i}>
              {part}
              {i < arr.length - 1 && (
                <span className="inline-block min-w-[96px] px-2.5 py-0.5 mx-1 rounded-xl border-2 border-dashed border-[#0E7490] dark:border-[#38BDF8] text-[#0E7490] dark:text-[#38BDF8] text-center">
                  {picked ?? '____'}
                </span>
              )}
            </React.Fragment>
          ))}
        </p>

        <p className="text-xs sm:text-sm italic text-[#556157] dark:text-[#A4B2A8]">{cur.enTranslation}</p>

        {/* Lifelines Row */}
        {!picked && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowBlueprint((b) => !b);
              }}
              className="btn-secondary text-xs py-1 px-2.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C7791C]" />
              <span>{isRu ? 'Подсказка падежа' : 'Grammar Blueprint'}</span>
            </button>
            <button
              type="button"
              onClick={handleEliminateTwo}
              disabled={eliminated.length > 0}
              className="btn-secondary text-xs py-1 px-2.5 disabled:opacity-40"
            >
              <span>50/50</span>
            </button>
            <button
              type="button"
              onClick={() => speak(cur.sentenceWithBlank.replace('____', cur.correctForm), true)}
              className="btn-secondary text-xs py-1 px-2.5"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
              <span>{isRu ? 'Прослушать 0.7×' : 'Audio Clue 0.7×'}</span>
            </button>
          </div>
        )}

        {showBlueprint && !picked && (
          <div className="p-2.5 rounded-xl bg-[#FDF4E2] dark:bg-[#261E11] border border-[#E7C675]/60 text-xs text-[#7D4E11] dark:text-[#F4CB78]">
            {isRu ? cur.clueRu : cur.clueEn}
          </div>
        )}
      </div>

      {/* 4 Case Ending Choices */}
      <div className="grid grid-cols-2 gap-2.5">
        {shuffledOptions.map((opt) => {
          const isHidden = eliminated.includes(opt);
          const isCorrect = opt === cur.correctForm;
          const isSelected = picked === opt;
          let btnClass =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#0E7490]';
          if (picked) {
            if (isCorrect) {
              btnClass =
                'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#162C21] text-[#1D4835] dark:text-[#7AD4A6]';
            } else if (isSelected) {
              btnClass = 'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
            }
          }
          return (
            <button
              key={opt}
              type="button"
              disabled={Boolean(picked) || isHidden}
              onClick={() => handlePick(opt)}
              className={`p-3.5 sm:p-4 rounded-2xl border-2 font-serif text-lg sm:text-xl font-bold transition cursor-pointer disabled:opacity-35 ${btnClass}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="p-4 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 text-xs flex-1 min-w-[200px]">
            <div className="font-bold text-sm text-[#2D6A4F] dark:text-[#66BA93]">
              {picked === cur.correctForm
                ? isRu
                  ? 'Точно в цель! Падежная форма собрана верно.'
                  : 'Spot on! Case ending forged accurately.'
                : isRu
                ? `Правильная форма: «${cur.correctForm}»`
                : `Correct form: «${cur.correctForm}»`}
            </div>
            <p className="text-[#4F5B52] dark:text-[#B1BDB4]">{isRu ? cur.clueRu : cur.clueEn}</p>
          </div>
          <button type="button" onClick={nextRound} className="btn-primary text-xs py-2 px-4">
            <span>{idx + 1 >= rounds.length ? (isRu ? 'Завершить' : 'Finish') : isRu ? 'Далее' : 'Next'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== 17. BIBLICAL CHRONICLE TIMELINE (Story Ordering) ====================
export const ChronicleTimelineGame: React.FC<AdvancedGameProps> = ({
  compactInLesson,
  speak,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const totalRounds = compactInLesson ? 1 : 3;
  const rounds = useMemo(() => shuffle(CHRONICLE_TIMELINE_CHALLENGES).slice(0, totalRounds), [totalRounds]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const cur = rounds[idx] ?? rounds[0];
  const [available, setAvailable] = useState(() => shuffle([...cur.events]));
  const [placed, setPlaced] = useState<typeof cur.events>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'wrong'>('playing');

  useEffect(() => {
    setAvailable(shuffle([...cur.events]));
    setPlaced([]);
    setStatus('playing');
  }, [cur]);

  const handleSelectEvent = (ev: (typeof cur.events)[0]) => {
    if (status !== 'playing') return;
    const expectedOrder = placed.length + 1;
    if (ev.order === expectedOrder) {
      playCorrectSound();
      speak(ev.snippetRu);
      const nextPlaced = [...placed, ev];
      const nextAvail = available.filter((x) => x.order !== ev.order);
      setPlaced(nextPlaced);
      setAvailable(nextAvail);
      if (nextAvail.length === 0) {
        setStatus('won');
        setScore((s) => s + 35);
        setCorrectCount((c) => c + 1);
      }
    } else {
      playGentleWrongSound();
      setStatus('wrong');
      recordGentleMistake(
        isRu ? cur.themeRu : cur.themeEn,
        cur.events.map((e) => `${e.order}. ${e.titleRu}`).join(' → '),
        cur.themeEn
      );
      window.setTimeout(() => {
        setStatus('playing');
      }, 900);
    }
  };

  const handleRevealNext = () => {
    if (status !== 'playing' || available.length === 0) return;
    const expectedOrder = placed.length + 1;
    const nextEv = available.find((x) => x.order === expectedOrder);
    if (nextEv) {
      handleSelectEvent(nextEv);
    }
  };

  const nextRound = () => {
    playTapSound();
    if (idx + 1 >= rounds.length) {
      onComplete({
        score: Math.max(30, score),
        correctCount,
        totalQuestions: rounds.length,
      });
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2.5 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="font-bold text-[#B45309] dark:text-[#F59E0B]">
          {isRu ? `Лента Времён · ${cur.themeRu}` : `Biblical Chronicle · ${cur.themeEn}`}
        </div>
        <div className="flex items-center gap-3 font-semibold tabular-nums">
          <span>
            {idx + 1} / {rounds.length}
          </span>
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{score} pts</span>
        </div>
      </div>

      <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
        {isRu
          ? 'Нажимайте на карточки событий в хронологическом порядке (от 1-го к 4-му):'
          : 'Tap the Biblical events in true chronological sequence (from 1st to 4th):'}
      </p>

      {/* Placed Timeline Track */}
      {placed.length > 0 && (
        <div className="space-y-2">
          {placed.map((ev) => (
            <div
              key={ev.order}
              className="p-3.5 rounded-2xl bg-[#E9F5EE] dark:bg-[#162C21] border border-[#2D6A4F]/40 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2D6A4F] text-white text-[11px]">
                    {ev.order}
                  </span>
                  <span>{isRu ? ev.titleRu : ev.titleEn}</span>
                  <span className="font-mono text-[11px] opacity-80">({ev.ref})</span>
                </div>
                <p className="font-serif text-sm text-[#222B24] dark:text-[#F4EFE6]">«{ev.snippetRu}»</p>
              </div>
              <button
                type="button"
                onClick={() => speak(ev.snippetRu)}
                className="p-1.5 rounded-xl bg-white/70 dark:bg-black/25 text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {status === 'wrong' && (
        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {isRu
            ? 'Это событие произошло позже! Попробуйте выбрать более раннее событие.'
            : 'That event happened later! Pick the earlier event in the sequence.'}
        </div>
      )}

      {/* Available Unordered Cards */}
      {available.length > 0 && (
        <div className="space-y-2.5">
          {available.map((ev) => (
            <button
              key={ev.order}
              type="button"
              onClick={() => handleSelectEvent(ev)}
              className="w-full text-left p-4 rounded-2xl border-2 border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#B45309] transition cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-[#222B24] dark:text-[#F4EFE6]">
                  {isRu ? ev.titleRu : `${ev.titleRu} · ${ev.titleEn}`}
                </span>
                <span className="text-[11px] font-mono text-[#8A7D65]">{ev.ref}</span>
              </div>
              <p className="font-serif text-sm text-[#4F5B52] dark:text-[#B8C4BB]">«{ev.snippetRu}»</p>
            </button>
          ))}
          <div className="flex justify-end pt-1">
            <button type="button" onClick={handleRevealNext} className="btn-secondary text-xs py-1.5 px-3">
              <Sparkles className="w-3.5 h-3.5 text-[#C7791C]" />
              <span>{isRu ? 'Подсказать следующий шаг' : 'Reveal Next Step'}</span>
            </button>
          </div>
        </div>
      )}

      {status === 'won' && (
        <div className="p-4 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
            {isRu
              ? 'Хроника восстановлена! Все 4 события выстроены в верном порядке.'
              : 'Chronicle complete! All 4 Biblical milestones ordered accurately.'}
          </div>
          <button type="button" onClick={nextRound} className="btn-primary text-xs py-2 px-4">
            <span>{idx + 1 >= rounds.length ? (isRu ? 'Завершить' : 'Finish') : isRu ? 'Следующая эпоха' : 'Next Era'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== 18. PARABLE & WISDOM MATCH (Metaphor Decoder) ====================
export const ParableRiddleGame: React.FC<AdvancedGameProps> = ({
  compactInLesson,
  speak,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const isRu = settings.uiLang === 'ru';
  const totalRounds = compactInLesson ? 2 : 5;
  const rounds = useMemo(() => shuffle(PARABLE_RIDDLE_CHALLENGES).slice(0, totalRounds), [totalRounds]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showClue, setShowClue] = useState(false);

  const cur = rounds[idx] ?? rounds[0];
  const rawOpts = isRu ? cur.optionsRu : cur.optionsEn;
  const correctOpt = isRu ? cur.correctMeaningRu : cur.correctMeaningEn;
  const options = useMemo(() => shuffle([...rawOpts]), [rawOpts]);

  const handlePick = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    speak(cur.verseQuoteRu);
    if (opt === correctOpt) {
      playCorrectSound();
      setCorrectCount((c) => c + 1);
      setScore((s) => s + (showClue ? 20 : 28));
    } else {
      playGentleWrongSound();
      recordGentleMistake(cur.metaphorRu, cur.correctMeaningRu, cur.verseQuoteRu);
    }
  };

  const nextRound = () => {
    playTapSound();
    if (idx + 1 >= rounds.length) {
      onComplete({
        score: Math.max(25, score),
        correctCount,
        totalQuestions: rounds.length,
      });
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
      setShowClue(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2.5 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="font-bold text-purple-700 dark:text-purple-400">
          {isRu ? 'Тайна Притчи · Библейские образы' : 'Parable & Wisdom Match · Metaphor Decoder'}
        </div>
        <div className="flex items-center gap-3 font-semibold tabular-nums">
          <span>
            {idx + 1} / {rounds.length}
          </span>
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{score} pts</span>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-serif text-2xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">
              {cur.metaphorRu}
            </span>
            {!isRu && (
              <span className="ml-2 text-xs font-semibold text-[#6B766C] dark:text-[#98A69C]">
                {cur.metaphorEn}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => speak(cur.verseQuoteRu)}
            className="btn-secondary text-xs py-1 px-2.5"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
            <span>{isRu ? 'Слушать стих' : 'Listen Verse'}</span>
          </button>
        </div>

        <p className="text-sm text-[#3F4A41] dark:text-[#D1DACF] leading-relaxed">
          {isRu ? cur.riddleRu : cur.riddleEn}
        </p>

        <blockquote className="p-3 rounded-xl bg-[#F3ECD9]/65 dark:bg-[#1C2620] border-l-3 border-[#2D6A4F] font-serif text-sm text-[#222B24] dark:text-[#F2EFE9]">
          «{cur.verseQuoteRu}» <span className="font-sans text-xs text-[#6B766C]">({cur.verseRef})</span>
        </blockquote>

        {!picked && (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setShowClue((c) => !c);
            }}
            className="btn-secondary text-xs py-1 px-2.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C7791C]" />
            <span>{isRu ? 'Духовный ключ-подсказка' : 'Reveal Wisdom Clue'}</span>
          </button>
        )}

        {showClue && (
          <div className="p-2.5 rounded-xl bg-[#FDF4E2] dark:bg-[#261E11] text-xs text-[#7D4E11] dark:text-[#F4CB78]">
            {isRu ? cur.clueRu : cur.clueEn}
          </div>
        )}
      </div>

      <div className="space-y-2">
        {options.map((opt) => {
          const isCorrect = opt === correctOpt;
          const isSelected = picked === opt;
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-purple-600';
          if (picked) {
            if (isCorrect) {
              cls =
                'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#162C21] text-[#1D4835] dark:text-[#7AD4A6] font-semibold';
            } else if (isSelected) {
              cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
            }
          }
          return (
            <button
              key={opt}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handlePick(opt)}
              className={`w-full text-left p-3.5 rounded-2xl border-2 text-sm transition cursor-pointer ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="p-4 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#3F4A41] dark:text-[#D1DACF] flex-1">
            {isRu ? cur.clueRu : cur.clueEn}
          </p>
          <button type="button" onClick={nextRound} className="btn-primary text-xs py-2 px-4">
            <span>{idx + 1 >= rounds.length ? (isRu ? 'Завершить' : 'Finish') : isRu ? 'Далее' : 'Next'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

