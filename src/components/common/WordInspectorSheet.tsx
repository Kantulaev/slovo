import React, {useEffect, useState} from 'react';
import {motion} from 'framer-motion';
import {X, Volume2, BookmarkPlus, BookOpen, Loader2, Sparkles} from 'lucide-react';
import {BollsDictEntry, ParsedWordToken} from '../../types';
import {
  analyzeRussianGrammar,
  stressWordInSentence,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {fetchDictionaryDefinition} from '../../services/bollsApi';
import {fetchGeminiWordInsight, GeminiWordInsight, speakRussian} from '../../services/speechService';
import {findCrossVerseExamples} from '../../utils/studyEnhancements';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';

interface Props {
  token: ParsedWordToken;
  verseRef: string;
  verseRuText: string;
  parallelHint: string;
  onClose: () => void;
}

export const WordInspectorSheet: React.FC<Props> = ({
  token,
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

  const stressed = stressWordInSentence(token.clean, verseRuText);
  const translit = transliterateRussian(token.clean);
  const grammar = analyzeRussianGrammar(token.clean);
  const crossExamples = findCrossVerseExamples(token.clean, verseRef, 2);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      const query = token.strongs || token.clean;
      let res = await fetchDictionaryDefinition('RUSD', query);
      if (res.length === 0 && token.strongs) {
        res = await fetchDictionaryDefinition('BDBT', token.strongs);
      }
      if (active) {
        setDictEntries(res);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token.clean, token.strongs]);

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
      strongs: token.strongs,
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
        className="w-full sm:max-w-lg bg-[#FFFDF8] dark:bg-[#1A231E] rounded-t-3xl sm:rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] p-6 shadow-2xl max-h-[86vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <h3 className="font-serif text-3xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                {stressed}
              </h3>
              {token.strongs && (
                <span className="text-xs font-mono font-semibold text-[#C7791C] dark:text-[#E7AD56]">
                  Strong {token.strongs}
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-1">
              /{translit}/ · {verseRef} ·{' '}
              <span className={`font-semibold ${grammar.accentText}`}>{grammar.posEn}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close word inspector"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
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
                engine: settings.ttsEngine,
                geminiVoice: settings.geminiVoice,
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
                engine: settings.ttsEngine,
                geminiVoice: settings.geminiVoice,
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

        {/* Grammar Hint */}
        <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#2C3A32] text-sm space-y-1">
          <div className="text-xs font-semibold text-[#6B766C] dark:text-[#98A69C]">
            Morphology · {grammar.posEn}
          </div>
          <p className="text-sm text-[#3F4A41] dark:text-[#D1DACF]">
            Transliteration: <span className="font-mono">{translit}</span> · Part of speech:{' '}
            <strong>{grammar.posEn}</strong>.
          </p>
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

        {/* Bolls Lexicon (RUSD / BDBT) */}
        <div className="space-y-3 pt-2 border-t border-[#E7DEC9] dark:border-[#2C3A32]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B766C] dark:text-[#98A69C]">
            <BookOpen className="w-4 h-4" />
            <span>Biblical Lexicon (Bolls API · RUSD / BDBT)</span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-[#6B766C] py-3">
              <Loader2 className="w-4 h-4 animate-spin" /> Looking up word roots and lexicon entry...
            </div>
          ) : dictEntries.length > 0 ? (
            dictEntries.map((entry, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] text-sm space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                    {entry.lexeme || entry.topic}
                  </span>
                  {entry.transliteration && (
                    <span className="text-xs text-[#6B766C] italic">{entry.transliteration}</span>
                  )}
                </div>
                {entry.short_definition && <p className="font-medium">{entry.short_definition}</p>}
                <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed whitespace-pre-line">
                  {entry.definition.slice(0, 420)}
                  {entry.definition.length > 420 ? '…' : ''}
                </p>
              </div>
            ))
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
                          engine: settings.ttsEngine,
                          geminiVoice: settings.geminiVoice,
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
      </motion.div>
    </div>
  );
};
