import React from 'react';
import {motion} from 'framer-motion';
import {BookOpen, Sparkles, Volume2, X} from 'lucide-react';
import {CEFRLevel} from '../../types';
import {UNIT_GUIDEBOOKS} from '../../data/unitGuidebooks';
import {CEFR_META} from '../../data/curriculum365';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  level: CEFRLevel;
  onClose: () => void;
}

export const UnitGuidebookModal: React.FC<Props> = ({level, onClose}) => {
  const {settings} = useApp();
  const guide = UNIT_GUIDEBOOKS[level];
  const meta = CEFR_META[level];

  const speak = (text: string, slow = false) => {
    playTapSound();
    speakRussian(text, {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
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
      aria-label={`Unit ${level} Guidebook`}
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
              <span>Unit {level} Guidebook</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold">{guide.titleEn}</h2>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{guide.overviewEn}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guidebook"
            className="p-2 rounded-xl bg-black/15 hover:bg-black/25 text-white transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Key Vocabulary Grid */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
              Key Russian Vocabulary (Tap to Listen)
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
                    <div className="text-xs text-[#6B766C] dark:text-[#98A69C] truncate">{item.en}</div>
                  </div>
                  <Volume2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
                </button>
              ))}
            </div>
          </section>

          {/* Grammar Spotlight */}
          <section className="p-4 sm:p-5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              Grammar Spotlight
            </div>
            <h3 className="font-serif text-lg font-bold">{guide.grammarTitleEn}</h3>
            <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
              {guide.grammarExplainEn}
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
                      {ex.glossEn} · <span className="font-semibold text-[#C7791C] dark:text-[#E7AD56]">{ex.highlightEn}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speak(ex.ru)}
                    className="p-2 rounded-xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#66BA93] hover:opacity-90 cursor-pointer shrink-0"
                    aria-label={`Listen to ${ex.ru}`}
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
              <span>Stress & Pronunciation Tip</span>
            </div>
            <p className="text-sm text-[#5C3D12] dark:text-[#F5DFB0] leading-relaxed">{guide.stressTipEn}</p>
          </section>

          {/* Common Pitfall for English Speakers */}
          <section className="p-4 rounded-2xl bg-[#EBF5EE] dark:bg-[#142A20] border border-[#2D6A4F]/30 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              Common Pitfall for English Speakers
            </div>
            <p className="text-sm text-[#1D4835] dark:text-[#A9E4C7] leading-relaxed">{guide.commonPitfallEn}</p>
          </section>

          {/* Cultural Scripture Note */}
          <section className="text-xs text-[#6B766C] dark:text-[#98A69C] leading-relaxed pt-1 border-t border-[#E7DEC9] dark:border-[#2C3A32]">
            <strong className="text-[#222B24] dark:text-[#F4EFE6]">Translation & Literary Note: </strong>
            {guide.culturalNoteEn}
          </section>

          <button type="button" onClick={onClose} className="btn-primary w-full py-2.5 text-sm">
            Ready to Practice
          </button>
        </div>
      </motion.div>
    </div>
  );
};
