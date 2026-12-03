import React, {useMemo, useState} from 'react';
import {ArrowLeft, CheckCircle2, Download, Eye, Layers, Printer, Volume2} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {parseVerseRefToCoord} from '../../data/books';
import {getDueCards, SrsQuality} from '../../utils/srsAlgorithm';
import {applyStressToSentence, transliterateRussian} from '../../utils/russianLinguistics';
import {buildAnkiTsv} from '../../utils/russianGrammar';
import {speakRussian} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';

interface Props {
  onBack: () => void;
}

export const SrsReviewView: React.FC<Props> = ({onBack}) => {
  const {srsCards, settings, reviewSrsCard, jumpToBibleChapter, notify} = useApp();
  const [revealed, setRevealed] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const dueCards = useMemo(() => getDueCards(srsCards), [srsCards]);
  const current = dueCards[0] ?? null;

  const handleExportAnki = () => {
    if (srsCards.length === 0) return;
    playTapSound();
    const tsv = buildAnkiTsv(srsCards);
    const blob = new Blob([tsv], {type: 'text/tab-separated-values;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slovo-srs-deck-${srsCards.length}.tsv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`Exported ${srsCards.length} cards for Anki (.tsv)`, 'success');
  };

  const handlePrintSheet = () => {
    playTapSound();
    window.print();
  };

  const handleGrade = (quality: SrsQuality) => {
    if (!current) return;
    if (quality >= 3) playCorrectSound();
    else playGentleWrongSound();
    reviewSrsCard(current.id, quality);
    setRevealed(false);
    setReviewedCount((c) => c + 1);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="btn-secondary text-xs px-3.5 py-2">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Path</span>
        </button>
        <div className="text-xs text-[#6B6153] dark:text-[#A9A093] tabular-nums">
          Due today: <strong className="text-[#24211C] dark:text-[#F3EFE6]">{dueCards.length}</strong> · Total deck:{' '}
          {srsCards.length}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold">Spaced Repetition (SM-2+)</h1>
          <p className="text-sm text-[#6B6153] dark:text-[#A9A093]">
            Recall the meaning, listen to the Russian audio, and rate how easily it came to mind.
          </p>
        </div>
        {srsCards.length > 0 && (
          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button type="button" onClick={handleExportAnki} className="btn-secondary text-xs py-1.5 px-3">
              <Download className="w-3.5 h-3.5" />
              <span>Export Anki (.tsv)</span>
            </button>
            <button type="button" onClick={handlePrintSheet} className="btn-secondary text-xs py-1.5 px-3">
              <Printer className="w-3.5 h-3.5" />
              <span>Print Sheet</span>
            </button>
          </div>
        )}
      </div>

      {!current ? (
        <div className="surface-card p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#63C598] flex items-center justify-center mx-auto">
            {reviewedCount > 0 ? <CheckCircle2 className="w-7 h-7" /> : <Layers className="w-7 h-7" />}
          </div>
          <h2 className="font-serif text-xl font-bold">
            {reviewedCount > 0 ? 'All due cards reviewed!' : 'No cards due right now'}
          </h2>
          <p className="text-sm text-[#6B6153] dark:text-[#A9A093] max-w-md mx-auto">
            {srsCards.length === 0
              ? 'Save Russian words or verses from the Bible Reader or Course lessons — they will schedule here automatically.'
              : `You have ${srsCards.length} cards safely growing in memory. Your next review will appear right on time.`}
          </p>
          <button type="button" onClick={onBack} className="btn-primary">
            Return to Path
          </button>
        </div>
      ) : (
        <div className="surface-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-[#6B6153] dark:text-[#A9A093]">
            <span className="font-semibold text-[#2D6A4F] dark:text-[#63C598] flex items-center gap-1 flex-wrap">
              <span>{current.type === 'word' ? 'Word' : 'Verse'}</span>
              {current.contextRef && (
                <>
                  <span>·</span>
                  {(() => {
                    const coord = parseVerseRefToCoord(current.contextRef);
                    if (!coord) return <span>{current.contextRef}</span>;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          jumpToBibleChapter(coord.book, coord.chapter, coord.verse);
                        }}
                        className="underline decoration-dotted hover:decoration-solid cursor-pointer"
                      >
                        {current.contextRef}
                      </button>
                    );
                  })()}
                </>
              )}
              {current.strongs ? ` · ${current.strongs}` : ''}
            </span>
            <span className="tabular-nums">
              Interval: {current.intervalDays}d · EF {current.easeFactor.toFixed(2)}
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
                    rate: settings.ttsRate,
                    voiceName: settings.ttsVoiceName,
                  })
                }
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>Listen</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  speakRussian(current.frontRu, {
                    rate: settings.ttsRate,
                    voiceName: settings.ttsVoiceName,
                    slow: true,
                  })
                }
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <span>Slow</span>
              </button>
            </div>
          </div>

          {!revealed ? (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setRevealed(true);
              }}
              className="btn-primary w-full py-3"
            >
              <Eye className="w-4 h-4" />
              <span>Show Meaning</span>
            </button>
          ) : (
            <div className="space-y-5 pt-4 border-t border-[#EAE1CE] dark:border-[#2C3630]">
              <div className="p-4 rounded-xl bg-[#FCF9F2] dark:bg-[#141917] border border-[#EAE1CE] dark:border-[#2C3630] text-center">
                <p className="text-base sm:text-lg leading-relaxed text-[#2B2620] dark:text-[#E5DFD2]">
                  {current.backTranslation}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleGrade(0)}
                  className="py-2.5 px-3 rounded-xl border border-[#DEB8B3] dark:border-[#5D2E2A] bg-[#FBF2F1] dark:bg-[#2A1716] text-[#9A382E] dark:text-[#F09A91] text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Again · 1d
                </button>
                <button
                  type="button"
                  onClick={() => handleGrade(3)}
                  className="py-2.5 px-3 rounded-xl border border-[#D98A2B]/60 bg-[#FDF2DF] dark:bg-[#2E2414] text-[#8A5A11] dark:text-[#F0C877] text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Hard · +8 XP
                </button>
                <button
                  type="button"
                  onClick={() => handleGrade(4)}
                  className="py-2.5 px-3 rounded-xl border border-[#2D6A4F]/50 bg-[#EBF5EE] dark:bg-[#172D23] text-[#2D6A4F] dark:text-[#7ADBB0] text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Good · +8 XP
                </button>
                <button
                  type="button"
                  onClick={() => handleGrade(5)}
                  className="py-2.5 px-3 rounded-xl bg-[#2D6A4F] dark:bg-[#388663] text-white text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                >
                  Easy · +8 XP
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Printable Vocabulary Sheet (visible when printing) */}
      {srsCards.length > 0 && (
        <section className="hidden print:block space-y-3 pt-4">
          <h2 className="font-serif text-xl font-bold">SLOVO Russian Scripture Study Sheet ({srsCards.length} items)</h2>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-black/30">
                <th className="py-1.5 pr-3">Russian (Stressed)</th>
                <th className="py-1.5 pr-3">Phonetics</th>
                <th className="py-1.5 pr-3">Meaning</th>
                <th className="py-1.5">Ref</th>
              </tr>
            </thead>
            <tbody>
              {srsCards.map((c) => (
                <tr key={c.id} className="border-b border-black/10">
                  <td className="py-1.5 pr-3 font-serif font-semibold">{applyStressToSentence(c.frontRu)}</td>
                  <td className="py-1.5 pr-3">{transliterateRussian(c.frontRu)}</td>
                  <td className="py-1.5 pr-3">{c.backTranslation}</td>
                  <td className="py-1.5">{c.contextRef || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};
