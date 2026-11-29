import React, {useMemo, useState} from 'react';
import {motion} from 'framer-motion';
import {Volume2, CheckCircle2, RotateCcw, ArrowRight, Sparkles} from 'lucide-react';
import {BibleVerseItem, MiniGameId} from '../../types';
import {BIBLICAL_ROOT_FAMILIES, CORE_WORD_PAIRS} from '../../data/seedVerses';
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
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';

export interface MiniGameOutcome {
  score: number;
  correctCount: number;
  totalQuestions: number;
}

interface Props {
  gameId: MiniGameId;
  verses: BibleVerseItem[];
  compactInLesson?: boolean;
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
];

export const MiniGameEngine: React.FC<Props> = ({
  gameId,
  verses,
  compactInLesson = false,
  onComplete,
}) => {
  const {settings, addMistake} = useApp();
  const meta = GAMES_CATALOG.find((g) => g.id === gameId)!;
  const primaryVerse = verses[0] ?? {
    book: 43,
    chapter: 1,
    verse: 1,
    ruText: 'В начале было Слово, и Слово было с Богом.',
    ruTokens: [],
    parallelText: 'In the beginning was the Word, and the Word was with God.',
  };

  const speak = (txt: string, slow = false) =>
    speakRussian(txt, {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      slow,
      voiceName: settings.ttsVoiceName,
    });

  const recordGentleMistake = (promptEn: string, expectedAnswer: string, parallelHint: string) => {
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
  };

  // ==================== 1. VERSE MOSAIC ====================
  if (gameId === 'verse-mosaic') {
    const words = useMemo(() => {
      const raw = primaryVerse.ruText.split(/\s+/).filter(Boolean);
      return raw.slice(0, compactInLesson ? 8 : 10);
    }, [primaryVerse.ruText, compactInLesson]);
    const [pool, setPool] = useState(() => shuffle(words.map((w, i) => ({id: `${i}-${w}`, word: w}))));
    const [picked, setPicked] = useState<Array<{id: string; word: string}>>([]);
    const [status, setStatus] = useState<'idle' | 'ok' | 'gentle'>('idle');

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

    const handleCheck = () => {
      const built = normalizeRussianForCompare(picked.map((p) => p.word).join(' '));
      const target = normalizeRussianForCompare(words.join(' '));
      if (built === target) {
        setStatus('ok');
        playCorrectSound();
        speak(words.join(' '));
      } else {
        setStatus('gentle');
        playGentleWrongSound();
        recordGentleMistake('Rebuild the Russian verse in order', words.join(' '), primaryVerse.parallelText);
      }
    };

    return (
      <div className="space-y-5">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {meta.titleEn} · {meta.skillEn}
          </div>
          <p className="font-serif italic text-base text-[#3F4A41] dark:text-[#D1DACF]">
            “{primaryVerse.parallelText}”
          </p>
        </div>

        <div className="min-h-[68px] p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border-2 border-dashed border-[#D8CBB1] dark:border-[#2E3C34] flex flex-wrap gap-2 items-center">
          {picked.length === 0 && (
            <span className="text-xs text-[#7D877E]">Tap the Russian words below in the right order...</span>
          )}
          {picked.map((item) => (
            <motion.button
              key={item.id}
              type="button"
              layout
              whileTap={{scale: 0.94}}
              onClick={() => handleUnpick(item)}
              className="px-3 py-1.5 rounded-xl bg-[#2D6A4F] text-white text-sm font-serif border-b-2 border-[#1E4B37] cursor-pointer"
            >
              {item.word}
            </motion.button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {pool.map((item) => (
            <motion.button
              key={item.id}
              type="button"
              layout
              whileTap={{scale: 0.94}}
              onClick={() => handlePick(item)}
              className="px-3.5 py-2 rounded-xl bg-[#FFFDF8] dark:bg-[#1D2722] border border-[#E7DEC9] border-b-2 border-b-[#D5C9B0] dark:border-[#2C3A32] hover:border-[#2D6A4F] text-sm font-serif transition cursor-pointer"
            >
              {item.word}
            </motion.button>
          ))}
        </div>

        {status !== 'idle' && (
          <motion.div
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            className={`p-3.5 rounded-2xl text-sm font-medium ${
              status === 'ok'
                ? 'bg-[#E9F5EE] dark:bg-[#142A20] text-[#1A4B36] dark:text-[#9BE2BC]'
                : 'bg-[#FDF4E2] dark:bg-[#2C2212] text-[#6B4411] dark:text-[#F8DDA6]'
            }`}
          >
            {status === 'ok'
              ? 'Well done! You arranged the Russian Scripture beautifully.'
              : `Correct order: “${words.join(' ')}”. Saved gently to your Mistake Bank for calm review.`}
          </motion.div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setPool(shuffle(words.map((w, i) => ({id: `${i}-${w}`, word: w}))));
              setPicked([]);
              setStatus('idle');
            }}
            className="btn-ghost text-xs"
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>

          {status === 'idle' ? (
            <button type="button" onClick={handleCheck} disabled={picked.length === 0} className="btn-primary">
              Check Answer
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onComplete({score: status === 'ok' ? 100 : 45, correctCount: status === 'ok' ? 1 : 0, totalQuestions: 1})
              }
              className="btn-primary"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== 2. AUDIO ECHO ====================
  if (gameId === 'audio-echo') {
    const distractors = useMemo(() => {
      const others = verses.slice(1).map((v) => v.ruText);
      const fallbacks = [
        'Всегда радуйтесь и непрестанно молитесь.',
        'Бог есть свет, и нет в Нём никакой тьмы.',
        'В начале сотворил Бог небо и землю.',
      ].filter((s) => s !== primaryVerse.ruText);
      return shuffle([primaryVerse.ruText, ...others.slice(0, 2), ...fallbacks].slice(0, 4));
    }, [verses, primaryVerse.ruText]);

    const [selected, setSelected] = useState<string | null>(null);
    const isCorrect = selected === primaryVerse.ruText;

    const handleChoose = (opt: string) => {
      if (selected) return;
      setSelected(opt);
      if (opt === primaryVerse.ruText) {
        playCorrectSound();
      } else {
        playGentleWrongSound();
        recordGentleMistake('Identify the spoken Russian verse', primaryVerse.ruText, primaryVerse.parallelText);
      }
    };

    return (
      <div className="space-y-5">
        <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
          {meta.titleEn} · Listen to the Russian voice and pick the exact matching verse
        </div>

        <div className="p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              speak(primaryVerse.ruText, false);
            }}
            className="btn-primary"
          >
            <Volume2 className="w-4 h-4" /> Listen to Verse
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              speak(primaryVerse.ruText, true);
            }}
            className="btn-secondary"
          >
            0.7× Slow
          </button>
        </div>

        <div className="space-y-2.5">
          {distractors.map((opt) => {
            const picked = selected === opt;
            const correctOpt = opt === primaryVerse.ruText;
            return (
              <motion.button
                key={opt}
                type="button"
                whileTap={!selected ? {scale: 0.99} : undefined}
                onClick={() => handleChoose(opt)}
                className={`w-full text-left p-4 rounded-2xl border font-serif text-base transition cursor-pointer ${
                  !selected
                    ? 'bg-[#FFFDF8] dark:bg-[#1D2722] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F]'
                    : correctOpt
                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                    : picked
                    ? 'bg-[#FDF4E2] dark:bg-[#2C2212] border-[#D98A2B]'
                    : 'opacity-50 border-[#E7DEC9] dark:border-[#2C3A32]'
                }`}
              >
                {opt}
              </motion.button>
            );
          })}
        </div>

        {selected && (
          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="text-sm text-[#4F5B52] dark:text-[#B1BDB4]">
              {isCorrect ? 'Great ear! Exact match.' : `Meaning: “${primaryVerse.parallelText}”`}
            </span>
            <button
              type="button"
              onClick={() =>
                onComplete({score: isCorrect ? 100 : 45, correctCount: isCorrect ? 1 : 0, totalQuestions: 1})
              }
              className="btn-primary"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. MEANING FLASH ====================
  if (gameId === 'meaning-flash') {
    const roundsTotal = compactInLesson ? 3 : 6;
    const questions = useMemo(() => {
      const sample = shuffle(CORE_WORD_PAIRS).slice(0, roundsTotal);
      return sample.map((item) => {
        const isTrue = Math.random() >= 0.45;
        const decoy = CORE_WORD_PAIRS.find((x) => x.ru !== item.ru) ?? CORE_WORD_PAIRS[0];
        return {
          ru: addRussianStress(item.ru),
          shownMeaning: isTrue ? item.en : decoy.en,
          trueMeaning: item.en,
          isTrue,
        };
      });
    }, [roundsTotal]);

    const [idx, setIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [combo, setCombo] = useState(0);
    const [correct, setCorrect] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);
    const current = questions[idx];

    const answer = (choice: boolean) => {
      if (feedback) return;
      const ok = choice === current.isTrue;
      if (ok) {
        playCorrectSound();
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setCorrect((c) => c + 1);
        setScore((s) => s + 25 + nextCombo * 5);
        setFeedback('Correct!');
      } else {
        playGentleWrongSound();
        setCombo(0);
        setFeedback(`${current.ru} means “${current.trueMeaning}”`);
        recordGentleMistake(`Meaning of ${current.ru}`, `${current.ru} — ${current.trueMeaning}`, current.trueMeaning);
      }
      window.setTimeout(() => {
        setFeedback(null);
        if (idx + 1 >= questions.length) {
          onComplete({
            score: score + (ok ? 25 + (combo + 1) * 5 : 0),
            correctCount: correct + (ok ? 1 : 0),
            totalQuestions: questions.length,
          });
        } else {
          setIdx((i) => i + 1);
        }
      }, 650);
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
          <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {meta.titleEn} · {idx + 1} / {questions.length}
          </span>
          <span>
            Score: <strong className="text-[#2D6A4F] dark:text-[#66BA93]">{score}</strong> · Combo ×{combo}
          </span>
        </div>

        <div className="p-8 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] text-center space-y-2">
          <div className="font-serif text-3xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">{current.ru}</div>
          <div className="text-sm text-[#6B766C] dark:text-[#98A69C]">means</div>
          <div className="text-xl font-semibold">“{current.shownMeaning}”</div>
        </div>

        {feedback ? (
          <div className="text-center text-sm font-semibold text-[#2D6A4F] dark:text-[#66BA93] py-2">{feedback}</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => answer(true)} className="btn-primary py-3">
              True
            </button>
            <button type="button" onClick={() => answer(false)} className="btn-secondary py-3">
              False
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 4. MEMORY PAIRS ====================
  if (gameId === 'memory-pairs') {
    const pairCount = compactInLesson ? 3 : 6;
    const cards = useMemo(() => {
      const subset = shuffle(CORE_WORD_PAIRS).slice(0, pairCount);
      return shuffle(
        subset.flatMap((p, i) => [
          {uid: `ru-${i}`, pairId: i, label: addRussianStress(p.ru), kind: 'ru' as const},
          {uid: `en-${i}`, pairId: i, label: p.en, kind: 'en' as const},
        ])
      );
    }, [pairCount]);

    const [flipped, setFlipped] = useState<string[]>([]);
    const [matched, setMatched] = useState<number[]>([]);
    const [moves, setMoves] = useState(0);

    const handleCardClick = (uid: string, pairId: number) => {
      if (matched.includes(pairId) || flipped.includes(uid) || flipped.length === 2) return;
      playTapSound();
      const next = [...flipped, uid];
      setFlipped(next);
      if (next.length === 2) {
        setMoves((m) => m + 1);
        const first = cards.find((c) => c.uid === next[0])!;
        if (first.pairId === pairId) {
          playCorrectSound();
          const nextMatched = [...matched, pairId];
          setMatched(nextMatched);
          setFlipped([]);
          if (nextMatched.length === pairCount) {
            const finalScore = Math.max(50, 140 - moves * 6);
            window.setTimeout(
              () => onComplete({score: finalScore, correctCount: pairCount, totalQuestions: pairCount}),
              500
            );
          }
        } else {
          window.setTimeout(() => setFlipped([]), 620);
        }
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex justify-between text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
          <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {meta.titleEn} · Match each Russian word with its English meaning
          </span>
          <span>
            Pairs: {matched.length}/{pairCount} · Moves: {moves}
          </span>
        </div>

        <div className={`grid gap-2.5 ${pairCount === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {cards.map((c) => {
            const isOpen = flipped.includes(c.uid) || matched.includes(c.pairId);
            const isDone = matched.includes(c.pairId);
            return (
              <motion.button
                key={c.uid}
                type="button"
                whileTap={{scale: 0.96}}
                onClick={() => handleCardClick(c.uid, c.pairId)}
                className={`h-20 rounded-2xl border p-2 text-sm font-medium transition cursor-pointer ${
                  isDone
                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                    : isOpen
                    ? 'bg-[#FFFDF8] dark:bg-[#1D2722] border-[#D98A2B]'
                    : 'bg-[#F3ECD9] dark:bg-[#222C26] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F]'
                }`}
              >
                {isOpen ? (
                  <span className={c.kind === 'ru' ? 'font-serif text-base font-semibold' : 'text-xs font-medium'}>
                    {c.label}
                  </span>
                ) : (
                  <span className="font-serif text-lg text-[#9D8F74]">✦</span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== 5. SCROLL CLOZE ====================
  if (gameId === 'scroll-cloze') {
    const tokens = primaryVerse.ruText.split(/\s+/).filter(Boolean);
    const targetIndex = useMemo(() => {
      let best = 0;
      tokens.forEach((w, i) => {
        if (w.replace(/[^а-яА-ЯёЁ]/g, '').length > tokens[best].replace(/[^а-яА-ЯёЁ]/g, '').length) best = i;
      });
      return best;
    }, [tokens]);

    const missingWord = tokens[targetIndex] ?? 'Слово';
    const cleanMissing = missingWord.replace(/[.,!?;:«»"]/g, '');
    const options = useMemo(
      () => shuffle([cleanMissing, ...shuffle(DECOY_RU_WORDS.filter((w) => w !== cleanMissing.toLowerCase())).slice(0, 3)]),
      [cleanMissing]
    );

    const [choice, setChoice] = useState<string | null>(null);
    const ok = choice === cleanMissing;

    const pick = (opt: string) => {
      if (choice) return;
      setChoice(opt);
      if (opt === cleanMissing) {
        playCorrectSound();
      } else {
        playGentleWrongSound();
        recordGentleMistake('Fill the missing word on the scroll', primaryVerse.ruText, primaryVerse.parallelText);
      }
    };

    return (
      <div className="space-y-5">
        <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
          {meta.titleEn} · Restore the faded Russian word on the scroll using context
        </div>

        <div className="p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
          <p className="font-serif text-xl leading-relaxed">
            {tokens.map((tok, i) =>
              i === targetIndex ? (
                <span
                  key={i}
                  className="inline-block mx-1 px-3 py-0.5 rounded-lg border-b-2 border-[#2D6A4F] bg-[#2D6A4F]/10 font-semibold"
                >
                  {choice ?? '______'}
                </span>
              ) : (
                <span key={i}>{tok} </span>
              )
            )}
          </p>
          <p className="text-xs italic text-[#6B766C] dark:text-[#98A69C]">“{primaryVerse.parallelText}”</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {options.map((opt) => (
            <motion.button
              key={opt}
              type="button"
              whileTap={!choice ? {scale: 0.97} : undefined}
              onClick={() => pick(opt)}
              className={`p-3.5 rounded-2xl border font-serif text-base transition cursor-pointer ${
                !choice
                  ? 'bg-[#FFFDF8] dark:bg-[#1D2722] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F]'
                  : opt === cleanMissing
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                  : choice === opt
                  ? 'bg-[#FDF4E2] dark:bg-[#2C2212] border-[#D98A2B]'
                  : 'opacity-50 border-[#E7DEC9] dark:border-[#2C3A32]'
              }`}
            >
              {opt}
            </motion.button>
          ))}
        </div>

        {choice && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-sm font-medium">
              {ok ? 'Restored accurately!' : `Correct word: “${cleanMissing}”`}
            </span>
            <button
              type="button"
              onClick={() => onComplete({score: ok ? 100 : 45, correctCount: ok ? 1 : 0, totalQuestions: 1})}
              className="btn-primary"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 6. ROOT TREE ====================
  if (gameId === 'root-tree') {
    const family = useMemo(
      () => BIBLICAL_ROOT_FAMILIES[Math.floor(Math.random() * BIBLICAL_ROOT_FAMILIES.length)],
      []
    );
    const words = useMemo(() => shuffle([...family.related.slice(0, 3), family.intruder]), [family]);
    const [picked, setPicked] = useState<string | null>(null);
    const ok = picked === family.intruder;

    const handlePick = (w: string) => {
      if (picked) return;
      setPicked(w);
      if (w === family.intruder) {
        playCorrectSound();
      } else {
        playGentleWrongSound();
        recordGentleMistake(`Root family ${family.root}`, `Odd one out: ${family.intruder}`, family.meaningEn);
      }
    };

    return (
      <div className="space-y-5">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {meta.titleEn} · Spot the word that does NOT share the Slavic root{' '}
            <strong className="font-mono text-[#C7791C] dark:text-[#E7AD56]">{family.root}</strong> ({family.meaningEn})
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {words.map((w) => (
            <motion.button
              key={w}
              type="button"
              whileTap={!picked ? {scale: 0.97} : undefined}
              onClick={() => handlePick(w)}
              className={`p-4 rounded-2xl border font-serif text-lg transition cursor-pointer ${
                !picked
                  ? 'bg-[#FFFDF8] dark:bg-[#1D2722] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F]'
                  : w === family.intruder
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                  : picked === w
                  ? 'bg-[#FDF4E2] dark:bg-[#2C2212] border-[#D98A2B]'
                  : 'opacity-55 border-[#E7DEC9] dark:border-[#2C3A32]'
              }`}
            >
              {addRussianStress(w)}
            </motion.button>
          ))}
        </div>

        {picked && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] text-sm">
              <strong>{ok ? 'Spot on!' : `The odd one out was “${family.intruder}”.`}</strong> Root{' '}
              <span className="font-mono font-semibold">{family.root}</span> carries the meaning of “{family.meaningEn}”
              across related Russian Scripture words ({family.related.slice(0, 3).join(', ')}).
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onComplete({score: ok ? 100 : 50, correctCount: ok ? 1 : 0, totalQuestions: 1})}
                className="btn-primary"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== 7. SCRIBE SPELLING ====================
  if (gameId === 'scribe-spelling') {
    const pair = useMemo(() => CORE_WORD_PAIRS[Math.floor(Math.random() * CORE_WORD_PAIRS.length)], []);
    const target = pair.ru.toLowerCase();
    const extraLetters = ['о', 'а', 'е', 'т', 'н', 'с', 'р'];
    const tiles = useMemo(() => {
      const letters = [...target.split(''), ...extraLetters.slice(0, 3)];
      return shuffle(letters.map((ch, idx) => ({id: `${idx}-${ch}`, ch})));
    }, [target]);

    const [available, setAvailable] = useState(tiles);
    const [typed, setTyped] = useState<Array<{id: string; ch: string}>>([]);
    const [checked, setChecked] = useState<'idle' | 'ok' | 'gentle'>('idle');

    const addLetter = (item: {id: string; ch: string}) => {
      if (checked !== 'idle') return;
      playTapSound();
      setAvailable((a) => a.filter((x) => x.id !== item.id));
      setTyped((t) => [...t, item]);
    };

    const removeLetter = (item: {id: string; ch: string}) => {
      if (checked !== 'idle') return;
      playTapSound();
      setTyped((t) => t.filter((x) => x.id !== item.id));
      setAvailable((a) => [...a, item]);
    };

    const verify = () => {
      const word = typed.map((t) => t.ch).join('');
      if (word === target) {
        setChecked('ok');
        playCorrectSound();
        speak(target);
      } else {
        setChecked('gentle');
        playGentleWrongSound();
        recordGentleMistake(`Spell the Russian word for “${pair.en}”`, target, pair.en);
      }
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {meta.titleEn} · Spell the Russian word letter by letter
          </div>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              speak(target, true);
            }}
            className="btn-ghost text-xs"
          >
            <Volume2 className="w-4 h-4" /> Audio Hint
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] text-center space-y-3">
          <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">English Meaning</div>
          <div className="text-xl font-semibold">“{pair.en}”</div>
          <div className="flex justify-center flex-wrap gap-1.5 min-h-[44px] pt-2">
            {typed.length === 0 ? (
              <span className="text-xs text-[#8E9790]">Tap the Cyrillic tiles below...</span>
            ) : (
              typed.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => removeLetter(item)}
                  className="w-10 h-10 rounded-xl bg-[#2D6A4F] text-white font-serif text-lg font-bold border-b-2 border-[#1E4B37] cursor-pointer"
                >
                  {item.ch}
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {available.map((item) => (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{scale: 0.92}}
              onClick={() => addLetter(item)}
              className="w-11 h-11 rounded-xl bg-[#FFFDF8] dark:bg-[#1D2722] border border-[#E7DEC9] border-b-2 border-b-[#D5C9B0] dark:border-[#2C3A32] hover:border-[#2D6A4F] font-serif text-lg font-semibold cursor-pointer"
            >
              {item.ch}
            </motion.button>
          ))}
        </div>

        {checked !== 'idle' && (
          <div className="p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] text-sm text-center font-medium">
            {checked === 'ok'
              ? 'Flawless Cyrillic spelling!'
              : `Correct spelling: “${addRussianStress(target)}”`}
          </div>
        )}

        <div className="flex justify-between">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setAvailable(tiles);
              setTyped([]);
              setChecked('idle');
            }}
            className="btn-ghost text-xs"
          >
            <RotateCcw className="w-4 h-4" /> Clear
          </button>
          {checked === 'idle' ? (
            <button type="button" onClick={verify} disabled={typed.length === 0} className="btn-primary">
              Check Spelling
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onComplete({score: checked === 'ok' ? 100 : 45, correctCount: checked === 'ok' ? 1 : 0, totalQuestions: 1})
              }
              className="btn-primary"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== 8. STRESS HUNTER ====================
  if (gameId === 'stress-hunter') {
    const candidates = [
      'любовь',
      'благодать',
      'истина',
      'мудрость',
      'начале',
      'радуйтесь',
      'молитесь',
      'пастырь',
      'спасение',
      'творение',
    ];
    const {word, stressedWord, stressedIdx} = useMemo(() => {
      const sentenceWords = primaryVerse.ruText
        .split(/\s+/)
        .map((w) => stripStress(w).replace(/[^а-яА-ЯёЁ]/g, '').toLowerCase())
        .filter(Boolean);
      const pickedIdxInSentence = sentenceWords.findIndex(
        (w, idx) =>
          w.length >= 5 &&
          countVowels(w) >= 2 &&
          hasVerifiedRussianStress(w, {
            prevWord: idx > 0 ? sentenceWords[idx - 1] : undefined,
            prevPrevWord: idx > 1 ? sentenceWords[idx - 2] : undefined,
            nextWord: idx + 1 < sentenceWords.length ? sentenceWords[idx + 1] : undefined,
            sentenceWords,
            index: idx,
          })
      );
      const chosen =
        pickedIdxInSentence >= 0
          ? sentenceWords[pickedIdxInSentence]
          : candidates[Math.floor(Math.random() * candidates.length)];
      const sw =
        pickedIdxInSentence >= 0
          ? stressWordInSentence(chosen, primaryVerse.ruText)
          : addRussianStress(chosen);
      const sIdx =
        sw.indexOf('\u0301') > 0
          ? sw.indexOf('\u0301') - 1
          : getStressedVowelIndex(chosen);
      return {word: chosen, stressedWord: sw, stressedIdx: sIdx};
    }, [primaryVerse.ruText]);

    const [pickedIdx, setPickedIdx] = useState<number | null>(null);
    const ok = pickedIdx === stressedIdx;

    const handleTap = (idx: number) => {
      if (pickedIdx !== null) return;
      if (!/[аеёиоуыэюя]/i.test(word[idx])) return;
      setPickedIdx(idx);
      speak(word);
      if (idx === stressedIdx) {
        playCorrectSound();
      } else {
        playGentleWrongSound();
        recordGentleMistake(`Russian word stress in ${word}`, stressedWord, 'Stressed vowel');
      }
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {meta.titleEn} · Tap the stressed Russian vowel
          </span>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              speak(word, true);
            }}
            className="btn-ghost text-xs"
          >
            <Volume2 className="w-4 h-4" /> Listen
          </button>
        </div>

        <div className="p-6 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex justify-center flex-wrap gap-1.5">
          {word.split('').map((ch, idx) => {
            const isVowel = /[аеёиоуыэюя]/i.test(ch);
            const isTarget = idx === stressedIdx;
            const isPicked = idx === pickedIdx;
            return (
              <button
                key={idx}
                type="button"
                disabled={!isVowel || pickedIdx !== null}
                onClick={() => handleTap(idx)}
                className={`w-11 h-13 rounded-xl font-serif text-2xl font-bold transition ${
                  !isVowel
                    ? 'text-[#7D877E] cursor-default'
                    : pickedIdx === null
                    ? 'bg-[#FFFDF8] dark:bg-[#1D2722] border border-[#2D6A4F]/40 hover:bg-[#2D6A4F] hover:text-white cursor-pointer'
                    : isTarget
                    ? 'bg-[#2D6A4F] text-white'
                    : isPicked
                    ? 'bg-[#D98A2B] text-white'
                    : 'bg-white/60 dark:bg-[#1D2722]/50 opacity-50'
                }`}
              >
                {ch}
              </button>
            );
          })}
        </div>

        {pickedIdx !== null && (
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">
              {ok ? `Exact stress! ${stressedWord}` : `Correct stress: ${stressedWord}`}
            </span>
            <button
              type="button"
              onClick={() => onComplete({score: ok ? 100 : 45, correctCount: ok ? 1 : 0, totalQuestions: 1})}
              className="btn-primary"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 9. WORD CATCHER ====================
  if (gameId === 'word-catcher') {
    const targetWords = useMemo(() => {
      const cleaned = primaryVerse.ruText
        .split(/\s+/)
        .map((w) => w.replace(/[^а-яА-ЯёЁ]/g, '').toLowerCase())
        .filter((w) => w.length >= 3);
      return Array.from(new Set(cleaned)).slice(0, 3);
    }, [primaryVerse.ruText]);

    const orbs = useMemo(() => {
      const decoys = shuffle(DECOY_RU_WORDS.filter((d) => !targetWords.includes(d))).slice(0, 4);
      return shuffle([
        ...targetWords.map((w) => ({word: w, isTarget: true})),
        ...decoys.map((w) => ({word: w, isTarget: false})),
      ]);
    }, [targetWords]);

    const [caught, setCaught] = useState<string[]>([]);
    const [misses, setMisses] = useState<string[]>([]);
    const done = targetWords.every((w) => caught.includes(w));

    const handleCatch = (orb: {word: string; isTarget: boolean}) => {
      if (done || caught.includes(orb.word) || misses.includes(orb.word)) return;
      if (orb.isTarget) {
        playCorrectSound();
        setCaught((c) => [...c, orb.word]);
      } else {
        playGentleWrongSound();
        setMisses((m) => [...m, orb.word]);
      }
    };

    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {meta.titleEn} · Catch all Russian words that appear in this verse ({caught.length}/{targetWords.length})
          </div>
          <p className="font-serif italic text-sm text-[#3F4A41] dark:text-[#D1DACF]">
            “{primaryVerse.parallelText}”
          </p>
        </div>

        <div className="relative min-h-[190px] p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-center gap-3 overflow-hidden">
          {orbs.map((orb, idx) => {
            const isCaught = caught.includes(orb.word);
            const isMiss = misses.includes(orb.word);
            return (
              <motion.button
                key={orb.word}
                type="button"
                animate={{y: [0, idx % 2 === 0 ? -7 : 7, 0]}}
                transition={{duration: 2.2 + (idx % 3) * 0.4, repeat: Infinity, ease: 'easeInOut'}}
                onClick={() => handleCatch(orb)}
                className={`px-4 py-2.5 rounded-2xl border font-serif text-base transition cursor-pointer ${
                  isCaught
                    ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]'
                    : isMiss
                    ? 'bg-[#FDF4E2] dark:bg-[#2C2212] border-[#D98A2B] opacity-50'
                    : 'bg-[#FFFDF8] dark:bg-[#1D2722] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F]'
                }`}
              >
                {orb.word}
              </motion.button>
            );
          })}
        </div>

        {done && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#2D6A4F] dark:text-[#66BA93] font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> All verse words caught!
            </span>
            <button
              type="button"
              onClick={() =>
                onComplete({
                  score: Math.max(55, 100 - misses.length * 15),
                  correctCount: targetWords.length,
                  totalQuestions: targetWords.length,
                })
              }
              className="btn-primary"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 10. CONTEXT DETECTIVE ====================
  const tokens = primaryVerse.ruText.split(/\s+/).filter(Boolean);
  const corruptIdx = useMemo(
    () => Math.min(tokens.length - 1, Math.max(0, Math.floor(tokens.length / 2))),
    [tokens.length]
  );
  const originalWord = tokens[corruptIdx] ?? 'свет';
  const intruderWord = useMemo(() => {
    const cleanOrig = originalWord.replace(/[^а-яА-ЯёЁ]/g, '').toLowerCase();
    return DECOY_RU_WORDS.find((w) => w !== cleanOrig) ?? 'пустыня';
  }, [originalWord]);

  const [foundIdx, setFoundIdx] = useState<number | null>(null);
  const ok = foundIdx === corruptIdx;

  const inspectWord = (idx: number) => {
    if (foundIdx !== null) return;
    setFoundIdx(idx);
    if (idx === corruptIdx) {
      playCorrectSound();
    } else {
      playGentleWrongSound();
      recordGentleMistake('Context Detective', primaryVerse.ruText, primaryVerse.parallelText);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
          {meta.titleEn} · Tap the Russian word that was altered by a copyist
        </div>
        <p className="font-serif italic text-sm text-[#3F4A41] dark:text-[#D1DACF]">
          True English meaning: “{primaryVerse.parallelText}”
        </p>
      </div>

      <div className="p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap gap-1.5">
        {tokens.map((tok, i) => {
          const displayed = i === corruptIdx ? intruderWord : tok;
          const isPicked = foundIdx === i;
          const isRealError = i === corruptIdx;
          return (
            <button
              key={i}
              type="button"
              onClick={() => inspectWord(i)}
              className={`px-2.5 py-1.5 rounded-xl font-serif text-lg transition cursor-pointer ${
                foundIdx === null
                  ? 'hover:bg-[#D98A2B]/15'
                  : isRealError
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] font-semibold'
                  : isPicked
                  ? 'bg-[#FDF4E2] dark:bg-[#2C2212] text-[#9A5B13]'
                  : 'opacity-60'
              }`}
            >
              {foundIdx !== null && isRealError ? originalWord : displayed}
            </button>
          );
        })}
      </div>

      {foundIdx !== null && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#D98A2B] shrink-0" />
            {ok
              ? `Sharp eye! “${intruderWord}” restored to “${originalWord}”.`
              : `The altered word was “${intruderWord}” (original: “${originalWord}”).`}
          </span>
          <button
            type="button"
            onClick={() => onComplete({score: ok ? 100 : 45, correctCount: ok ? 1 : 0, totalQuestions: 1})}
            className="btn-primary"
          >
            Continue <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
