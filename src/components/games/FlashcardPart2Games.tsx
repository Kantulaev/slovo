import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Crosshair,
  Flame,
  FlaskConical,
  Heart,
  Lightbulb,
  Map as MapIcon,
  RotateCcw,
  Shield,
  Sparkles,
  Volume2,
  Waves,
  XCircle,
} from 'lucide-react';
import {CustomFlashcard, MiniGameId, UILanguage} from '../../types';
import {CORE_WORD_PAIRS} from '../../data/seedVerses';
import {GAMES_CATALOG} from '../../data/gamesCatalog';
import {addRussianStress, stripStress} from '../../utils/russianLinguistics';
import {
  buildFlashcardWordItems,
  extractDecoyWordsFromCards,
  extractSpellableWord,
  FlashcardGameItem,
} from '../../utils/flashcardGameAdapter';
import {computeComboBonus, GameDifficulty, getDifficultyParams} from '../../utils/gameLogic';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';

export interface Part2GameProps {
  customCards: CustomFlashcard[];
  compactInLesson?: boolean;
  difficulty: GameDifficulty;
  speak: (txt: string, slow?: boolean) => void;
  recordWordOutcome: (cardId: string | undefined, correct: boolean) => void;
  recordGentleMistake: (promptEn: string, expectedAnswer: string, parallelHint: string) => void;
  onComplete: (outcome: {score: number; correctCount: number; totalQuestions: number}) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface DeckWordChoice {
  cardId?: string;
  ru: string;
  ruDisplay: string;
  meaning: string;
}

function buildDeckPool(
  customCards: CustomFlashcard[],
  needed: number,
  lang: UILanguage
): DeckWordChoice[] {
  if (customCards.length > 0) {
    const items = buildFlashcardWordItems(customCards, Math.max(needed, 12), lang);
    if (items.length > 0) {
      return items.map((it) => ({
        cardId: it.cardId,
        ru: it.ru,
        ruDisplay: it.ruDisplay,
        meaning: it.meaning,
      }));
    }
  }
  return shuffle(CORE_WORD_PAIRS)
    .slice(0, Math.max(needed, 12))
    .map((p) => ({
      cardId: undefined,
      ru: p.ru,
      ruDisplay: addRussianStress(p.ru),
      meaning: pickL(lang, p.en, p.en, p.en),
    }));
}

function pickMeaningDecoys(
  pool: DeckWordChoice[],
  excludeMeaning: string,
  count: number
): string[] {
  const seen = new Set([excludeMeaning.trim().toLowerCase()]);
  const out: string[] = [];
  for (const item of shuffle(pool)) {
    const k = item.meaning.trim().toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(item.meaning);
      if (out.length >= count) return out;
    }
  }
  for (const pair of shuffle(CORE_WORD_PAIRS)) {
    const k = pair.en.trim().toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(pair.en);
      if (out.length >= count) return out;
    }
  }
  return out;
}

const Part2HudBar: React.FC<{
  gameId: MiniGameId;
  progressLabel: string;
  score: number;
  streak?: number;
  extraRight?: React.ReactNode;
}> = ({gameId, progressLabel, score, streak = 0, extraRight}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const meta = GAMES_CATALOG.find((g) => g.id === gameId)!;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7DEC9] dark:border-[#27332C] text-xs">
      <div className="flex items-center gap-1.5 font-bold min-w-0">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{backgroundColor: meta.accent}}
        />
        <span className="truncate text-[#222B24] dark:text-[#F4EFE6]">
          {pickL(lang, meta.titleEn, meta.titleRu, meta.titleZh)}
        </span>
      </div>
      <div className="flex items-center gap-2.5 font-semibold tabular-nums shrink-0">
        {extraRight}
        <span className="text-[#6B766C] dark:text-[#98A69C]">{progressLabel}</span>
        {streak >= 2 && (
          <span className="inline-flex items-center gap-0.5 text-[#C7791C] dark:text-[#E7AD56]">
            <Flame className="w-3.5 h-3.5" />
            {streak}×
          </span>
        )}
        <span className="text-[#2D6A4F] dark:text-[#66BA93]">
          {score} {pickL(lang, 'pts', 'очк.', '分')}
        </span>
      </div>
    </div>
  );
};

// ==================== 1. WORD TOWER / JENGA (Башня Слов) ====================
export const WordTowerGame: React.FC<Part2GameProps> = ({
  customCards,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const targetFloors = 12;
  const diff = getDifficultyParams(difficulty);

  const [deck] = useState<DeckWordChoice[]>(() => buildDeckPool(customCards, 24, lang));

  const [roundIdx, setRoundIdx] = useState(0);
  const [blocks, setBlocks] = useState<string[]>([]);
  const [shields, setShields] = useState(3);
  const [wobble, setWobble] = useState(false);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const cur = deck[roundIdx % deck.length];
  const options = useMemo(() => {
    const decoys = pickMeaningDecoys(deck, cur.meaning, 3);
    return shuffle([cur.meaning, ...decoys]);
  }, [deck, cur]);

  const handleChoose = (opt: string) => {
    if (picked || completedRef.current) return;
    setPicked(opt);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const ok = opt === cur.meaning;
    recordWordOutcome(cur.cardId, ok);

    if (ok) {
      playCorrectSound();
      speak(cur.ru);
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, 28).points;
      const nextScore = score + pts;
      const nextCorrect = correctCount + 1;
      const nextBlocks = [...blocks, cur.ruDisplay];
      setStreak(nextStreak);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setBlocks(nextBlocks);

      timerRef.current = window.setTimeout(() => {
        if (nextBlocks.length >= targetFloors) {
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete({
              score: Math.round((nextScore + shields * 35) * diff.xpMultiplier),
              correctCount: nextCorrect,
              totalQuestions: nextAttempts,
            });
          }
        } else {
          setPicked(null);
          setRoundIdx((r) => r + 1);
        }
      }, 650);
    } else {
      playGentleWrongSound();
      setStreak(0);
      setWobble(true);
      const nextShields = shields - 1;
      setShields(nextShields);
      setBlocks((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
      recordGentleMistake(cur.ruDisplay, cur.meaning, cur.ruDisplay);

      timerRef.current = window.setTimeout(() => {
        setWobble(false);
        if (nextShields <= 0) {
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete({
              score: Math.max(0, Math.round(score * diff.xpMultiplier)),
              correctCount,
              totalQuestions: nextAttempts,
            });
          }
        } else {
          setPicked(null);
          setRoundIdx((r) => r + 1);
        }
      }, 900);
    }
  };

  const visibleBlocks = blocks.slice(-8);

  return (
    <div className="space-y-4">
      <Part2HudBar
        gameId="word-tower"
        progressLabel={`${blocks.length}/${targetFloors}`}
        score={score}
        streak={streak}
        extraRight={
          <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
            {[1, 2, 3].map((n) => (
              <Shield
                key={n}
                className={`w-3.5 h-3.5 ${n <= shields ? 'fill-current' : 'opacity-25'}`}
              />
            ))}
          </span>
        }
      />

      {/* Tower Visual Stage */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        <div className="sm:col-span-5 p-3 rounded-2xl bg-gradient-to-b from-[#EDF5FA] to-[#F7F1E4] dark:from-[#142029] dark:to-[#18211C] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-col justify-end items-center min-h-[168px] sm:min-h-[210px] overflow-hidden relative">
          <div className="absolute top-2 left-2.5 text-[10px] font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C] flex items-center gap-1">
            <Building2 className="w-3 h-3 text-[#B45309]" />
            <span>
              {pickL(lang, `Floor ${blocks.length}/${targetFloors}`, `Этаж ${blocks.length}/${targetFloors}`, `第 ${blocks.length}/${targetFloors} 层`)}
            </span>
          </div>

          <motion.div
            animate={wobble ? {rotate: [-3, 4, -3, 2, 0]} : {rotate: 0}}
            transition={{duration: 0.45}}
            className="w-full max-w-[170px] flex flex-col-reverse items-center gap-1 pt-6"
          >
            {blocks.length === 0 ? (
              <div className="text-[11px] text-[#7A857C] py-5 text-center">
                {pickL(lang, 'Lay the first stone!', 'Положите первый блок!', '放上第一块积木！')}
              </div>
            ) : (
              visibleBlocks.map((word, i) => {
                const floorNum = blocks.length - visibleBlocks.length + i + 1;
                const shift = (floorNum % 2 === 0 ? 1 : -1) * 3;
                return (
                  <motion.div
                    key={`${floorNum}-${word}`}
                    initial={{y: -14, opacity: 0}}
                    animate={{y: 0, opacity: 1}}
                    style={{transform: `translateX(${shift}px)`}}
                    className={`w-full py-1 px-2 rounded-lg text-[11px] font-serif font-bold text-center truncate border shadow-xs ${
                      floorNum % 2 === 0
                        ? 'bg-[#D98A2B] text-white border-[#B45309]'
                        : 'bg-[#2D6A4F] text-white border-[#1D4835]'
                    }`}
                  >
                    {floorNum}. {stripStress(word)}
                  </motion.div>
                );
              })
            )}
          </motion.div>
          <div className="w-4/5 h-2 rounded-full bg-[#C9BBA0] dark:bg-[#2F3E35] mt-1" />
        </div>

        {/* Active Challenge Card + Options */}
        <div className="sm:col-span-7 flex flex-col justify-between gap-3">
          <div
            className={`p-4 rounded-2xl border text-center space-y-2 transition-colors ${
              wobble
                ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-500'
                : picked && picked === cur.meaning
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32]'
            }`}
          >
            <div className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C]">
              {pickL(lang, 'Stack the next floor:', 'Поставьте новый этаж:', '选择正确译文加高楼层：')}
            </div>
            <div className="flex items-center justify-center gap-2">
              <span className="font-serif text-2xl sm:text-3xl font-bold text-[#222B24] dark:text-[#F4EFE6]">
                {cur.ruDisplay}
              </span>
              <button
                type="button"
                onClick={() => speak(cur.ru)}
                className="p-1.5 rounded-xl bg-[#F3ECD9] dark:bg-[#222E27] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
                aria-label={pickL(lang, 'Listen', 'Слушать', '朗读')}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {options.map((opt, idx) => {
              const isPicked = picked === opt;
              const isRight = opt === cur.meaning;
              let cls =
                'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#B45309]';
              if (picked) {
                if (isRight) cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
                else if (isPicked) cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-700';
                else cls = 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-55';
              }
              return (
                <button
                  key={`${idx}-${opt}`}
                  type="button"
                  disabled={Boolean(picked)}
                  onClick={() => handleChoose(opt)}
                  className={`p-3 rounded-xl border-2 text-xs sm:text-sm font-semibold transition cursor-pointer leading-snug ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. MAZE ESCAPE (Побег из Лабиринта) ====================
export const MazeEscapeGame: React.FC<Part2GameProps> = ({
  customCards,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const totalRooms = 8;
  const diff = getDifficultyParams(difficulty);

  const [deck] = useState<DeckWordChoice[]>(() => buildDeckPool(customCards, 20, lang));

  const [roomIdx, setRoomIdx] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [deadEndMsg, setDeadEndMsg] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const cur = deck[roomIdx % deck.length];
  const doors = useMemo(() => {
    const decoys = pickMeaningDecoys(deck, cur.meaning, 2);
    return shuffle([cur.meaning, ...decoys]).map((meaning, i) => ({
      gate: ['A', 'B', 'C'][i],
      meaning,
    }));
  }, [deck, cur]);

  const chooseDoor = (door: {gate: string; meaning: string}) => {
    if (picked || completedRef.current) return;
    setPicked(door.meaning);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const ok = door.meaning === cur.meaning;
    recordWordOutcome(cur.cardId, ok);

    if (ok) {
      playCorrectSound();
      speak(cur.ru);
      setDeadEndMsg(null);
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, 30).points;
      const nextScore = score + pts;
      const nextCorrect = correctCount + 1;
      setStreak(nextStreak);
      setScore(nextScore);
      setCorrectCount(nextCorrect);

      timerRef.current = window.setTimeout(() => {
        if (roomIdx + 1 >= totalRooms) {
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete({
              score: Math.round((nextScore + hearts * 30) * diff.xpMultiplier),
              correctCount: nextCorrect,
              totalQuestions: nextAttempts,
            });
          }
        } else {
          setPicked(null);
          setRoomIdx((r) => r + 1);
        }
      }, 650);
    } else {
      playGentleWrongSound();
      setStreak(0);
      const nextHearts = hearts - 1;
      setHearts(nextHearts);
      setDeadEndMsg(
        pickL(
          lang,
          `Dead end! Right gate: ${cur.meaning}`,
          `Тупик! Верная дверь: ${cur.meaning}`,
          `死胡同！正确之门：${cur.meaning}`
        )
      );
      recordGentleMistake(cur.ruDisplay, cur.meaning, cur.ruDisplay);

      timerRef.current = window.setTimeout(() => {
        if (nextHearts <= 0) {
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete({
              score: Math.max(0, Math.round(score * diff.xpMultiplier)),
              correctCount,
              totalQuestions: nextAttempts,
            });
          }
        } else {
          setPicked(null);
          setDeadEndMsg(null);
          setRoomIdx((r) => r + 1);
        }
      }, 1050);
    }
  };

  return (
    <div className="space-y-4">
      <Part2HudBar
        gameId="maze-escape"
        progressLabel={`${Math.min(roomIdx + 1, totalRooms)}/${totalRooms}`}
        score={score}
        streak={streak}
        extraRight={
          <span className="inline-flex items-center gap-0.5 text-rose-500">
            {[1, 2, 3].map((n) => (
              <Heart key={n} className={`w-3.5 h-3.5 ${n <= hearts ? 'fill-current' : 'opacity-25'}`} />
            ))}
          </span>
        }
      />

      {/* Visual Labyrinth Corridor Path */}
      <div className="p-3.5 rounded-2xl bg-[#11242B] text-[#E6F4F1] border border-[#1E434F] space-y-2">
        <div className="flex items-center justify-between text-[11px] text-[#8AC4D0]">
          <span className="flex items-center gap-1 font-semibold">
            <MapIcon className="w-3.5 h-3.5" />
            {pickL(lang, 'Labyrinth Fork', 'Развилка лабиринта', '迷宫岔路')}
          </span>
          <span>
            {pickL(lang, `Chamber ${roomIdx + 1} of ${totalRooms}`, `Зал ${roomIdx + 1} из ${totalRooms}`, `第 ${roomIdx + 1}/${totalRooms} 关`)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {Array.from({length: totalRooms}, (_, i) => {
            const passed = i < roomIdx;
            const active = i === roomIdx;
            return (
              <React.Fragment key={i}>
                <div
                  className={`h-6 flex-1 rounded-lg flex items-center justify-center text-[10px] font-bold transition ${
                    passed
                      ? 'bg-[#2D6A4F] text-white'
                      : active
                      ? 'bg-[#38BDF8] text-[#082028] ring-2 ring-[#7DD3FC]'
                      : 'bg-[#1A353E] text-[#668B96]'
                  }`}
                >
                  {active ? '🧭' : i === totalRooms - 1 ? '🚪' : i + 1}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Rune Clue */}
      <div
        className={`p-4 rounded-2xl border text-center space-y-1.5 transition-colors ${
          deadEndMsg
            ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-500'
            : picked && picked === cur.meaning
            ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
            : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32]'
        }`}
      >
        <div className="text-[11px] font-semibold text-[#0E7490] dark:text-[#38BDF8]">
          {pickL(lang, 'Which doorway matches this word?', 'Какая дверь ведёт вперёд?', '哪扇门对应这个俄语单词？')}
        </div>
        <div className="flex items-center justify-center gap-2">
          <span className="font-serif text-2xl sm:text-3xl font-bold">{cur.ruDisplay}</span>
          <button
            type="button"
            onClick={() => speak(cur.ru)}
            className="p-1.5 rounded-xl bg-[#EDF5FA] dark:bg-[#172833] text-[#0E7490] dark:text-[#38BDF8] cursor-pointer"
            aria-label={pickL(lang, 'Listen', 'Слушать', '朗读')}
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>
        <div className="min-h-[18px]">
          {deadEndMsg && (
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400">{deadEndMsg}</span>
          )}
        </div>
      </div>

      {/* 3 Doors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {doors.map((door) => {
          const isPicked = picked === door.meaning;
          const isRight = door.meaning === cur.meaning;
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#0E7490]';
          if (picked) {
            if (isRight) cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            else if (isPicked) cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-700';
            else cls = 'opacity-50 border-[#E7DEC9] dark:border-[#2C3A32]';
          }
          return (
            <button
              key={door.gate}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => chooseDoor(door)}
              className={`p-3.5 rounded-2xl border-2 text-left sm:text-center transition cursor-pointer flex sm:flex-col items-center gap-2.5 sm:gap-1.5 ${cls}`}
            >
              <span className="px-2 py-0.5 rounded-lg bg-[#0E7490]/15 text-[#0E7490] dark:text-[#38BDF8] font-mono text-xs font-bold shrink-0">
                🚪 {door.gate}
              </span>
              <span className="text-sm font-semibold leading-snug">{door.meaning}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ==================== 3. MINI CROSSWORD (Кроссворд из Карточек) ====================
interface CrosswordEntry {
  id: string;
  num: number;
  dir: 'across' | 'down';
  row: number;
  col: number;
  word: string;
  clue: string;
  cardId?: string;
}

function generateCrossword(candidates: DeckWordChoice[]): {
  rows: number;
  cols: number;
  entries: CrosswordEntry[];
  grid: Array<Array<{letter: string; entryIds: string[]; num?: number} | null>>;
} {
  const MAX_N = 9;
  const cleanWords: Array<{word: string; clue: string; cardId?: string}> = [];
  const seen = new Set<string>();

  for (const c of candidates) {
    const w = extractSpellableWord(c.ru).toLowerCase().replace(/ё/g, 'е');
    if (w.length >= 3 && w.length <= 7 && !seen.has(w)) {
      seen.add(w);
      cleanWords.push({word: w, clue: c.meaning, cardId: c.cardId});
    }
    if (cleanWords.length >= 16) break;
  }
  for (const p of CORE_WORD_PAIRS) {
    if (cleanWords.length >= 16) break;
    const w = p.ru.toLowerCase().replace(/ё/g, 'е');
    if (w.length >= 3 && w.length <= 7 && !seen.has(w)) {
      seen.add(w);
      cleanWords.push({word: w, clue: p.en});
    }
  }

  const board: (string | null)[][] = Array.from({length: MAX_N}, () => Array(MAX_N).fill(null));
  const placed: Array<{word: string; clue: string; cardId?: string; row: number; col: number; dir: 'across' | 'down'}> = [];

  const canPlace = (word: string, row: number, col: number, dir: 'across' | 'down'): boolean => {
    const dr = dir === 'down' ? 1 : 0;
    const dc = dir === 'across' ? 1 : 0;
    const endR = row + dr * (word.length - 1);
    const endC = col + dc * (word.length - 1);
    if (row < 0 || col < 0 || endR >= MAX_N || endC >= MAX_N) return false;

    // Cells immediately before start and after end must be empty
    const prevR = row - dr;
    const prevC = col - dc;
    if (prevR >= 0 && prevC >= 0 && board[prevR][prevC] !== null) return false;
    const nextR = endR + dr;
    const nextC = endC + dc;
    if (nextR < MAX_N && nextC < MAX_N && board[nextR][nextC] !== null) return false;

    let intersections = 0;
    for (let i = 0; i < word.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const existing = board[r][c];
      if (existing !== null) {
        if (existing !== word[i]) return false;
        intersections++;
      } else {
        // Ensure no adjacent parallel neighbor clutter
        const n1r = r + (dir === 'across' ? -1 : 0);
        const n1c = c + (dir === 'down' ? -1 : 0);
        const n2r = r + (dir === 'across' ? 1 : 0);
        const n2c = c + (dir === 'down' ? 1 : 0);
        if (n1r >= 0 && n1c >= 0 && board[n1r][n1c] !== null) return false;
        if (n2r < MAX_N && n2c < MAX_N && board[n2r][n2c] !== null) return false;
      }
    }
    return placed.length === 0 || intersections >= 1;
  };

  const commit = (item: (typeof cleanWords)[number], row: number, col: number, dir: 'across' | 'down') => {
    const dr = dir === 'down' ? 1 : 0;
    const dc = dir === 'across' ? 1 : 0;
    for (let i = 0; i < item.word.length; i++) {
      board[row + dr * i][col + dc * i] = item.word[i];
    }
    placed.push({...item, row, col, dir});
  };

  const sorted = [...cleanWords].sort((a, b) => b.word.length - a.word.length);
  if (sorted.length > 0) {
    const first = sorted[0];
    const startCol = Math.max(0, Math.floor((MAX_N - first.word.length) / 2));
    commit(first, Math.floor(MAX_N / 2), startCol, 'across');
  }

  for (let pass = 0; pass < 2 && placed.length < 5; pass++) {
    for (const item of sorted) {
      if (placed.length >= 5) break;
      if (placed.some((p) => p.word === item.word)) continue;

      let placedThis = false;
      for (const existing of placed) {
        if (placedThis) break;
        const targetDir: 'across' | 'down' = existing.dir === 'across' ? 'down' : 'across';
        for (let ei = 0; ei < existing.word.length && !placedThis; ei++) {
          const er = existing.row + (existing.dir === 'down' ? ei : 0);
          const ec = existing.col + (existing.dir === 'across' ? ei : 0);
          const ch = existing.word[ei];
          for (let wi = 0; wi < item.word.length; wi++) {
            if (item.word[wi] !== ch) continue;
            const r = targetDir === 'down' ? er - wi : er;
            const c = targetDir === 'across' ? ec - wi : ec;
            if (canPlace(item.word, r, c, targetDir)) {
              commit(item, r, c, targetDir);
              placedThis = true;
              break;
            }
          }
        }
      }
    }
  }

  // Fallback: if deck words didn't intersect enough, guarantee 3 horizontal rows
  if (placed.length < 3) {
    for (const item of sorted) {
      if (placed.length >= 3) break;
      if (placed.some((p) => p.word === item.word)) continue;
      for (let r = 0; r < MAX_N; r += 2) {
        if (board[r].every((x) => x === null) && item.word.length <= MAX_N) {
          for (let i = 0; i < item.word.length; i++) board[r][i] = item.word[i];
          placed.push({...item, row: r, col: 0, dir: 'across'});
          break;
        }
      }
    }
  }

  let minR = MAX_N,
    maxR = 0,
    minC = MAX_N,
    maxC = 0;
  for (let r = 0; r < MAX_N; r++) {
    for (let c = 0; c < MAX_N; c++) {
      if (board[r][c] !== null) {
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
  }
  const rows = Math.max(1, maxR - minR + 1);
  const cols = Math.max(1, maxC - minC + 1);

  const normalized = placed
    .map((p, idx) => ({
      id: `cw-${idx}`,
      num: idx + 1,
      dir: p.dir,
      row: p.row - minR,
      col: p.col - minC,
      word: p.word,
      clue: p.clue,
      cardId: p.cardId,
    }))
    .sort((a, b) => a.row - b.row || a.col - b.col)
    .map((e, i) => ({...e, num: i + 1}));

  const grid: Array<Array<{letter: string; entryIds: string[]; num?: number} | null>> = Array.from(
    {length: rows},
    () => Array(cols).fill(null)
  );

  for (const e of normalized) {
    const dr = e.dir === 'down' ? 1 : 0;
    const dc = e.dir === 'across' ? 1 : 0;
    for (let i = 0; i < e.word.length; i++) {
      const r = e.row + dr * i;
      const c = e.col + dc * i;
      const cell = grid[r][c];
      if (!cell) {
        grid[r][c] = {
          letter: e.word[i],
          entryIds: [e.id],
          num: i === 0 ? e.num : undefined,
        };
      } else {
        cell.entryIds.push(e.id);
        if (i === 0 && !cell.num) cell.num = e.num;
      }
    }
  }

  return {rows, cols, entries: normalized, grid};
}

export const MiniCrosswordGame: React.FC<Part2GameProps> = ({
  customCards,
  difficulty,
  speak,
  recordWordOutcome,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);

  const [puzzle] = useState(() => {
    const pool = buildDeckPool(customCards, 24, lang);
    return generateCrossword(pool);
  });

  const [filled, setFilled] = useState<Record<string, string>>({});
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [wrongKeys, setWrongKeys] = useState<string[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string>(() => puzzle.entries[0]?.id ?? '');
  const [cursorOffset, setCursorOffset] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const completedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const activeEntry = puzzle.entries.find((e) => e.id === activeEntryId) ?? puzzle.entries[0];

  const getEntryCells = useCallback((entry: CrosswordEntry) => {
    const dr = entry.dir === 'down' ? 1 : 0;
    const dc = entry.dir === 'across' ? 1 : 0;
    return Array.from({length: entry.word.length}, (_, i) => ({
      r: entry.row + dr * i,
      c: entry.col + dc * i,
      key: `${entry.row + dr * i}:${entry.col + dc * i}`,
      expected: entry.word[i],
    }));
  }, []);

  const checkSolvedEntries = useCallback(
    (nextFilled: Record<string, string>) => {
      const newlySolved: CrosswordEntry[] = [];
      for (const e of puzzle.entries) {
        if (solvedIds.includes(e.id)) continue;
        const cells = getEntryCells(e);
        const wordFilled = cells.every((c) => (nextFilled[c.key] || '').toLowerCase() === c.expected);
        if (wordFilled) newlySolved.push(e);
      }

      if (newlySolved.length > 0) {
        playCorrectSound();
        setWrongKeys([]);
        for (const e of newlySolved) {
          recordWordOutcome(e.cardId, true);
          speak(e.word);
        }
        const nextSolved = [...solvedIds, ...newlySolved.map((e) => e.id)];
        setSolvedIds(nextSolved);

        const nextUnsolved = puzzle.entries.find((e) => !nextSolved.includes(e.id));
        if (nextUnsolved) {
          setActiveEntryId(nextUnsolved.id);
          setCursorOffset(0);
        } else if (!completedRef.current) {
          completedRef.current = true;
          const totalScore = Math.max(
            0,
            Math.round((puzzle.entries.length * 35 - hintsUsed * 8) * diff.xpMultiplier)
          );
          timerRef.current = window.setTimeout(
            () =>
              onComplete({
                score: totalScore,
                correctCount: puzzle.entries.length,
                totalQuestions: puzzle.entries.length,
              }),
            550
          );
        }
      } else if (activeEntry && !solvedIds.includes(activeEntry.id)) {
        const activeCells = getEntryCells(activeEntry);
        const allPopulated = activeCells.every((c) => Boolean((nextFilled[c.key] || '').trim()));
        if (allPopulated) {
          const bad = activeCells
            .filter((c) => (nextFilled[c.key] || '').toLowerCase() !== c.expected)
            .map((c) => c.key);
          if (bad.length > 0) {
            playGentleWrongSound();
            setWrongKeys(bad);
          }
        }
      }
    },
    [activeEntry, diff.xpMultiplier, getEntryCells, hintsUsed, onComplete, puzzle.entries, recordWordOutcome, solvedIds, speak]
  );

  const isCellLocked = useCallback(
    (r: number, c: number) => {
      const cell = puzzle.grid[r]?.[c];
      return Boolean(cell?.entryIds.some((id) => solvedIds.includes(id)));
    },
    [puzzle.grid, solvedIds]
  );

  const inputChar = useCallback(
    (ch: string) => {
      if (!activeEntry || solvedIds.includes(activeEntry.id) || completedRef.current) return;
      const cells = getEntryCells(activeEntry);
      let idx = Math.min(cursorOffset, cells.length - 1);
      if (isCellLocked(cells[idx].r, cells[idx].c)) {
        const nextOpen = cells.findIndex((c, i) => i >= idx && !isCellLocked(c.r, c.c));
        if (nextOpen === -1) return;
        idx = nextOpen;
      }
      const targetCell = cells[idx];
      if (!targetCell) return;

      playTapSound();
      setWrongKeys([]);
      const nextFilled = {...filled, [targetCell.key]: ch.toLowerCase().replace(/ё/g, 'е')};
      setFilled(nextFilled);

      let nextCursor = idx + 1;
      while (nextCursor < cells.length && isCellLocked(cells[nextCursor].r, cells[nextCursor].c)) {
        nextCursor++;
      }
      if (nextCursor < cells.length) {
        setCursorOffset(nextCursor);
      }
      checkSolvedEntries(nextFilled);
    },
    [activeEntry, checkSolvedEntries, cursorOffset, filled, getEntryCells, isCellLocked, solvedIds]
  );

  const backspace = useCallback(() => {
    if (!activeEntry || solvedIds.includes(activeEntry.id) || completedRef.current) return;
    setWrongKeys([]);
    const cells = getEntryCells(activeEntry);
    const curCell = cells[cursorOffset];
    if (curCell && filled[curCell.key] && !isCellLocked(curCell.r, curCell.c)) {
      const nextFilled = {...filled};
      delete nextFilled[curCell.key];
      setFilled(nextFilled);
    } else if (cursorOffset > 0) {
      let prevIdx = cursorOffset - 1;
      while (prevIdx > 0 && isCellLocked(cells[prevIdx].r, cells[prevIdx].c)) {
        prevIdx--;
      }
      const prevCell = cells[prevIdx];
      if (prevCell && !isCellLocked(prevCell.r, prevCell.c)) {
        const nextFilled = {...filled};
        delete nextFilled[prevCell.key];
        setFilled(nextFilled);
        setCursorOffset(prevIdx);
      }
    }
  }, [activeEntry, cursorOffset, filled, getEntryCells, isCellLocked, solvedIds]);

  const revealLetter = () => {
    if (!activeEntry || completedRef.current) return;
    const cells = getEntryCells(activeEntry);
    const emptyOrWrong = cells.find((c) => (filled[c.key] || '').toLowerCase() !== c.expected);
    if (!emptyOrWrong) return;
    playTapSound();
    setHintsUsed((h) => h + 1);
    const nextFilled = {...filled, [emptyOrWrong.key]: emptyOrWrong.expected};
    setFilled(nextFilled);
    checkSolvedEntries(nextFilled);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (/^[а-яА-ЯёЁ]$/.test(e.key)) {
        e.preventDefault();
        inputChar(e.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [backspace, inputChar]);

  const letterBank = useMemo(() => {
    if (!activeEntry) return [];
    const base = activeEntry.word.split('');
    const extras = shuffle(['а', 'е', 'и', 'о', 'н', 'с', 'т', 'р', 'л', 'к']).slice(0, 4);
    return shuffle([...base, ...extras]);
  }, [activeEntry]);

  const activeKeys = new Set(activeEntry ? getEntryCells(activeEntry).map((c) => c.key) : []);
  const focusedKey = activeEntry ? getEntryCells(activeEntry)[cursorOffset]?.key : '';

  return (
    <div className="space-y-3.5">
      <Part2HudBar
        gameId="mini-crossword"
        progressLabel={`${solvedIds.length}/${puzzle.entries.length}`}
        score={Math.max(0, solvedIds.length * 35 - hintsUsed * 8)}
      />

      {/* Active Word Clue Bar */}
      {activeEntry && (
        <div className="p-3 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#4C548E] dark:text-[#9CA5E6]">
              #{activeEntry.num} ·{' '}
              {activeEntry.dir === 'across'
                ? pickL(lang, 'Across', 'По горизонтали', '横向')
                : pickL(lang, 'Down', 'По вертикали', '纵向')}{' '}
              ({activeEntry.word.length})
            </div>
            <div className="text-sm font-bold text-[#222B24] dark:text-[#F4EFE6] truncate">
              {activeEntry.clue}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={revealLetter}
              className="btn-secondary text-xs py-1.5 px-2.5"
              title={pickL(lang, 'Reveal Letter', 'Подсказать букву', '提示字母')}
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#D98A2B]" />
              <span className="hidden sm:inline">{pickL(lang, 'Hint', 'Буква', '提示')}</span>
            </button>
            <button
              type="button"
              onClick={() => speak(activeEntry.word, true)}
              className="btn-ghost text-xs p-1.5"
              aria-label={pickL(lang, 'Listen', 'Слушать', '朗读')}
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Crossword Grid */}
      <div className="flex justify-center overflow-x-auto py-1">
        <div
          className="grid gap-1"
          style={{gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`}}
        >
          {puzzle.grid.map((rowArr, r) =>
            rowArr.map((cell, c) => {
              const key = `${r}:${c}`;
              if (!cell) {
                return <div key={key} className="w-8 h-8 sm:w-10 sm:h-10" aria-hidden="true" />;
              }
              const isSolvedCell = cell.entryIds.some((id) => solvedIds.includes(id));
              const isWrongCell = wrongKeys.includes(key);
              const isActiveWord = activeKeys.has(key);
              const isCursor = focusedKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setWrongKeys([]);
                    const targetEntryId =
                      cell.entryIds.includes(activeEntryId) && cell.entryIds.length > 1
                        ? activeEntryId
                        : cell.entryIds[0];
                    setActiveEntryId(targetEntryId);
                    const ent = puzzle.entries.find((e) => e.id === targetEntryId);
                    if (ent) {
                      const idx = getEntryCells(ent).findIndex((x) => x.key === key);
                      setCursorOffset(Math.max(0, idx));
                    }
                  }}
                  className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg border-2 font-serif text-base sm:text-lg font-bold uppercase flex items-center justify-center transition cursor-pointer ${
                    isSolvedCell
                      ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                      : isWrongCell
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-200 ring-2 ring-rose-500/35'
                      : isCursor
                      ? 'bg-[#FFFDF8] dark:bg-[#1E2438] border-[#4C548E] ring-2 ring-[#4C548E]/40'
                      : isActiveWord
                      ? 'bg-[#F3F4FC] dark:bg-[#1B2030] border-[#9CA5E6]'
                      : 'bg-[#FFFDF8] dark:bg-[#18211C] border-[#DFD4BC] dark:border-[#2C3A32]'
                  }`}
                >
                  {cell.num && (
                    <span className="absolute top-0.5 left-1 text-[8px] font-sans font-bold opacity-65 leading-none">
                      {cell.num}
                    </span>
                  )}
                  {filled[key] ?? ''}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Clue Pills Selector */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {puzzle.entries.map((e) => {
          const isSolved = solvedIds.includes(e.id);
          const isCurrent = e.id === activeEntry?.id;
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => {
                playTapSound();
                setActiveEntryId(e.id);
                setCursorOffset(0);
              }}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                isSolved
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#2D6A4F] dark:text-[#66BA93] line-through'
                  : isCurrent
                  ? 'bg-[#4C548E] text-white border-[#4C548E]'
                  : 'bg-[#FFFDF8] dark:bg-[#18211C] border-[#DFD4BC] dark:border-[#2C3A32]'
              }`}
            >
              {e.num}
              {e.dir === 'across' ? '→' : '↓'} {e.clue.slice(0, 18)}
              {e.clue.length > 18 ? '…' : ''}
            </button>
          );
        })}
      </div>

      {/* Compact On-Screen Letter Bank */}
      <div className="flex flex-wrap justify-center gap-1.5 pt-1">
        {letterBank.map((ch, i) => (
          <button
            key={`${ch}-${i}`}
            type="button"
            onClick={() => inputChar(ch)}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] font-serif text-lg font-bold uppercase hover:border-[#4C548E] transition cursor-pointer"
          >
            {ch}
          </button>
        ))}
        <button
          type="button"
          onClick={backspace}
          className="px-3 h-9 sm:h-10 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#F3ECD9] dark:bg-[#232D27] text-xs font-bold cursor-pointer"
        >
          ⌫
        </button>
      </div>
    </div>
  );
};

// ==================== 4. WORD ALCHEMY (Алхимия Слов) ====================
function splitIntoMorphemeChunks(word: string): string[] {
  const clean = stripStress(word).replace(/[^а-яА-ЯёЁ]/g, '').toLowerCase();
  if (clean.length <= 3) return [clean];
  const chunks: string[] = [];
  const step = clean.length >= 8 ? 3 : 2;
  for (let i = 0; i < clean.length; i += step) {
    const slice = clean.slice(i, i + step);
    if (slice.length === 1 && chunks.length > 0) {
      chunks[chunks.length - 1] += slice;
    } else {
      chunks.push(slice);
    }
  }
  return chunks;
}

const DECOY_CHUNKS = ['про', 'на', 'раз', 'ств', 'ость', 'ени', 'мир', 'дар', 'свет', 'вер', 'сла', 'бла'];

export const WordAlchemyGame: React.FC<Part2GameProps> = ({
  customCards,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const totalRounds = Math.min(8, diff.roundsPerSession);

  const [items] = useState(() => {
    const primary = buildDeckPool(customCards, totalRounds + 8, lang)
      .map((c) => {
        const target = extractSpellableWord(c.ru).toLowerCase();
        return {...c, target, chunks: splitIntoMorphemeChunks(target)};
      })
      .filter((x) => x.target.length >= 3);
    const seenTargets = new Set(primary.map((x) => x.target));
    for (const pair of shuffle(CORE_WORD_PAIRS)) {
      if (primary.length >= totalRounds) break;
      const target = pair.ru.toLowerCase();
      if (target.length >= 3 && !seenTargets.has(target)) {
        seenTargets.add(target);
        primary.push({
          cardId: undefined,
          ru: pair.ru,
          ruDisplay: addRussianStress(pair.ru),
          meaning: pair.en,
          target,
          chunks: splitIntoMorphemeChunks(target),
        });
      }
    }
    return primary.slice(0, totalRounds);
  });

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [cauldron, setCauldron] = useState<Array<{id: string; text: string}>>([]);
  const [status, setStatus] = useState<'idle' | 'ok' | 'miss'>('idle');
  const completedRef = useRef(false);

  const cur = items[roundIdx] ?? items[0];

  const orbs = useMemo(() => {
    if (!cur) return [];
    const targetOrbs = cur.chunks.map((text, i) => ({id: `t-${roundIdx}-${i}`, text}));
    const used = new Set(cur.chunks);
    const decoys = shuffle(DECOY_CHUNKS.filter((d) => !used.has(d)))
      .slice(0, 3)
      .map((text, i) => ({id: `d-${roundIdx}-${i}`, text}));
    return shuffle([...targetOrbs, ...decoys]);
  }, [cur, roundIdx]);

  useEffect(() => {
    setCauldron([]);
    setStatus('idle');
  }, [roundIdx]);

  if (!cur) return null;

  const availableOrbs = orbs.filter((o) => !cauldron.some((c) => c.id === o.id));

  const forge = () => {
    if (status !== 'idle' || cauldron.length === 0) return;
    const built = cauldron.map((c) => c.text).join('');
    const ok = built.replace(/ё/g, 'е') === cur.target.replace(/ё/g, 'е');
    recordWordOutcome(cur.cardId, ok);
    if (ok) {
      playCorrectSound();
      speak(cur.ru);
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, 32).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
      setStatus('ok');
    } else {
      playGentleWrongSound();
      setStreak(0);
      setStatus('miss');
      recordGentleMistake(cur.meaning, cur.ruDisplay, cur.ruDisplay);
    }
  };

  const next = () => {
    if (roundIdx + 1 < items.length) {
      setRoundIdx((r) => r + 1);
    } else if (!completedRef.current) {
      completedRef.current = true;
      onComplete({
        score: score > 0 ? Math.round(score * diff.xpMultiplier) : 0,
        correctCount,
        totalQuestions: items.length,
      });
    }
  };

  return (
    <div className="space-y-4 text-center">
      <Part2HudBar
        gameId="word-alchemy"
        progressLabel={`${roundIdx + 1}/${items.length}`}
        score={score}
        streak={streak}
      />

      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#F5F0FF] to-[#FCF9F2] dark:from-[#1E172E] dark:to-[#141A17] border border-[#D8C9F6] dark:border-[#392B57] space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED] dark:text-[#C4B5FD] flex items-center justify-center gap-1">
          <FlaskConical className="w-3.5 h-3.5" />
          <span>{pickL(lang, 'Target Elixir', 'Рецепт слова', '炼金目标')}</span>
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#222B24] dark:text-[#F4EFE6]">
          {cur.meaning}
        </div>
        <button
          type="button"
          onClick={() => speak(cur.ru, true)}
          className="btn-ghost text-xs mx-auto"
        >
          <Volume2 className="w-4 h-4" /> {pickL(lang, 'Audio Clue', 'Подсказка голосом', '听读音提示')}
        </button>
      </div>

      {/* Cauldron Crucible */}
      <div
        className={`min-h-[72px] p-3.5 rounded-2xl border-2 border-dashed flex flex-wrap items-center justify-center gap-2 transition ${
          status === 'ok'
            ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
            : status === 'miss'
            ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-500'
            : 'bg-[#F7F1E4]/70 dark:bg-[#151C18] border-[#C4B5FD]/60 dark:border-[#4C387A]'
        }`}
      >
        {cauldron.length === 0 ? (
          <span className="text-xs text-[#6B766C] dark:text-[#98A69C]">
            {pickL(
              lang,
              'Tap syllable orbs below to drop into the cauldron…',
              'Нажимайте на слоги ниже, чтобы добавить в котёл…',
              '点击下方音节球放入炼金炉…'
            )}
          </span>
        ) : (
          cauldron.map((orb, idx) => (
            <React.Fragment key={orb.id}>
              {idx > 0 && <span className="text-xs font-bold opacity-50">+</span>}
              <button
                type="button"
                onClick={() => {
                  if (status !== 'idle') return;
                  playTapSound();
                  setCauldron((c) => c.filter((x) => x.id !== orb.id));
                }}
                className="px-3.5 py-1.5 rounded-full bg-[#7C3AED] text-white font-serif text-base font-bold shadow-xs cursor-pointer"
              >
                {orb.text}
              </button>
            </React.Fragment>
          ))
        )}
      </div>

      {/* Morpheme Workbench */}
      <div className="flex flex-wrap justify-center gap-2">
        {availableOrbs.map((orb) => (
          <button
            key={orb.id}
            type="button"
            disabled={status !== 'idle'}
            onClick={() => {
              playTapSound();
              setCauldron((c) => [...c, orb]);
            }}
            className="px-4 py-2 rounded-full border-2 border-[#D8C9F6] dark:border-[#392B57] bg-[#FFFDF8] dark:bg-[#18211C] font-serif text-base font-bold hover:border-[#7C3AED] transition cursor-pointer disabled:opacity-40"
          >
            {orb.text}
          </button>
        ))}
      </div>

      <div className="min-h-[82px] flex items-center justify-center">
        {status === 'idle' ? (
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setCauldron([])}
              className="btn-secondary text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" /> {pickL(lang, 'Clear', 'Очистить', '清空')}
            </button>
            <button
              type="button"
              disabled={cauldron.length === 0}
              onClick={forge}
              className="btn-primary disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" /> {pickL(lang, 'Synthesize', 'Синтезировать', '合成单词')}
            </button>
          </div>
        ) : (
          <div
            className={`w-full p-3.5 rounded-2xl border space-y-2 ${
              status === 'ok'
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="text-sm font-bold flex items-center justify-center gap-1.5">
              {status === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {status === 'ok'
                ? `✨ ${addRussianStress(cur.target)}`
                : `${pickL(lang, 'Formula:', 'Верный состав:', '正确配方：')} ${cur.chunks.join(' + ')} = ${addRussianStress(cur.target)}`}
            </div>
            <button type="button" onClick={next} className="btn-primary text-xs py-2 px-4">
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

// ==================== 5. FALLING STARS (Падающие Звёзды) ====================
export const FallingWordsGame: React.FC<Part2GameProps> = ({
  customCards,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const totalStars = 10;
  const diff = getDifficultyParams(difficulty);

  const [deck] = useState<DeckWordChoice[]>(() => buildDeckPool(customCards, 20, lang));

  const [starIdx, setStarIdx] = useState(0);
  const [yPct, setYPct] = useState(6);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ok: boolean; text: string; pickedOpt?: string} | null>(null);
  const roundLockedRef = useRef(false);
  const completedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const cur = deck[starIdx % deck.length];
  const pads = useMemo(() => {
    const decoys = pickMeaningDecoys(deck, cur.meaning, 3);
    return shuffle([cur.meaning, ...decoys]);
  }, [deck, cur]);

  const xPct = useMemo(() => 22 + ((starIdx * 29) % 56), [starIdx]);

  useEffect(() => {
    roundLockedRef.current = false;
  }, [starIdx]);

  // Smooth falling tick
  useEffect(() => {
    if (feedback) return;
    const speedPerTick = Math.min(1.65, 0.85 + starIdx * 0.06);
    const id = window.setInterval(() => {
      setYPct((y) => (y >= 88 ? 88 : +(y + speedPerTick).toFixed(2)));
    }, 65);
    return () => window.clearInterval(id);
  }, [feedback, starIdx]);

  const finishOrNext = useCallback(
    (nextHearts: number, nextScore: number, nextCorrect: number, nextAttempts: number) => {
      if (nextHearts <= 0 || starIdx + 1 >= totalStars) {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete({
            score: Math.max(0, Math.round(nextScore * diff.xpMultiplier)),
            correctCount: nextCorrect,
            totalQuestions: Math.max(1, nextAttempts),
          });
        }
      } else {
        setFeedback(null);
        setYPct(6);
        setStarIdx((i) => i + 1);
      }
    },
    [diff.xpMultiplier, onComplete, starIdx]
  );

  // Handle touchdown cleanly via effect
  useEffect(() => {
    if (feedback || yPct < 88 || roundLockedRef.current) return;
    roundLockedRef.current = true;
    playGentleWrongSound();
    recordWordOutcome(cur.cardId, false);
    recordGentleMistake(cur.ruDisplay, cur.meaning, cur.ruDisplay);
    const nextHearts = hearts - 1;
    const nextAttempts = attempts + 1;
    setHearts(nextHearts);
    setAttempts(nextAttempts);
    setStreak(0);
    setFeedback({
      ok: false,
      text: `${cur.ruDisplay} = ${cur.meaning}`,
    });
    timerRef.current = window.setTimeout(
      () => finishOrNext(nextHearts, score, correctCount, nextAttempts),
      700
    );
  }, [attempts, correctCount, cur, feedback, finishOrNext, hearts, recordGentleMistake, recordWordOutcome, score, yPct]);

  const tapPad = useCallback(
    (opt: string) => {
      if (feedback || roundLockedRef.current || completedRef.current) return;
      roundLockedRef.current = true;
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      const ok = opt === cur.meaning;
      recordWordOutcome(cur.cardId, ok);

      if (ok) {
        playCorrectSound();
        speak(cur.ru);
        const nextStreak = streak + 1;
        const speedBonus = Math.max(0, Math.round((88 - yPct) * 0.25));
        const pts = computeComboBonus(nextStreak, 22 + speedBonus).points;
        const nextScore = score + pts;
        const nextCorrect = correctCount + 1;
        setStreak(nextStreak);
        setScore(nextScore);
        setCorrectCount(nextCorrect);
        setFeedback({ok: true, text: `⭐ +${pts}`, pickedOpt: opt});
        timerRef.current = window.setTimeout(
          () => finishOrNext(hearts, nextScore, nextCorrect, nextAttempts),
          380
        );
      } else {
        playGentleWrongSound();
        const nextHearts = hearts - 1;
        setHearts(nextHearts);
        setStreak(0);
        setFeedback({ok: false, text: `${cur.ruDisplay} = ${cur.meaning}`, pickedOpt: opt});
        recordGentleMistake(cur.ruDisplay, cur.meaning, cur.ruDisplay);
        timerRef.current = window.setTimeout(
          () => finishOrNext(nextHearts, score, correctCount, nextAttempts),
          750
        );
      }
    },
    [attempts, correctCount, cur, feedback, finishOrNext, hearts, recordGentleMistake, recordWordOutcome, score, speak, streak, yPct]
  );

  // Desktop 1-4 shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= pads.length) {
        e.preventDefault();
        tapPad(pads[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pads, tapPad]);

  return (
    <div className="space-y-3.5">
      <Part2HudBar
        gameId="falling-words"
        progressLabel={`${starIdx + 1}/${totalStars}`}
        score={score}
        streak={streak}
        extraRight={
          <span className="inline-flex items-center gap-0.5 text-rose-500">
            {[1, 2, 3].map((n) => (
              <Heart key={n} className={`w-3.5 h-3.5 ${n <= hearts ? 'fill-current' : 'opacity-25'}`} />
            ))}
          </span>
        }
      />

      {/* Night Sky Arena */}
      <div className="relative h-48 sm:h-56 rounded-2xl bg-gradient-to-b from-[#0F172A] via-[#1E293B] to-[#312E81] border border-[#334155] overflow-hidden select-none">
        <div className="absolute top-2 left-3 text-[10px] font-semibold text-amber-200/80">
          {pickL(lang, 'Catch the falling star!', 'Поймайте падающую звезду!', '接住下落的词汇流星！')}
        </div>

        {/* Falling Star */}
        <div
          style={{top: `${yPct}%`, left: `${xPct}%`, transform: 'translate(-50%, -50%)'}}
          className="absolute px-3.5 py-1.5 rounded-2xl bg-amber-300 text-slate-950 font-serif text-base sm:text-xl font-bold shadow-[0_0_20px_rgba(252,211,77,0.7)] border-2 border-white whitespace-nowrap transition-[top] duration-75"
        >
          ✦ {cur.ruDisplay}
        </div>

        {feedback && (
          <div
            className={`absolute inset-x-4 bottom-8 py-1.5 px-3 rounded-xl text-center text-xs font-bold ${
              feedback.ok ? 'bg-emerald-500/90 text-white' : 'bg-rose-500/90 text-white'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Ground Horizon */}
        <div className="absolute inset-x-0 bottom-0 h-3 bg-gradient-to-r from-[#2D6A4F] via-[#3A7D5E] to-[#2D6A4F]" />
      </div>

      {/* 4 Catcher Pads */}
      <div className="grid grid-cols-2 gap-2">
        {pads.map((opt, idx) => {
          const isPicked = feedback?.pickedOpt === opt;
          const isRight = opt === cur.meaning;
          let padCls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#D97706]';
          if (feedback) {
            if (isRight) padCls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            else if (isPicked) padCls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300';
            else padCls = 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-55';
          }
          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              disabled={Boolean(feedback)}
              onClick={() => tapPad(opt)}
              className={`p-3 rounded-2xl border-2 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:cursor-default flex items-center justify-center gap-1.5 leading-snug ${padCls}`}
            >
              <span className="hidden sm:inline text-[10px] font-mono opacity-50">{idx + 1}.</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ==================== 6. WORD BATTLESHIP (Морской Бой Слов) ====================
interface ShipDef {
  id: number;
  cells: string[]; // "r:c"
}

function buildFleet(): ShipDef[] {
  const N = 5;
  const occupied = new Set<string>();
  const lengths = [3, 2, 2];
  const ships: ShipDef[] = [];

  for (let s = 0; s < lengths.length; s++) {
    const len = lengths[s];
    for (let tries = 0; tries < 80; tries++) {
      const horiz = Math.random() > 0.5;
      const r0 = Math.floor(Math.random() * (horiz ? N : N - len + 1));
      const c0 = Math.floor(Math.random() * (horiz ? N - len + 1 : N));
      const cells: string[] = [];
      let clash = false;
      for (let i = 0; i < len; i++) {
        const key = `${r0 + (horiz ? 0 : i)}:${c0 + (horiz ? i : 0)}`;
        if (occupied.has(key)) {
          clash = true;
          break;
        }
        cells.push(key);
      }
      if (!clash) {
        cells.forEach((k) => occupied.add(k));
        ships.push({id: s + 1, cells});
        break;
      }
    }
  }
  return ships;
}

export const WordBattleshipGame: React.FC<Part2GameProps> = ({
  customCards,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const [deck] = useState<DeckWordChoice[]>(() => buildDeckPool(customCards, 24, lang));

  const [fleet] = useState<ShipDef[]>(() => buildFleet());
  const allShipCells = useMemo(() => new Set(fleet.flatMap((s) => s.cells)), [fleet]);

  const [shots, setShots] = useState<Record<string, 'hit' | 'miss'>>({});
  const [targetCell, setTargetCell] = useState<string | null>(null);
  const [wordIdx, setWordIdx] = useState(0);
  const [salvos, setSalvos] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [radarHint, setRadarHint] = useState<{text: string; kind: 'hit' | 'splash' | 'misfire'} | null>(null);
  const [shotFeedback, setShotFeedback] = useState<{pickedOpt: string; correctOpt: string; ok: boolean} | null>(null);
  const [fleetSunkDone, setFleetSunkDone] = useState(false);
  const completedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const shotTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (shotTimerRef.current !== null) window.clearTimeout(shotTimerRef.current);
    };
  }, []);

  const curWord = deck[wordIdx % deck.length];
  const challengeOpts = useMemo(() => {
    const decoys = pickMeaningDecoys(deck, curWord.meaning, 2);
    return shuffle([curWord.meaning, ...decoys]);
  }, [deck, curWord]);

  const sunkShips = fleet.filter((s) => s.cells.every((c) => shots[c] === 'hit')).length;
  const hitCount = Object.values(shots).filter((v) => v === 'hit').length;

  const pickCell = (key: string) => {
    if (shots[key] || fleetSunkDone || completedRef.current || shotFeedback) return;
    playTapSound();
    setTargetCell(key);
  };

  const fireAnswer = (opt: string) => {
    if (!targetCell || fleetSunkDone || completedRef.current || shotFeedback) return;
    const nextSalvos = salvos + 1;
    setSalvos(nextSalvos);
    const ok = opt === curWord.meaning;
    recordWordOutcome(curWord.cardId, ok);
    setShotFeedback({pickedOpt: opt, correctOpt: curWord.meaning, ok});

    if (ok) {
      speak(curWord.ru);
      const isHit = allShipCells.has(targetCell);
      const nextShots = {...shots, [targetCell]: isHit ? ('hit' as const) : ('miss' as const)};
      setShots(nextShots);
      const nextCorrect = correctCount + 1;
      const pts = isHit ? 40 : 15;
      const nextScore = score + pts;
      setCorrectCount(nextCorrect);
      setScore(nextScore);

      if (isHit) {
        playCorrectSound();
        const justSunk = fleet.some(
          (s) => s.cells.includes(targetCell) && s.cells.every((c) => nextShots[c] === 'hit')
        );
        setRadarHint({
          kind: 'hit',
          text: justSunk
            ? pickL(lang, '⚓ Direct hit — Ship SUNK!', '⚓ Прямое попадание — Корабль ПОТОПЛЕН!', '⚓ 命中要害——战舰已击沉！')
            : pickL(lang, '💥 Direct HIT on enemy hull!', '💥 Попадание в корабль!', '💥 击中敌舰！'),
        });
      } else {
        playCorrectSound();
        const [tr, tc] = targetCell.split(':').map(Number);
        let minDist = 99;
        for (const sc of allShipCells) {
          if (nextShots[sc] === 'hit') continue;
          const [sr, scCol] = sc.split(':').map(Number);
          minDist = Math.min(minDist, Math.abs(tr - sr) + Math.abs(tc - scCol));
        }
        setRadarHint({
          kind: 'splash',
          text: pickL(
            lang,
            `🌊 Accurate shot (empty water) · Sonar: nearest ship ${minDist} tile(s) away`,
            `🌊 Точный выстрел (мимо цели) · Сонар: до корабля ${minDist} кл.`,
            `🌊 击中海域 · 声呐：最近敌舰距离 ${minDist} 格`
          ),
        });
      }

      const totalHitsNow = Object.values(nextShots).filter((v) => v === 'hit').length;
      if (totalHitsNow >= allShipCells.size) {
        setFleetSunkDone(true);
        timerRef.current = window.setTimeout(() => {
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete({
              score: Math.round((nextScore + 60) * diff.xpMultiplier),
              correctCount: nextCorrect,
              totalQuestions: nextSalvos,
            });
          }
        }, 700);
      } else {
        if (shotTimerRef.current !== null) window.clearTimeout(shotTimerRef.current);
        shotTimerRef.current = window.setTimeout(() => {
          setShotFeedback(null);
          setTargetCell(null);
          setWordIdx((w) => w + 1);
        }, 480);
      }
    } else {
      playGentleWrongSound();
      recordGentleMistake(curWord.ruDisplay, curWord.meaning, curWord.ruDisplay);
      setRadarHint({
        kind: 'misfire',
        text: pickL(
          lang,
          `💨 Misfire! ${curWord.ruDisplay} = ${curWord.meaning}`,
          `💨 Осечка! ${curWord.ruDisplay} = ${curWord.meaning}`,
          `💨 哑火！${curWord.ruDisplay} = ${curWord.meaning}`
        ),
      });
      if (shotTimerRef.current !== null) window.clearTimeout(shotTimerRef.current);
      shotTimerRef.current = window.setTimeout(() => {
        setShotFeedback(null);
        setTargetCell(null);
        setWordIdx((w) => w + 1);
      }, 850);
    }
  };

  return (
    <div className="space-y-3.5">
      <Part2HudBar
        gameId="word-battleship"
        progressLabel={`${sunkShips}/${fleet.length} ⚓`}
        score={score}
        extraRight={
          <span className="text-[#1D4ED8] dark:text-[#60A5FA]">
            {hitCount}/{allShipCells.size} 💥
          </span>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
        {/* 5x5 Sea Grid */}
        <div className="sm:col-span-6 flex justify-center">
          <div className="p-2.5 rounded-2xl bg-[#0F2942] border-2 border-[#1E4B75] grid grid-cols-5 gap-1.5">
            {Array.from({length: 25}, (_, idx) => {
              const r = Math.floor(idx / 5);
              const c = idx % 5;
              const key = `${r}:${c}`;
              const shot = shots[key];
              const isTarget = targetCell === key;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={Boolean(shot)}
                  onClick={() => pickCell(key)}
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl font-bold text-sm flex items-center justify-center transition cursor-pointer ${
                    shot === 'hit'
                      ? 'bg-emerald-600 text-white border-2 border-emerald-300 shadow-xs'
                      : shot === 'miss'
                      ? 'bg-[#193F63] text-[#7DA8CF] opacity-65 cursor-default'
                      : isTarget
                      ? 'bg-amber-400 text-slate-950 ring-2 ring-white scale-105'
                      : 'bg-[#174269] hover:bg-[#1F5688] text-[#93C5FD] border border-[#2B6499]'
                  }`}
                >
                  {shot === 'hit' ? '💥' : shot === 'miss' ? '•' : isTarget ? '🎯' : '≈'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cannon Fire Console */}
        <div className="sm:col-span-6 space-y-2.5">
          {radarHint && (
            <div
              className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                radarHint.kind === 'hit'
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                  : radarHint.kind === 'misfire'
                  ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-700 dark:text-rose-300'
                  : 'bg-[#EDF5FA] dark:bg-[#132536] border-[#93C5FD]/40 text-[#1E3A8A] dark:text-[#93C5FD]'
              }`}
            >
              <Waves className="w-3.5 h-3.5 shrink-0" />
              <span>{radarHint.text}</span>
            </div>
          )}

          {!targetCell ? (
            <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-dashed border-[#DFD4BC] dark:border-[#2C3A32] text-center space-y-1.5">
              <Crosshair className="w-6 h-6 mx-auto text-[#1D4ED8] dark:text-[#60A5FA]" />
              <div className="text-sm font-bold">
                {pickL(lang, 'Tap any water tile to aim!', 'Нажмите на клетку моря для выстрела!', '点击海面方格锁定目标！')}
              </div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(lang, '3 hidden ships (sizes 3, 2, 2)', 'Спрятано 3 корабля (3, 2, 2 кл.)', '海域藏有 3 艘战舰（长 3、2、2 格）')}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#1D4ED8]/45 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                  🎯 {pickL(lang, 'Translate to fire:', 'Переведите для выстрела:', '翻译开炮：')}
                </span>
                <button
                  type="button"
                  onClick={() => speak(curWord.ru)}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 text-[#1D4ED8]" />
                </button>
              </div>
              <div className="font-serif text-2xl font-bold text-center">{curWord.ruDisplay}</div>
              <div className="space-y-1.5">
                {challengeOpts.map((opt, idx) => {
                  const isPicked = shotFeedback?.pickedOpt === opt;
                  const isRight = shotFeedback && opt === shotFeedback.correctOpt;
                  let optCls =
                    'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#1D4ED8]';
                  if (shotFeedback) {
                    if (isRight) optCls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1A4B36] dark:text-[#9BE2BC]';
                    else if (isPicked) optCls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
                    else optCls = 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-55';
                  }
                  return (
                    <button
                      key={`${idx}-${opt}`}
                      type="button"
                      disabled={Boolean(shotFeedback)}
                      onClick={() => fireAnswer(opt)}
                      className={`w-full p-2.5 rounded-xl border-2 text-xs sm:text-sm font-semibold text-left transition cursor-pointer disabled:cursor-default ${optCls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== 7. EMOJI DECODER (Немой Переводчик) ====================
const EMOJI_KEYWORDS: Array<[RegExp, string]> = [
  [/бог|господ|heaven|god|lord|神|主/i, '🕊️ ✨ 👑'],
  [/свет|солн|sun|light|star|光|太阳|星/i, '☀️ ✨ 💡'],
  [/вод|рек|мор|дожд|пить|water|sea|river|drink|水|海|河|喝/i, '💧 🌊 🥤'],
  [/огн|огон|свеч|fire|flame|light|火|蜡烛/i, '🔥 🕯️ ✨'],
  [/хлеб|ед|куш|есть|обед|ужин|завтрак|food|eat|bread|dinner|吃|饭|面包/i, '🍞 🍽️ 😋'],
  [/сердц|любов|люб|heart|love|爱|心/i, '❤️ 💓 🤝'],
  [/мир|спокой|peace|calm|和平|平安/i, '🕊️ 🌿 ☁️'],
  [/дом|комнат|двер|home|house|room|door|家|房|门/i, '🏠 🚪 🛋️'],
  [/книг|слово|чита|урок|учи|book|word|read|study|lesson|书|学|课|读/i, '📖 ✍️ 🎓'],
  [/дн|рожден|празд|подар|торт|birthday|gift|party|cake|生日|礼物|蛋糕/i, '🎂 🎁 🎈'],
  [/врем|час|год|месяц|сегодн|завтра|вчера|time|hour|day|year|today|时间|天|年/i, '⏳ 🕰️ 📅'],
  [/друг|подруг|сем|мам|пап|брат|сестр|friend|family|mom|dad|朋友|家|妈|爸/i, '🤝 👨‍👩‍👧 😊'],
  [/дорог|путь|идти|ехать|машин|поезд|road|way|walk|go|car|路|走|车/i, '🛤️ 🚶 🧭'],
  [/работ|дела|труд|work|job|make|do|工作|做/i, '🛠️ 💼 💪'],
  [/говор|сказ|спрос|отве|speak|say|ask|talk|说|问|讲/i, '🗣️ 💬 👂'],
  [/дерев|сад|цвет|лист|яблок|фрукт|tree|apple|fruit|garden|树|苹果|花/i, '🌳 🍎 🌿'],
  [/ноч|спат|сон|луна|night|sleep|moon|dream|夜|睡|月/i, '🌙 🛌 💤'],
  [/денег|деньг|куп|магаз|цен|money|buy|shop|price|钱|买|商店/i, '💰 🛍️ 🏷️'],
  [/радост|счаст|улыб|весел|happy|joy|smile|高兴|快乐|笑/i, '😊 🎉 ✨'],
  [/музык|песн|петь|music|sing|song|音乐|唱|歌/i, '🎵 🎤 🎶'],
  [/рыб|овец|овц|птиц|живот|fish|sheep|bird|动物|鱼|羊|鸟/i, '🐟 🐑 🕊️'],
];

function inferEmojisForItem(item: FlashcardGameItem): string {
  const combined = `${item.ru} ${item.meaning} ${item.altMeaning ?? ''} ${item.note ?? ''}`;
  for (const [rx, icons] of EMOJI_KEYWORDS) {
    if (rx.test(combined)) return icons;
  }
  const cleanWord = stripStress(item.ru);
  if (cleanWord.endsWith('ть') || cleanWord.endsWith('ться')) return '⚡ 🎯 🏃';
  if (cleanWord.length <= 4) return '💎 🔤 ✨';
  return '🔮 📜 🗝️';
}

export const EmojiClueGame: React.FC<Part2GameProps> = ({
  customCards,
  difficulty,
  speak,
  recordWordOutcome,
  recordGentleMistake,
  onComplete,
}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const diff = getDifficultyParams(difficulty);
  const totalRounds = Math.min(8, diff.roundsPerSession);

  const [frozenCards] = useState<CustomFlashcard[]>(() => customCards);

  const [items] = useState(() => {
    const raw =
      frozenCards.length > 0
        ? buildFlashcardWordItems(frozenCards, totalRounds, lang)
        : CORE_WORD_PAIRS.slice(0, totalRounds).map((p, idx) => ({
            cardId: `core-${idx}`,
            ru: p.ru,
            ruDisplay: addRussianStress(p.ru),
            meaning: p.en,
            isRussian: true,
          }));
    return raw.slice(0, totalRounds).map((it) => {
      const targetWord = extractSpellableWord(it.ru) || it.ru;
      return {
        ...it,
        cardId: frozenCards.length > 0 ? it.cardId : undefined,
        targetWord,
        emojis: inferEmojisForItem(it),
      };
    });
  });

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showMeaningHint, setShowMeaningHint] = useState(false);
  const completedRef = useRef(false);

  const cur = items[roundIdx] ?? items[0];
  const options = useMemo(() => {
    if (!cur) return [];
    const seen = new Set<string>([cur.targetWord.toLowerCase()]);
    const pool: string[] = [];
    const cardDecoys =
      frozenCards.length > 0
        ? extractDecoyWordsFromCards(frozenCards, cur.targetWord.toLowerCase(), 6)
        : [];
    for (const w of cardDecoys) {
      const key = w.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        pool.push(w);
        if (pool.length >= 3) break;
      }
    }
    for (const pair of shuffle(CORE_WORD_PAIRS)) {
      if (pool.length >= 3) break;
      const key = pair.ru.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        pool.push(pair.ru);
      }
    }
    return shuffle([cur.targetWord, ...pool.slice(0, 3)]);
  }, [cur, frozenCards]);

  useEffect(() => {
    setPicked(null);
    setShowMeaningHint(false);
  }, [roundIdx]);

  if (!cur) return null;

  const firstLetter = cur.targetWord[0]?.toUpperCase() ?? '';
  const pattern = `${firstLetter} ${Array(Math.max(1, cur.targetWord.length - 1)).fill('_').join(' ')}`;

  const choose = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = stripStress(opt).toLowerCase() === stripStress(cur.targetWord).toLowerCase();
    recordWordOutcome(cur.cardId, ok);

    if (ok) {
      playCorrectSound();
      speak(opt);
      const nextStreak = streak + 1;
      const pts = computeComboBonus(nextStreak, showMeaningHint ? 20 : 32).points;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
    } else {
      playGentleWrongSound();
      setStreak(0);
      recordGentleMistake(cur.emojis, cur.ruDisplay, cur.meaning);
    }
  };

  const next = () => {
    if (roundIdx + 1 < items.length) {
      setRoundIdx((r) => r + 1);
    } else if (!completedRef.current) {
      completedRef.current = true;
      onComplete({
        score: score > 0 ? Math.round(score * diff.xpMultiplier) : 0,
        correctCount,
        totalQuestions: items.length,
      });
    }
  };

  return (
    <div className="space-y-4 text-center">
      <Part2HudBar
        gameId="emoji-clue"
        progressLabel={`${roundIdx + 1}/${items.length}`}
        score={score}
        streak={streak}
      />

      <div className="p-5 rounded-3xl bg-gradient-to-br from-[#FDF2F8] to-[#FCF9F2] dark:from-[#2B1522] dark:to-[#141A17] border border-[#FBCFE8] dark:border-[#4A2239] space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#DB2777] dark:text-[#F472B6]">
          {pickL(lang, 'Decode the Symbols', 'Разгадайте слово по символам', '根据符号猜出俄语单词')}
        </div>
        <div className="text-4xl sm:text-5xl tracking-widest py-1" aria-label="Emoji clue">
          {cur.emojis}
        </div>
        <div className="font-mono text-sm sm:text-base font-bold tracking-wider text-[#222B24] dark:text-[#F4EFE6]">
          {pattern} <span className="text-xs opacity-60">({cur.targetWord.length})</span>
        </div>

        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => speak(cur.targetWord, true)}
            className="btn-ghost text-xs py-1 px-2.5"
          >
            <Volume2 className="w-3.5 h-3.5" /> {pickL(lang, 'Hear', 'Звук', '听发音')}
          </button>
          {!picked && !showMeaningHint && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowMeaningHint(true);
              }}
              className="btn-ghost text-xs py-1 px-2.5"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#D98A2B]" />{' '}
              {pickL(lang, 'Show Meaning', 'Подсказка', '看释义')}
            </button>
          )}
        </div>

        {showMeaningHint && !picked && (
          <div className="text-xs font-semibold text-[#9A5E14] dark:text-[#F2C16B]">
            {cur.meaning}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {options.map((opt, idx) => {
          const isPicked = picked === opt;
          const isRight = stripStress(opt).toLowerCase() === stripStress(cur.targetWord).toLowerCase();
          let cls =
            'border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#DB2777]';
          if (picked) {
            if (isRight) cls = 'border-[#2D6A4F] bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D4835] dark:text-[#7AD4A6]';
            else if (isPicked) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300';
            else cls = 'opacity-50 border-[#E7DEC9] dark:border-[#2C3A32]';
          }
          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => choose(opt)}
              className={`p-3.5 rounded-2xl border-2 font-serif text-lg sm:text-xl font-bold transition cursor-pointer disabled:cursor-default ${cls}`}
            >
              {addRussianStress(opt)}
            </button>
          );
        })}
      </div>

      <div className="min-h-[76px] flex items-center justify-center">
        {picked && (() => {
          const isOk = stripStress(picked).toLowerCase() === stripStress(cur.targetWord).toLowerCase();
          return (
            <div
              className={`w-full p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-left ${
                isOk
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                  : 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-800 dark:text-rose-200'
              }`}
            >
              <div className="text-xs font-semibold flex items-center gap-1.5">
                {isOk ? (
                  <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>
                  {cur.ruDisplay} — <span className="opacity-85">{cur.meaning}</span>
                </span>
              </div>
              <button type="button" onClick={next} className="btn-primary text-xs py-2 px-4">
                {roundIdx + 1 < items.length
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
