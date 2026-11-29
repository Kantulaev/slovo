import React, {useState} from 'react';
import {ArrowLeft, CheckCircle2, HeartHandshake, RotateCcw, Volume2} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {formatVerseRef} from '../../data/books';
import {addRussianStress, normalizeRussianForCompare} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';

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
    resolveMistakeAttempt(current.id, isClose);
  };

  const handleSelfPass = (passed: boolean) => {
    if (!current) return;
    resolveMistakeAttempt(current.id, passed);
    setAnswer('');
    setRevealed(false);
    setFeedback('idle');
    setActiveIndex((prev) => (mistakes.length <= 1 ? 0 : prev % Math.max(1, mistakes.length - (passed ? 1 : 0))));
  };

  const handleNext = () => {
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
          <span>Назад к курсу</span>
        </button>
        <div className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
          Осталось сложных мест: <strong className="text-[#1A201E] dark:text-[#EEF1EE]">{mistakes.length}</strong>
        </div>
      </div>

      <div className="space-y-1">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">Банк ошибок</h1>
        <p className="text-sm text-[#596460] dark:text-[#98A6A1]">
          Спокойная отработка без штрафов и потери сердец. Два верных ответа переносят слово или стих в интервальное повторение.
        </p>
      </div>

      {!current ? (
        <div className="surface-card p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF5F2] dark:bg-[#14302C] text-[#145F57] dark:text-[#34B3A0] flex items-center justify-center mx-auto">
            <HeartHandshake className="w-7 h-7" />
          </div>
          <h2 className="font-serif text-xl font-bold">Банк ошибок пуст</h2>
          <p className="text-sm text-[#596460] dark:text-[#98A6A1] max-w-md mx-auto">
            Если во время урока или мини-игры встретится трудное слово, оно бережно сохранится здесь для спокойного повторения.
          </p>
          <button type="button" onClick={onBack} className="btn-primary">
            Продолжить обучение
          </button>
        </div>
      ) : (
        <div className="surface-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between text-xs text-[#596460] dark:text-[#98A6A1]">
            <span className="font-semibold text-[#145F57] dark:text-[#34B3A0]">
              {formatVerseRef(current.book, current.chapter, current.verse)}
            </span>
            <span className="tabular-nums">Освоение: {current.correctCount} / 2</span>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A] space-y-2">
            <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Задание</div>
            <p className="font-serif text-lg leading-relaxed">{current.promptRu}</p>
            {current.parallelHint && (
              <p className="text-sm text-[#4C5652] dark:text-[#A9B5B0] pt-1">{current.parallelHint}</p>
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
              <span>Послушать ответ</span>
            </button>
            <button
              type="button"
              onClick={() => setRevealed((r) => !r)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              <span>{revealed ? 'Скрыть подсказку' : 'Показать ответ'}</span>
            </button>
          </div>

          {!revealed ? (
            <form onSubmit={handleCheck} className="space-y-3">
              <input
                type="text"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Введите слово или фразу по-русски..."
                className="w-full px-4 py-3 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-sm focus:outline-none focus:border-[#145F57]"
              />
              <div className="flex items-center justify-end gap-2">
                <button type="submit" className="btn-primary text-sm">
                  Проверить
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border text-sm space-y-1 ${
                  feedback === 'ok'
                    ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57] text-[#0E453F] dark:text-[#9BE2D6]'
                    : 'bg-[#FDF6E7] dark:bg-[#2A2213] border-[#E3AD54] text-[#5C3D0C] dark:text-[#F5D698]'
                }`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide">Правильный вариант</div>
                <div className="font-serif text-xl font-semibold">
                  {settings.showStressMarks ? addRussianStress(current.expectedAnswer) : current.expectedAnswer}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {feedback === 'idle' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSelfPass(false)}
                      className="btn-secondary text-xs"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Ещё повторю позже</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelfPass(true)}
                      className="btn-primary text-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Вспомнил уверенно (+1 шаг)</span>
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={handleNext} className="btn-primary text-sm ml-auto">
                    Следующая карточка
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
