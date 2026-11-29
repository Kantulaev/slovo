import React, {useMemo, useState} from 'react';
import {ArrowLeft, CheckCircle2, Eye, Layers, Volume2} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {getDueCards, SrsQuality} from '../../utils/srsAlgorithm';
import {applyStressToSentence} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';

interface Props {
  onBack: () => void;
}

export const SrsReviewView: React.FC<Props> = ({onBack}) => {
  const {srsCards, settings, reviewSrsCard} = useApp();
  const [revealed, setRevealed] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const dueCards = useMemo(() => getDueCards(srsCards), [srsCards]);
  const current = dueCards[0] ?? null;

  const handleGrade = (quality: SrsQuality) => {
    if (!current) return;
    reviewSrsCard(current.id, quality);
    setRevealed(false);
    setReviewedCount((c) => c + 1);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="btn-secondary text-xs px-3.5 py-2">
          <ArrowLeft className="w-4 h-4" />
          <span>Назад к курсу</span>
        </button>
        <div className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
          К повторению: <strong className="text-[#1A201E] dark:text-[#EEF1EE]">{dueCards.length}</strong> · Всего в
          словаре: {srsCards.length}
        </div>
      </div>

      <div className="space-y-1">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">Интервальное повторение (SM-2+)</h1>
        <p className="text-sm text-[#596460] dark:text-[#98A6A1]">
          Вспомните перевод и смысл, прослушайте произношение и оцените, насколько легко дался ответ.
        </p>
      </div>

      {!current ? (
        <div className="surface-card p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF5F2] dark:bg-[#14302C] text-[#145F57] dark:text-[#34B3A0] flex items-center justify-center mx-auto">
            {reviewedCount > 0 ? <CheckCircle2 className="w-7 h-7" /> : <Layers className="w-7 h-7" />}
          </div>
          <h2 className="font-serif text-xl font-bold">
            {reviewedCount > 0 ? 'Все карточки на сегодня повторены!' : 'Пока нет карточек к повторению'}
          </h2>
          <p className="text-sm text-[#596460] dark:text-[#98A6A1] max-w-md mx-auto">
            {srsCards.length === 0
              ? 'Сохраняйте слова и стихи из Читалки Библии или уроков курса — они автоматически появятся здесь по научному расписанию SM-2+.'
              : `В вашей колоде ${srsCards.length} карт. Новые повторения появятся точно перед тем, как память начнёт угасать.`}
          </p>
          <button type="button" onClick={onBack} className="btn-primary">
            Вернуться к курсу
          </button>
        </div>
      ) : (
        <div className="surface-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-[#596460] dark:text-[#98A6A1]">
            <span className="font-semibold text-[#145F57] dark:text-[#34B3A0]">
              {current.type === 'word' ? 'Слово' : 'Стих'}
              {current.contextRef ? ` · ${current.contextRef}` : ''}
              {current.strongs ? ` · ${current.strongs}` : ''}
            </span>
            <span className="tabular-nums">
              Интервал: {current.intervalDays} дн. · EF {current.easeFactor.toFixed(2)}
            </span>
          </div>

          <div className="py-6 text-center space-y-4">
            <p className="font-serif text-2xl sm:text-3xl font-semibold leading-relaxed">
              {settings.showStressMarks ? applyStressToSentence(current.frontRu) : current.frontRu}
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakRussian(current.frontRu, {
                    engine: settings.ttsEngine,
                    geminiVoice: settings.geminiVoice,
                    rate: settings.ttsRate,
                    voiceName: settings.ttsVoiceName,
                  })
                }
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>Озвучить</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  speakRussian(current.frontRu, {
                    engine: settings.ttsEngine,
                    geminiVoice: settings.geminiVoice,
                    rate: settings.ttsRate,
                    voiceName: settings.ttsVoiceName,
                    slow: true,
                  })
                }
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <span>Медленно</span>
              </button>
            </div>
          </div>

          {!revealed ? (
            <button type="button" onClick={() => setRevealed(true)} className="btn-primary w-full py-3">
              <Eye className="w-4 h-4" />
              <span>Показать перевод и смысл</span>
            </button>
          ) : (
            <div className="space-y-5 pt-4 border-t border-[#E5E2DA] dark:border-[#26323A]">
              <div className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A] text-center">
                <p className="text-base sm:text-lg leading-relaxed text-[#2C3532] dark:text-[#D9E0DD]">
                  {current.backTranslation}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleGrade(0)}
                  className="py-2.5 px-3 rounded-xl border border-[#D8B4B0] dark:border-[#5D2E2A] bg-[#FBF2F1] dark:bg-[#2A1716] text-[#9A382E] dark:text-[#F09A91] text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Снова · 1 дн.
                </button>
                <button
                  type="button"
                  onClick={() => handleGrade(3)}
                  className="py-2.5 px-3 rounded-xl border border-[#E3AD54]/60 bg-[#FDF6E7] dark:bg-[#2A2213] text-[#8A5A11] dark:text-[#F0C877] text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Трудно · +8 XP
                </button>
                <button
                  type="button"
                  onClick={() => handleGrade(4)}
                  className="py-2.5 px-3 rounded-xl border border-[#145F57]/50 bg-[#EAF5F2] dark:bg-[#122925] text-[#145F57] dark:text-[#66D7C6] text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Хорошо · +8 XP
                </button>
                <button
                  type="button"
                  onClick={() => handleGrade(5)}
                  className="py-2.5 px-3 rounded-xl bg-[#145F57] dark:bg-[#238D7E] text-white text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Легко · +8 XP
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
