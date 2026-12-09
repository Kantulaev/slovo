import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {BibleVerseItem, CustomFlashcard, MiniGameId} from '../../types';
import {BIBLICAL_ROOT_FAMILIES, CORE_WORD_PAIRS, SEED_VERSES} from '../../data/seedVerses';
import {GAMES_CATALOG} from '../../data/gamesCatalog';
import {
  addRussianStress,
  countVowels,
  getStressedVowelIndex,
  hasVerifiedRussianStress,
  normalizeRussianForCompare,
  stressWordInSentence,
  stripStress,
} from '../../utils/russianLinguistics';
import {applyOfflineRussianStress} from '../../utils/flashcardEnricher';
import {
  buildFlashcardWordItems,
  extractDecoyWordsFromCards,
  extractSpellableWord,
  flashcardsToVerseStubs,
  FlashcardVerseStub,
} from '../../utils/flashcardGameAdapter';
import {parseBollsVerseHtml} from '../../utils/htmlParser';
import {
  computeComboBonus,
  GameDifficulty,
  getDifficultyParams,
  STRESS_CONTEXT_CHALLENGES,
} from '../../utils/gameLogic';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';
import {HOMOGRAPH_CHALLENGES} from '../../data/advancedGamesData';
import {
  AspectDuelGame,
  AudioClozeGame,
  Blitz60Game,
  CaseArchitectGame,
  ChronicleTimelineGame,
  ParableRiddleGame,
  StrongsMatchGame,
  Survival3Game,
} from './AdvancedMiniGames';
import {
  EmojiClueGame,
  FallingWordsGame,
  MazeEscapeGame,
  MiniCrosswordGame,
  WordAlchemyGame,
  WordBattleshipGame,
  WordTowerGame,
} from './FlashcardPart2Games';

export interface MiniGameOutcome {
  score: number;
  correctCount: number;
  totalQuestions: number;
}

interface Props {
  gameId: MiniGameId;
  verses: BibleVerseItem[];
  customCards?: CustomFlashcard[];
  compactInLesson?: boolean;
  difficulty?: GameDifficulty;
  onComplete: (outcome: MiniGameOutcome) => void;
}

interface InternalGameProps {
  verses: BibleVerseItem[];
  customCards: CustomFlashcard[];
  compactInLesson: boolean;
  difficulty: GameDifficulty;
  speak: (txt: string, slow?: boolean) => void;
  recordWordOutcome: (cardId: string | undefined, correct: boolean) => void;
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

const DECOY_RU_WORDS = [
  'камень',
  'пустыня',
  'море',
  'гора',
  'облако',
  'зерно',
  'сосуд',
  'ветер',
  'дорога',
  'шатёр',
  'огонь',
  'колодец',
  'дерево',
  'колос',
  'берег',
];

function ensureVersePool(verses: BibleVerseItem[], needed: number): BibleVerseItem[] {
  const pool = [...verses];
  if (pool.length < needed) {
    const existingKeys = new Set(pool.map((v) => `${v.book}:${v.chapter}:${v.verse}`));
    for (const s of shuffle(SEED_VERSES)) {
      const k = `${s.book}:${s.chapter}:${s.verse}`;
      if (existingKeys.has(k)) continue;
      const parsed = parseBollsVerseHtml(s.ru);
      pool.push({
        book: s.book,
        chapter: s.chapter,
        verse: s.verse,
        ruText: parsed.plainText,
        ruTokens: parsed.tokens,
        parallelText: s.en,
        parallelDir: 'ltr',
      });
      existingKeys.add(k);
      if (pool.length >= needed) break;
    }
  }
  return pool;
}

const GameHudBar: React.FC<{
  gameId: MiniGameId;
  roundIdx: number;
  totalRounds: number;
  score: number;
  streak: number;
  compactInLesson: boolean;
}> = ({gameId, roundIdx, totalRounds, score, streak, compactInLesson}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const meta = GAMES_CATALOG.find((g) => g.id === gameId)!;
  const pct = Math.min(100, Math.round(((roundIdx + 1) / Math.max(1, totalRounds)) * 100));

  return (
    <div className="space-y-2 pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-[#556157] dark:text-[#A4B2A8] font-medium min-w-0">
          <Brain className="w-3.5 h-3.5 shrink-0" style={{color: meta.accent}} />
          <span className="font-semibold text-[#222B24] dark:text-[#F4EFE6] truncate">
            {pickL(lang, meta.titleEn, meta.titleRu, meta.titleZh)}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline truncate">
            {pickL(lang, meta.brainRegionEn, meta.skillRu, meta.brainRegionZh)}
          </span>
        </div>
        <div className="flex items-center gap-3 tabular-nums font-semibold shrink-0">
          {!compactInLesson && totalRounds > 1 && (
            <span className="text-[#6B766C] dark:text-[#98A69C]">
              {pickL(
                lang,
                `Round ${Math.min(roundIdx + 1, totalRounds)} / ${totalRounds}`,
                `Раунд ${Math.min(roundIdx + 1, totalRounds)} / ${totalRounds}`,
                `第 ${Math.min(roundIdx + 1, totalRounds)} / ${totalRounds} 轮`
              )}
            </span>
          )}
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 text-[#C7791C] dark:text-[#E7AD56]">
              <Flame className="w-3.5 h-3.5" />
              {streak}×
            </span>
          )}
          {!compactInLesson && (
            <span className="text-[#2D6A4F] dark:text-[#66BA93]">
              {score} {pickL(lang, 'pts', 'очк.', '分')}
            </span>
          )}
        </div>
      </div>
      {!compactInLesson && totalRounds > 1 && (
        <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{width: `${pct}%`, backgroundColor: meta.accent}}
          />
        </div>
      )}
    </div>
  );
};

// ==================== 1. VERSE MOSAIC (Syntax & Sequencing) ====================
const VerseMosaicGame: React.FC<InternalGameProps> = ({
  verses,
  customCards,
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
  const totalRounds = compactInLesson ? 1 : diff.roundsPerSession;
  const roundVerses = useMemo(() => {
    if (customCards.length > 0) {
      return flashcardsToVerseStubs(customCards, totalRounds, settings.uiLang);
    }
    return ensureVersePool(verses, totalRounds).slice(0, totalRounds);
  }, [customCards, verses, totalRounds, settings.uiLang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);

  const currentVerse = roundVerses[roundIdx] ?? roundVerses[0];
  const maxWords = compactInLesson ? 8 : difficulty === 'scholar' ? 11 : difficulty === 'standard' ? 9 : 7;
  const {words, isLetterTileMode} = useMemo(() => {
    const rawWords = currentVerse.ruText.split(/\s+/).filter(Boolean).slice(0, maxWords);
    if (rawWords.length >= 3) {
      return {words: rawWords, isLetterTileMode: false};
    }
    const cleanWord = extractSpellableWord(currentVerse.ruText) || stripStress(rawWords[0] ?? 'слово');
    const chars = cleanWord.split('');
    if (chars.length <= 10) {
      return {words: chars, isLetterTileMode: true};
    }
    // Chunk long phrases into 2-char syllable tiles
    const chunks: string[] = [];
    for (let i = 0; i < chars.length; i += 2) {
      chunks.push(chars.slice(i, i + 2).join(''));
    }
    return {words: chunks, isLetterTileMode: true};
  }, [currentVerse.ruText, maxWords]);

  const [pool, setPool] = useState<Array<{id: string; word: string}>>([]);
  const [picked, setPicked] = useState<Array<{id: string; word: string}>>([]);
  const [status, setStatus] = useState<'idle' | 'ok' | 'gentle'>('idle');

  useEffect(() => {
    setPool(shuffle(words.map((w, i) => ({id: `${roundIdx}-${i}-${w}`, word: w}))));
    setPicked([]);
    setStatus('idle');
  }, [words, roundIdx]);

  const handlePick = (item: {id: string; word: string}) => {
    if (status !== 'idle') return;
    playTapSound();
    setPool((p) => p.filter((x) => x.id !== item.id));
    setPicked((p) => [...p, item]);
  };

  const handleUnpick = (item: {id: string; word: string}) => {
    if (status !== 'idle') return;
    playTapSound();
    setPicked((p) => p.filter((x) => x.id !== item.id));
    setPool((p) => [...p, item]);
  };

  const handleHintNext = () => {
    if (status !== 'idle') return;
    const nextIdx = picked.length;
    if (nextIdx >= words.length) return;
    const targetWord = words[nextIdx];
    const matchInPool = pool.find((x) => x.word === targetWord);
    if (!matchInPool) return;
    playTapSound();
    setHintsUsed((h) => h + 1);
    setPool((p) => p.filter((x) => x.id !== matchInPool.id));
    setPicked((p) => [...p, matchInPool]);
  };

  const handleCheck = () => {
    const joiner = isLetterTileMode ? '' : ' ';
    const built = picked.map((p) => p.word).join(joiner);
    const expected = words.join(joiner);
    const ok = normalizeRussianForCompare(built) === normalizeRussianForCompare(expected);
    recordWordOutcome((currentVerse as FlashcardVerseStub).cardId, ok);
    if (ok) {
      playCorrectSound();
      const nextStreak = streak + 1;
      const bonus = computeComboBonus(nextStreak, Math.max(25, 40 - hintsUsed * 5));
      setStreak(nextStreak);
      setScore((s) => s + bonus.points);
      setCorrectRounds((c) => c + 1);
      setStatus('ok');
      speak(expected);
    } else {
      playGentleWrongSound();
      setStreak(0);
      setStatus('gentle');
      recordGentleMistake('Reconstruct the Russian verse', expected, currentVerse.parallelText);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
      setRoundIdx((r) => r + 1);
      setHintsUsed(0);
    } else {
      const finalScore = score > 0 ? Math.round(score * diff.xpMultiplier) : 0;
      onComplete({score: finalScore, correctCount: correctRounds, totalQuestions: totalRounds});
    }
  };

  return (
    <div className="space-y-5">
      <GameHudBar
        gameId="verse-mosaic"
        roundIdx={roundIdx}
        totalRounds={totalRounds}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
          {pickL(
            lang,
            'Assemble the Russian phrase in natural order',
            'Соберите русский текст в верном порядке',
            '按自然顺序拼出俄语词句'
          )}
        </div>
        <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
          {currentVerse.parallelText}
        </p>
      </div>

      <div className="min-h-20 p-4 rounded-2xl border-2 border-dashed border-[#DFD4BC] dark:border-[#324038] bg-[#F7F1E4]/70 dark:bg-[#151C18] flex flex-wrap gap-2 items-center">
        {picked.length === 0 ? (
          <span className="text-xs text-[#6B766C] dark:text-[#98A69C]">
            {pickL(
              lang,
              `Tap tiles below in order (${words.length})...`,
              `Нажимайте на фрагменты ниже по порядку (${words.length})...`,
              `按顺序点击下方词块 (${words.length})...`
            )}
          </span>
        ) : (
          picked.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleUnpick(item)}
              className="px-3 py-1.5 rounded-xl bg-[#2D6A4F] text-white text-sm font-medium shadow-xs hover:opacity-90 cursor-pointer"
            >
              <span className="text-[10px] opacity-65 mr-1 tabular-nums">{idx + 1}.</span>
              {item.word}
            </button>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {pool.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handlePick(item)}
            className="px-3.5 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm font-medium hover:border-[#2D6A4F] transition cursor-pointer"
          >
            {item.word}
          </button>
        ))}
      </div>

      <div className="min-h-[108px] flex items-start">
        {status === 'idle' ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 w-full">
            <button
              type="button"
              disabled={picked.length < words.length}
              onClick={handleCheck}
              className="btn-primary disabled:opacity-40"
            >
              {pickL(lang, 'Check', 'Проверить', '检查')}
            </button>
            <button
              type="button"
              disabled={pool.length === 0}
              onClick={handleHintNext}
              className="btn-secondary text-xs py-2 px-3 disabled:opacity-40"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#D98A2B]" />
              <span>{pickL(lang, 'Hint Next', 'Подсказать', '提示下一个')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setPool(shuffle(words.map((w, i) => ({id: `${roundIdx}-r-${i}-${w}`, word: w}))));
                setPicked([]);
              }}
              className="btn-ghost text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" /> {pickL(lang, 'Reset', 'Сброс', '重置')}
            </button>
            <button
              type="button"
              onClick={() => speak(words.join(' '), true)}
              className="btn-ghost text-xs ml-auto"
            >
              <Volume2 className="w-3.5 h-3.5" /> {pickL(lang, 'Hear Slow', 'Медленно', '慢速朗读')}
            </button>
          </div>
        ) : (
          <div
            className={`w-full p-4 rounded-2xl border space-y-2.5 ${
              status === 'ok'
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="font-semibold text-sm flex items-center gap-2">
              {status === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {status === 'ok'
                ? pickL(lang, 'Spot-on Russian order!', 'Отлично! Порядок верный!', '语序非常准确！')
                : pickL(lang, 'Not quite — compare the exact order:', 'Неверно — сравните точный порядок:', '有误 — 请对照正确顺序：')}
            </div>
            <div className="font-serif text-base">{addRussianStress(words.join(' '))}</div>
            <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4">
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

// ==================== 2. AUDIO ECHO (Auditory Working Memory) ====================
const AudioEchoGame: React.FC<InternalGameProps> = ({
  verses,
  customCards,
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
  const totalRounds = compactInLesson ? 1 : diff.roundsPerSession;
  const pool = useMemo(() => {
    if (customCards.length > 0) {
      return flashcardsToVerseStubs(customCards, Math.max(totalRounds + 4, 12), settings.uiLang);
    }
    return ensureVersePool(verses, totalRounds + 3);
  }, [customCards, verses, totalRounds, settings.uiLang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [speakingWave, setSpeakingWave] = useState(false);
  const waveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) window.clearTimeout(waveTimerRef.current);
    };
  }, []);

  const targetVerse = pool[roundIdx % pool.length];
  const options = useMemo(() => {
    const seenTexts = new Set([targetVerse.ruText]);
    const distractors: Array<{text: string; en: string}> = [];
    for (const v of shuffle(pool)) {
      if (!seenTexts.has(v.ruText)) {
        seenTexts.add(v.ruText);
        distractors.push({text: v.ruText, en: v.parallelText});
        if (distractors.length >= 3) break;
      }
    }
    for (const p of shuffle(CORE_WORD_PAIRS)) {
      if (distractors.length >= 3) break;
      const candidate = addRussianStress(p.ru);
      if (!seenTexts.has(candidate)) {
        seenTexts.add(candidate);
        distractors.push({text: candidate, en: p.en});
      }
    }
    return shuffle([
      {id: 'target', text: targetVerse.ruText, en: targetVerse.parallelText, correct: true},
      ...distractors.map((d, i) => ({id: `d-${i}`, text: d.text, en: d.en, correct: false})),
    ]);
  }, [pool, targetVerse]);

  const playTarget = useCallback(
    (slow = false) => {
      setSpeakingWave(true);
      speak(targetVerse.ruText, slow);
      if (waveTimerRef.current !== null) window.clearTimeout(waveTimerRef.current);
      waveTimerRef.current = window.setTimeout(() => setSpeakingWave(false), slow ? 2200 : 1500);
    },
    [speak, targetVerse.ruText]
  );

  useEffect(() => {
    setSelected(null);
    const t = window.setTimeout(() => playTarget(difficulty === 'gentle'), 220);
    return () => window.clearTimeout(t);
  }, [roundIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (opt: {id: string; text: string; correct: boolean}) => {
    if (selected) return;
    setSelected(opt.id);
    recordWordOutcome((targetVerse as FlashcardVerseStub).cardId, opt.correct);
    if (opt.correct) {
      playCorrectSound();
      const nextStreak = streak + 1;
      const bonus = computeComboBonus(nextStreak, 30);
      setStreak(nextStreak);
      setScore((s) => s + bonus.points);
      setCorrectCount((c) => c + 1);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake('Identify the spoken Russian verse', targetVerse.ruText, targetVerse.parallelText);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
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
      <GameHudBar
        gameId="audio-echo"
        roundIdx={roundIdx}
        totalRounds={totalRounds}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-end gap-1 h-7 px-0.5 shrink-0" aria-hidden="true">
            {[0.4, 0.85, 1, 0.65, 0.9].map((h, i) => (
              <motion.span
                key={i}
                animate={speakingWave ? {scaleY: [0.35, h, 0.45, h]} : {scaleY: 0.35}}
                transition={{duration: 0.65, repeat: speakingWave ? Infinity : 0, delay: i * 0.08}}
                className="w-1.5 h-7 rounded-full bg-[#256787] dark:bg-[#6CB4D9] origin-bottom"
              />
            ))}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-xs sm:text-sm truncate">
              {pickL(lang, 'Listen carefully', 'Внимательно слушайте', '仔细听发音')}
            </div>
            <div className="text-[11px] sm:text-xs text-[#6B766C] dark:text-[#98A69C] line-clamp-2">
              {pickL(lang, 'Hint:', 'Подсказка:', '提示：')} {targetVerse.parallelText.slice(0, 72)}
              {targetVerse.parallelText.length > 72 ? '…' : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => playTarget(false)}
            aria-label={pickL(lang, 'Listen 1×', 'Слушать 1×', '朗读 1×')}
            className="btn-primary text-xs py-1.5 px-2.5 sm:py-2 sm:px-3.5"
          >
            <Volume2 className="w-4 h-4" />
            <span className="hidden sm:inline">{pickL(lang, 'Listen 1×', 'Слушать 1×', '朗读 1×')}</span>
          </button>
          <button
            type="button"
            onClick={() => playTarget(true)}
            aria-label={pickL(lang, 'Slow 0.7×', 'Медленно 0.7×', '慢速 0.7×')}
            className="btn-secondary text-xs py-1.5 px-2 sm:py-2 sm:px-3"
          >
            <span>0.7×</span>
            <span className="hidden sm:inline ml-1">{pickL(lang, 'Slow', 'Медл.', '慢速')}</span>
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {options.map((opt) => {
          const isPicked = selected === opt.id;
          const tone = !selected
            ? 'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] hover:border-[#256787]'
            : opt.correct
            ? 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1A4B36] dark:text-[#9BE2BC]'
            : isPicked
            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
            : 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-55';
          return (
            <button
              key={opt.id}
              type="button"
              disabled={Boolean(selected)}
              onClick={() => choose(opt)}
              className={`w-full text-left p-4 rounded-2xl border font-serif text-base leading-relaxed transition cursor-pointer disabled:cursor-default ${tone}`}
            >
              {addRussianStress(opt.text)}
            </button>
          );
        })}
      </div>

      <div className="min-h-[44px] flex items-center">
        {selected && (
          <button type="button" onClick={handleNext} className="btn-primary text-xs py-2.5 px-4">
            {roundIdx + 1 < totalRounds
              ? pickL(lang, 'Next', 'Дальше', '下一题')
              : pickL(lang, 'Finish', 'Завершить', '完成')}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// ==================== 3. MEANING FLASH (Speed & Cognitive Inhibition) ====================
const MeaningFlashGame: React.FC<InternalGameProps> = ({
  customCards,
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
  const totalCards = compactInLesson ? 4 : diff.roundsPerSession;
  const maxSec = diff.flashSecondsPerCard;

  const cards = useMemo(() => {
    if (customCards.length > 0) {
      const picked = buildFlashcardWordItems(customCards, totalCards, settings.uiLang);
      return picked.map((item, idx) => {
        const isTrue = idx % 2 === 0;
        const others = shuffle(picked.filter((p) => p.meaning !== item.meaning));
        const wrongMeaning =
          others[0]?.meaning ?? shuffle(CORE_WORD_PAIRS)[0].en;
        return {
          cardId: item.cardId,
          ru: item.ruDisplay,
          shownEn: isTrue ? item.meaning : wrongMeaning,
          actualEn: item.meaning,
          isTrue,
        };
      });
    }
    const picked = shuffle(CORE_WORD_PAIRS).slice(0, totalCards);
    return picked.map((pair, idx) => {
      const isTrue = idx % 2 === 0;
      const wrongEn = shuffle(CORE_WORD_PAIRS.filter((p) => p.ru !== pair.ru))[0].en;
      return {
        cardId: undefined as string | undefined,
        ru: pair.ru,
        shownEn: isTrue ? pair.en : wrongEn,
        actualEn: pair.en,
        isTrue,
      };
    });
  }, [customCards, totalCards, settings.uiLang]);

  const [idx, setIdx] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(maxSec);
  const [flash, setFlash] = useState<'none' | 'ok' | 'wrong'>('none');
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const card = cards[idx];

  const finishOrAdvance = useCallback(
    (nextCorrect: number, nextScore: number) => {
      if (idx + 1 >= cards.length) {
        onComplete({
          score: nextScore > 0 ? Math.round(nextScore * diff.xpMultiplier) : 0,
          correctCount: nextCorrect,
          totalQuestions: cards.length,
        });
      } else {
        setIdx((i) => i + 1);
        setTimeLeft(maxSec);
        setFlash('none');
      }
    },
    [idx, cards.length, diff.xpMultiplier, maxSec, onComplete]
  );

  const answer = useCallback(
    (userSaysTrue: boolean) => {
      if (flash !== 'none' || !card) return;
      const isRight = userSaysTrue === card.isTrue;
      recordWordOutcome(card.cardId, isRight);
      const nextStreak = isRight ? streak + 1 : 0;
      const speedBonus = isRight ? Math.round((timeLeft / maxSec) * 15) : 0;
      const bonus = isRight ? computeComboBonus(nextStreak, 20 + speedBonus).points : 0;
      const nextCorrect = correct + (isRight ? 1 : 0);
      const nextScore = score + bonus;

      setStreak(nextStreak);
      setCorrect(nextCorrect);
      setScore(nextScore);
      setFlash(isRight ? 'ok' : 'wrong');

      if (isRight) {
        playCorrectSound();
      } else {
        playGentleWrongSound();
        recordGentleMistake(`Meaning of «${card.ru}»`, card.actualEn, `${card.ru} = ${card.actualEn}`);
      }

      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => finishOrAdvance(nextCorrect, nextScore), isRight ? 380 : 620);
    },
    [card, correct, finishOrAdvance, flash, maxSec, recordGentleMistake, recordWordOutcome, score, streak, timeLeft]
  );

  // Live countdown timer tick (pure state update only)
  useEffect(() => {
    if (compactInLesson || flash !== 'none' || timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => (prev <= 0.1 ? 0 : +(prev - 0.1).toFixed(1)));
    }, 100);
    return () => window.clearInterval(timer);
  }, [compactInLesson, flash, idx, timeLeft <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle timeout cleanly outside setTimeLeft updater so AppProvider never updates during render
  useEffect(() => {
    if (compactInLesson || flash !== 'none' || timeLeft > 0) return;
    playGentleWrongSound();
    if (card?.cardId) recordWordOutcome(card.cardId, false);
    setStreak(0);
    setFlash('wrong');
    const t = window.setTimeout(() => finishOrAdvance(correct, score), 360);
    return () => window.clearTimeout(t);
  }, [compactInLesson, flash, timeLeft, card, correct, score, finishOrAdvance, recordWordOutcome]);

  // Keyboard shortcuts: Left / F = Different, Right / T = Match
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 't') {
        e.preventDefault();
        answer(true);
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'f') {
        e.preventDefault();
        answer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer]);

  const timerPct = Math.round((timeLeft / maxSec) * 100);

  return (
    <div className="space-y-5 text-center">
      <GameHudBar
        gameId="meaning-flash"
        roundIdx={idx}
        totalRounds={cards.length}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      {!compactInLesson && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-[#6B766C] dark:text-[#98A69C] tabular-nums">
            <span>{pickL(lang, 'Reaction Timer', 'Таймер реакции', '反应计时')}</span>
            <span className={timerPct < 30 ? 'text-[#C64B38] font-bold' : ''}>
              {timeLeft.toFixed(1)}{pickL(lang, 's', 'с', '秒')}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                timerPct < 30 ? 'bg-[#C64B38]' : 'bg-[#D98A2B]'
              }`}
              style={{width: `${timerPct}%`}}
            />
          </div>
        </div>
      )}

      <motion.div
        key={idx}
        initial={{opacity: 0, scale: 0.96}}
        animate={{opacity: 1, scale: 1}}
        className={`p-7 rounded-2xl border space-y-3 transition-colors ${
          flash === 'ok'
            ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
            : flash === 'wrong'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500'
            : 'bg-[#F7F1E4] dark:bg-[#151C18] border-[#E7DEC9] dark:border-[#2C3A32]'
        }`}
      >
        <div className="flex items-center justify-center gap-2">
          <span className="font-serif text-3xl sm:text-4xl font-bold">{addRussianStress(card.ru)}</span>
          <button
            type="button"
            onClick={() => speak(card.ru)}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label={pickL(lang, 'Pronounce word', 'Озвучить слово', '朗读单词')}
          >
            <Volume2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
          </button>
        </div>
        <div className="text-xs uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
          {pickL(lang, 'means', 'означает', '意思是')}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">{card.shownEn}</div>
        <div className="min-h-[20px] flex items-center justify-center">
          {flash === 'wrong' && (
            <div className="text-xs text-rose-700 dark:text-rose-300 font-semibold">
              {pickL(lang, 'True meaning:', 'Верное значение:', '正确意思：')} {card.actualEn}
            </div>
          )}
        </div>
      </motion.div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={flash !== 'none'}
          onClick={() => answer(false)}
          className="btn-secondary py-3.5 text-sm disabled:opacity-60"
        >
          {pickL(lang, 'Different', 'Неверно', '不匹配')}{' '}
          <kbd className="hidden sm:inline ml-1 text-[10px] opacity-60 font-mono">← / F</kbd>
        </button>
        <button
          type="button"
          disabled={flash !== 'none'}
          onClick={() => answer(true)}
          className="btn-primary py-3.5 text-sm disabled:opacity-60"
        >
          {pickL(lang, 'Match', 'Верно', '匹配')}{' '}
          <kbd className="hidden sm:inline ml-1 text-[10px] opacity-75 font-mono">→ / T</kbd>
        </button>
      </div>
    </div>
  );
};

// ==================== 4. MEMORY PAIRS (Visuospatial Working Memory) ====================
const MemoryPairsGame: React.FC<InternalGameProps> = ({
  customCards,
  compactInLesson,
  difficulty,
  speak,
  recordWordOutcome,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const desiredCount = compactInLesson ? 4 : diff.memoryPairCount;
  const pairs = useMemo(() => {
    if (customCards.length >= 2) {
      const items = buildFlashcardWordItems(customCards, desiredCount * 2, settings.uiLang);
      const unique: Array<{cardId?: string; ru: string; ruDisplay: string; en: string}> = [];
      const seenIds = new Set<string>();
      for (const it of items) {
        if (seenIds.has(it.cardId)) continue;
        seenIds.add(it.cardId);
        unique.push({cardId: it.cardId, ru: it.ru, ruDisplay: it.ruDisplay, en: it.meaning});
        if (unique.length >= desiredCount) break;
      }
      if (unique.length >= 2) return unique;
    }
    return shuffle(CORE_WORD_PAIRS)
      .slice(0, desiredCount)
      .map((p) => ({cardId: undefined as string | undefined, ru: p.ru, ruDisplay: addRussianStress(p.ru), en: p.en}));
  }, [customCards, desiredCount, settings.uiLang]);

  const [cards] = useState(() =>
    shuffle(
      pairs.flatMap((p, i) => [
        {id: `ru-${i}`, pairId: i, cardId: p.cardId, text: p.ruDisplay, rawRu: p.ru, side: 'ru' as const},
        {id: `en-${i}`, pairId: i, cardId: p.cardId, text: p.en, rawRu: p.ru, side: 'en' as const},
      ])
    )
  );
  const [flipped, setFlipped] = useState<string[]>([]);
  const [mismatchIds, setMismatchIds] = useState<string[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [seenCardIds, setSeenCardIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const pairTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pairTimerRef.current !== null) window.clearTimeout(pairTimerRef.current);
    };
  }, []);

  const tap = (card: (typeof cards)[number]) => {
    if (flipped.length === 2 || flipped.includes(card.id) || matched.includes(card.pairId)) return;
    playTapSound();
    if (card.side === 'ru') speak(card.rawRu);

    const next = [...flipped, card.id];
    setFlipped(next);
    if (next.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = next.map((id) => cards.find((c) => c.id === id)!);
      if (a.pairId === b.pairId) {
        playCorrectSound();
        recordWordOutcome(a.cardId, true);
        const nextStreak = streak + 1;
        const pts = computeComboBonus(nextStreak, 25).points;
        const nextMatched = [...matched, a.pairId];
        setStreak(nextStreak);
        setScore((s) => s + pts);
        setMatched(nextMatched);
        setMismatchIds([]);
        setFlipped([]);
        if (nextMatched.length === pairs.length) {
          const efficiencyBonus = Math.max(0, (pairs.length * 2 - nextMoves) * 10);
          const finalScore = Math.round((score + pts + efficiencyBonus) * diff.xpMultiplier);
          if (pairTimerRef.current !== null) window.clearTimeout(pairTimerRef.current);
          pairTimerRef.current = window.setTimeout(
            () =>
              onComplete({
                score: finalScore,
                correctCount: pairs.length,
                totalQuestions: Math.max(pairs.length, nextMoves),
              }),
            500
          );
        }
      } else {
        playGentleWrongSound();
        setMismatchIds(next);
        if (a.cardId && seenCardIds.includes(a.cardId)) {
          recordWordOutcome(a.cardId, false);
        }
        setSeenCardIds((prev) => Array.from(new Set([...prev, a.id, b.id, ...(a.cardId ? [a.cardId] : [])])));
        setStreak(0);
        if (pairTimerRef.current !== null) window.clearTimeout(pairTimerRef.current);
        pairTimerRef.current = window.setTimeout(() => {
          setMismatchIds([]);
          setFlipped([]);
        }, 680);
      }
    }
  };

  return (
    <div className="space-y-4">
      <GameHudBar
        gameId="memory-pairs"
        roundIdx={0}
        totalRounds={1}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="flex flex-wrap justify-between gap-2 text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
        <span>
          {pickL(
            lang,
            'Match Russian words to meanings · Russian cards speak aloud!',
            'Соедините русские слова с переводом · карточки озвучиваются!',
            '将俄语单词与释义配对 · 俄语卡片会自动朗读！'
          )}
        </span>
        <span className="font-semibold">
          {pickL(
            lang,
            `Pairs ${matched.length}/${pairs.length} · Moves ${moves}`,
            `Пары ${matched.length}/${pairs.length} · Ходы ${moves}`,
            `配对 ${matched.length}/${pairs.length} · 步数 ${moves}`
          )}
        </span>
      </div>

      <div className={`grid gap-2.5 ${pairs.length >= 8 ? 'grid-cols-4' : pairs.length === 6 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {cards.map((c) => {
          const isUp = flipped.includes(c.id) || matched.includes(c.pairId);
          const isDone = matched.includes(c.pairId);
          const isMismatch = mismatchIds.includes(c.id);
          return (
            <motion.button
              key={c.id}
              type="button"
              whileTap={{scale: 0.96}}
              onClick={() => tap(c)}
              className={`min-h-[68px] p-2.5 rounded-2xl border text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center justify-center text-center leading-snug ${
                isDone
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                  : isMismatch
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200'
                  : isUp
                  ? 'bg-[#FFFDF8] dark:bg-[#1E2822] border-[#D98A2B] shadow-sm'
                  : 'bg-[#F3ECD9] dark:bg-[#202A24] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#5E4F87]'
              }`}
            >
              {isUp ? (
                <span className={c.side === 'ru' ? 'font-serif text-sm sm:text-base' : ''}>{c.text}</span>
              ) : (
                <span className="text-base text-[#8B7D6B] dark:text-[#6D7D72]">✦</span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

// ==================== 5. SCROLL CLOZE (Contextual Grammar & Cases) ====================
const ScrollClozeGame: React.FC<InternalGameProps> = ({
  verses,
  customCards,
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
  const totalRounds = compactInLesson ? 1 : diff.roundsPerSession;
  const roundVerses = useMemo(() => {
    if (customCards.length > 0) {
      return flashcardsToVerseStubs(customCards, totalRounds, settings.uiLang);
    }
    return ensureVersePool(verses, totalRounds).slice(0, totalRounds);
  }, [customCards, verses, totalRounds, settings.uiLang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  const activeVerse = roundVerses[roundIdx] ?? roundVerses[0];

  const puzzle = useMemo(() => {
    const words = activeVerse.ruText.split(/\s+/).filter(Boolean);
    const candidates = words
      .map((w, i) => ({w, clean: w.replace(/[^а-яА-ЯёЁ]/g, ''), i}))
      .filter((x) => x.clean.length >= (customCards.length > 0 ? 2 : 4));
    const fallbackWord = extractSpellableWord(activeVerse.ruText) || stripStress(words[0] ?? 'Слово');
    const target = candidates[Math.floor(candidates.length / 2)] ?? {
      w: words[0] ?? fallbackWord,
      clean: fallbackWord,
      i: 0,
    };
    const cardDecoys =
      customCards.length > 0
        ? extractDecoyWordsFromCards(customCards, target.clean.toLowerCase(), 3)
        : [];
    const fallbackDecoys = shuffle(
      DECOY_RU_WORDS.filter(
        (d) =>
          d.toLowerCase() !== target.clean.toLowerCase() &&
          !cardDecoys.some((cd) => cd.toLowerCase() === d.toLowerCase())
      )
    );
    const seenOpt = new Set([target.clean.toLowerCase()]);
    const uniqueDecoys: string[] = [];
    for (const d of [...cardDecoys, ...fallbackDecoys]) {
      const k = d.trim().toLowerCase();
      if (k && !seenOpt.has(k)) {
        seenOpt.add(k);
        uniqueDecoys.push(d);
        if (uniqueDecoys.length >= 3) break;
      }
    }
    const options = shuffle([target.clean, ...uniqueDecoys]);
    return {words, target, options};
  }, [activeVerse.ruText, customCards]);

  useEffect(() => {
    setPicked(null);
    setShowHint(false);
  }, [roundIdx]);

  const choose = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt.toLowerCase() === puzzle.target.clean.toLowerCase();
    recordWordOutcome((activeVerse as FlashcardVerseStub).cardId, ok);
    if (ok) {
      playCorrectSound();
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, showHint ? 22 : 32).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
      speak(activeVerse.ruText);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake('Restore the missing word on the scroll', puzzle.target.clean, activeVerse.parallelText);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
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
      <GameHudBar
        gameId="scroll-cloze"
        roundIdx={roundIdx}
        totalRounds={totalRounds}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="p-5 rounded-2xl bg-[#FBF4E4] dark:bg-[#1E1C16] border border-[#E6D6B5] dark:border-[#3D3524] space-y-3">
        <div className="font-serif text-xl leading-relaxed">
          {puzzle.words.map((w, i) =>
            i === puzzle.target.i ? (
              <span
                key={i}
                className={`inline-block mx-1 px-3 py-0.5 rounded-xl border-b-2 font-bold ${
                  !picked
                    ? 'bg-[#EFE3C8] dark:bg-[#2F2A1F] border-[#C7791C] text-[#9A5E14] dark:text-[#E7AD56]'
                    : picked.toLowerCase() === puzzle.target.clean.toLowerCase()
                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#2D6A4F] dark:text-[#66BA93]'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-300'
                }`}
              >
                {picked ? addRussianStress(puzzle.target.clean) : '________'}
              </span>
            ) : (
              <span key={i}>{addRussianStress(w)} </span>
            )
          )}
        </div>
        <div className="text-xs text-[#6B766C] dark:text-[#A39E8F]">{activeVerse.parallelText}</div>
        {showHint && !picked && (
          <div className="text-xs text-[#8E4B3E] dark:text-[#F0A98A] font-medium">
            {pickL(
              lang,
              `Clue: Starts with «${puzzle.target.clean[0].toUpperCase()}» · ${puzzle.target.clean.length} letters`,
              `Подсказка: начинается на «${puzzle.target.clean[0].toUpperCase()}» · ${puzzle.target.clean.length} букв`,
              `提示：以 «${puzzle.target.clean[0].toUpperCase()}» 开头 · 共 ${puzzle.target.clean.length} 个字母`
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {puzzle.options.map((opt, idx) => {
          const isPicked = picked === opt;
          const isTarget = opt.toLowerCase() === puzzle.target.clean.toLowerCase();
          const cls = !picked
            ? 'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] hover:border-[#2D6A4F]'
            : isTarget
            ? 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1A4B36] dark:text-[#9BE2BC]'
            : isPicked
            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
            : 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-55';
          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => choose(opt)}
              className={`p-3.5 rounded-2xl border font-serif text-lg font-semibold transition cursor-pointer disabled:cursor-default ${cls}`}
            >
              {addRussianStress(opt)}
            </button>
          );
        })}
      </div>

      <div className="min-h-[52px] flex items-center">
        {picked ? (
          <button type="button" onClick={handleNext} className="btn-primary text-xs py-2.5 px-4">
            {roundIdx + 1 < totalRounds
              ? pickL(lang, 'Next', 'Дальше', '下一题')
              : pickL(lang, 'Finish', 'Завершить', '完成')}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : !showHint ? (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setShowHint(true);
            }}
            className="btn-ghost text-xs py-1 px-2"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#D98A2B]" />{' '}
            {pickL(lang, 'Show Letter Clue', 'Показать подсказку', '显示字母提示')}
          </button>
        ) : null}
      </div>
    </div>
  );
};

// ==================== 6. ROOT TREE (Etymological Patterning & Folder Match) ====================
const RootTreeGame: React.FC<InternalGameProps> = ({
  customCards,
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
  const useCards = customCards.length >= 2;
  const totalRounds = compactInLesson
    ? 1
    : useCards
      ? diff.roundsPerSession
      : Math.min(BIBLICAL_ROOT_FAMILIES.length, diff.roundsPerSession);

  const families = useMemo(() => {
    if (!useCards) {
      return shuffle(BIBLICAL_ROOT_FAMILIES)
        .slice(0, totalRounds)
        .map((f) => ({
          mode: 'root' as const,
          cardId: undefined as string | undefined,
          root: f.root,
          meaningEn: f.meaningEn,
          insightRu: f.insightRu,
          cards: shuffle([
            ...f.related.slice(0, 3).map((word) => ({ru: word, isCorrectPick: false})),
            {ru: f.intruder, isCorrectPick: true},
          ]),
          expectedAnswer: f.intruder,
        }));
    }

    const items = buildFlashcardWordItems(customCards, totalRounds, settings.uiLang);
    return items.map((item) => {
      const seenDecoy = new Set([stripStress(item.ru).toLowerCase()]);
      const decoys: string[] = [];
      for (const w of extractDecoyWordsFromCards(customCards, item.ru.toLowerCase(), 5)) {
        const k = stripStress(w).toLowerCase();
        if (!seenDecoy.has(k)) {
          seenDecoy.add(k);
          decoys.push(addRussianStress(w));
          if (decoys.length >= 3) break;
        }
      }
      for (const d of DECOY_RU_WORDS) {
        if (decoys.length >= 3) break;
        const k = stripStress(d).toLowerCase();
        if (!seenDecoy.has(k)) {
          seenDecoy.add(k);
          decoys.push(d);
        }
      }
      return {
        mode: 'card' as const,
        cardId: item.cardId,
        root: item.meaning,
        meaningEn: item.altMeaning || '',
        insightRu: `${item.ruDisplay} = ${item.meaning}${item.note ? ` (${item.note})` : ''}`,
        cards: shuffle([
          {ru: item.ruDisplay, isCorrectPick: true},
          ...decoys.slice(0, 3).map((w) => ({ru: w, isCorrectPick: false})),
        ]),
        expectedAnswer: item.ruDisplay,
      };
    });
  }, [useCards, customCards, totalRounds, settings.uiLang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const family = families[roundIdx] ?? families[0];
  const cards = family.cards;

  useEffect(() => {
    setPicked(null);
  }, [roundIdx]);

  const choose = (card: (typeof cards)[number]) => {
    if (picked) return;
    setPicked(card.ru);
    recordWordOutcome(family.cardId, card.isCorrectPick);
    if (card.isCorrectPick) {
      playCorrectSound();
      speak(card.ru);
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, 30).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake(
        family.mode === 'card'
          ? `Find word matching ${family.root}`
          : `Spot the intruder outside root ${family.root}`,
        family.expectedAnswer,
        `${family.root} (${family.meaningEn})`
      );
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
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
      <GameHudBar
        gameId="root-tree"
        roundIdx={roundIdx}
        totalRounds={totalRounds}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="p-4 rounded-2xl bg-[#E9F5EE]/70 dark:bg-[#142A20]/60 border border-[#2D6A4F]/30 space-y-1">
        <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
          {family.mode === 'card'
            ? `${family.root}${family.meaningEn ? ` · ${family.meaningEn}` : ''}`
            : `${pickL(lang, 'Slavic Root Family:', 'Семья корней:', '词根家族：')} ${family.root} (${family.meaningEn})`}
        </div>
        <p className="text-xs sm:text-sm text-[#4F5B52] dark:text-[#B1BDB4]">
          {family.mode === 'card'
            ? pickL(
                lang,
                'Tap the Russian flashcard word that matches this meaning:',
                'Найдите русское слово из вашей папки, соответствующее переводу:',
                '请点击与该释义匹配的俄语单词：'
              )
            : pickL(
                lang,
                'Three words grow from this same root — tap the one intruder!',
                'Три слова имеют общий корень — найдите одно лишнее слово!',
                '其中三个词同根 — 请点出唯一不属于该词根的词！'
              )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {cards.map((c, cIdx) => {
          const isPickedWrong = picked === c.ru && !c.isCorrectPick;
          const style = !picked
            ? 'bg-[#FFFDF8] dark:bg-[#171E1A] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2F6F4E]'
            : c.isCorrectPick
            ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
            : isPickedWrong
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200'
            : 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-65';
          return (
            <button
              key={`${cIdx}-${c.ru}`}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => choose(c)}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer disabled:cursor-default space-y-1 ${style}`}
            >
              <div className="font-serif text-xl font-bold">{addRussianStress(c.ru)}</div>
              <div
                className={`min-h-[16px] text-[11px] font-semibold ${
                  isPickedWrong
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-[#2D6A4F] dark:text-[#66BA93]'
                }`}
              >
                {picked && (
                  <>
                    {family.mode === 'card'
                      ? c.isCorrectPick
                        ? pickL(lang, '✓ Match', '✓ Верно', '✓ 匹配')
                        : isPickedWrong
                        ? pickL(lang, '✗ Wrong', '✗ Неверно', '✗ 错误')
                        : pickL(lang, 'Decoy', 'Отвлекающее', '干扰项')
                      : c.isCorrectPick
                        ? pickL(lang, '✓ Intruder (different root)', '✓ Лишнее слово (другой корень)', '✓ 异根词')
                        : isPickedWrong
                        ? `✗ ${pickL(lang, 'Same root', 'Тот же корень', '同根词')} ${family.root}`
                        : `${pickL(lang, 'Root', 'Корень', '词根')} ${family.root}`}
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="min-h-[88px] flex items-start">
        {picked && (
          <div
            className={`w-full p-4 rounded-2xl border space-y-2.5 ${
              cards.some((c) => c.ru === picked && c.isCorrectPick)
                ? 'bg-[#E9F5EE]/75 dark:bg-[#142A20] border-[#2D6A4F]/50'
                : 'bg-rose-50/90 dark:bg-rose-950/35 border-rose-400'
            }`}
          >
            <div className="text-xs text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
              {family.insightRu}
            </div>
            <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4">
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

// ==================== 7. SCRIBE SPELLING (Orthographic Motor Memory) ====================
const ScribeSpellingGame: React.FC<InternalGameProps> = ({
  customCards,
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
  const totalRounds = compactInLesson ? 1 : diff.roundsPerSession;
  const wordPairs = useMemo(() => {
    if (customCards.length > 0) {
      const items = buildFlashcardWordItems(customCards, totalRounds, settings.uiLang);
      const mapped = items
        .map((item) => ({
          cardId: item.cardId as string | undefined,
          ru: extractSpellableWord(item.ru),
          en: item.meaning,
        }))
        .filter((x) => x.ru.length >= 2);
      if (mapped.length > 0) return mapped.slice(0, totalRounds);
    }
    const preferred = shuffle(
      CORE_WORD_PAIRS.filter((p) => {
        const len = p.ru.length;
        if (difficulty === 'gentle') return len >= 3 && len <= 6;
        if (difficulty === 'scholar') return len >= 5 && len <= 10;
        return len >= 4 && len <= 8;
      })
    );
    const seen = new Set(preferred.map((p) => p.ru));
    const extras = shuffle(CORE_WORD_PAIRS.filter((p) => !seen.has(p.ru)));
    return [...preferred, ...extras]
      .slice(0, totalRounds)
      .map((p) => ({cardId: undefined as string | undefined, ru: p.ru, en: p.en}));
  }, [customCards, difficulty, totalRounds, settings.uiLang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<'idle' | 'ok' | 'gentle'>('idle');
  const [hintsUsed, setHintsUsed] = useState(0);

  const target = wordPairs[roundIdx] ?? {cardId: undefined, ru: CORE_WORD_PAIRS[0].ru, en: CORE_WORD_PAIRS[0].en};
  const letters = useMemo(() => {
    const base = target.ru.toLowerCase().split('');
    const extras = shuffle(['а', 'е', 'и', 'о', 'н', 'с', 'т', 'р', 'в', 'л', 'д']).slice(
      0,
      difficulty === 'scholar' ? 5 : 3
    );
    return shuffle([...base, ...extras]);
  }, [target.ru, difficulty]);

  useEffect(() => {
    setTyped('');
    setResult('idle');
    setHintsUsed(0);
  }, [roundIdx]);

  const checkWord = useCallback(() => {
    if (result !== 'idle' || !typed) return;
    const normTyped = stripStress(typed).trim().toLowerCase().replace(/ё/g, 'е');
    const normTarget = stripStress(target.ru).trim().toLowerCase().replace(/ё/g, 'е');
    const ok = normTyped === normTarget;
    recordWordOutcome(target.cardId, ok);
    if (ok) {
      playCorrectSound();
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, Math.max(20, 35 - hintsUsed * 5)).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
      setResult('ok');
      speak(target.ru);
    } else {
      playGentleWrongSound();
      setStreak(0);
      setResult('gentle');
      recordGentleMistake(`Spell «${target.en}» in Russian`, target.ru, target.en);
    }
  }, [hintsUsed, recordGentleMistake, recordWordOutcome, result, speak, streak, target.cardId, target.en, target.ru, typed]);

  // Support physical Cyrillic keyboard typing too!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (result !== 'idle') return;
      if (e.key === 'Backspace') {
        setTyped((t) => t.slice(0, -1));
      } else if (e.key === 'Enter' && typed.length > 0) {
        e.preventDefault();
        checkWord();
      } else if (/^[а-яА-ЯёЁ]$/.test(e.key) && typed.length < target.ru.length + 2) {
        playTapSound();
        setTyped((t) => t + e.key.toLowerCase());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, typed, target.ru.length, checkWord]);

  const revealNextLetter = () => {
    if (result !== 'idle') return;
    const expectedLower = target.ru.toLowerCase();
    let matchPrefix = 0;
    while (matchPrefix < typed.length && typed[matchPrefix] === expectedLower[matchPrefix]) {
      matchPrefix++;
    }
    if (matchPrefix < expectedLower.length) {
      playTapSound();
      setHintsUsed((h) => h + 1);
      setTyped(expectedLower.slice(0, matchPrefix + 1));
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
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
      <GameHudBar
        gameId="scribe-spelling"
        roundIdx={roundIdx}
        totalRounds={totalRounds}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#4C548E] dark:text-[#9CA5E6]">
          {pickL(
            lang,
            `Spell the Russian word (${target.ru.length} letters) · tap tiles or type Cyrillic`,
            `Соберите русское слово (${target.ru.length} букв) · нажимайте плитки или вводите кириллицей`,
            `拼写俄语单词（${target.ru.length} 个字母）· 点击字母块或用键盘输入`
          )}
        </div>
        <div className="text-2xl font-serif font-bold">{target.en}</div>
        <button type="button" onClick={() => speak(target.ru, true)} className="btn-ghost text-xs mx-auto">
          <Volume2 className="w-4 h-4" /> {pickL(lang, 'Hear Pronunciation', 'Прослушать слово', '听发音')}
        </button>
      </div>

      {/* Letter slot display */}
      <div className="flex flex-wrap justify-center gap-1.5 py-2">
        {Array.from({length: Math.max(target.ru.length, typed.length)}, (_, i) => {
          const ch = typed[i] ?? '';
          return (
            <div
              key={i}
              className={`w-10 h-12 rounded-xl border-2 font-serif text-2xl font-bold flex items-center justify-center ${
                result === 'ok'
                  ? 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1A4B36] dark:text-[#9BE2BC]'
                  : result === 'gentle'
                  ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                  : ch
                  ? 'border-[#4C548E] bg-[#FFFDF8] dark:bg-[#1C2133] text-[#222B24] dark:text-[#F4EFE6]'
                  : 'border-dashed border-[#DFD4BC] dark:border-[#324038] bg-[#F7F1E4]/60 dark:bg-[#151C18]'
              }`}
            >
              {ch}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {letters.map((ch, i) => (
          <button
            key={`${ch}-${i}`}
            type="button"
            disabled={result !== 'idle'}
            onClick={() => {
              playTapSound();
              setTyped((t) => t + ch);
            }}
            className="w-11 h-11 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] font-serif text-xl font-bold hover:border-[#4C548E] transition cursor-pointer disabled:opacity-40"
          >
            {ch}
          </button>
        ))}
      </div>

      <div className="min-h-[96px] flex items-center justify-center">
        {result === 'idle' ? (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setTyped((t) => t.slice(0, -1))} className="btn-secondary text-xs">
              {pickL(lang, 'Backspace', 'Стереть', '退格')}
            </button>
            <button type="button" onClick={revealNextLetter} className="btn-secondary text-xs">
              <Lightbulb className="w-3.5 h-3.5 text-[#D98A2B]" /> {pickL(lang, 'Reveal Letter', 'Буква', '提示字母')}
            </button>
            <button type="button" disabled={!typed} onClick={checkWord} className="btn-primary disabled:opacity-40">
              {pickL(lang, 'Check Spelling', 'Проверить', '检查拼写')}
            </button>
          </div>
        ) : (
          <div
            className={`w-full p-4 rounded-2xl border space-y-2.5 ${
              result === 'ok'
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="font-semibold text-sm flex items-center justify-center gap-1.5">
              {result === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {result === 'ok'
                ? pickL(lang, 'Master scribe!', 'Превосходно!', '拼写完全正确！')
                : `${pickL(lang, 'Correct spelling:', 'Верное написание:', '正确拼写：')} ${addRussianStress(target.ru)}`}
            </div>
            <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4">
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

// ==================== 8. STRESS HUNTER (Prosodic Rhythm & Homographs) ====================
const StressHunterGame: React.FC<InternalGameProps> = ({
  verses,
  customCards,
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
  const totalRounds = compactInLesson ? 1 : diff.roundsPerSession;

  const items = useMemo(() => {
    const out: Array<{
      cardId?: string;
      word: string;
      stressed: string;
      meaningEn: string;
      contextRu?: string;
      contrastNote?: string;
      stressIdx: number;
    }> = [];
    const seenWords = new Set<string>();

    if (customCards.length > 0) {
      const cardItems = buildFlashcardWordItems(customCards, totalRounds * 2, settings.uiLang, {
        requireMultiSyllable: true,
      });
      for (const c of cardItems) {
        if (out.length >= totalRounds) break;
        const word = extractSpellableWord(c.ru);
        if (countVowels(word) < 2) continue;
        const stressed = applyOfflineRussianStress(word);
        const sIdx = getStressedVowelIndex(stressed);
        if (sIdx >= 0 && !seenWords.has(`${word.toLowerCase()}-${sIdx}`)) {
          seenWords.add(`${word.toLowerCase()}-${sIdx}`);
          out.push({
            cardId: c.cardId,
            word,
            stressed,
            meaningEn: c.meaning,
            contextRu: c.ru !== word ? c.ruDisplay : undefined,
            stressIdx: sIdx,
          });
        }
      }
    }

    if (compactInLesson && verses[0] && out.length === 0) {
      const verseTokens = verses[0].ruText
        .split(/\s+/)
        .map((t) => t.replace(/[^а-яА-ЯёЁ]/g, ''))
        .filter((w) => countVowels(w) >= 2 && hasVerifiedRussianStress(w));
      if (verseTokens.length > 0) {
        const w = verseTokens[0];
        const stressed = stressWordInSentence(w, verses[0].ruText);
        const sIdx = getStressedVowelIndex(stressed);
        if (sIdx >= 0) {
          seenWords.add(stripStress(w).toLowerCase());
          out.push({
            word: stripStress(w),
            stressed,
            meaningEn: verses[0].parallelText,
            contextRu: verses[0].ruText,
            stressIdx: sIdx,
          });
        }
      }
    }

    const combinedStressChallenges = shuffle([
      ...HOMOGRAPH_CHALLENGES.map((h) => ({
        word: h.baseWord,
        stressed: h.targetStressed,
        meaningEn: h.targetMeaningEn,
        contextRu: h.sentenceRu,
        contrastNote: `${h.targetStressed} (${h.targetMeaningEn}) ↔ ${h.contrastStressed} (${h.contrastMeaningEn})`,
      })),
      ...STRESS_CONTEXT_CHALLENGES,
    ]);

    for (const c of combinedStressChallenges) {
      if (out.length >= totalRounds) break;
      const sIdx = getStressedVowelIndex(c.stressed);
      if (sIdx >= 0 && !seenWords.has(`${c.word.toLowerCase()}-${sIdx}`)) {
        seenWords.add(`${c.word.toLowerCase()}-${sIdx}`);
        out.push({
          word: c.word,
          stressed: c.stressed,
          meaningEn: c.meaningEn,
          contextRu: c.contextRu,
          contrastNote: c.contrastNote,
          stressIdx: sIdx,
        });
      }
    }

    // Pad from verified stressed words inside loaded Scripture verses so 10-round sessions stay fresh
    if (out.length < totalRounds) {
      for (const v of shuffle(ensureVersePool(verses, totalRounds))) {
        if (out.length >= totalRounds) break;
        const candidates = v.ruText
          .split(/\s+/)
          .map((t) => t.replace(/[^а-яА-ЯёЁ]/g, ''))
          .filter((w) => countVowels(w) >= 2 && hasVerifiedRussianStress(w));
        for (const w of candidates) {
          if (out.length >= totalRounds) break;
          const cleanLower = stripStress(w).toLowerCase();
          if (seenWords.has(cleanLower)) continue;
          const stressed = stressWordInSentence(w, v.ruText);
          const sIdx = getStressedVowelIndex(stressed);
          if (sIdx >= 0) {
            seenWords.add(cleanLower);
            out.push({
              word: stripStress(w),
              stressed,
              meaningEn: v.parallelText,
              contextRu: v.ruText,
              stressIdx: sIdx,
            });
          }
        }
      }
    }
    return out;
  }, [customCards, compactInLesson, totalRounds, verses, settings.uiLang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedIdx, setPickedIdx] = useState<number | null>(null);

  const current = items[roundIdx] ?? items[0];
  const vowels = /[аеёиоуыэюя]/i;

  useEffect(() => {
    setPickedIdx(null);
  }, [roundIdx]);

  const tapChar = (idx: number, ch: string) => {
    if (pickedIdx !== null || !vowels.test(ch) || !current) return;
    setPickedIdx(idx);
    const ok = idx === current.stressIdx;
    recordWordOutcome(current.cardId, ok);
    if (ok) {
      playCorrectSound();
      speak(current.contextRu ? current.contextRu : current.word, false);
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, 28).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake(`Mark stressed vowel in «${current.word}»`, current.stressed, current.meaningEn);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < items.length) {
      setRoundIdx((r) => r + 1);
    } else {
      onComplete({
        score: score > 0 ? Math.round(score * diff.xpMultiplier) : 0,
        correctCount,
        totalQuestions: items.length,
      });
    }
  };

  if (!current) return null;

  return (
    <div className="space-y-5 text-center">
      <GameHudBar
        gameId="stress-hunter"
        roundIdx={roundIdx}
        totalRounds={items.length}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#A65F43] dark:text-[#F0A98A]">
          {pickL(
            lang,
            'Tap the stressed vowel based on meaning & context',
            'Нажмите на ударную гласную с учётом смысла слова',
            '根据词义和语境点出重音元音字母'
          )}
        </div>
        {current.contextRu && (
          <div className="p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] font-serif text-base">
            “{pickedIdx !== null ? current.contextRu : stripStress(current.contextRu)}”
          </div>
        )}
        <div className="text-sm font-medium text-[#4F5B52] dark:text-[#B1BDB4]">{current.meaningEn}</div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 py-2">
        {current.word.split('').map((ch, idx) => {
          const isVowel = vowels.test(ch);
          const isCorrectVowel = idx === current.stressIdx;
          const isPicked = pickedIdx === idx;
          let cls =
            'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#F7F1E4]/50 dark:bg-[#151C18] text-[#6B766C] dark:text-[#98A69C] cursor-default';
          if (isVowel && pickedIdx === null) {
            cls =
              'border-[#D98A2B] bg-[#FFFDF8] dark:bg-[#1D2420] text-[#222B24] dark:text-[#F4EFE6] hover:bg-[#FDF4E2] dark:hover:bg-[#2C2212] cursor-pointer shadow-xs';
          } else if (pickedIdx !== null && isCorrectVowel) {
            cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1A4B36] dark:text-[#9BE2BC] ring-2 ring-[#2D6A4F]/40';
          } else if (pickedIdx !== null && isPicked && !isCorrectVowel) {
            cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200';
          }
          return (
            <button
              key={idx}
              type="button"
              disabled={!isVowel || pickedIdx !== null}
              onClick={() => tapChar(idx, ch)}
              className={`w-11 h-14 rounded-2xl border-2 font-serif text-2xl font-bold transition ${cls}`}
            >
              {pickedIdx !== null && isCorrectVowel ? `${ch}\u0301` : ch}
            </button>
          );
        })}
      </div>

      <button type="button" onClick={() => speak(current.word, true)} className="btn-ghost text-xs mx-auto">
        <Volume2 className="w-4 h-4" /> {pickL(lang, 'Listen Slowly', 'Слушать медленно', '慢速朗读')}
      </button>

      <div className="min-h-[96px] flex items-center justify-center">
        {pickedIdx !== null && (
          <div
            className={`w-full p-4 rounded-2xl border space-y-2.5 ${
              pickedIdx === current.stressIdx
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="font-semibold text-sm flex items-center justify-center gap-1.5">
              {pickedIdx === current.stressIdx ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {pickedIdx === current.stressIdx
                ? pickL(lang, 'Spot-on Russian prosody!', 'Точно! Ударение верное!', '重音完全正确！')
                : `${pickL(lang, 'Correct stress:', 'Верное ударение:', '正确重音：')} ${current.stressed}`}
            </div>
            {current.contrastNote && (
              <div className="text-xs text-[#556157] dark:text-[#A4B2A8]">{current.contrastNote}</div>
            )}
            <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4">
              {roundIdx + 1 < items.length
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

// ==================== 9. WORD CATCHER (Selective Visual Attention) ====================
const WordCatcherGame: React.FC<InternalGameProps> = ({
  verses,
  customCards,
  compactInLesson,
  difficulty,
  speak,
  recordWordOutcome,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const totalWaves = compactInLesson ? 1 : diff.catcherWaves;
  const useCards = customCards.length > 0;
  const waveVerses = useMemo(() => {
    if (useCards) {
      return [];
    }
    return ensureVersePool(verses, totalWaves).slice(0, totalWaves);
  }, [useCards, verses, totalWaves]);

  const cardWaves = useMemo(() => {
    if (!useCards) return [];
    const chosen = buildFlashcardWordItems(customCards, totalWaves * 3, settings.uiLang);
    const out: Array<{
      promptLabel: string;
      targets: Array<{word: string; cardId: string}>;
      decoys: string[];
    }> = [];
    for (let w = 0; w < totalWaves; w++) {
      const slice = chosen.slice(w * 3, w * 3 + 3);
      const uniqueByWord = new Map<string, {word: string; cardId: string; meaning: string}>();
      for (const s of slice) {
        const key = s.ruDisplay.toLowerCase();
        if (!uniqueByWord.has(key)) {
          uniqueByWord.set(key, {word: s.ruDisplay, cardId: s.cardId, meaning: s.meaning});
        }
      }
      const targets = Array.from(uniqueByWord.values());
      const decoys = shuffle(
        DECOY_RU_WORDS.filter((d) => !targets.some((t) => t.word.toLowerCase().includes(d.toLowerCase())))
      ).slice(0, 4);
      out.push({
        promptLabel: targets.map((t) => `«${t.meaning}»`).join(' · '),
        targets: targets.map((t) => ({word: t.word, cardId: t.cardId})),
        decoys,
      });
    }
    return out;
  }, [useCards, customCards, totalWaves, settings.uiLang]);

  const [waveIdx, setWaveIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [caught, setCaught] = useState<string[]>([]);
  const [wrongClicks, setWrongClicks] = useState<string[]>([]);
  const [totalTargetsHit, setTotalTargetsHit] = useState(0);
  const [totalTargetsAll, setTotalTargetsAll] = useState(0);

  const activeVerse = waveVerses[waveIdx] ?? waveVerses[0];
  const activeCardWave = cardWaves[waveIdx] ?? cardWaves[0];

  const waveData = useMemo(() => {
    if (useCards && activeCardWave) {
      const items = shuffle([
        ...activeCardWave.targets.map((t, i) => ({
          id: `t-${waveIdx}-${i}`,
          cardId: t.cardId as string | undefined,
          word: t.word,
          isTarget: true,
          drift: (i % 3) - 1,
        })),
        ...activeCardWave.decoys.map((w, i) => ({
          id: `d-${waveIdx}-${i}`,
          cardId: undefined as string | undefined,
          word: w,
          isTarget: false,
          drift: ((i + 1) % 3) - 1,
        })),
      ]);
      return {targets: activeCardWave.targets.map((t) => t.word), items};
    }

    const cleanWords = Array.from(
      new Set(
        activeVerse.ruText
          .split(/\s+/)
          .map((w) => w.replace(/[^а-яА-ЯёЁ]/g, '').toLowerCase())
          .filter((w) => w.length >= 3)
      )
    );
    const targetCount = difficulty === 'scholar' ? 5 : 4;
    const targets = cleanWords.slice(0, Math.min(targetCount, cleanWords.length));
    const decoyCount = difficulty === 'scholar' ? 5 : difficulty === 'standard' ? 4 : 3;
    const decoys = shuffle(DECOY_RU_WORDS.filter((d) => !targets.includes(d))).slice(0, decoyCount);
    const items = shuffle([
      ...targets.map((w, i) => ({
        id: `t-${waveIdx}-${i}`,
        cardId: undefined as string | undefined,
        word: w,
        isTarget: true,
        drift: (i % 3) - 1,
      })),
      ...decoys.map((w, i) => ({
        id: `d-${waveIdx}-${i}`,
        cardId: undefined as string | undefined,
        word: w,
        isTarget: false,
        drift: ((i + 1) % 3) - 1,
      })),
    ]);
    return {targets, items};
  }, [useCards, activeCardWave, activeVerse, difficulty, waveIdx]);

  const catcherTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCaught([]);
    setWrongClicks([]);
  }, [waveIdx]);

  useEffect(() => {
    return () => {
      if (catcherTimerRef.current !== null) window.clearTimeout(catcherTimerRef.current);
    };
  }, []);

  const catchOrb = (item: (typeof waveData.items)[number]) => {
    if (caught.includes(item.word) || wrongClicks.includes(item.word)) return;
    if (item.isTarget) {
      playCorrectSound();
      speak(item.word);
      recordWordOutcome(item.cardId, true);
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, 18).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      const nextCaught = [...caught, item.word];
      setCaught(nextCaught);

      if (nextCaught.length >= waveData.targets.length) {
        const nextHit = totalTargetsHit + nextCaught.length;
        const nextAll = totalTargetsAll + waveData.targets.length + wrongClicks.length;
        setTotalTargetsHit(nextHit);
        setTotalTargetsAll(nextAll);

        if (catcherTimerRef.current !== null) window.clearTimeout(catcherTimerRef.current);
        if (waveIdx + 1 < totalWaves) {
          catcherTimerRef.current = window.setTimeout(() => setWaveIdx((w) => w + 1), 600);
        } else {
          const finalScore = Math.round((score + pts) * diff.xpMultiplier);
          catcherTimerRef.current = window.setTimeout(
            () =>
              onComplete({
                score: finalScore,
                correctCount: nextHit,
                totalQuestions: Math.max(1, nextAll),
              }),
            550
          );
        }
      }
    } else {
      playGentleWrongSound();
      setStreak(0);
      setWrongClicks((w) => [...w, item.word]);
    }
  };

  return (
    <div className="space-y-5">
      <GameHudBar
        gameId="word-catcher"
        roundIdx={waveIdx}
        totalRounds={totalWaves}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="p-4 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-[#1D6E80] dark:text-[#66C2D6]">
            {useCards
              ? pickL(
                  lang,
                  `Wave ${waveIdx + 1} · Catch ONLY translations for these meanings (${caught.length}/${waveData.targets.length})`,
                  `Волна ${waveIdx + 1} · Ловите ТОЛЬКО переводы этих слов (${caught.length}/${waveData.targets.length})`,
                  `第 ${waveIdx + 1} 波 · 只捕捉以下词义的俄语词 (${caught.length}/${waveData.targets.length})`
                )
              : pickL(
                  lang,
                  `Wave ${waveIdx + 1} · Catch ONLY words from this verse (${caught.length}/${waveData.targets.length})`,
                  `Волна ${waveIdx + 1} · Ловите ТОЛЬКО слова из этого стиха (${caught.length}/${waveData.targets.length})`,
                  `第 ${waveIdx + 1} 波 · 只捕捉属于本节经文的词 (${caught.length}/${waveData.targets.length})`
                )}
          </div>
          <div className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] mt-0.5">
            {useCards && activeCardWave ? activeCardWave.promptLabel : activeVerse?.parallelText}
          </div>
        </div>
        {!useCards && activeVerse && (
          <button type="button" onClick={() => speak(activeVerse.ruText, true)} className="btn-ghost text-xs shrink-0">
            <Volume2 className="w-4 h-4" /> {pickL(lang, 'Hear Verse', 'Прослушать', '听经文')}
          </button>
        )}
      </div>

      <div className="min-h-[180px] p-4 rounded-2xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#121916] flex flex-wrap gap-3 justify-center items-center">
        {waveData.items.map((item, idx) => {
          const isHit = caught.includes(item.word);
          const isMiss = wrongClicks.includes(item.word);
          return (
            <motion.button
              key={item.id}
              type="button"
              animate={
                isHit
                  ? {scale: 0.94, opacity: 0.85}
                  : {y: [0, item.drift === 0 ? -5 : item.drift * 5, 0]}
              }
              transition={{
                duration: 2.4 + (idx % 3) * 0.5,
                repeat: isHit ? 0 : Infinity,
                ease: 'easeInOut',
              }}
              onClick={() => catchOrb(item)}
              className={`px-4 py-2.5 rounded-2xl border font-serif text-base sm:text-lg font-semibold transition cursor-pointer ${
                isHit
                  ? 'bg-[#2D6A4F] text-white border-transparent shadow-xs'
                  : isMiss
                  ? 'bg-rose-50 dark:bg-rose-950/45 border-rose-500 text-rose-700 dark:text-rose-300 opacity-70 line-through'
                  : 'bg-[#FFFDF8] dark:bg-[#171E1A] border-[#1D6E80]/45 hover:border-[#1D6E80] hover:shadow-sm'
              }`}
            >
              {addRussianStress(item.word)}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

// ==================== 10. CONTEXT DETECTIVE (Executive Proofreading) ====================
const ContextDetectiveGame: React.FC<InternalGameProps> = ({
  verses,
  customCards,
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
  const totalRounds = compactInLesson ? 1 : diff.roundsPerSession;
  const roundVerses = useMemo(() => {
    if (customCards.length > 0) {
      return flashcardsToVerseStubs(customCards, totalRounds, settings.uiLang);
    }
    return ensureVersePool(verses, totalRounds).slice(0, totalRounds);
  }, [customCards, verses, totalRounds, settings.uiLang]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stage, setStage] = useState<'spot' | 'restore' | 'done'>('spot');
  const [spottedCorrectly, setSpottedCorrectly] = useState(false);
  const [spottedIdx, setSpottedIdx] = useState<number | null>(null);
  const [restoredChoice, setRestoredChoice] = useState<string | null>(null);

  const activeVerse = roundVerses[roundIdx] ?? roundVerses[0];

  const detective = useMemo(() => {
    const words = activeVerse.ruText.split(/\s+/).filter(Boolean);
    const validIdxs = words
      .map((w, i) => ({w, clean: w.replace(/[^а-яА-ЯёЁ]/g, ''), i}))
      .filter((x) => x.clean.length >= (customCards.length > 0 ? 2 : 4));
    const fallbackClean = extractSpellableWord(activeVerse.ruText) || stripStress(words[0] ?? 'Слово');
    const chosen = validIdxs[Math.floor(validIdxs.length / 2)] ?? {
      w: words[0] ?? fallbackClean,
      clean: fallbackClean,
      i: 0,
    };
    const cardDecoys =
      customCards.length > 0
        ? extractDecoyWordsFromCards(customCards, chosen.clean.toLowerCase(), 3)
        : [];
    const decoys = [
      ...cardDecoys,
      ...shuffle(
        DECOY_RU_WORDS.filter(
          (d) =>
            d.toLowerCase() !== chosen.clean.toLowerCase() &&
            !cardDecoys.some((cd) => cd.toLowerCase() === d.toLowerCase())
        )
      ),
    ];
    const fakeWord = decoys[0];
    const altered =
      words.length >= 2
        ? words.map((w, i) => (i === chosen.i ? fakeWord : w))
        : [`${activeVerse.parallelText}:`, fakeWord];
    const fakeIdx = words.length >= 2 ? chosen.i : 1;
    const restoreChoices = shuffle([chosen.clean, decoys[1] || DECOY_RU_WORDS[1], decoys[2] || DECOY_RU_WORDS[2]]);
    return {words, altered, fakeIdx, originalWord: chosen.clean, fakeWord, restoreChoices};
  }, [activeVerse.ruText, activeVerse.parallelText, customCards]);

  useEffect(() => {
    setStage('spot');
    setSpottedCorrectly(false);
    setSpottedIdx(null);
    setRestoredChoice(null);
  }, [roundIdx]);

  const tapWord = (i: number) => {
    if (stage !== 'spot') return;
    setSpottedIdx(i);
    if (i === detective.fakeIdx) {
      playCorrectSound();
      setSpottedCorrectly(true);
      setStage(compactInLesson ? 'done' : 'restore');
      if (compactInLesson) {
        recordWordOutcome((activeVerse as FlashcardVerseStub).cardId, true);
        setCorrectCount((c) => c + 1);
        setScore((s) => s + 100);
        speak(activeVerse.ruText);
      }
    } else {
      playGentleWrongSound();
      recordWordOutcome((activeVerse as FlashcardVerseStub).cardId, false);
      setStreak(0);
      setSpottedCorrectly(false);
      setStage('done');
      recordGentleMistake('Spot the copyist error in the verse', detective.originalWord, activeVerse.parallelText);
    }
  };

  const pickRestore = (choice: string) => {
    if (stage !== 'restore') return;
    setRestoredChoice(choice);
    setStage('done');
    const ok = choice.toLowerCase() === detective.originalWord.toLowerCase();
    recordWordOutcome((activeVerse as FlashcardVerseStub).cardId, ok);
    if (ok) {
      playCorrectSound();
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, 38).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
      speak(activeVerse.ruText);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake('Restore the authentic biblical word', detective.originalWord, activeVerse.parallelText);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < totalRounds) {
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
      <GameHudBar
        gameId="context-detective"
        roundIdx={roundIdx}
        totalRounds={totalRounds}
        score={score}
        streak={streak}
        compactInLesson={compactInLesson}
      />

      <div className="space-y-1">
        <div className="text-xs font-semibold text-[#946427] dark:text-[#E7AD56]">
          {stage === 'spot'
            ? pickL(
                lang,
                'Step 1 of 2 · Tap the extra/imposter Russian word!',
                'Шаг 1 из 2 · Нажмите на лишнее русское слово!',
                '第 1/2 步 · 点击错混的俄语单词！'
              )
            : stage === 'restore'
            ? pickL(
                lang,
                'Step 2 of 2 · Great catch! Restore the authentic word:',
                'Шаг 2 из 2 · Точно! Выберите верное слово:',
                '第 2/2 步 · 找对了！请选出正确的单词：'
              )
            : pickL(lang, 'Verified', 'Проверено', '已校验')}
        </div>
        <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4]">
          {pickL(lang, 'Meaning:', 'Значение:', '释义：')} {activeVerse.parallelText}
        </p>
      </div>

      <div className="p-5 rounded-2xl bg-[#FBF4E4] dark:bg-[#1E1C16] border border-[#E6D6B5] dark:border-[#3D3524] flex flex-wrap gap-2">
        {detective.altered.map((w, i) => {
          const isFake = i === detective.fakeIdx;
          const isWrongTap = stage !== 'spot' && spottedIdx === i && !isFake;
          const style =
            stage === 'spot'
              ? 'bg-[#FFFDF8] dark:bg-[#171E1A] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#946427]'
              : isFake
              ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] font-bold text-[#1A4B36] dark:text-[#9BE2BC]'
              : isWrongTap
              ? 'bg-rose-50 dark:bg-rose-950/45 border-rose-500 text-rose-700 dark:text-rose-300 line-through'
              : 'border-transparent opacity-70';
          return (
            <button
              key={i}
              type="button"
              onClick={() => tapWord(i)}
              className={`px-3 py-1.5 rounded-xl border font-serif text-lg transition ${
                stage === 'spot' ? 'cursor-pointer' : 'cursor-default'
              } ${style}`}
            >
              {stage === 'done' && isFake
                ? addRussianStress(detective.originalWord)
                : stage === 'restore' && isFake
                ? '____?'
                : addRussianStress(w)}
            </button>
          );
        })}
      </div>

      <div className="min-h-[96px] flex items-start">
        {stage === 'restore' && (
          <div className="w-full grid grid-cols-3 gap-2.5">
            {detective.restoreChoices.map((choice, cIdx) => (
              <button
                key={`${cIdx}-${choice}`}
                type="button"
                onClick={() => pickRestore(choice)}
                className="p-3.5 rounded-2xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] hover:border-[#2D6A4F] font-serif text-lg font-semibold transition cursor-pointer"
              >
                {addRussianStress(choice)}
              </button>
            ))}
          </div>
        )}

        {stage === 'done' && (() => {
          const roundWon =
            spottedCorrectly &&
            (!restoredChoice || restoredChoice.toLowerCase() === detective.originalWord.toLowerCase());
          return (
            <div
              className={`w-full p-4 rounded-2xl border space-y-2.5 ${
                roundWon
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                  : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-800 dark:text-rose-200'
              }`}
            >
              <div className="font-semibold text-sm flex items-center gap-2">
                {roundWon ? <Sparkles className="w-4 h-4 text-[#2D6A4F]" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                {roundWon
                  ? pickL(
                      lang,
                      `Restored! «${detective.fakeWord}» → «${addRussianStress(detective.originalWord)}»`,
                      `Исправлено! «${detective.fakeWord}» → «${addRussianStress(detective.originalWord)}»`,
                      `已还原！「${detective.fakeWord}」→「${addRussianStress(detective.originalWord)}」`
                    )
                  : pickL(
                      lang,
                      `Imposter: «${detective.fakeWord}» — correct: «${addRussianStress(detective.originalWord)}»`,
                      `Лишнее: «${detective.fakeWord}» — верно: «${addRussianStress(detective.originalWord)}»`,
                      `错词：「${detective.fakeWord}」— 正确：「${addRussianStress(detective.originalWord)}」`
                    )}
              </div>
              <button type="button" onClick={handleNext} className="btn-primary text-xs py-2 px-4">
                {roundIdx + 1 < totalRounds
                  ? pickL(lang, 'Next', 'Дальше', '下一题')
                  : pickL(lang, 'Finish', 'Завершить', '完成')}{' '}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

// ==================== MAIN DISPATCHER ====================
export const MiniGameEngine: React.FC<Props> = ({
  gameId,
  verses,
  customCards = [],
  compactInLesson = false,
  difficulty = 'standard',
  onComplete,
}) => {
  const {settings, addMistake, recordCombo, recordCustomFlashcardGameResult} = useApp();
  // Snapshot verses and flashcards at game mount so updating memory % never regenerates words mid-round
  const [sessionVerses] = useState<BibleVerseItem[]>(() => verses);
  const [sessionCustomCards] = useState<CustomFlashcard[]>(() => customCards);

  const primaryVerse = sessionVerses[0] ?? {
    book: 43,
    chapter: 1,
    verse: 1,
    ruText: 'В начале было Слово, и Слово было с Богом.',
    ruTokens: [],
    parallelText: 'In the beginning was the Word, and the Word was with God.',
  };

  const speak = useCallback(
    (txt: string, slow = false) =>
      speakRussian(txt, {
        rate: settings.ttsRate,
        slow,
        voiceName: settings.ttsVoiceName,
      }),
    [settings.ttsRate, settings.ttsVoiceName]
  );

  const recordWordOutcome = useCallback(
    (cardId: string | undefined, correct: boolean) => {
      if (cardId) {
        recordCustomFlashcardGameResult(cardId, correct, gameId);
      }
    },
    [gameId, recordCustomFlashcardGameResult]
  );

  const handleOutcome = useCallback(
    (outcome: MiniGameOutcome) => {
      if (outcome.score >= 70) {
        recordCombo(Math.max(3, Math.round(outcome.score / 10)));
      }
      onComplete(outcome);
    },
    [onComplete, recordCombo]
  );

  const recordGentleMistake = useCallback(
    (promptEn: string, expectedAnswer: string, parallelHint: string) => {
      addMistake({
        coordKey: `${primaryVerse.book}:${primaryVerse.chapter}:${primaryVerse.verse}`,
        book: primaryVerse.book,
        chapter: primaryVerse.chapter,
        verse: primaryVerse.verse,
        promptRu: promptEn,
        expectedAnswer,
        parallelHint,
        gameId,
      });
    },
    [addMistake, gameId, primaryVerse.book, primaryVerse.chapter, primaryVerse.verse]
  );

  const shared: InternalGameProps = {
    verses: sessionVerses,
    customCards: sessionCustomCards,
    compactInLesson,
    difficulty,
    speak,
    recordWordOutcome,
    recordGentleMistake,
    onComplete: handleOutcome,
  };

  switch (gameId) {
    case 'verse-mosaic':
      return <VerseMosaicGame {...shared} />;
    case 'audio-echo':
      return <AudioEchoGame {...shared} />;
    case 'meaning-flash':
      return <MeaningFlashGame {...shared} />;
    case 'memory-pairs':
      return <MemoryPairsGame {...shared} />;
    case 'scroll-cloze':
      return <ScrollClozeGame {...shared} />;
    case 'root-tree':
      return <RootTreeGame {...shared} />;
    case 'scribe-spelling':
      return <ScribeSpellingGame {...shared} />;
    case 'stress-hunter':
      return <StressHunterGame {...shared} />;
    case 'word-catcher':
      return <WordCatcherGame {...shared} />;
    case 'context-detective':
      return <ContextDetectiveGame {...shared} />;
    case 'aspect-duel':
      return <AspectDuelGame {...shared} />;
    case 'audio-cloze':
      return <AudioClozeGame {...shared} />;
    case 'strongs-match':
      return <StrongsMatchGame {...shared} />;
    case 'blitz-60':
      return <Blitz60Game {...shared} />;
    case 'survival-3':
      return <Survival3Game {...shared} />;
    case 'case-architect':
      return <CaseArchitectGame {...shared} />;
    case 'chronicle-timeline':
      return <ChronicleTimelineGame {...shared} />;
    case 'parable-riddle':
      return <ParableRiddleGame {...shared} />;
    case 'word-tower':
      return <WordTowerGame {...shared} />;
    case 'maze-escape':
      return <MazeEscapeGame {...shared} />;
    case 'mini-crossword':
      return <MiniCrosswordGame {...shared} />;
    case 'word-alchemy':
      return <WordAlchemyGame {...shared} />;
    case 'falling-words':
      return <FallingWordsGame {...shared} />;
    case 'word-battleship':
      return <WordBattleshipGame {...shared} />;
    case 'emoji-clue':
      return <EmojiClueGame {...shared} />;
  }
};
