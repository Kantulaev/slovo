import React, {useEffect, useMemo, useRef, useState} from 'react';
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
import {BibleVerseItem, CustomFlashcard} from '../../types';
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
import {
  buildFlashcardWordItems,
  extractDecoyWordsFromCards,
  extractSpellableWord,
} from '../../utils/flashcardGameAdapter';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {RussianVirtualKeyboard} from '../common/RussianVirtualKeyboard';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';
import type {MiniGameOutcome} from './MiniGameEngine';

export interface AdvancedGameProps {
  verses: BibleVerseItem[];
  customCards?: CustomFlashcard[];
  compactInLesson: boolean;
  difficulty: GameDifficulty;
  speak: (txt: string, slow?: boolean) => void;
  recordWordOutcome?: (cardId: string | undefined, correct: boolean) => void;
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
  customCards = [],
  compactInLesson,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const useCards = customCards.length > 0;
  const totalRounds = compactInLesson
    ? 2
    : useCards
      ? diff.roundsPerSession
      : Math.min(diff.roundsPerSession, VERB_ASPECT_CHALLENGES.length);

  const items = useMemo(() => {
    if (!useCards) return shuffle(VERB_ASPECT_CHALLENGES).slice(0, totalRounds);
    const chosen = buildFlashcardWordItems(customCards, totalRounds, lang);
    return chosen.map((c, idx) => {
      const decoys = extractDecoyWordsFromCards(customCards, c.ru.toLowerCase(), 1);
      const fallbackDecoy =
        CORE_WORD_PAIRS[idx % CORE_WORD_PAIRS.length]?.ru || 'слово';
      const wrongOpt = decoys[0] || fallbackDecoy;
      return {
        id: `fc-asp-${idx}-${c.cardId}`,
        cardId: c.cardId,
        verseRef: c.note || pickL(lang, 'Folder Card', 'Карточка папки', '词卡文件夹'),
        svPair: c.altMeaning || c.meaning,
        nsvPair: c.note || c.ruDisplay,
        sentenceWithBlank: `____ — ${c.meaning}`,
        correctForm: c.ruDisplay,
        correctAspect: 'SV' as const,
        options: [c.ruDisplay, addRussianStress(wrongOpt)] as [string, string],
        enTranslation: c.meaning,
        zhTranslation: c.meaning,
        whyRu: `${c.ruDisplay} = ${c.meaning}`,
        whyEn: `${c.ruDisplay} = ${c.meaning}`,
        whyZh: `${c.ruDisplay} = ${c.meaning}`,
      };
    });
  }, [useCards, customCards, totalRounds, lang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const cur = items[roundIdx] ?? items[0];
  const shuffledOpts = useMemo(() => shuffle([...cur.options]), [cur]);
  const isCorrect = picked === cur.correctForm;

  const handlePick = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt === cur.correctForm;
    recordWordOutcome?.((cur as typeof cur & {cardId?: string}).cardId, ok);
    const fullSentence = useCards ? cur.correctForm : cur.sentenceWithBlank.replace('____', cur.correctForm);
    if (ok) {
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
        score: score > 0 ? Math.round(score * diff.xpMultiplier) : 0,
        correctCount,
        totalQuestions: totalRounds,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <span className="font-bold text-[#2D6A4F] dark:text-[#66BA93]">
          {pickL(lang, 'Verb Aspect Duel · СВ ⚡ vs НСВ 🌊', 'Виды глагола · СВ ⚡ vs НСВ 🌊', '动词体对决 · 完成体 ⚡ vs 未完成体 🌊')}
        </span>
        <span className="font-semibold tabular-nums">
          {roundIdx + 1} / {totalRounds} · {score} {pickL(lang, 'pts', 'очк.', '分')}
        </span>
      </div>

      {/* Visual SV vs NSV Legend */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="p-2.5 rounded-xl bg-[#FDF4E2]/70 dark:bg-[#272013] border border-[#E7AD56]/45">
          <div className="font-bold text-[#9A5E14] dark:text-[#F2C16B]">⚡ {cur.svPair}</div>
          <div className="text-[#6B766C] dark:text-[#98A69C]">
            {pickL(lang, 'Completed single result', 'Точечный результат, завершено', '已完成的结果')}
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#EDF5FA]/80 dark:bg-[#15232E] border border-[#B2D3E8]/60 dark:border-[#27465E]">
          <div className="font-bold text-[#256787] dark:text-[#7CC4E8]">🌊 {cur.nsvPair}</div>
          <div className="text-[#6B766C] dark:text-[#98A69C]">
            {pickL(lang, 'Ongoing process or habit', 'Длительный процесс или повтор', '持续过程或习惯')}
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
        <p className="text-xs text-[#556157] dark:text-[#A4B2A8] italic">
          {pickL(lang, cur.enTranslation, cur.enTranslation, cur.zhTranslation || cur.enTranslation)}
        </p>
      </div>

      {/* Options */}
      <div className="grid grid-cols-2 gap-3">
        {shuffledOpts.map((opt, idx) => {
          const isRightOpt = opt === cur.correctForm;
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#2D6A4F]';
          if (picked) {
            if (isRightOpt) {
              cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            } else if (picked === opt) {
              cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
            }
          }
          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handlePick(opt)}
              className={`p-4 rounded-2xl border-2 font-serif text-xl font-bold transition cursor-pointer disabled:cursor-default ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <div className="min-h-[84px] flex items-start">
        {picked && (
          <div
            className={`w-full p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isCorrect
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500'
            }`}
          >
            <div className="space-y-1">
              <div
                className={`text-xs font-bold ${
                  isCorrect ? 'text-[#2D6A4F] dark:text-[#66BA93]' : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {isCorrect
                  ? pickL(
                      lang,
                      `Spot on! (${cur.correctAspect === 'SV' ? 'СВ ⚡' : 'НСВ 🌊'})`,
                      `Верно! (${cur.correctAspect === 'SV' ? 'СВ ⚡' : 'НСВ 🌊'})`,
                      `回答正确！(${cur.correctAspect === 'SV' ? 'СВ ⚡' : 'НСВ 🌊'})`
                    )
                  : `${pickL(lang, 'Expected:', 'Правильно:', '正确答案：')} «${cur.correctForm}»`}
              </div>
              <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">
                {pickL(lang, cur.whyEn, cur.whyRu, cur.whyZh || cur.whyEn)}
              </p>
            </div>
            <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4 shrink-0">
              {roundIdx + 1 < totalRounds
                ? pickL(lang, 'Next', 'Дальше', '下一题')
                : pickL(lang, 'Finish', 'Завершить', '完成')}{' '}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== 12. AUDIO CLOZE DICTATION (Слух + «ё» + Падежи) ====================
export const AudioClozeGame: React.FC<AdvancedGameProps> = ({
  verses,
  customCards = [],
  compactInLesson,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const totalRounds = compactInLesson ? 2 : diff.roundsPerSession;

  const rounds = useMemo(() => {
    const built: Array<{
      cardId?: string;
      fullRu: string;
      maskedRu: string;
      targetWord: string;
      en: string;
    }> = [];
    if (customCards.length > 0) {
      const items = buildFlashcardWordItems(customCards, totalRounds, settings.uiLang);
      for (const item of items) {
        const target = extractSpellableWord(item.ru);
        if (!target || target.length < 2) continue;
        const masked =
          item.ru.split(/\s+/).length >= 2
            ? item.ru.replace(new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '________')
            : `«${item.meaning}» → ________`;
        built.push({
          cardId: item.cardId,
          fullRu: item.ruDisplay,
          maskedRu: masked,
          targetWord: target,
          en: item.meaning,
        });
      }
      return built.slice(0, totalRounds);
    }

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
  }, [verses, customCards, totalRounds, settings.uiLang]);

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
    recordWordOutcome?.(cur.cardId, res.isAcceptable);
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
        score: score > 0 ? Math.round(score * diff.xpMultiplier) : 0,
        correctCount,
        totalQuestions: Math.max(1, rounds.length),
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <span className="font-bold text-[#1E6A7C] dark:text-[#7CC4E8]">
          {pickL(lang, 'Audio Cloze · Spelling + Cases', 'Диктант по аудио · Орфография', '听写填空 · 拼写与语法')}
        </span>
        <span className="font-semibold tabular-nums">
          {roundIdx + 1} / {Math.max(1, rounds.length)} · {score} {pickL(lang, 'pts', 'очк.', '分')}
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
          className="btn-primary text-xs py-2 px-3.5"
        >
          <Volume2 className="w-4 h-4" />
          <span>{pickL(lang, 'Listen', 'Слушать', '朗读')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTapSound();
            speak(cur.fullRu, true);
          }}
          className="btn-secondary text-xs py-2 px-3"
        >
          <span>0.75× {pickL(lang, 'Slow', 'Медл.', '慢速')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playTapSound();
            speak(cur.targetWord, true);
          }}
          className="btn-ghost text-xs py-2 px-3"
        >
          <span>{pickL(lang, 'Word Hint', 'Слово', '单字提示')}</span>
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
            placeholder={pickL(
              lang,
              `Type missing word (${cur.targetWord.length} letters)...`,
              `Введите слово (${cur.targetWord.length} букв)...`,
              `输入缺失俄语单词（${cur.targetWord.length} 个字母）...`
            )}
            className={`flex-1 px-4 py-2.5 rounded-xl border-2 font-serif text-lg ${
              !grade
                ? 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18]'
                : grade.isAcceptable
                ? 'border-[#2D6A4F] bg-[#E9F5EE]/70 dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]'
                : 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
            }`}
            autoFocus={typeof window !== 'undefined' && window.innerWidth >= 768}
          />
          {!grade && (
            <button type="submit" disabled={!input.trim()} className="btn-primary text-xs px-5 disabled:opacity-45">
              {pickL(lang, 'Check', 'Проверить', '检查')}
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
              <span>
                {showPad
                  ? pickL(lang, 'Hide Cyrillic Pad', 'Скрыть клавиатуру', '隐藏俄语键盘')
                  : pickL(lang, 'Show Cyrillic Pad', 'Открыть клавиатуру', '显示俄语键盘')}
              </span>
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

      <div className="min-h-[84px] flex items-start">
        {grade && (
          <div
            className={`w-full p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              grade.isAcceptable
                ? 'bg-[#E9F5EE]/90 dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                : 'bg-rose-50/90 dark:bg-rose-950/35 border-rose-500 text-rose-800 dark:text-rose-200'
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
                {pickL(lang, grade.feedbackEn, grade.feedbackRu, grade.feedbackZh || grade.feedbackEn)}
              </div>
              <div className="text-xs text-[#556157] dark:text-[#A4B2A8]">
                {pickL(lang, 'Stressed form:', 'Ударение:', '重音标注：')}{' '}
                <strong className="font-serif text-sm">{addRussianStress(cur.targetWord)}</strong>
              </div>
            </div>
            <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4 shrink-0">
              {roundIdx + 1 < rounds.length
                ? pickL(lang, 'Next', 'Дальше', '下一题')
                : pickL(lang, 'Finish', 'Завершить', '完成')}{' '}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== 13. STRONG'S ROOT MATCH (Греческий / Иврит → Русский) ====================
export const StrongsMatchGame: React.FC<AdvancedGameProps> = ({
  customCards = [],
  compactInLesson,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const useCards = customCards.length > 0;
  const totalRounds = compactInLesson
    ? 2
    : useCards
      ? diff.roundsPerSession
      : Math.min(diff.roundsPerSession, STRONGS_ROOT_QUIZ_ITEMS.length);

  const items = useMemo(() => {
    if (!useCards) return shuffle(STRONGS_ROOT_QUIZ_ITEMS).slice(0, totalRounds);
    const chosen = buildFlashcardWordItems(customCards, totalRounds, lang);
    return chosen.map((c, idx) => {
      const decoys = extractDecoyWordsFromCards(customCards, c.ru.toLowerCase(), 2).map((w) =>
        addRussianStress(w)
      );
      while (decoys.length < 2) {
        const extra = addRussianStress(
          CORE_WORD_PAIRS[(idx + decoys.length) % CORE_WORD_PAIRS.length]?.ru || 'слово'
        );
        if (extra !== c.ruDisplay && !decoys.includes(extra)) decoys.push(extra);
        else break;
      }
      return {
        id: `fc-str-${idx}-${c.cardId}`,
        cardId: c.cardId,
        strongs: `#${idx + 1}`,
        language: pickL(lang, 'Flashcard', 'Карточка', '词卡') as string,
        original: c.meaning,
        translit: c.note || '',
        correctRu: c.ruDisplay,
        optionsRu: shuffle([c.ruDisplay, ...decoys.slice(0, 2)]),
        verseSnippetEn: c.altMeaning || '',
        verseSnippetZh: c.altMeaning || '',
        verseRef: pickL(lang, 'Selected Folder', 'Выбранная папка', '所选文件夹'),
        insightRu: `${c.ruDisplay} — ${c.meaning}`,
        insightEn: `${c.ruDisplay} — ${c.meaning}`,
        insightZh: `${c.ruDisplay} — ${c.meaning}`,
      };
    });
  }, [useCards, customCards, totalRounds, lang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const cur = items[roundIdx] ?? items[0];
  const opts = useMemo(() => shuffle([...cur.optionsRu]), [cur]);

  const handlePick = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt === cur.correctRu;
    recordWordOutcome?.((cur as typeof cur & {cardId?: string}).cardId, ok);
    if (ok) {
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
        score: score > 0 ? Math.round(score * diff.xpMultiplier) : 0,
        correctCount,
        totalQuestions: totalRounds,
      });
    }
  };

  return (
    <div className="space-y-5 text-center">
      <div className="flex items-center justify-between text-xs pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <span className="font-bold text-[#9A5E14] dark:text-[#F2C16B]">
          {pickL(lang, 'Strong’s Root → Russian', 'Корень Стронга → Русский', '原文字根 → 俄语')}
        </span>
        <span className="font-semibold tabular-nums">
          {roundIdx + 1} / {totalRounds} · {score} {pickL(lang, 'pts', 'очк.', '分')}
        </span>
      </div>

      {/* Glowing Original Root Hero Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-[#FFFDF8] to-[#FDF4E2]/80 dark:from-[#1A251F] dark:to-[#292013] border border-[#E7AD56]/60 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFDF8]/90 dark:bg-[#19221D] border border-[#E7DEC9] dark:border-[#2C3A32] text-xs font-mono font-bold text-[#9A5E14] dark:text-[#F2C16B]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {cur.strongs} · {cur.language}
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
          {cur.verseSnippetEn
            ? `«${pickL(lang, cur.verseSnippetEn, cur.verseSnippetEn, cur.verseSnippetZh || cur.verseSnippetEn)}» — `
            : ''}
          <span className="text-[#7A857C]">{cur.verseRef}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {opts.map((opt, idx) => {
          const isRight = opt === cur.correctRu;
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#2D6A4F]';
          if (picked) {
            if (isRight) cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            else if (picked === opt) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
          }
          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handlePick(opt)}
              className={`p-4 rounded-2xl border-2 font-serif text-xl font-bold transition cursor-pointer disabled:cursor-default ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <div className="min-h-[84px] flex items-start">
        {picked && (
          <div
            className={`w-full p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left ${
              picked === cur.correctRu
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500'
            }`}
          >
            <div className="space-y-0.5">
              <div
                className={`text-xs font-bold ${
                  picked === cur.correctRu
                    ? 'text-[#2D6A4F] dark:text-[#66BA93]'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {picked === cur.correctRu ? '✓ ' : '✗ '}
                {cur.original} → {cur.correctRu}
              </div>
              <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">
                {pickL(lang, cur.insightEn, cur.insightRu, cur.insightZh || cur.insightEn)}
              </p>
            </div>
            <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4 shrink-0">
              {roundIdx + 1 < totalRounds
                ? pickL(lang, 'Next', 'Дальше', '下一题')
                : pickL(lang, 'Finish', 'Завершить', '完成')}{' '}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== 14. 60-SECOND BLITZ (Блиц на 60 секунд · ×4 комбо) ====================
interface QuickQuestion {
  cardId?: string;
  prompt: string;
  sub: string;
  correct: string;
  options: string[];
}

function buildBlitzDeck(customCards: CustomFlashcard[], uiLang: 'en' | 'ru' | 'zh'): QuickQuestion[] {
  if (customCards.length > 0) {
    const items = buildFlashcardWordItems(
      customCards,
      Math.max(24, customCards.length),
      uiLang
    );
    const qs: QuickQuestion[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const otherItems = shuffle(items.filter((x) => x.cardId !== item.cardId));
      const distractors = otherItems.slice(0, 2).map((x) => x.meaning);
      while (distractors.length < 2) {
        distractors.push(CORE_WORD_PAIRS[(i + distractors.length) % CORE_WORD_PAIRS.length].en);
      }
      qs.push({
        cardId: item.cardId,
        prompt: item.ruDisplay,
        sub: pickL(uiLang, 'Pick translation', 'Выберите значение', '选择释义'),
        correct: item.meaning,
        options: shuffle([item.meaning, ...distractors]),
      });
    }
    return shuffle(qs);
  }

  const qs: QuickQuestion[] = [];
  for (const p of shuffle(CORE_WORD_PAIRS)) {
    const label = uiLang === 'zh' ? p.zh : p.en;
    const distractors = shuffle(CORE_WORD_PAIRS.filter((x) => x.ru !== p.ru))
      .slice(0, 2)
      .map((x) => (uiLang === 'zh' ? x.zh : x.en));
    qs.push({
      prompt: addRussianStress(p.ru),
      sub: pickL(uiLang, 'Translate', 'Перевод', '翻译'),
      correct: label,
      options: shuffle([label, ...distractors]),
    });
  }
  for (const h of shuffle(getExpandedHomographChallenges())) {
    qs.push({
      prompt: h.sentenceRu.replace(h.targetStressed, h.baseWord.toUpperCase()),
      sub: `${pickL(uiLang, 'Stress for:', 'Ударение для:', '选择重音：')} ${pickL(
        uiLang,
        h.targetMeaningEn,
        h.targetMeaningRu,
        h.targetMeaningZh || h.targetMeaningEn
      )}`,
      correct: h.targetStressed,
      options: shuffle([h.targetStressed, h.contrastStressed]),
    });
  }
  return shuffle(qs);
}

export const Blitz60Game: React.FC<AdvancedGameProps> = ({
  customCards = [],
  speak,
  recordWordOutcome,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const deck = useMemo(
    () => buildBlitzDeck(customCards, lang),
    [customCards, lang]
  );

  const [secondsLeft, setSecondsLeft] = useState(60);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState<'none' | 'ok' | 'miss'>('none');
  const [pickedOpt, setPickedOpt] = useState<string | null>(null);

  const completedRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);
  const outcomeRef = useRef({score: 0, correct: 0, answered: 0});
  outcomeRef.current = {score, correct, answered};

  const multiplier = streak >= 9 ? 4 : streak >= 5 ? 3 : streak >= 2 ? 2 : 1;
  const cur = deck[idx % deck.length];

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => {
      window.clearInterval(id);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0 && !completedRef.current) {
      completedRef.current = true;
      onComplete({
        score: outcomeRef.current.score,
        correctCount: outcomeRef.current.correct,
        totalQuestions: Math.max(1, outcomeRef.current.answered),
      });
    }
  }, [secondsLeft, onComplete]);

  const handlePick = (opt: string) => {
    if (secondsLeft <= 0 || flash !== 'none' || completedRef.current) return;
    setPickedOpt(opt);
    setAnswered((a) => a + 1);
    const ok = opt === cur.correct;
    recordWordOutcome?.(cur.cardId, ok);
    if (ok) {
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
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setFlash('none');
      setPickedOpt(null);
      setIdx((i) => i + 1);
    }, ok ? 220 : 440);
  };

  return (
    <div className="space-y-5 text-center">
      {/* Live 60s Blitz HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="flex items-center gap-2 font-bold text-sm text-[#C95A2B]">
          <Timer className="w-4 h-4" />
          <span className="tabular-nums text-lg">{secondsLeft}{pickL(lang, 's', 'с', '秒')}</span>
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
          <span className="font-bold text-sm tabular-nums">{score} {pickL(lang, 'pts', 'очк.', '分')}</span>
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
        {cur.options.map((opt, optIdx) => {
          const isPicked = pickedOpt === opt;
          const isRight = opt === cur.correct;
          let cls = 'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#2D6A4F]';
          if (pickedOpt) {
            if (isRight) cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            else if (isPicked) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300';
          }
          return (
            <button
              key={`${optIdx}-${opt}`}
              type="button"
              disabled={Boolean(pickedOpt)}
              onClick={() => handlePick(opt)}
              className={`p-4 rounded-2xl border-2 font-serif text-lg font-bold transition active:scale-95 cursor-pointer disabled:cursor-default ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <div className="text-xs text-[#6B766C] dark:text-[#98A69C] flex items-center justify-center gap-3">
        <span>
          <Flame className="w-3.5 h-3.5 inline text-[#D98A2B]" /> {pickL(lang, 'Streak:', 'Серия:', '连胜：')} <strong>{streak}</strong>
        </span>
        <span>
          {pickL(lang, 'Correct:', 'Верно:', '正确：')} <strong>{correct}</strong> / {answered}
        </span>
      </div>
    </div>
  );
};

// ==================== 15. SURVIVAL MODE (3 ЖИЗНИ · Бесконечный вызов) ====================
function buildSurvivalDeck(customCards: CustomFlashcard[], uiLang: 'en' | 'ru' | 'zh'): QuickQuestion[] {
  if (customCards.length > 0) {
    return buildBlitzDeck(customCards, uiLang);
  }
  const list: QuickQuestion[] = [];
  for (const h of shuffle(getExpandedHomographChallenges())) {
    list.push({
      prompt: h.sentenceRu.replace(h.targetStressed, h.baseWord.toUpperCase()),
      sub: `${pickL(uiLang, 'Homograph Stress', 'Омограф: ударение', '同形异音重音')} · ${pickL(
        uiLang,
        h.targetMeaningEn,
        h.targetMeaningRu,
        h.targetMeaningZh || h.targetMeaningEn
      )}`,
      correct: h.targetStressed,
      options: shuffle([h.targetStressed, h.contrastStressed]),
    });
  }
  for (const a of shuffle(VERB_ASPECT_CHALLENGES)) {
    list.push({
      prompt: a.sentenceWithBlank,
      sub: `${pickL(uiLang, 'Verb Aspect', 'Вид глагола', '动词体')} · ${pickL(
        uiLang,
        a.enTranslation,
        a.enTranslation,
        a.zhTranslation || a.enTranslation
      )}`,
      correct: a.correctForm,
      options: shuffle([...a.options]),
    });
  }
  for (const s of shuffle(STRONGS_ROOT_QUIZ_ITEMS)) {
    list.push({
      prompt: `${s.original} (${s.strongs})`,
      sub: `${s.language} ${pickL(uiLang, 'Root', 'Корень', '词根')} · ${s.verseRef}`,
      correct: s.correctRu,
      options: shuffle([...s.optionsRu]),
    });
  }
  return shuffle(list);
}

export const Survival3Game: React.FC<AdvancedGameProps> = ({
  customCards = [],
  recordWordOutcome,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const deck = useMemo(
    () => buildSurvivalDeck(customCards, lang),
    [customCards, lang]
  );

  const [lives, setLives] = useState(3);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{ok: boolean; text: string} | null>(null);
  const [pickedOpt, setPickedOpt] = useState<string | null>(null);
  const [fiftyFiftyLeft, setFiftyFiftyLeft] = useState(2);
  const [hiddenOpts, setHiddenOpts] = useState<string[]>([]);
  const stepTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
    };
  }, []);

  const stage = Math.floor(correct / 5) + 1;
  const cur = deck[idx % deck.length];

  const handleUseFiftyFifty = () => {
    if (fiftyFiftyLeft <= 0 || hiddenOpts.length > 0 || cur.options.length <= 2 || pickedOpt) return;
    playTapSound();
    const wrongOpts = cur.options.filter((o) => o !== cur.correct);
    if (wrongOpts.length > 0) {
      setHiddenOpts([wrongOpts[0]]);
      setFiftyFiftyLeft((n) => n - 1);
    }
  };

  const handlePick = (opt: string) => {
    if (pickedOpt || completedRef.current) return;
    setPickedOpt(opt);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const ok = opt === cur.correct;
    recordWordOutcome?.(cur.cardId, ok);
    if (ok) {
      playCorrectSound();
      const nextStreak = streak + 1;
      const nextCorrect = correct + 1;
      const nextScore = score + 20 * stage + (nextStreak >= 3 ? 10 : 0);
      setStreak(nextStreak);
      setCorrect(nextCorrect);
      setScore(nextScore);
      if (nextStreak > 0 && nextStreak % 5 === 0 && lives < 3) {
        setLives((l) => Math.min(3, l + 1));
        setLastFeedback({
          ok: true,
          text: pickL(lang, '5× Streak! +1 Heart Restored!', 'Серия 5×! +1 сердце!', '5连胜！恢复1颗心！'),
        });
      } else {
        setLastFeedback(null);
      }
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
      stepTimerRef.current = window.setTimeout(() => {
        setHiddenOpts([]);
        setPickedOpt(null);
        setIdx((i) => i + 1);
      }, 420);
    } else {
      playGentleWrongSound();
      const nextLives = lives - 1;
      setLives(nextLives);
      setStreak(0);
      setLastFeedback({
        ok: false,
        text: `${pickL(lang, 'Correct:', 'Верно:', '正确答案：')} ${cur.correct}`,
      });
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
      stepTimerRef.current = window.setTimeout(() => {
        setHiddenOpts([]);
        setPickedOpt(null);
        if (nextLives <= 0) {
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete({
              score,
              correctCount: correct,
              totalQuestions: nextAttempts,
            });
          }
        } else {
          setIdx((i) => i + 1);
        }
      }, 850);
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
            {pickL(lang, `Stage ${stage}`, `Волна ${stage}`, `第 ${stage} 关`)}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-bold tabular-nums">
          {fiftyFiftyLeft > 0 && cur.options.length > 2 && (
            <button
              type="button"
              onClick={handleUseFiftyFifty}
              disabled={hiddenOpts.length > 0 || Boolean(pickedOpt)}
              className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold cursor-pointer disabled:opacity-40"
            >
              50/50 ({fiftyFiftyLeft})
            </button>
          )}
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{correct} ✓</span>
          <span>{score} {pickL(lang, 'pts', 'очк.', '分')}</span>
          <button
            type="button"
            onClick={() => {
              if (!completedRef.current) {
                completedRef.current = true;
                onComplete({
                  score,
                  correctCount: correct,
                  totalQuestions: Math.max(1, attempts),
                });
              }
            }}
            className="btn-ghost text-[11px] py-1 px-2"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> {pickL(lang, 'Finish', 'Забрать', '结算')}
          </button>
        </div>
      </div>

      <div className="min-h-[34px] flex items-center justify-center">
        {lastFeedback && (
          <div
            className={`w-full px-3 py-1.5 rounded-xl border text-xs font-semibold ${
              lastFeedback.ok
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/50 text-[#1D4835] dark:text-[#7AD4A6]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {lastFeedback.text}
          </div>
        )}
      </div>

      <div className="p-6 rounded-3xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
        <div className="text-xs font-semibold text-[#7A857C]">{cur.sub}</div>
        <div className="font-serif text-xl sm:text-2xl font-bold leading-snug">{cur.prompt}</div>
      </div>

      <div className={`grid gap-2.5 ${cur.options.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {cur.options
          .filter((opt) => !hiddenOpts.includes(opt))
          .map((opt, optIdx) => {
            const isPicked = pickedOpt === opt;
            const isRight = opt === cur.correct;
            let cls =
              'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#7D3C5C]';
            if (pickedOpt) {
              if (isRight) cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
              else if (isPicked) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300';
              else cls = 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-55';
            }
            return (
              <button
                key={`${optIdx}-${opt}`}
                type="button"
                disabled={Boolean(pickedOpt)}
                onClick={() => handlePick(opt)}
                className={`p-4 rounded-2xl border-2 font-serif text-lg font-bold transition active:scale-95 cursor-pointer disabled:cursor-default ${cls}`}
              >
                {opt}
              </button>
            );
          })}
      </div>
    </div>
  );
};

// ==================== 16. CASE ARCHITECT (Russian 6-Case Forge) ====================
export const CaseArchitectGame: React.FC<AdvancedGameProps> = ({
  customCards = [],
  compactInLesson,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const useCards = customCards.length > 0;
  const totalRounds = compactInLesson
    ? 2
    : useCards
      ? diff.roundsPerSession
      : Math.min(diff.roundsPerSession, CASE_ARCHITECT_CHALLENGES.length);

  const rounds = useMemo(() => {
    if (!useCards) return shuffle(CASE_ARCHITECT_CHALLENGES).slice(0, totalRounds);
    const chosen = buildFlashcardWordItems(customCards, totalRounds, lang);
    return chosen.map((c, i) => {
      const decoys = extractDecoyWordsFromCards(customCards, c.ru.toLowerCase(), 3).map((w) =>
        addRussianStress(w)
      );
      while (decoys.length < 3) {
        const extra = addRussianStress(
          CORE_WORD_PAIRS[(i + decoys.length) % CORE_WORD_PAIRS.length]?.ru || 'слово'
        );
        if (extra !== c.ruDisplay && !decoys.includes(extra)) decoys.push(extra);
        else break;
      }
      return {
        id: `fc-case-${i}-${c.cardId}`,
        cardId: c.cardId,
        caseNameRu: pickL(lang, 'Folder Word', 'Слово из папки', '词卡单词'),
        caseNameEn: pickL(lang, 'Folder Word', 'Слово из папки', '词卡单词'),
        caseNameZh: pickL(lang, 'Folder Word', 'Слово из папки', '词卡单词'),
        questionRu: pickL(lang, 'Pick matching word', 'Подберите слово', '选择对应单词'),
        verseRef: c.note || '',
        lemmaRu: c.meaning,
        lemmaEn: c.altMeaning || c.meaning,
        lemmaZh: c.altMeaning || c.meaning,
        sentenceWithBlank: `____ — ${c.meaning}`,
        correctForm: c.ruDisplay,
        options: shuffle([c.ruDisplay, ...decoys.slice(0, 3)]),
        enTranslation: c.meaning,
        zhTranslation: c.meaning,
        clueRu: `${c.ruDisplay} = ${c.meaning}`,
        clueEn: `${c.ruDisplay} = ${c.meaning}`,
        clueZh: `${c.ruDisplay} = ${c.meaning}`,
      };
    });
  }, [useCards, customCards, totalRounds, lang]);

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
    recordWordOutcome?.((cur as typeof cur & {cardId?: string}).cardId, ok);
    const fullSentence = useCards ? cur.correctForm : cur.sentenceWithBlank.replace('____', cur.correctForm);
    if (ok) {
      playCorrectSound();
      speak(fullSentence);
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
        score,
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
          <span>{pickL(lang, 'Case Architect · 6 Cases', 'Зодчий Падежей · 6 Падежей', '格位工匠 · 俄语六格')}</span>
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
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{score} {pickL(lang, 'pts', 'очк.', '分')}</span>
        </div>
      </div>

      {/* Case Blueprint Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-bold uppercase tracking-wider text-[#0E7490] dark:text-[#38BDF8]">
              {pickL(lang, cur.caseNameEn, cur.caseNameRu, cur.caseNameZh || cur.caseNameEn)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#9A5E14] dark:text-[#F2C16B]">
              {pickL(lang, 'Prompt:', 'Вопрос:', '提示：')} {cur.questionRu}
            </span>
          </div>
          <span className="text-xs font-mono text-[#6B766C] dark:text-[#98A69C]">{cur.verseRef}</span>
        </div>

        <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
          {pickL(lang, 'Base / Lemma: ', 'Начальная форма: ', '词元：')}
          <strong className="text-[#222B24] dark:text-[#F4EFE6]">
            {cur.lemmaRu} ({pickL(lang, cur.lemmaEn, cur.lemmaEn, cur.lemmaZh || cur.lemmaEn)})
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

        <p className="text-xs sm:text-sm italic text-[#556157] dark:text-[#A4B2A8]">
          {pickL(lang, cur.enTranslation, cur.enTranslation, cur.zhTranslation || cur.enTranslation)}
        </p>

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
              <span>{pickL(lang, 'Hint', 'Подсказка', '提示')}</span>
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
              <span>0.7×</span>
            </button>
          </div>
        )}

        {showBlueprint && !picked && (
          <div className="p-2.5 rounded-xl bg-[#FDF4E2] dark:bg-[#261E11] border border-[#E7C675]/60 text-xs text-[#7D4E11] dark:text-[#F4CB78]">
            {pickL(lang, cur.clueEn, cur.clueRu, cur.clueZh || cur.clueEn)}
          </div>
        )}
      </div>

      {/* 4 Case Ending Choices */}
      <div className="grid grid-cols-2 gap-2.5">
        {shuffledOptions.map((opt, oIdx) => {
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
              btnClass = 'border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
            }
          }
          return (
            <button
              key={`${oIdx}-${opt}`}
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

      <div className="min-h-[84px] flex items-start">
        {picked && (
          <div
            className={`w-full p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              picked === cur.correctForm
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500'
            }`}
          >
            <div className="space-y-1 text-xs flex-1 min-w-[200px]">
              <div
                className={`font-bold text-sm ${
                  picked === cur.correctForm
                    ? 'text-[#2D6A4F] dark:text-[#66BA93]'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {picked === cur.correctForm
                  ? pickL(lang, '✓ Spot on!', '✓ Точно в цель!', '✓ 回答正确！')
                  : `${pickL(lang, '✗ Correct:', '✗ Верно:', '✗ 正确答案：')} «${cur.correctForm}»`}
              </div>
              <p className="text-[#4F5B52] dark:text-[#B1BDB4]">
                {pickL(lang, cur.clueEn, cur.clueRu, cur.clueZh || cur.clueEn)}
              </p>
            </div>
            <button type="button" onClick={nextRound} className="btn-primary text-xs py-2 px-4">
              <span>
                {idx + 1 >= rounds.length
                  ? pickL(lang, 'Finish', 'Завершить', '完成')
                  : pickL(lang, 'Next', 'Дальше', '下一题')}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== 17. BIBLICAL CHRONICLE TIMELINE (Story Ordering) ====================
export const ChronicleTimelineGame: React.FC<AdvancedGameProps> = ({
  customCards = [],
  compactInLesson,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const useCards = customCards.length > 0;
  const totalRounds = compactInLesson ? 1 : 3;
  const rounds = useMemo(() => {
    if (!useCards) return shuffle(CHRONICLE_TIMELINE_CHALLENGES).slice(0, totalRounds);
    const chosen = buildFlashcardWordItems(customCards, totalRounds * 4, lang);
    const built = [];
    for (let r = 0; r < totalRounds; r++) {
      const slice = chosen.slice(r * 4, r * 4 + 4);
      if (slice.length === 0) break;
      const clueChain = slice.map((s, i) => `${i + 1}. ${s.meaning}`).join(' → ');
      const themeText = `${pickL(lang, 'Order meanings:', 'Соберите по порядку:', '按顺序排列释义：')} ${clueChain}`;
      built.push({
        id: `fc-tl-${r}`,
        themeRu: themeText,
        themeEn: themeText,
        themeZh: themeText,
        events: slice.map((s, i) => ({
          order: i + 1,
          cardId: s.cardId,
          titleRu: s.meaning,
          titleEn: s.meaning,
          titleZh: s.meaning,
          ref: `#${i + 1}`,
          snippetRu: s.ruDisplay,
        })),
      });
    }
    return built.length > 0 ? built : shuffle(CHRONICLE_TIMELINE_CHALLENGES).slice(0, totalRounds);
  }, [useCards, customCards, totalRounds, lang]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctSteps, setCorrectSteps] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);

  const cur = rounds[idx] ?? rounds[0];
  const [available, setAvailable] = useState(() => shuffle([...cur.events]));
  const [placed, setPlaced] = useState<typeof cur.events>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'wrong'>('playing');
  const [wrongOrderId, setWrongOrderId] = useState<number | null>(null);

  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setAvailable(shuffle([...cur.events]));
    setPlaced([]);
    setStatus('playing');
    setWrongOrderId(null);
  }, [cur]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  const handleSelectEvent = (ev: (typeof cur.events)[0]) => {
    if (status !== 'playing') return;
    setTotalAttempts((t) => t + 1);
    const expectedOrder = placed.length + 1;
    const evCardId = (ev as typeof ev & {cardId?: string}).cardId;
    if (ev.order === expectedOrder) {
      playCorrectSound();
      speak(ev.snippetRu);
      recordWordOutcome?.(evCardId, true);
      setWrongOrderId(null);
      setCorrectSteps((c) => c + 1);
      const nextPlaced = [...placed, ev];
      const nextAvail = available.filter((x) => x.order !== ev.order);
      setPlaced(nextPlaced);
      setAvailable(nextAvail);
      if (nextAvail.length === 0) {
        setStatus('won');
        setScore((s) => s + 35);
      }
    } else {
      playGentleWrongSound();
      recordWordOutcome?.(evCardId, false);
      setWrongOrderId(ev.order);
      setStatus('wrong');
      recordGentleMistake(
        pickL(lang, cur.themeEn, cur.themeRu, cur.themeZh || cur.themeEn),
        cur.events.map((e) => `${e.order}. ${e.titleRu}`).join(' → '),
        pickL(lang, cur.themeEn, cur.themeRu, cur.themeZh || cur.themeEn)
      );
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => {
        setWrongOrderId(null);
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
        score,
        correctCount: correctSteps,
        totalQuestions: Math.max(1, totalAttempts),
      });
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2.5 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="font-bold text-[#B45309] dark:text-[#F59E0B]">
          {pickL(lang, 'Chronicle', 'Лента Времён', '顺序拼图')} ·{' '}
          {pickL(lang, cur.themeEn, cur.themeRu, cur.themeZh || cur.themeEn)}
        </div>
        <div className="flex items-center gap-3 font-semibold tabular-nums">
          <span>
            {idx + 1} / {rounds.length}
          </span>
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{score} {pickL(lang, 'pts', 'очк.', '分')}</span>
        </div>
      </div>

      <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
        {pickL(
          lang,
          'Tap the cards in exact sequence (1st to 4th):',
          'Нажимайте на карточки в верном порядке (от 1-й к 4-й):',
          '请按正确顺序依次点击卡片（第1到第4）：'
        )}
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
                  <span>{pickL(lang, ev.titleEn, ev.titleRu, ev.titleZh || ev.titleEn)}</span>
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
          {pickL(
            lang,
            'That belongs later! Pick the earlier one.',
            'Этот пункт идёт позже! Выберите более ранний.',
            '这个顺序靠后！请选择更靠前的一项。'
          )}
        </div>
      )}

      {/* Available Unordered Cards */}
      {available.length > 0 && (
        <div className="space-y-2.5">
          {available.map((ev) => {
            const isWrongCard = wrongOrderId === ev.order;
            return (
              <button
                key={ev.order}
                type="button"
                onClick={() => handleSelectEvent(ev)}
                className={`w-full text-left p-4 rounded-2xl border-2 transition cursor-pointer space-y-1 ${
                  isWrongCard
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
                    : 'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#B45309]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#222B24] dark:text-[#F4EFE6]">
                    {lang === 'ru' || useCards
                      ? ev.titleRu
                      : `${ev.titleRu} · ${pickL(lang, ev.titleEn, ev.titleRu, ev.titleZh || ev.titleEn)}`}
                  </span>
                  <span className="text-[11px] font-mono text-[#8A7D65]">{ev.ref}</span>
                </div>
                <p className="font-serif text-sm text-[#4F5B52] dark:text-[#B8C4BB]">«{ev.snippetRu}»</p>
              </button>
            );
          })}
          <div className="flex justify-end pt-1">
            <button type="button" onClick={handleRevealNext} className="btn-secondary text-xs py-1.5 px-3">
              <Sparkles className="w-3.5 h-3.5 text-[#C7791C]" />
              <span>{pickL(lang, 'Reveal Next Step', 'Подсказать шаг', '提示下一步')}</span>
            </button>
          </div>
        </div>
      )}

      {status === 'won' && (
        <div className="p-4 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
            {pickL(
              lang,
              'Sequence complete! Ordered accurately.',
              'Готово! Все шаги выстроены в верном порядке.',
              '太棒了！全部按正确顺序排列！'
            )}
          </div>
          <button type="button" onClick={nextRound} className="btn-primary text-xs py-2 px-4">
            <span>
              {idx + 1 >= rounds.length
                ? pickL(lang, 'Finish', 'Завершить', '完成')
                : pickL(lang, 'Next', 'Дальше', '下一题')}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== 18. PARABLE & WISDOM MATCH (Metaphor Decoder) ====================
export const ParableRiddleGame: React.FC<AdvancedGameProps> = ({
  customCards = [],
  compactInLesson,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const useCards = customCards.length > 0;
  const totalRounds = compactInLesson
    ? 2
    : useCards
      ? diff.roundsPerSession
      : Math.min(diff.roundsPerSession, PARABLE_RIDDLE_CHALLENGES.length);

  const rounds = useMemo(() => {
    if (!useCards) return shuffle(PARABLE_RIDDLE_CHALLENGES).slice(0, totalRounds);
    const chosen = buildFlashcardWordItems(customCards, totalRounds, lang);
    return chosen.map((c, idx) => {
      const others = shuffle(chosen.filter((x) => x.cardId !== c.cardId))
        .slice(0, 2)
        .map((x) => x.meaning);
      while (others.length < 2) {
        const fallbackPair = CORE_WORD_PAIRS[(idx + others.length) % CORE_WORD_PAIRS.length];
        const fallback = (lang === 'zh' ? fallbackPair?.zh : fallbackPair?.en) || 'word';
        if (fallback !== c.meaning && !others.includes(fallback)) others.push(fallback);
        else break;
      }
      const opts = shuffle([c.meaning, ...others]);
      const promptTitle = pickL(
        lang,
        'Pick the exact meaning for this flashcard:',
        'Выберите точный смысл этого слова из папки:',
        '请为该词卡选择准确释义：'
      );
      return {
        id: `fc-par-${idx}-${c.cardId}`,
        cardId: c.cardId,
        metaphorRu: c.ruDisplay,
        metaphorEn: c.note || '',
        metaphorZh: c.note || '',
        riddleRu: promptTitle,
        riddleEn: promptTitle,
        riddleZh: promptTitle,
        verseQuoteRu: c.ruDisplay,
        verseRef: c.altMeaning || pickL(lang, 'Flashcard', 'Карточка', '词卡'),
        correctMeaningRu: c.meaning,
        correctMeaningEn: c.meaning,
        correctMeaningZh: c.meaning,
        optionsRu: opts,
        optionsEn: opts,
        optionsZh: opts,
        clueRu: c.note || c.altMeaning || c.ruDisplay,
        clueEn: c.note || c.altMeaning || c.ruDisplay,
        clueZh: c.note || c.altMeaning || c.ruDisplay,
      };
    });
  }, [useCards, customCards, totalRounds, lang]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showClue, setShowClue] = useState(false);

  const cur = rounds[idx] ?? rounds[0];
  const rawOpts = lang === 'ru' ? cur.optionsRu : lang === 'zh' ? (cur.optionsZh || cur.optionsEn) : cur.optionsEn;
  const correctOpt =
    lang === 'ru'
      ? cur.correctMeaningRu
      : lang === 'zh'
        ? (cur.correctMeaningZh || cur.correctMeaningEn)
        : cur.correctMeaningEn;
  const options = useMemo(() => shuffle([...rawOpts]), [rawOpts]);

  const handlePick = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt === correctOpt;
    recordWordOutcome?.((cur as typeof cur & {cardId?: string}).cardId, ok);
    if (ok) {
      playCorrectSound();
      speak(cur.verseQuoteRu);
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
        score,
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
          {pickL(lang, 'Meaning Decoder', 'Тайна Слова', '词义解码')}
        </div>
        <div className="flex items-center gap-3 font-semibold tabular-nums">
          <span>
            {idx + 1} / {rounds.length}
          </span>
          <span className="text-[#2D6A4F] dark:text-[#66BA93]">{score} {pickL(lang, 'pts', 'очк.', '分')}</span>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-serif text-2xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">
              {cur.metaphorRu}
            </span>
            {lang !== 'ru' && (lang === 'zh' ? (cur.metaphorZh || cur.metaphorEn) : cur.metaphorEn) && (
              <span className="ml-2 text-xs font-semibold text-[#6B766C] dark:text-[#98A69C]">
                {pickL(lang, cur.metaphorEn, '', cur.metaphorZh || cur.metaphorEn)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => speak(cur.verseQuoteRu)}
            className="btn-secondary text-xs py-1 px-2.5"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
            <span>{pickL(lang, 'Listen', 'Слушать', '朗读')}</span>
          </button>
        </div>

        <p className="text-sm text-[#3F4A41] dark:text-[#D1DACF] leading-relaxed">
          {pickL(lang, cur.riddleEn, cur.riddleRu, cur.riddleZh || cur.riddleEn)}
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
            <span>{pickL(lang, 'Hint', 'Подсказка', '提示')}</span>
          </button>
        )}

        {showClue && (
          <div className="p-2.5 rounded-xl bg-[#FDF4E2] dark:bg-[#261E11] text-xs text-[#7D4E11] dark:text-[#F4CB78]">
            {pickL(lang, cur.clueEn, cur.clueRu, cur.clueZh || cur.clueEn)}
          </div>
        )}
      </div>

      <div className="space-y-2">
        {options.map((opt, optIdx) => {
          const isCorrect = opt === correctOpt;
          const isSelected = picked === opt;
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-purple-600';
          if (picked) {
            if (isCorrect) {
              cls =
                'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#162C21] text-[#1D4835] dark:text-[#7AD4A6] font-semibold';
            } else if (isSelected) {
              cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
            }
          }
          return (
            <button
              key={`${optIdx}-${opt}`}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handlePick(opt)}
              className={`w-full text-left p-3.5 rounded-2xl border-2 text-sm transition cursor-pointer disabled:cursor-default ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <div className="min-h-[84px] flex items-start">
        {picked && (
          <div
            className={`w-full p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              picked === correctOpt
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500'
            }`}
          >
            <p
              className={`text-xs flex-1 ${
                picked === correctOpt
                  ? 'text-[#1A4B36] dark:text-[#9BE2BC]'
                  : 'text-rose-800 dark:text-rose-200'
              }`}
            >
              {pickL(lang, cur.clueEn, cur.clueRu, cur.clueZh || cur.clueEn)}
            </p>
            <button type="button" onClick={nextRound} className="btn-primary text-xs py-2 px-4">
              <span>
                {idx + 1 >= rounds.length
                  ? pickL(lang, 'Finish', 'Завершить', '完成')
                  : pickL(lang, 'Next', 'Дальше', '下一题')}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

