import React, {useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight, BookmarkPlus, Check, Sprout, Volume2, X} from 'lucide-react';
import {LIVING_ROOT_FAMILIES} from '../../data/studyData';
import {parseVerseRefToCoord} from '../../data/books';
import {getRuAutoRoots} from '../../services/ruNlpEngine';
import {useApp} from '../../store/AppContext';
import {speakRussian} from '../../services/speechService';
import {stripStress, transliterateRussian} from '../../utils/russianLinguistics';

interface RootTreeExplorerProps {
  onClose?: () => void;
  embedded?: boolean;
}

const AUTO_COLORS = ['#2D6A4F', '#7C3AED', '#B45309', '#0369A1', '#BE123C', '#0F766E'];
const POS_NAME_EN: Record<string, string> = {
  N: 'Noun',
  V: 'Verb',
  A: 'Adjective',
  D: 'Adverb',
  P: 'Participle',
};

export const RootTreeExplorer: React.FC<RootTreeExplorerProps> = ({onClose, embedded = false}) => {
  const {srsCards, addOrUpdateSrsCard, jumpToBibleChapter} = useApp();

  const families = useMemo(() => {
    const autoRoots = getRuAutoRoots();
    if (autoRoots.length === 0) return LIVING_ROOT_FAMILIES;
    const mapped = autoRoots.map((r, idx) => ({
      id: r.id,
      rootRu: r.rootRu,
      meaningEn: `${r.total} Bible uses`,
      color: AUTO_COLORS[idx % AUTO_COLORS.length],
      words: r.words.map((w) => ({
        ru: w.ru,
        glossEn: `${w.c}× in Scripture`,
        posEn: POS_NAME_EN[w.p] || 'Word',
        verseRef: w.ref,
      })),
    }));
    return [...LIVING_ROOT_FAMILIES, ...mapped];
  }, []);

  const [activeId, setActiveId] = useState(LIVING_ROOT_FAMILIES[0].id);

  const family = families.find((f) => f.id === activeId) ?? families[0];

  const content = (
    <div className={embedded ? '' : 'w-full max-w-3xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-6 shadow-2xl max-h-[90dvh] overflow-y-auto'}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <Sprout className="w-5 h-5 text-[var(--slovo-primary)]" />
          <div>
            <h3 className="font-serif text-xl font-bold text-[var(--slovo-ink)]">
              Living Roots Lexicon
            </h3>
            <p className="text-xs text-[var(--slovo-muted)]">
              Discover how one Slavic root grows into entire families of Biblical Russian words
            </p>
          </div>
        </div>
        {onClose && !embedded && (
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
            aria-label="Close Living Roots Lexicon"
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
              Core meaning: <strong className="text-[var(--slovo-ink)]">{family.meaningEn}</strong>
            </span>
          </div>
          <span className="text-xs text-[var(--slovo-muted)]">
            {family.words.length} Biblical branches
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {family.words.map((w) => {
            const cardId = `word:${stripStress(w.ru).toLowerCase()}`;
            const saved = srsCards.some((c) => c.id === cardId);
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
                  <div className="text-sm text-[var(--slovo-ink)] mt-1">{w.glossEn}</div>
                  <div className="text-xs text-[var(--slovo-muted)] mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>{w.posEn}</span>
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
                    aria-label={`Hear ${w.ru}`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      addOrUpdateSrsCard({
                        id: cardId,
                        type: 'word',
                        frontRu: w.ru,
                        backTranslation: `${w.glossEn} (root: ${family.rootRu})`,
                        contextRef: w.verseRef,
                      })
                    }
                    disabled={saved}
                    className={`p-2 rounded-xl border transition ${
                      saved
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-[var(--slovo-border)] hover:border-[var(--slovo-accent)] text-[var(--slovo-muted)] hover:text-[var(--slovo-accent)]'
                    }`}
                    aria-label={saved ? 'Saved in SRS' : `Save ${w.ru} to SRS`}
                    title={saved ? 'In SRS Deck' : 'Save to SRS'}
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
      aria-label="Living Roots Lexicon"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl">
        {content}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalOverlay, document.body) : modalOverlay;
};
