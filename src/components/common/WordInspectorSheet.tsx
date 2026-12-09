import React, {useEffect, useState} from 'react';
import {motion} from 'framer-motion';
import {X, Volume2, BookmarkPlus, BookOpen, Loader2, Sparkles} from 'lucide-react';
import {BollsDictEntry, ParsedWordToken} from '../../types';
import {
  analyzeRussianGrammar,
  stressWordInSentence,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {analyzeRussianWordForm} from '../../utils/russianGrammar';
import {
  analyzeRussianPhonetics,
  findSlavonicBridge,
  findSynonymsAntonyms,
} from '../../utils/russianPhonetics';
import {fetchDictionaryDefinition} from '../../services/bollsApi';
import {getCrossTestamentCoords, getRuAutoStrongs} from '../../services/ruNlpEngine';
import {getLoadedVerseByCoord} from '../../services/offlineBibleEngine';
import {fetchGeminiWordInsight, GeminiWordInsight, speakRussian} from '../../services/speechService';
import {findCrossVerseExamples} from '../../utils/studyEnhancements';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {LexiconEntryCard} from '../reader/LexiconEntryCard';

interface Props {
  token: ParsedWordToken;
  bookId?: number;
  chapterNumber?: number;
  verseNumber?: number;
  verseRef: string;
  verseRuText: string;
  parallelHint: string;
  onClose: () => void;
}

export const WordInspectorSheet: React.FC<Props> = ({
  token,
  bookId,
  chapterNumber,
  verseNumber,
  verseRef,
  verseRuText,
  parallelHint,
  onClose,
}) => {
  const {settings, addOrUpdateSrsCard} = useApp();
  const [dictEntries, setDictEntries] = useState<BollsDictEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [aiInsight, setAiInsight] = useState<GeminiWordInsight | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const effectiveStrongs =
    token.strongs || (bookId ? getRuAutoStrongs(token.clean, bookId) : undefined);

  const semanticParallels =
    bookId && chapterNumber && verseNumber
      ? getCrossTestamentCoords(bookId, chapterNumber, verseNumber)
          .map((coord) => getLoadedVerseByCoord(coord, settings.ruTranslation, settings.parallelTranslation))
          .filter((x): x is {refEn: string; ru: string; en: string} => x !== null)
      : [];

  const stressed = stressWordInSentence(token.clean, verseRuText);
  const translit = transliterateRussian(token.clean);
  const grammar = analyzeRussianGrammar(token.clean);
  const morph = analyzeRussianWordForm(token.clean, verseRuText);
  const phonetics = analyzeRussianPhonetics(token.clean);
  const slavonic = findSlavonicBridge(token.clean);
  const lexPairs = findSynonymsAntonyms(token.clean);
  const isRuUi = settings.uiLang === 'ru';
  const crossExamples = findCrossVerseExamples(token.clean, verseRef, 2);

  useEffect(() => {
    let active = true;
    if (!effectiveStrongs) {
      setDictEntries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchDictionaryDefinition('BDBT', effectiveStrongs)
      .then((res) => {
        if (active) {
          setDictEntries(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setDictEntries([]);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [token.clean, effectiveStrongs]);

  const handleFetchAiInsight = async () => {
    playTapSound();
    setAiLoading(true);
    const res = await fetchGeminiWordInsight(token.clean, verseRuText, 'en');
    setAiInsight(res);
    setAiLoading(false);
  };

  const handleSave = () => {
    playCorrectSound();
    const meaning =
      aiInsight?.shortExplanation ||
      dictEntries[0]?.short_definition ||
      dictEntries[0]?.definition?.slice(0, 110) ||
      parallelHint;
    addOrUpdateSrsCard({
      id: `word:${token.clean.toLowerCase()}`,
      type: 'word',
      frontRu: stressed,
      backTranslation: meaning,
      contextRef: verseRef,
      strongs: effectiveStrongs,
    });
    setSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Word breakdown for ${token.clean}`}
    >
      <motion.div
        initial={{y: 30, opacity: 0}}
        animate={{y: 0, opacity: 1}}
        exit={{y: 30, opacity: 0}}
        transition={{duration: 0.18}}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#FFFDF8] dark:bg-[#1A231E] rounded-t-3xl sm:rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] p-4 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl max-h-[86dvh] overflow-y-auto overflow-x-hidden space-y-5 box-border"
      >
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2.5 flex-wrap min-w-0">
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#2D6A4F] dark:text-[#66BA93] max-w-full break-words [overflow-wrap:anywhere] leading-tight">
                {stressed}
              </h3>
              {effectiveStrongs && (
                <span className="text-xs font-mono font-semibold text-[#C7791C] dark:text-[#E7AD56] shrink-0">
                  Strong {effectiveStrongs}
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-1 break-words [overflow-wrap:anywhere]">
              /{translit}/ · {verseRef} ·{' '}
              <span className={`font-semibold ${grammar.accentText}`}>{grammar.posEn}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close word inspector"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audio & SRS Controls */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              speakRussian(token.clean, {
                rate: settings.ttsRate,
                voiceName: settings.ttsVoiceName,
              });
            }}
            className="btn-primary text-xs py-2"
          >
            <Volume2 className="w-4 h-4" /> Listen
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              speakRussian(token.clean, {
                slow: true,
                voiceName: settings.ttsVoiceName,
              });
            }}
            className="btn-secondary text-xs py-2"
          >
            0.7× Slow
          </button>
          <button type="button" onClick={handleSave} disabled={saved} className="btn-secondary text-xs py-2">
            <BookmarkPlus className="w-4 h-4" /> {saved ? 'Saved in Deck' : 'Save to Review'}
          </button>
          {!aiInsight && (
            <button
              type="button"
              onClick={handleFetchAiInsight}
              disabled={aiLoading}
              className="btn-secondary text-xs py-2"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Grammar Insight</span>
            </button>
          )}
        </div>

        {/* Live Spoken Russian Phonetics (Vowel Reduction / Devoicing / Silent Letters) */}
        {phonetics.spoken && (
          <div className="p-3 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
              <span className="font-semibold text-[#556157] dark:text-[#A4B2A8]">
                {isRuUi ? 'Живое звучание в речи:' : 'How it sounds in live speech:'}
              </span>
              <span className="font-mono font-bold text-sm text-[#2D6A4F] dark:text-[#66BA93] max-w-full break-words [overflow-wrap:anywhere]">
                {phonetics.spoken}
              </span>
            </div>
            {phonetics.rules.length > 0 && (
              <div className="space-y-1 pt-0.5">
                {phonetics.rules.map((r, i) => (
                  <div key={i} className="text-[11px] text-[#556157] dark:text-[#A4B2A8] flex items-start gap-1.5 min-w-0">
                    <span className="px-1.5 py-0.2 rounded bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F2C16B] font-semibold shrink-0">
                      {r.tag}
                    </span>
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">{isRuUi ? r.noteRu : r.noteEn}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Church Slavonic / Synodal Modern Equivalent Bridge */}
        {slavonic && (
          <div className="p-3.5 rounded-2xl bg-[#FFF8EC] dark:bg-[#261E12] border border-[#E7AD56]/60 space-y-1">
            <div className="text-xs font-bold text-[#9A5E14] dark:text-[#F2C16B]">
              {slavonic.isFalseFriend
                ? isRuUi
                  ? '⚠️ Ложный друг (Синодальный ↔ Современный)'
                  : '⚠️ False Friend Alert (SYNOD ↔ Modern)'
                : isRuUi
                ? 'Церковнославянизм (SYNOD → NRT/BTI)'
                : 'Church Slavonic / High Register'}
            </div>
            <div className="text-sm font-serif font-bold text-[#222B24] dark:text-[#F4EFE6]">
              {slavonic.archaicStressed} → <span className="text-[#2D6A4F] dark:text-[#66BA93]">{slavonic.modernStressed}</span>{' '}
              <span className="font-sans text-xs font-normal text-[#6B766C]">({slavonic.enMeaning})</span>
            </div>
            {(slavonic.trapNoteEn || slavonic.trapNoteRu) && (
              <p className="text-xs text-[#6B5A3E] dark:text-[#E5D2AF]">
                {isRuUi ? slavonic.trapNoteRu : slavonic.trapNoteEn}
              </p>
            )}
          </div>
        )}

        {/* Contextual Grammar, Case Ending & Mini Paradigm Table */}
        <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#2C3A32] text-sm space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#6B766C] dark:text-[#98A69C] break-words">
              Why This Form · <strong className="text-[#2D6A4F] dark:text-[#66BA93]">{morph.caseOrTenseEn}</strong>
            </span>
            <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-[#F3ECD9] dark:bg-[#222C26] text-[#4F5B52] dark:text-[#C5D1C8] max-w-full break-words [overflow-wrap:anywhere]">
              {morph.syllables}
            </span>
          </div>
          <p className="text-sm text-[#3F4A41] dark:text-[#D1DACF] leading-relaxed break-words">
            {morph.whyHereEn}
          </p>

          {morph.paradigm.length > 0 && (
            <details className="rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] p-3">
              <summary className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer select-none">
                {morph.paradigmTitle} ({morph.paradigm.length} forms · tap any to listen)
              </summary>
              <div className="mt-2.5 divide-y divide-[#EAE1CE] dark:divide-[#27332C]">
                {morph.paradigm.map((row) => (
                  <button
                    key={`${row.label}-${row.form}`}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      speakRussian(row.form.split('/')[0].trim(), {
                        rate: settings.ttsRate,
                        voiceName: settings.ttsVoiceName,
                      });
                    }}
                    className="w-full py-1.5 px-1 flex items-center justify-between gap-2 text-left hover:bg-[#F3ECD9]/60 dark:hover:bg-[#1E2822] rounded-lg transition cursor-pointer min-w-0"
                  >
                    <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                      <span className="font-serif text-sm font-bold text-[#222B24] dark:text-[#F4EFE6] break-words [overflow-wrap:anywhere]">
                        {row.form}
                      </span>
                      <span className="ml-2 text-[11px] text-[#6B766C] dark:text-[#98A69C]">{row.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-[#8C968E] hidden sm:inline">{row.hint}</span>
                      <Volume2 className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                    </div>
                  </button>
                ))}
              </div>
            </details>
          )}
        </div>

        {/* Optional Gemini Contextual Insight */}
        {aiInsight && (
          <div className="p-4 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] border border-[#C6E2D1] dark:border-[#254E3A] text-sm space-y-2">
            <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
              Contextual Breakdown · {aiInsight.lemma} · root {aiInsight.root}
            </div>
            <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">{aiInsight.grammarCase}</p>
            <p className="text-sm leading-relaxed">{aiInsight.shortExplanation}</p>
            {aiInsight.relatedWords?.length > 0 && (
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Related words: {aiInsight.relatedWords.join(' · ')}
              </div>
            )}
          </div>
        )}

        {/* Biblical Synonyms & Antonyms */}
        {lexPairs && (
          <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
            <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
              {isRuUi ? 'Библейские пары: синонимы и антонимы' : 'Biblical Synonyms & Antonyms'}
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0">
              {lexPairs.antonyms.map((ant) => (
                <button
                  key={ant.word}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    speakRussian(ant.word, {rate: 0.9, voiceName: settings.ttsVoiceName});
                  }}
                  className="max-w-full px-2.5 py-1 rounded-xl text-xs border border-[#E7AD56]/60 bg-[#FDF4E2]/70 dark:bg-[#292012] text-[#9A5E14] dark:text-[#F2C16B] inline-flex flex-wrap items-center gap-1 cursor-pointer hover:opacity-85 text-left break-words [overflow-wrap:anywhere]"
                >
                  <span>↔ {ant.stressed}</span>
                  <span className="opacity-75">({ant.en})</span>
                </button>
              ))}
              {lexPairs.synonyms.map((syn) => (
                <button
                  key={syn.word}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    speakRussian(syn.word, {rate: 0.9, voiceName: settings.ttsVoiceName});
                  }}
                  className="max-w-full px-2.5 py-1 rounded-xl text-xs border border-[#C6E2D1] dark:border-[#254E3A] bg-[#E9F5EE]/70 dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] inline-flex flex-wrap items-center gap-1 cursor-pointer hover:opacity-85 text-left break-words [overflow-wrap:anywhere]"
                >
                  <span>≈ {syn.stressed}</span>
                  {syn.en && <span className="opacity-75">({syn.en})</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Bolls Lexicon (BDBT) */}
        <div className="space-y-3 pt-2 border-t border-[#E7DEC9] dark:border-[#2C3A32]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B766C] dark:text-[#98A69C]">
            <BookOpen className="w-4 h-4" />
            <span>Biblical Lexicon (Bolls API · BDBT)</span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-[#6B766C] py-3">
              <Loader2 className="w-4 h-4 animate-spin" /> Looking up word roots and lexicon entry...
            </div>
          ) : dictEntries.length > 0 ? (
            <div className="space-y-2.5">
              {dictEntries.slice(0, 3).map((entry, idx) => (
                <LexiconEntryCard key={idx} entry={entry} />
              ))}
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] text-xs text-[#6B766C] dark:text-[#98A69C] space-y-1">
              <p>In the context of {verseRef}, the English parallel verse reads:</p>
              <p className="font-serif italic text-sm text-[#222B24] dark:text-[#F4EFE6]">“{parallelHint}”</p>
            </div>
          )}
        </div>

        {/* Cross-Verse Living Examples */}
        {crossExamples.length > 0 && (
          <div className="space-y-2.5 pt-3 border-t border-[#E7DEC9] dark:border-[#2C3A32]">
            <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
              Same Word Across Scripture
            </div>
            <div className="space-y-2">
              {crossExamples.map((ex) => (
                <div
                  key={ex.refEn}
                  className="p-3 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-[#C7791C] dark:text-[#E7AD56]">
                      {ex.refEn}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        speakRussian(ex.ru, {
                          rate: settings.ttsRate,
                        });
                      }}
                      className="p-1 rounded-lg hover:bg-[#EAE1CE] dark:hover:bg-[#232B27] text-[#2D6A4F] dark:text-[#66BA93]"
                      aria-label={`Listen to ${ex.refEn}`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="font-serif text-sm text-[#222B24] dark:text-[#F4EFE6]">«{ex.ru}»</p>
                  <p className="text-xs italic text-[#6B766C] dark:text-[#98A69C]">{ex.en}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Semantic Cross-Testament Parallels (TF-IDF OT <-> NT) */}
        {semanticParallels.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-[#E7DEC9] dark:border-[#2C3A32]">
            <div className="text-xs font-semibold text-[#9A5E14] dark:text-[#F2C16B]">
              {isRuUi ? 'Смысловые параллели (ВЗ ↔ НЗ)' : 'Semantic Parallels (OT ↔ NT)'}
            </div>
            <div className="space-y-2">
              {semanticParallels.map((par) => (
                <div
                  key={par.refEn}
                  className="p-3 rounded-2xl bg-[#FFFDF8] dark:bg-[#17201B] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1"
                >
                  <div className="text-[11px] font-mono font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                    {par.refEn}
                  </div>
                  <p className="font-serif text-sm text-[#222B24] dark:text-[#F4EFE6]">«{par.ru}»</p>
                  {par.en && <p className="text-xs italic text-[#6B766C] dark:text-[#98A69C]">{par.en}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
