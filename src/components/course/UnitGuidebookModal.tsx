import React from 'react';
import {motion} from 'framer-motion';
import {BookOpen, Sparkles, Volume2, X} from 'lucide-react';
import {CEFRLevel} from '../../types';
import {pickGuidebookLang, UNIT_GUIDEBOOKS} from '../../data/unitGuidebooks';
import {CEFR_META} from '../../data/curriculum365';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {playTapSound} from '../../utils/soundEffects';
import {pickL} from '../../utils/i18n';

interface Props {
  level: CEFRLevel;
  onClose: () => void;
}

export const UnitGuidebookModal: React.FC<Props> = ({level, onClose}) => {
  const {settings} = useApp();
  const lang = settings.uiLang;
  const guide = UNIT_GUIDEBOOKS[level];
  const loc = pickGuidebookLang(guide, lang);
  const meta = CEFR_META[level];

  const speak = (text: string, slow = false) => {
    playTapSound();
    speakRussian(text, {
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      slow,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={pickL(
        lang,
        `Unit ${level} Guidebook`,
        `Справочник юнита ${level}`,
        `${level} 单元学习指南`
      )}
    >
      <motion.div
        initial={{y: 28, opacity: 0}}
        animate={{y: 0, opacity: 1}}
        exit={{y: 28, opacity: 0}}
        transition={{duration: 0.18}}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl bg-[#FFFDF8] dark:bg-[#1A231E] rounded-t-3xl sm:rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl max-h-[88dvh] overflow-y-auto"
      >
        <div
          className="p-5 sm:p-6 text-white flex items-start justify-between gap-4 rounded-t-3xl sm:rounded-t-2xl"
          style={{backgroundColor: meta.accent}}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/85">
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {pickL(lang, `Unit ${level} Guidebook`, `Справочник · ${level}`, `${level} 单元指南`)}
              </span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold">{loc.title}</h2>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{loc.overview}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickL(lang, 'Close guidebook', 'Закрыть справочник', '关闭指南')}
            className="p-2 rounded-xl bg-black/15 hover:bg-black/25 text-white transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Key Vocabulary Grid */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
              {pickL(
                lang,
                'Key Russian Vocabulary (Tap to Listen)',
                'Ключевые слова (нажмите, чтобы послушать)',
                '核心俄语词汇（点击收听发音）'
              )}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {guide.keyVocab.map((item) => (
                <button
                  key={item.ru}
                  type="button"
                  onClick={() => speak(item.ru)}
                  className="p-3 rounded-xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F] text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-serif text-base font-bold text-[#2D6A4F] dark:text-[#66BA93] truncate">
                      {item.ru}
                    </div>
                    <div className="text-xs text-[#6B766C] dark:text-[#98A69C] truncate">
                      {lang === 'zh' ? item.zh : lang === 'ru' ? (item.ruNote || item.en) : item.en}
                    </div>
                  </div>
                  <Volume2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
                </button>
              ))}
            </div>
          </section>

          {/* Grammar Spotlight */}
          <section className="p-4 sm:p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              {pickL(lang, 'Grammar Spotlight', 'Фокус грамматики', '语法精讲')}
            </div>
            <h3 className="font-serif text-lg font-bold">{loc.grammarTitle}</h3>
            <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
              {loc.grammarExplain}
            </p>
            <div className="space-y-2 pt-1">
              {guide.grammarExamples.map((ex) => (
                <div
                  key={ex.ru}
                  className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#1A231E] border border-[#E7DEC9] dark:border-[#2C3A32] flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-serif text-base font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                      {ex.ru}
                    </div>
                    <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                      {lang === 'zh' ? ex.glossZh : lang === 'ru' ? ex.glossRu : ex.glossEn} ·{' '}
                      <span className="font-semibold text-[#C7791C] dark:text-[#E7AD56]">
                        {lang === 'zh' ? ex.highlightZh : lang === 'ru' ? ex.highlightRu : ex.highlightEn}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speak(ex.ru)}
                    className="p-2 rounded-xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#66BA93] hover:opacity-90 cursor-pointer shrink-0"
                    aria-label={ex.ru}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Stress & Rhythm Tip */}
          <section className="p-4 rounded-2xl bg-[#FDF4E2] dark:bg-[#2A2213] border border-[#E7C675]/70 dark:border-[#5C471E] space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8A5412] dark:text-[#F2C36B]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {pickL(lang, 'Stress & Pronunciation Tip', 'Ударение и произношение', '重音与发音提示')}
              </span>
            </div>
            <p className="text-sm text-[#5C3D12] dark:text-[#F5DFB0] leading-relaxed">{loc.stressTip}</p>
          </section>

          {/* Common Pitfall */}
          <section className="p-4 rounded-2xl bg-[#EBF5EE] dark:bg-[#142A20] border border-[#2D6A4F]/30 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              {pickL(lang, 'Common Pitfall to Avoid', 'Частая ошибка', '常见易错点')}
            </div>
            <p className="text-sm text-[#1D4835] dark:text-[#A9E4C7] leading-relaxed">{loc.commonPitfall}</p>
          </section>

          {/* Cultural Scripture Note */}
          <section className="text-xs text-[#6B766C] dark:text-[#98A69C] leading-relaxed pt-1 border-t border-[#E7DEC9] dark:border-[#2C3A32]">
            <strong className="text-[#222B24] dark:text-[#F4EFE6]">
              {pickL(lang, 'Translation & Literary Note: ', 'Литературная заметка: ', '译本与文学说明：')}
            </strong>
            {loc.culturalNote}
          </section>

          <button type="button" onClick={onClose} className="btn-primary w-full py-2.5 text-sm">
            {pickL(lang, 'Ready to Practice', 'К практике', '准备好了，开始练习')}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
