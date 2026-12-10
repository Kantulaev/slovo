import React, {useState} from 'react';
import {ArrowRight, CheckCircle2, Compass, Volume2, X} from 'lucide-react';
import {PLACEMENT_QUESTIONS} from '../../data/studyData';
import {evaluatePlacementLevel} from '../../utils/studyEnhancements';
import {CEFRLevel} from '../../types';
import {useApp} from '../../store/AppContext';
import {speakRussian} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound} from '../../utils/soundEffects';
import {pickL} from '../../utils/i18n';

interface PlacementModalProps {
  onClose: () => void;
  onJumpToLevel: (level: CEFRLevel) => void;
}

export const PlacementModal: React.FC<PlacementModalProps> = ({onClose, onJumpToLevel}) => {
  const {settings, savePlacementLevel} = useApp();
  const lang = settings.uiLang;
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);

  const q = PLACEMENT_QUESTIONS[step];
  const evaluation = evaluatePlacementLevel(correctCount);
  const options = (lang === 'ru' && q.optionsRu) ? q.optionsRu : (lang === 'zh' && q.optionsZh) ? q.optionsZh : q.options;

  const handleChoose = (idx: number) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === q.correctIdx) {
      playCorrectSound();
      setCorrectCount((c) => c + 1);
    } else {
      playGentleWrongSound();
    }
  };

  const handleNext = () => {
    if (step + 1 < PLACEMENT_QUESTIONS.length) {
      setStep(step + 1);
      setPicked(null);
    } else {
      const finalScore = correctCount;
      const result = evaluatePlacementLevel(finalScore);
      savePlacementLevel(result.level);
      setDone(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-6 shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--slovo-primary)]" />
            <h3 className="font-serif text-xl font-bold text-[var(--slovo-ink)]">
              {pickL(lang, '2-Minute Path Placement', 'Определение уровня за 2 минуты', '2分钟水平定级测试')}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
            aria-label={pickL(lang, 'Close Placement Quiz', 'Закрыть тест', '关闭测试')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!done ? (
          <div>
            <div className="flex items-center justify-between text-xs text-[var(--slovo-muted)] mb-2">
              <span>
                {pickL(
                  lang,
                  `Question ${step + 1} of ${PLACEMENT_QUESTIONS.length}`,
                  `Вопрос ${step + 1} из ${PLACEMENT_QUESTIONS.length}`,
                  `第 ${step + 1} / ${PLACEMENT_QUESTIONS.length} 题`
                )}
              </span>
              <span>
                {pickL(lang, `Level check: ${q.targetLevel}`, `Уровень: ${q.targetLevel}`, `检测级别：${q.targetLevel}`)}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--slovo-surface)] overflow-hidden mb-5">
              <div
                className="h-full bg-[var(--slovo-primary)] transition-all duration-300"
                style={{width: `${((step + 1) / PLACEMENT_QUESTIONS.length) * 100}%`}}
              />
            </div>

            <div className="mb-4">
              <p className="text-base font-semibold text-[var(--slovo-ink)] mb-2">
                {pickL(lang, q.promptEn, q.promptRuLabel || q.promptEn, q.promptZh || q.promptEn)}
              </p>
              {q.promptRu && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] p-4">
                  <span className="font-serif text-lg font-semibold text-[var(--slovo-ink)]">
                    «{q.promptRu}»
                  </span>
                  <button
                    onClick={() => speakRussian(q.promptRu!)}
                    className="p-2 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] text-[var(--slovo-primary)] hover:opacity-85 shrink-0"
                    aria-label={pickL(lang, 'Listen to Russian prompt', 'Прослушать фразу', '朗读俄语提示')}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2 mb-4">
              {options.map((opt, idx) => {
                const isSelected = picked === idx;
                const isCorrect = idx === q.correctIdx;
                let cls = 'border-[var(--slovo-border)] bg-[var(--slovo-surface)] text-[var(--slovo-ink)] hover:border-[var(--slovo-primary)]';
                if (picked !== null) {
                  if (isCorrect) cls = 'border-emerald-500 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 font-semibold';
                  else if (isSelected) cls = 'border-rose-400 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                }
                return (
                  <button
                    key={opt}
                    onClick={() => handleChoose(idx)}
                    disabled={picked !== null}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div className="rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)]/70 p-3.5 mb-4 text-xs text-[var(--slovo-ink)]">
                {pickL(lang, q.explanationEn, q.explanationRu || q.explanationEn, q.explanationZh || q.explanationEn)}
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={handleNext}
                disabled={picked === null}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-40 transition"
              >
                {step + 1 < PLACEMENT_QUESTIONS.length
                  ? pickL(lang, 'Next Question', 'Следующий вопрос', '下一题')
                  : pickL(lang, 'See Recommended Path', 'Показать рекомендацию', '查看推荐起点')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-3 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-[var(--slovo-primary)]/15 text-[var(--slovo-primary)] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-accent)] mb-1">
                {pickL(lang, 'Score:', 'Результат:', '得分：')} {correctCount} / {PLACEMENT_QUESTIONS.length}
              </div>
              <h4 className="font-serif text-2xl font-bold text-[var(--slovo-ink)]">
                {pickL(lang, evaluation.titleEn, evaluation.titleRu, evaluation.titleZh)}
              </h4>
              <p className="text-sm text-[var(--slovo-muted)] mt-2 max-w-md mx-auto">
                {pickL(lang, evaluation.summaryEn, evaluation.summaryRu, evaluation.summaryZh)}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  onJumpToLevel(evaluation.level);
                  onClose();
                }}
                className="px-5 py-3 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold hover:opacity-95 transition"
              >
                {pickL(
                  lang,
                  `Jump to ${evaluation.level} Unit`,
                  `Перейти к уровню ${evaluation.level}`,
                  `前往 ${evaluation.level} 课程`
                )}
              </button>
              <button
                onClick={onClose}
                className="px-4 py-3 rounded-xl border border-[var(--slovo-border)] text-sm font-medium text-[var(--slovo-ink)] hover:bg-[var(--slovo-surface)]"
              >
                {pickL(lang, 'Stay on Current Path', 'Остаться здесь', '留在当前路线')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
