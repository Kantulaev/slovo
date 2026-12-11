import React from 'react';
import {motion} from 'framer-motion';
import {ArrowRight, BookOpen, Volume2, X} from 'lucide-react';
import {UILanguage} from '../../types';
import {pickL} from '../../utils/i18n';
import {
  GRAMMAR_STYLES,
  TokenGrammarAnnotation,
} from '../../utils/grammarHighlightEngine';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  lang: UILanguage;
  annotation: TokenGrammarAnnotation;
  allVerseAnnotations: TokenGrammarAnnotation[];
  verseRef: string;
  onSpeak: () => void;
  onOpenFullInspector: () => void;
  onClose: () => void;
}

export const GrammarExplainPopover: React.FC<Props> = ({
  lang,
  annotation,
  allVerseAnnotations,
  verseRef,
  onSpeak,
  onOpenFullInspector,
  onClose,
}) => {
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);
  const style = GRAMMAR_STYLES[annotation.category];

  const triggerWord = annotation.governedBy
    ? allVerseAnnotations[annotation.governedBy.tokenIndex]?.stressed || annotation.governedBy.word
    : null;

  const governedTargets = (annotation.governsIndices ?? [])
    .map((idx) => allVerseAnnotations[idx]?.stressed || allVerseAnnotations[idx]?.clean)
    .filter(Boolean)
    .slice(0, 3);

  const label = pickL(lang, annotation.labelEn, annotation.labelRu, annotation.labelZh);
  const question = pickL(
    lang,
    annotation.questionEn ?? '',
    annotation.questionRu ?? '',
    annotation.questionZh ?? ''
  );
  const whyText = pickL(lang, annotation.whyEn, annotation.whyRu, annotation.whyZh);

  const metaParts: string[] = [];
  if (annotation.lemma && annotation.lemma.toLowerCase() !== annotation.clean.toLowerCase()) {
    metaParts.push(`${L('Base', 'Нач. форма', '原形')}: ${annotation.lemma}`);
  }
  if (annotation.number) {
    metaParts.push(
      annotation.number === 'pl' ? L('Plural', 'Мн. ч.', '复数') : L('Singular', 'Ед. ч.', '单数')
    );
  }
  if (annotation.gender) {
    metaParts.push(
      annotation.gender === 'm'
        ? L('Masc.', 'Муж. р.', '阳性')
        : annotation.gender === 'f'
          ? L('Fem.', 'Жен. р.', '阴性')
          : L('Neut.', 'Ср. р.', '中性')
    );
  }

  return (
    <motion.div
      initial={{opacity: 0, y: 14, scale: 0.98}}
      animate={{opacity: 1, y: 0, scale: 1}}
      exit={{opacity: 0, y: 10, scale: 0.98}}
      transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
      role="region"
      aria-label={L('Grammar explanation', 'Объяснение грамматики', '语法解析')}
      className="fixed bottom-[calc(2.9rem+env(safe-area-inset-bottom,0px))] lg:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(95vw,520px)] rounded-2xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8]/96 dark:bg-[#171E1A]/96 backdrop-blur-lg shadow-xl p-3.5 sm:p-4 space-y-2.5"
    >
      {/* Header Row: Word + Grammatical Tag + Actions */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-serif text-lg sm:text-xl font-bold text-[#222B24] dark:text-[#F4EFE6] leading-tight">
              {annotation.stressed}
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-bold leading-tight ${style.badgeClass}`}
            >
              {label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#6B766C] dark:text-[#98A69C]">
            <span>{verseRef}</span>
            {question && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#3B463E] dark:text-[#CFD8D1]">{question}</span>
              </>
            )}
            {metaParts.map((part, idx) => (
              <React.Fragment key={idx}>
                <span aria-hidden="true">·</span>
                <span>{part}</span>
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onSpeak();
            }}
            className="w-8 h-8 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] inline-flex items-center justify-center text-[#2D6A4F] dark:text-[#66BA93] hover:bg-[#E9F5EE] dark:hover:bg-[#142A20] transition cursor-pointer"
            title={L('Pronounce word', 'Озвучить слово', '朗读单词')}
            aria-label={L('Pronounce word', 'Озвучить слово', '朗读单词')}
          >
            <Volume2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-[#6B766C] dark:text-[#98A69C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
            aria-label={L('Close', 'Закрыть', '关闭')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Syntactic Connection Strip (Shows exact trigger -> target relationship) */}
      {(triggerWord || governedTargets.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-xl bg-[#F6F1E4] dark:bg-[#1D2621] text-[#2B352D] dark:text-[#E5ECE7]">
          {triggerWord ? (
            <>
              <span className="font-serif font-bold text-[#9A3412] dark:text-[#FDBA74]">
                «{triggerWord}»
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#6B766C] shrink-0" />
              <span className="font-serif font-bold">{annotation.stressed}</span>
              <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                ({pickL(lang, style.shortEn, style.shortRu, style.shortZh)})
              </span>
            </>
          ) : (
            <>
              <span className="font-serif font-bold text-[#9A3412] dark:text-[#FDBA74]">
                «{annotation.stressed}»
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#6B766C] shrink-0" />
              <span className="font-serif font-bold">{governedTargets.join(' ')}</span>
            </>
          )}
        </div>
      )}

      {/* Core "Why this case / aspect here?" explanation */}
      <p className="text-xs sm:text-[13px] leading-relaxed text-[#2C362E] dark:text-[#E2EAE4]">
        {whyText}
      </p>

      {/* Optional Verb Aspect Pair + Full Word Card CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EFE7D4] dark:border-[#243029]">
        <div className="text-[11px] text-[#5C665E] dark:text-[#98A69C] truncate min-w-0">
          {annotation.aspectPairRu ? (
            <span>
              <strong className="text-[#0F766E] dark:text-[#5EEAD4]">
                {L('Aspect pair', 'Видовая пара', '体对应词')}:
              </strong>{' '}
              {annotation.aspectPairRu}
            </span>
          ) : (
            <span>
              {L(
                'Need translation, Strong’s or flashcard?',
                'Нужен перевод, Стронг или карточка?',
                '需要词义、史特朗码或收藏词卡？'
              )}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            onOpenFullInspector();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2D6A4F] dark:bg-[#3A8A67] text-white text-xs font-semibold hover:opacity-92 transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{L('Full Dictionary', 'Словарь и разбор', '完整词典解析')}</span>
        </button>
      </div>
    </motion.div>
  );
};
