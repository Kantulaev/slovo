import React, {useMemo, useState} from 'react';
import {ArrowLeft, CheckCircle2, HeartHandshake, RotateCcw, Volume2} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {formatVerseRef} from '../../data/books';
import {MiniGameId} from '../../types';
import {addRussianStress, normalizeRussianForCompare} from '../../utils/russianLinguistics';
import {splitRussianSyllables} from '../../utils/russianGrammar';
import {speakRussian} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';
import {RussianVirtualKeyboard} from '../common/RussianVirtualKeyboard';

interface Props {
  onBack: () => void;
}

type MistakeCategory = 'all' | 'stress' | 'meaning' | 'spelling' | 'order' | 'listening';

function categorizeGame(gameId: MiniGameId): Exclude<MistakeCategory, 'all'> {
  if (gameId === 'stress-hunter') return 'stress';
  if (gameId === 'scribe-spelling' || gameId === 'scroll-cloze') return 'spelling';
  if (gameId === 'verse-mosaic') return 'order';
  if (gameId === 'audio-echo' || gameId === 'word-catcher') return 'listening';
  return 'meaning';
}

const CATEGORY_LABELS: Record<MistakeCategory, string> = {
  all: 'All',
  stress: 'Stress & Rhythm',
  meaning: 'Meaning & Roots',
  spelling: 'Spelling & Cloze',
  order: 'Word Order',
  listening: 'Listening',
};

export const MistakeBankView: React.FC<Props> = ({onBack}) => {
  const {mistakes, settings, resolveMistakeAttempt} = useApp();
  const [category, setCategory] = useState<MistakeCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<'idle' | 'ok' | 'retry'>('idle');

  const counts = useMemo(() => {
    const map: Record<MistakeCategory, number> = {
      all: mistakes.length,
      stress: 0,
      meaning: 0,
      spelling: 0,
      order: 0,
      listening: 0,
    };
    for (const m of mistakes) {
      map[categorizeGame(m.gameId)] += 1;
    }
    return map;
  }, [mistakes]);

  const filtered = useMemo(
    () => (category === 'all' ? mistakes : mistakes.filter((m) => categorizeGame(m.gameId) === category)),
    [mistakes, category]
  );

  const current = filtered[activeIndex] ?? filtered[0] ?? null;

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !answer.trim()) return;
    const normUser = normalizeRussianForCompare(answer);
    const normExp = normalizeRussianForCompare(current.expectedAnswer);
    const isClose =
      normUser === normExp ||
      (normExp.length > 4 && normUser.length >= Math.floor(normExp.length * 0.75) && normExp.includes(normUser));

    setRevealed(true);
    setFeedback(isClose ? 'ok' : 'retry');
    if (isClose) playCorrectSound();
    else playGentleWrongSound();
    resolveMistakeAttempt(current.id, isClose);
  };

  const handleSelfPass = (passed: boolean) => {
    if (!current) return;
    if (passed) playCorrectSound();
    else playTapSound();
    resolveMistakeAttempt(current.id, passed);
    setAnswer('');
    setRevealed(false);
    setFeedback('idle');
    setActiveIndex((prev) => (filtered.length <= 1 ? 0 : prev % Math.max(1, filtered.length - (passed ? 1 : 0))));
  };

  const handleNext = () => {
    playTapSound();
    setAnswer('');
    setRevealed(false);
    setFeedback('idle');
    setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="btn-secondary text-xs px-3.5 py-2">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Path</span>
        </button>
        <div className="text-xs text-[#6B6153] dark:text-[#A9A093] tabular-nums">
          Items to review: <strong className="text-[#24211C] dark:text-[#F3EFE6]">{mistakes.length}</strong>
        </div>
      </div>

      <div className="space-y-1">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">Mistake Bank</h1>
        <p className="text-sm text-[#6B6153] dark:text-[#A9A093]">
          Calm, grace-filled practice grouped by skill. Two confident recalls graduate an item into your SRS deck.
        </p>
      </div>

      {/* Category Filter Bar */}
      {mistakes.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(CATEGORY_LABELS) as MistakeCategory[]).map((cat) => {
            if (cat !== 'all' && counts[cat] === 0) return null;
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playTapSound();
                  setCategory(cat);
                  setActiveIndex(0);
                  setAnswer('');
                  setRevealed(false);
                  setFeedback('idle');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#2D6A4F] text-white border-transparent'
                    : 'bg-[#FFFDF8] dark:bg-[#1A201D] border-[#EAE1CE] dark:border-[#2C3630] text-[#5C5449] dark:text-[#B4ACA0] hover:border-[#2D6A4F]'
                }`}
              >
                {CATEGORY_LABELS[cat]} ({counts[cat]})
              </button>
            );
          })}
        </div>
      )}

      {!current ? (
        <div className="surface-card p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] flex items-center justify-center mx-auto">
            <HeartHandshake className="w-7 h-7" />
          </div>
          <h2 className="font-serif text-xl font-bold">Your Mistake Bank is clear!</h2>
          <p className="text-sm text-[#6B6153] dark:text-[#A9A093] max-w-md mx-auto">
            Whenever a tricky Russian word appears during a lesson or mini-game, it will rest here for gentle review.
          </p>
          <button type="button" onClick={onBack} className="btn-primary">
            Return to Path
          </button>
        </div>
      ) : (
        <div className="surface-card p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B6153] dark:text-[#A9A093]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#2D6A4F] dark:text-[#63C598]">
                {formatVerseRef(current.book, current.chapter, current.verse, 'en')}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#F3ECD9] dark:bg-[#222C26] text-[11px] font-semibold">
                {CATEGORY_LABELS[categorizeGame(current.gameId)]}
              </span>
            </div>
            <span className="tabular-nums font-semibold">Mastery: {current.correctCount} / 2</span>
          </div>

          <div className="p-4 rounded-xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-2">
            <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Prompt</div>
            <p className="font-serif text-lg leading-relaxed">{current.promptRu}</p>
            {current.parallelHint && (
              <p className="text-sm text-[#5C5449] dark:text-[#B4ACA0] pt-1">{current.parallelHint}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                speakRussian(current.expectedAnswer, {
                  engine: settings.ttsEngine,
                  geminiVoice: settings.geminiVoice,
                  rate: settings.ttsRate,
                  voiceName: settings.ttsVoiceName,
                })
              }
              className="btn-secondary text-xs py-2 px-3.5"
            >
              <Volume2 className="w-4 h-4" />
              <span>Listen to Answer</span>
            </button>
            <button
              type="button"
              onClick={() =>
                speakRussian(current.expectedAnswer, {
                  engine: settings.ttsEngine,
                  geminiVoice: settings.geminiVoice,
                  slow: true,
                  voiceName: settings.ttsVoiceName,
                })
              }
              className="btn-secondary text-xs py-2 px-3.5"
            >
              <span>0.7× Slow</span>
            </button>
            <button
              type="button"
              onClick={() => setRevealed((r) => !r)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              <span>{revealed ? 'Hide Hint' : 'Reveal Answer'}</span>
            </button>
          </div>

          {!revealed ? (
            <form onSubmit={handleCheck} className="space-y-3">
              <input
                type="text"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type the Russian word or phrase..."
                className="w-full px-4 py-3 rounded-xl border border-[#DFD4BF] dark:border-[#34403A] bg-white dark:bg-[#141917] text-sm focus:outline-none focus:border-[#2D6A4F]"
              />
              <RussianVirtualKeyboard
                onInsert={(ch) => setAnswer((v) => v + ch)}
                onBackspace={() => setAnswer((v) => v.slice(0, -1))}
              />
              <div className="flex items-center justify-end gap-2">
                <button type="submit" disabled={!answer.trim()} className="btn-primary text-sm disabled:opacity-50">
                  Check Answer
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border text-sm space-y-1.5 ${
                  feedback === 'ok'
                    ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F] text-[#1D4835] dark:text-[#9BE2C0]'
                    : 'bg-[#FDF2DF] dark:bg-[#2E2414] border-[#D98A2B] text-[#6B4411] dark:text-[#F5D698]'
                }`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide">Correct Russian Form</div>
                <div className="font-serif text-xl font-semibold">
                  {settings.showStressMarks ? addRussianStress(current.expectedAnswer) : current.expectedAnswer}
                </div>
                <div className="text-xs font-mono opacity-85">
                  Syllables: {splitRussianSyllables(addRussianStress(current.expectedAnswer))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {feedback === 'idle' ? (
                  <>
                    <button type="button" onClick={() => handleSelfPass(false)} className="btn-secondary text-xs">
                      <RotateCcw className="w-4 h-4" />
                      <span>Practice Again Later</span>
                    </button>
                    <button type="button" onClick={() => handleSelfPass(true)} className="btn-primary text-xs">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>I Recalled It (+1 step)</span>
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={handleNext} className="btn-primary text-sm ml-auto">
                    Next Card
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
