import React, {useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight, BookmarkPlus, Check, Sprout, Volume2, X} from 'lucide-react';
import {LIVING_ROOT_FAMILIES} from '../../data/studyData';
import {parseVerseRefToCoord} from '../../data/books';
import {getRuAutoRoots} from '../../services/ruNlpEngine';
import {useApp} from '../../store/AppContext';
import {speakRussian} from '../../services/speechService';
import {stripStress, transliterateRussian} from '../../utils/russianLinguistics';
import {pickL} from '../../utils/i18n';

interface RootTreeExplorerProps {
  onClose?: () => void;
  embedded?: boolean;
}

const AUTO_COLORS = ['#2D6A4F', '#7C3AED', '#B45309', '#0369A1', '#BE123C', '#0F766E'];
const POS_NAME: Record<string, {en: string; ru: string; zh: string}> = {
  N: {en: 'Noun', ru: 'Существительное', zh: '名词'},
  V: {en: 'Verb', ru: 'Глагол', zh: '动词'},
  A: {en: 'Adjective', ru: 'Прилагательное', zh: '形容词'},
  D: {en: 'Adverb', ru: 'Наречие', zh: '副词'},
  P: {en: 'Participle', ru: 'Причастие', zh: '分词'},
};

export const RootTreeExplorer: React.FC<RootTreeExplorerProps> = ({onClose, embedded = false}) => {
  const {settings, srsCards, addOrUpdateSrsCard, jumpToBibleChapter} = useApp();
  const lang = settings.uiLang;

  const families = useMemo(() => {
    const autoRoots = getRuAutoRoots();
    if (autoRoots.length === 0) return LIVING_ROOT_FAMILIES;
    const mapped = autoRoots.map((r, idx) => ({
      id: r.id,
      rootRu: r.rootRu,
      meaningEn: `${r.total} Bible uses`,
      meaningRu: `${r.total} упомин. в Библии`,
      meaningZh: `圣经出现 ${r.total} 次`,
      color: AUTO_COLORS[idx % AUTO_COLORS.length],
      words: r.words.map((w) => {
        const posObj = POS_NAME[w.p];
        return {
          ru: w.ru,
          glossEn: `${w.c}× in Scripture`,
          glossRu: `${w.c}× в Писании`,
          glossZh: `经文中出现 ${w.c} 次`,
          posEn: posObj?.en || 'Word',
          posRu: posObj?.ru || 'Слово',
          posZh: posObj?.zh || '词',
          verseRef: w.ref,
        };
      }),
    }));
    return [...LIVING_ROOT_FAMILIES, ...mapped];
  }, []);

  const [activeId, setActiveId] = useState(LIVING_ROOT_FAMILIES[0].id);

  const family = families.find((f) => f.id === activeId) ?? families[0];
  const familyMeaning = pickL(lang, family.meaningEn, family.meaningRu, family.meaningZh);

  const content = (
    <div className={embedded ? '' : 'w-full max-w-3xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-6 shadow-2xl max-h-[90dvh] overflow-y-auto'}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <Sprout className="w-5 h-5 text-[var(--slovo-primary)]" />
          <div>
            <h3 className="font-serif text-xl font-bold text-[var(--slovo-ink)]">
              {pickL(lang, 'Living Roots Lexicon', 'Живое древо корней', '词根家族图谱')}
            </h3>
            <p className="text-xs text-[var(--slovo-muted)]">
              {pickL(
                lang,
                'Discover how one Slavic root grows into entire families of Biblical Russian words',
                'Смотрите, как из одного славянского корня вырастает целое семейство библейских слов',
                '探索一个斯拉夫词根如何派生出一整族圣经俄语词汇'
              )}
            </p>
          </div>
        </div>
        {onClose && !embedded && (
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
            aria-label={pickL(lang, 'Close Living Roots Lexicon', 'Закрыть древо корней', '关闭词根家族图谱')}
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Root selector tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {families.map((f) => {
          const isSelected = f.id === family.id;
          return (
            <button
              key={f.id}
              onClick={() => setActiveId(f.id)}
              className={`px-3 py-1.5 rounded-xl border text-sm font-serif font-semibold transition ${
                isSelected
                  ? 'border-transparent text-white shadow-sm'
                  : 'border-[var(--slovo-border)] bg-[var(--slovo-surface)] text-[var(--slovo-ink)] hover:border-[var(--slovo-primary)]'
              }`}
              style={isSelected ? {backgroundColor: f.color} : undefined}
            >
              {f.rootRu}
            </button>
          );
        })}
      </div>

      {/* Active root family tree */}
      <div className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)]/65 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 mb-4 border-b border-[var(--slovo-border)]">
          <div>
            <span className="font-serif text-2xl font-bold" style={{color: family.color}}>
              {family.rootRu}
            </span>
            <span className="ml-2.5 text-sm text-[var(--slovo-muted)]">
              {pickL(lang, 'Core meaning:', 'Значение корня:', '核心词义：')}{' '}
              <strong className="text-[var(--slovo-ink)]">{familyMeaning}</strong>
            </span>
          </div>
          <span className="text-xs text-[var(--slovo-muted)]">
            {pickL(
              lang,
              `${family.words.length} Biblical branches`,
              `${family.words.length} библейских слов`,
              `${family.words.length} 个圣经派生词`
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {family.words.map((w) => {
            const cardId = `word:${stripStress(w.ru).toLowerCase()}`;
            const saved = srsCards.some((c) => c.id === cardId);
            const gloss = pickL(lang, w.glossEn, w.glossRu, w.glossZh);
            const posLabel = pickL(lang, w.posEn, w.posRu, w.posZh);
            return (
              <div
                key={w.ru}
                className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-serif text-lg font-bold text-[var(--slovo-ink)]">
                    {w.ru}
                  </div>
                  <div className="text-xs text-[var(--slovo-primary)] font-medium">
                    {transliterateRussian(w.ru)}
                  </div>
                  <div className="text-sm text-[var(--slovo-ink)] mt-1">{gloss}</div>
                  <div className="text-xs text-[var(--slovo-muted)] mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>{posLabel}</span>
                    <span>·</span>
                    {(() => {
                      const coord = parseVerseRefToCoord(w.verseRef);
                      if (!coord) return <span>{w.verseRef}</span>;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            onClose?.();
                            jumpToBibleChapter(coord.book, coord.chapter, coord.verse);
                          }}
                          className="inline-flex items-center gap-0.5 font-semibold text-[var(--slovo-primary)] hover:underline cursor-pointer"
                        >
                          <span>{w.verseRef}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      );
                    })()}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button
                    onClick={() =>
                      speakRussian(w.ru, {
                        slow: true,
                      })
                    }
                    className="p-2 rounded-xl border border-[var(--slovo-border)] hover:border-[var(--slovo-primary)] text-[var(--slovo-primary)]"
                    aria-label={`${pickL(lang, 'Hear', 'Озвучить', '朗读')} ${w.ru}`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      addOrUpdateSrsCard({
                        id: cardId,
                        type: 'word',
                        frontRu: w.ru,
                        backTranslation: `${gloss} (${pickL(lang, 'root:', 'корень:', '词根：')} ${family.rootRu})`,
                        contextRef: w.verseRef,
                      })
                    }
                    disabled={saved}
                    className={`p-2 rounded-xl border transition ${
                      saved
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-[var(--slovo-border)] hover:border-[var(--slovo-accent)] text-[var(--slovo-muted)] hover:text-[var(--slovo-accent)]'
                    }`}
                    aria-label={
                      saved
                        ? pickL(lang, 'Saved in SRS', 'Сохранено в карточки', '已保存到复习库')
                        : `${pickL(lang, 'Save to SRS', 'В карточки', '保存到复习库')} ${w.ru}`
                    }
                    title={
                      saved
                        ? pickL(lang, 'In SRS Deck', 'Уже в колоде', '已在卡组中')
                        : pickL(lang, 'Save to SRS', 'Добавить в колоду', '加入卡组')
                    }
                  >
                    {saved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (embedded) return content;

  const modalOverlay = (
    <div
      className="fixed inset-0 z-50 w-screen h-[100dvh] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={pickL(lang, 'Living Roots Lexicon', 'Живое древо корней', '词根家族图谱')}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl">
        {content}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalOverlay, document.body) : modalOverlay;
};
