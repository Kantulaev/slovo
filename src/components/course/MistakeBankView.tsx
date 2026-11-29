import React, {useState} from 'react';
import {ArrowLeft, CheckCircle2, HeartHandshake, RotateCcw, Volume2} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {formatVerseRef} from '../../data/books';
import {addRussianStress, normalizeRussianForCompare} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';

interface Props {
  onBack: () => void;
}

export const MistakeBankView: React.FC<Props> = ({onBack}) => {
  const {mistakes, settings, resolveMistakeAttempt} = useApp();
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<'idle' | 'ok' | 'retry'>('idle');

  const current = mistakes[activeIndex] ?? mistakes[0] ?? null;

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
    setActiveIndex((prev) => (mistakes.length <= 1 ? 0 : prev % Math.max(1, mistakes.length - (passed ? 1 : 0))));
  };

  const handleNext = () => {
    playTapSound();
    setAnswer('');
    setRevealed(false);
    setFeedback('idle');
    setActiveIndex((prev) => (mistakes.length > 0 ? (prev + 1) % mistakes.length : 0));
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
          Calm, grace-filled practice without penalties. Two confident recalls graduate an item into your SRS deck.
        </p>
      </div>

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
          <div className="flex items-center justify-between text-xs text-[#6B6153] dark:text-[#A9A093]">
            <span className="font-semibold text-[#2D6A4F] dark:text-[#63C598]">
              {formatVerseRef(current.book, current.chapter, current.verse, 'en')}
            </span>
            <span className="tabular-nums">Mastery: {current.correctCount} / 2</span>
          </div>

          <div className="p-4 rounded-xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] space-y-2">
            <div className="text-xs text-[#6B6153] dark:text-[#A9A093]">Prompt</div>
            <p className="font-serif text-lg leading-relaxed">{current.promptRu}</p>
            {current.parallelHint && (
              <p className="text-sm text-[#5C5449] dark:text-[#B4ACA0] pt-1">{current.parallelHint}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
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
              <div className="flex items-center justify-end gap-2">
                <button type="submit" className="btn-primary text-sm">
                  Check Answer
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border text-sm space-y-1 ${
                  feedback === 'ok'
                    ? 'bg-[#EBF5EE] dark:bg-[#172D23] border-[#2D6A4F] text-[#1D4835] dark:text-[#9BE2C0]'
                    : 'bg-[#FDF2DF] dark:bg-[#2E2414] border-[#D98A2B] text-[#6B4411] dark:text-[#F5D698]'
                }`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide">Correct Russian Form</div>
                <div className="font-serif text-xl font-semibold">
                  {settings.showStressMarks ? addRussianStress(current.expectedAnswer) : current.expectedAnswer}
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
