import React, {useEffect, useMemo, useState} from 'react';
import {motion} from 'framer-motion';
import {Volume2, CheckCircle2, RotateCcw, ArrowRight, Sparkles} from 'lucide-react';
import {BibleVerseItem, MiniGameId} from '../../types';
import {BIBLICAL_ROOT_FAMILIES, CORE_WORD_PAIRS} from '../../data/seedVerses';
import {GAMES_CATALOG} from '../../data/gamesCatalog';
import {
  addRussianStress,
  countVowels,
  getStressedVowelIndex,
  normalizeRussianForCompare,
  stripStress,
} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';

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
  'камень', 'пустыня', 'море', 'гора', 'облако', 'зерно', 'сосуд', 'ветер', 'дорога', 'шатер', 'огонь', 'колодец',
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

  const recordGentleMistake = (promptRu: string, expectedAnswer: string, parallelHint: string) => {
    addMistake({
      coordKey: `${primaryVerse.book}:${primaryVerse.chapter}:${primaryVerse.verse}`,
      book: primaryVerse.book,
      chapter: primaryVerse.chapter,
      verse: primaryVerse.verse,
      promptRu,
      expectedAnswer,
      parallelHint,
      gameId,
    });
  };

  // ==================== 1. VERSE MOSAIC ====================
  if (gameId === 'verse-mosaic') {
    const words = useMemo(() => {
      const raw = primaryVerse.ruText.split(/\s+/).filter(Boolean);
      return raw.slice(0, 10);
    }, [primaryVerse.ruText]);
    const [pool, setPool] = useState(() => shuffle(words.map((w, i) => ({id: `${i}-${w}`, word: w}))));
    const [picked, setPicked] = useState<Array<{id: string; word: string}>>([]);
    const [status, setStatus] = useState<'idle' | 'ok' | 'gentle'>('idle');

    const handlePick = (item: {id: string; word: string}) => {
      if (status !== 'idle') return;
      setPool((p) => p.filter((x) => x.id !== item.id));
      setPicked((p) => [...p, item]);
    };

    const handleUnpick = (item: {id: string; word: string}) => {
      if (status !== 'idle') return;
      setPicked((p) => p.filter((x) => x.id !== item.id));
      setPool((p) => [...p, item]);
    };

    const handleCheck = () => {
      const built = normalizeRussianForCompare(picked.map((p) => p.word).join(' '));
      const target = normalizeRussianForCompare(words.join(' '));
      if (built === target) {
        setStatus('ok');
        speak(words.join(' '));
      } else {
        setStatus('gentle');
        recordGentleMistake('Соберите стих из слов', words.join(' '), primaryVerse.parallelText);
      }
    };

    return (
      <div className="space-y-5">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#596460] dark:text-[#98A6A1]">
            {meta.titleRu} · {meta.skillRu}
          </div>
          <p className="font-serif italic text-base text-[#353E3B] dark:text-[#CBD3CF]">
            «{primaryVerse.parallelText}»
          </p>
        </div>

        <div className="min-h-[68px] p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-dashed border-[#CFC9BC] dark:border-[#2E3C45] flex flex-wrap gap-2 items-center">
          {picked.length === 0 && (
            <span className="text-xs text-[#7A8480]">Нажимайте на русские слова ниже по порядку...</span>
          )}
          {picked.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleUnpick(item)}
              className="px-3 py-1.5 rounded-lg bg-[#145F57] text-white text-sm font-serif cursor-pointer"
            >
              {item.word}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {pool.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePick(item)}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1C262C] border border-[#E5E2DA] dark:border-[#2C3A43] hover:border-[#145F57] text-sm font-serif transition cursor-pointer"
            >
              {item.word}
            </button>
          ))}
        </div>

        {status !== 'idle' && (
          <div
            className={`p-3.5 rounded-xl text-sm ${
              status === 'ok'
                ? 'bg-[#EAF5F2] dark:bg-[#122925] text-[#0E453F] dark:text-[#9BE2D6]'
                : 'bg-[#FDF6E7] dark:bg-[#2A2213] text-[#6B4710] dark:text-[#F5D698]'
            }`}
          >
            {status === 'ok'
              ? 'Верно! Стих собран точно.'
              : `Верный порядок: «${words.join(' ')}». Стих бережно сохранён в Банк ошибок.`}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              setPool(shuffle(words.map((w, i) => ({id: `${i}-${w}`, word: w}))));
              setPicked([]);
              setStatus('idle');
            }}
            className="btn-ghost text-xs"
          >
            <RotateCcw className="w-4 h-4" /> Сбросить
          </button>

          {status === 'idle' ? (
            <button type="button" onClick={handleCheck} disabled={picked.length === 0} className="btn-primary">
              Проверить
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onComplete({score: status === 'ok' ? 100 : 40, correctCount: status === 'ok' ? 1 : 0, totalQuestions: 1})
              }
              className="btn-primary"
            >
              Продолжить <ArrowRight className="w-4 h-4" />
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
      if (opt !== primaryVerse.ruText) {
        recordGentleMistake('Узнайте стих на слух', primaryVerse.ruText, primaryVerse.parallelText);
      }
    };

    return (
      <div className="space-y-5">
        <div className="text-xs font-medium text-[#596460] dark:text-[#98A6A1]">
          {meta.titleRu} · Прослушайте русскую речь и выберите точную фразу
        </div>

        <div className="p-5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => speak(primaryVerse.ruText, false)} className="btn-primary">
            <Volume2 className="w-4 h-4" /> Прослушать стих
          </button>
          <button type="button" onClick={() => speak(primaryVerse.ruText, true)} className="btn-secondary">
            0.7× Медленно
          </button>
        </div>

        <div className="space-y-2.5">
          {distractors.map((opt) => {
            const picked = selected === opt;
            const correctOpt = opt === primaryVerse.ruText;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => handleChoose(opt)}
                className={`w-full text-left p-4 rounded-xl border font-serif text-base transition cursor-pointer ${
                  !selected
                    ? 'bg-white dark:bg-[#1C262C] border-[#E5E2DA] dark:border-[#2C3A43] hover:border-[#145F57]'
                    : correctOpt
                    ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57]'
                    : picked
                    ? 'bg-[#FDF6E7] dark:bg-[#2A2213] border-[#B87A24]'
                    : 'opacity-50 border-[#E5E2DA] dark:border-[#26323A]'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="flex items-center justify-between pt-2">
            <span className="text-sm text-[#4C5652] dark:text-[#A9B5B0]">
              {isCorrect ? 'Отличный слух! Точное совпадение.' : 'Перевод: «' + primaryVerse.parallelText + '»'}
            </span>
            <button
              type="button"
              onClick={() =>
                onComplete({score: isCorrect ? 100 : 45, correctCount: isCorrect ? 1 : 0, totalQuestions: 1})
              }
              className="btn-primary"
            >
              Далее <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. MEANING FLASH ====================
  if (gameId === 'meaning-flash') {
    const roundsTotal = compactInLesson ? 4 : 6;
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
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setCorrect((c) => c + 1);
        setScore((s) => s + 20 + nextCombo * 5);
        setFeedback('Верно!');
      } else {
        setCombo(0);
        setFeedback(`${current.ru} — это «${current.trueMeaning}»`);
        recordGentleMistake(`Значение слова ${current.ru}`, `${current.ru} — ${current.trueMeaning}`, current.trueMeaning);
      }
      window.setTimeout(() => {
        setFeedback(null);
        if (idx + 1 >= questions.length) {
          onComplete({
            score: score + (ok ? 20 + (combo + 1) * 5 : 0),
            correctCount: correct + (ok ? 1 : 0),
            totalQuestions: questions.length,
          });
        } else {
          setIdx((i) => i + 1);
        }
      }, 700);
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
          <span>
            {meta.titleRu} · {idx + 1} / {questions.length}
          </span>
          <span>
            Счёт: <strong className="text-[#145F57] dark:text-[#34B3A0]">{score}</strong> · Комбо ×{combo}
          </span>
        </div>

        <div className="p-8 rounded-2xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] text-center space-y-2">
          <div className="font-serif text-3xl font-bold text-[#145F57] dark:text-[#34B3A0]">{current.ru}</div>
          <div className="text-sm text-[#596460] dark:text-[#98A6A1]">означает</div>
          <div className="text-xl font-semibold">«{current.shownMeaning}»</div>
        </div>

        {feedback ? (
          <div className="text-center text-sm font-medium text-[#145F57] dark:text-[#34B3A0] py-2">{feedback}</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => answer(true)} className="btn-primary py-3">
              Верно
            </button>
            <button type="button" onClick={() => answer(false)} className="btn-secondary py-3">
              Неверно
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 4. MEMORY PAIRS ====================
  if (gameId === 'memory-pairs') {
    const pairCount = compactInLesson ? 4 : 6;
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
      const next = [...flipped, uid];
      setFlipped(next);
      if (next.length === 2) {
        setMoves((m) => m + 1);
        const first = cards.find((c) => c.uid === next[0])!;
        if (first.pairId === pairId) {
          const nextMatched = [...matched, pairId];
          setMatched(nextMatched);
          setFlipped([]);
          if (nextMatched.length === pairCount) {
            const finalScore = Math.max(40, 140 - moves * 6);
            window.setTimeout(
              () => onComplete({score: finalScore, correctCount: pairCount, totalQuestions: pairCount}),
              550
            );
          }
        } else {
          window.setTimeout(() => setFlipped([]), 680);
        }
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex justify-between text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
          <span>{meta.titleRu} · Соедините русские слова со значением</span>
          <span>
            Пары: {matched.length}/{pairCount} · Ходов: {moves}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {cards.map((c) => {
            const isOpen = flipped.includes(c.uid) || matched.includes(c.pairId);
            const isDone = matched.includes(c.pairId);
            return (
              <button
                key={c.uid}
                type="button"
                onClick={() => handleCardClick(c.uid, c.pairId)}
                className={`h-20 rounded-xl border p-2 text-sm font-medium transition cursor-pointer ${
                  isDone
                    ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57] text-[#0E453F] dark:text-[#9BE2D6]'
                    : isOpen
                    ? 'bg-white dark:bg-[#1C262C] border-[#B87A24]'
                    : 'bg-[#EFECE5] dark:bg-[#202B31] border-[#E5E2DA] dark:border-[#2C3A43] hover:border-[#145F57]'
                }`}
              >
                {isOpen ? (
                  <span className={c.kind === 'ru' ? 'font-serif text-base font-semibold' : 'text-xs'}>
                    {c.label}
                  </span>
                ) : (
                  <span className="font-serif text-lg text-[#8E9794]">С</span>
                )}
              </button>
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
      if (opt !== cleanMissing) {
        recordGentleMistake('Пробел в свитке', primaryVerse.ruText, primaryVerse.parallelText);
      }
    };

    return (
      <div className="space-y-5">
        <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
          {meta.titleRu} · Восстановите стёршееся слово по смыслу стиха
        </div>

        <div className="p-5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] space-y-2">
          <p className="font-serif text-xl leading-relaxed">
            {tokens.map((tok, i) =>
              i === targetIndex ? (
                <span
                  key={i}
                  className="inline-block mx-1 px-3 py-0.5 rounded-lg border-b-2 border-[#145F57] bg-[#145F57]/10 font-semibold"
                >
                  {choice ?? '______'}
                </span>
              ) : (
                <span key={i}>{tok} </span>
              )
            )}
          </p>
          <p className="text-xs italic text-[#596460] dark:text-[#98A6A1]">«{primaryVerse.parallelText}»</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => pick(opt)}
              className={`p-3 rounded-xl border font-serif text-base transition cursor-pointer ${
                !choice
                  ? 'bg-white dark:bg-[#1C262C] border-[#E5E2DA] dark:border-[#2C3A43] hover:border-[#145F57]'
                  : opt === cleanMissing
                  ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57]'
                  : choice === opt
                  ? 'bg-[#FDF6E7] dark:bg-[#2A2213] border-[#B87A24]'
                  : 'opacity-50 border-[#E5E2DA] dark:border-[#26323A]'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        {choice && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-sm">{ok ? 'Точно восстановлено!' : `Верное слово: «${cleanMissing}»`}</span>
            <button
              type="button"
              onClick={() => onComplete({score: ok ? 100 : 45, correctCount: ok ? 1 : 0, totalQuestions: 1})}
              className="btn-primary"
            >
              Далее <ArrowRight className="w-4 h-4" />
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
      if (w !== family.intruder) {
        recordGentleMistake(`Корень ${family.root}`, `Лишнее слово: ${family.intruder}`, family.insightRu);
      }
    };

    return (
      <div className="space-y-5">
        <div className="space-y-1">
          <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
            {meta.titleRu} · Найдите лишнее слово вне семьи корня <strong className="font-mono text-[#145F57] dark:text-[#34B3A0]">{family.root}</strong> ({family.meaningRu})
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {words.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => handlePick(w)}
              className={`p-4 rounded-xl border font-serif text-lg transition cursor-pointer ${
                !picked
                  ? 'bg-white dark:bg-[#1C262C] border-[#E5E2DA] dark:border-[#2C3A43] hover:border-[#145F57]'
                  : w === family.intruder
                  ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57]'
                  : picked === w
                  ? 'bg-[#FDF6E7] dark:bg-[#2A2213] border-[#B87A24]'
                  : 'opacity-55 border-[#E5E2DA] dark:border-[#26323A]'
              }`}
            >
              {addRussianStress(w)}
            </button>
          ))}
        </div>

        {picked && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] text-sm">
              <strong>{ok ? 'Верно!' : `Лишнее слово — «${family.intruder}».`}</strong> {family.insightRu}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onComplete({score: ok ? 100 : 50, correctCount: ok ? 1 : 0, totalQuestions: 1})}
                className="btn-primary"
              >
                Продолжить <ArrowRight className="w-4 h-4" />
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
      setAvailable((a) => a.filter((x) => x.id !== item.id));
      setTyped((t) => [...t, item]);
    };

    const removeLetter = (item: {id: string; ch: string}) => {
      if (checked !== 'idle') return;
      setTyped((t) => t.filter((x) => x.id !== item.id));
      setAvailable((a) => [...a, item]);
    };

    const verify = () => {
      const word = typed.map((t) => t.ch).join('');
      if (word === target) {
        setChecked('ok');
        speak(target);
      } else {
        setChecked('gentle');
        recordGentleMistake(`Написание: ${pair.en}`, target, pair.en);
      }
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
            {meta.titleRu} · Соберите русское слово по буквам
          </div>
          <button type="button" onClick={() => speak(target, true)} className="btn-ghost text-xs">
            <Volume2 className="w-4 h-4" /> Подсказка голосом
          </button>
        </div>

        <div className="p-5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] text-center space-y-3">
          <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Значение</div>
          <div className="text-xl font-semibold">«{pair.en}»</div>
          <div className="flex justify-center flex-wrap gap-1.5 min-h-[44px] pt-2">
            {typed.length === 0 ? (
              <span className="text-xs text-[#8E9794]">Нажимайте на буквы ниже...</span>
            ) : (
              typed.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => removeLetter(item)}
                  className="w-10 h-10 rounded-lg bg-[#145F57] text-white font-serif text-lg font-bold cursor-pointer"
                >
                  {item.ch}
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {available.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => addLetter(item)}
              className="w-11 h-11 rounded-xl bg-white dark:bg-[#1C262C] border border-[#E5E2DA] dark:border-[#2C3A43] hover:border-[#145F57] font-serif text-lg font-semibold cursor-pointer"
            >
              {item.ch}
            </button>
          ))}
        </div>

        {checked !== 'idle' && (
          <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] text-sm text-center">
            {checked === 'ok' ? 'Безупречная орфография!' : `Правильное написание: «${addRussianStress(target)}»`}
          </div>
        )}

        <div className="flex justify-between">
          <button
            type="button"
            onClick={() => {
              setAvailable(tiles);
              setTyped([]);
              setChecked('idle');
            }}
            className="btn-ghost text-xs"
          >
            <RotateCcw className="w-4 h-4" /> Очистить
          </button>
          {checked === 'idle' ? (
            <button type="button" onClick={verify} disabled={typed.length === 0} className="btn-primary">
              Проверить
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onComplete({score: checked === 'ok' ? 100 : 45, correctCount: checked === 'ok' ? 1 : 0, totalQuestions: 1})
              }
              className="btn-primary"
            >
              Далее <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== 8. STRESS HUNTER ====================
  if (gameId === 'stress-hunter') {
    const candidates = ['любовь', 'благодать', 'истина', 'мудрость', 'начале', 'радуйтесь', 'молитесь', 'пастырь', 'спасение', 'творение'];
    const word = useMemo(() => {
      const fromVerse = primaryVerse.ruText
        .split(/\s+/)
        .map((w) => stripStress(w).replace(/[^а-яА-ЯёЁ]/g, '').toLowerCase())
        .find((w) => w.length >= 5 && countVowels(w) >= 2);
      return fromVerse || candidates[Math.floor(Math.random() * candidates.length)];
    }, [primaryVerse.ruText]);

    const stressedIdx = getStressedVowelIndex(word);
    const [pickedIdx, setPickedIdx] = useState<number | null>(null);
    const ok = pickedIdx === stressedIdx;

    const handleTap = (idx: number) => {
      if (pickedIdx !== null) return;
      if (!/[аеёиоуыэюя]/i.test(word[idx])) return;
      setPickedIdx(idx);
      speak(word);
      if (idx !== stressedIdx) {
        recordGentleMistake(`Ударение в слове ${word}`, addRussianStress(word), 'Ударная гласная');
      }
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#596460] dark:text-[#98A6A1]">
            {meta.titleRu} · Нажмите на ударную гласную
          </span>
          <button type="button" onClick={() => speak(word, true)} className="btn-ghost text-xs">
            <Volume2 className="w-4 h-4" /> Послушать
          </button>
        </div>

        <div className="p-6 rounded-2xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] flex justify-center flex-wrap gap-1.5">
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
                    ? 'text-[#7A8480] cursor-default'
                    : pickedIdx === null
                    ? 'bg-white dark:bg-[#1C262C] border border-[#145F57]/40 hover:bg-[#145F57] hover:text-white cursor-pointer'
                    : isTarget
                    ? 'bg-[#145F57] text-white'
                    : isPicked
                    ? 'bg-[#B87A24] text-white'
                    : 'bg-white/60 dark:bg-[#1C262C]/50 opacity-50'
                }`}
              >
                {ch}
              </button>
            );
          })}
        </div>

        {pickedIdx !== null && (
          <div className="flex items-center justify-between">
            <span className="text-sm">
              {ok ? `Точно! ${addRussianStress(word)}` : `Правильное ударение: ${addRussianStress(word)}`}
            </span>
            <button
              type="button"
              onClick={() => onComplete({score: ok ? 100 : 45, correctCount: ok ? 1 : 0, totalQuestions: 1})}
              className="btn-primary"
            >
              Далее <ArrowRight className="w-4 h-4" />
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
        setCaught((c) => [...c, orb.word]);
      } else {
        setMisses((m) => [...m, orb.word]);
      }
    };

    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
            {meta.titleRu} · Поймайте все слова из стиха ({caught.length}/{targetWords.length})
          </div>
          <p className="font-serif italic text-sm text-[#353E3B] dark:text-[#CBD3CF]">
            «{primaryVerse.parallelText}»
          </p>
        </div>

        <div className="relative min-h-[190px] p-5 rounded-2xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] flex flex-wrap items-center justify-center gap-3 overflow-hidden">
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
                    ? 'bg-[#145F57] text-white border-[#145F57]'
                    : isMiss
                    ? 'bg-[#FDF6E7] dark:bg-[#2A2213] border-[#B87A24] opacity-50'
                    : 'bg-white dark:bg-[#1C262C] border-[#E5E2DA] dark:border-[#2C3A43] hover:border-[#145F57]'
                }`}
              >
                {orb.word}
              </motion.button>
            );
          })}
        </div>

        {done && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#145F57] dark:text-[#34B3A0] font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Все слова пойманы!
            </span>
            <button
              type="button"
              onClick={() =>
                onComplete({
                  score: Math.max(50, 100 - misses.length * 15),
                  correctCount: targetWords.length,
                  totalQuestions: targetWords.length,
                })
              }
              className="btn-primary"
            >
              Далее <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 10. CONTEXT DETECTIVE ====================
  const tokens = primaryVerse.ruText.split(/\s+/).filter(Boolean);
  const corruptIdx = useMemo(() => Math.min(tokens.length - 1, Math.max(0, Math.floor(tokens.length / 2))), [tokens.length]);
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
    if (idx !== corruptIdx) {
      recordGentleMistake('Следопыт контекста', primaryVerse.ruText, primaryVerse.parallelText);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
          {meta.titleRu} · Нажмите на слово, которое исказил переписчик
        </div>
        <p className="font-serif italic text-sm text-[#353E3B] dark:text-[#CBD3CF]">
          Смысл оригинала: «{primaryVerse.parallelText}»
        </p>
      </div>

      <div className="p-5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] flex flex-wrap gap-1.5">
        {tokens.map((tok, i) => {
          const displayed = i === corruptIdx ? intruderWord : tok;
          const isPicked = foundIdx === i;
          const isRealError = i === corruptIdx;
          return (
            <button
              key={i}
              type="button"
              onClick={() => inspectWord(i)}
              className={`px-2.5 py-1.5 rounded-lg font-serif text-lg transition cursor-pointer ${
                foundIdx === null
                  ? 'hover:bg-[#B87A24]/15'
                  : isRealError
                  ? 'bg-[#EAF5F2] dark:bg-[#122925] text-[#145F57] dark:text-[#34B3A0] font-semibold'
                  : isPicked
                  ? 'bg-[#FDF6E7] dark:bg-[#2A2213] text-[#9A5B13]'
                  : 'opacity-60'
              }`}
            >
              {foundIdx !== null && isRealError ? originalWord : displayed}
            </button>
          );
        })}
      </div>

      {foundIdx !== null && (
        <div className="flex items-center justify-between">
          <span className="text-sm flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#B87A24]" />
            {ok
              ? `Точно! «${intruderWord}» исправлено на «${originalWord}».`
              : `Искажено было слово «${intruderWord}» (в оригинале: «${originalWord}»).`}
          </span>
          <button
            type="button"
            onClick={() => onComplete({score: ok ? 100 : 45, correctCount: ok ? 1 : 0, totalQuestions: 1})}
            className="btn-primary"
          >
            Завершить <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
