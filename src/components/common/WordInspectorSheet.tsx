import React, {useEffect, useState} from 'react';
import {motion} from 'framer-motion';
import {X, Volume2, BookmarkPlus, BookOpen, Loader2, Sparkles} from 'lucide-react';
import {BollsDictEntry, ParsedWordToken} from '../../types';
import {
  addRussianStress,
  analyzeRussianGrammar,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {fetchDictionaryDefinition} from '../../services/bollsApi';
import {fetchGeminiWordInsight, GeminiWordInsight, speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';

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

  const stressed = addRussianStress(token.clean);
  const translit = transliterateRussian(token.clean);
  const grammar = analyzeRussianGrammar(token.clean);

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
    setAiLoading(true);
    const res = await fetchGeminiWordInsight(token.clean, verseRuText, settings.uiLang);
    setAiInsight(res);
    setAiLoading(false);
  };

  const handleSave = () => {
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
      aria-label={`Разбор слова ${token.clean}`}
    >
      <motion.div
        initial={{y: 30, opacity: 0}}
        animate={{y: 0, opacity: 1}}
        exit={{y: 30, opacity: 0}}
        transition={{duration: 0.18}}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white dark:bg-[#171F24] rounded-t-3xl sm:rounded-2xl border border-[#E5E2DA] dark:border-[#26323A] p-6 shadow-2xl max-h-[86vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <h3 className="font-serif text-3xl font-bold text-[#145F57] dark:text-[#34B3A0]">
                {stressed}
              </h3>
              {token.strongs && (
                <span className="text-xs font-mono font-semibold text-[#B87A24] dark:text-[#E3AD54]">
                  Strong {token.strongs}
                </span>
              )}
            </div>
            <p className="text-xs text-[#596460] dark:text-[#98A6A1] mt-1">
              /{translit}/ · {verseRef} · <span className={`font-semibold ${grammar.accentText}`}>{grammar.posRu}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть разбор слова"
            className="p-2 rounded-xl hover:bg-[#EFECE5] dark:hover:bg-[#202B31] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audio & SRS Controls */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              speakRussian(token.clean, {
                engine: settings.ttsEngine,
                geminiVoice: settings.geminiVoice,
                rate: settings.ttsRate,
                voiceName: settings.ttsVoiceName,
              })
            }
            className="btn-primary text-xs py-2"
          >
            <Volume2 className="w-4 h-4" /> Озвучить
          </button>
          <button
            type="button"
            onClick={() =>
              speakRussian(token.clean, {
                engine: settings.ttsEngine,
                geminiVoice: settings.geminiVoice,
                slow: true,
                voiceName: settings.ttsVoiceName,
              })
            }
            className="btn-secondary text-xs py-2"
          >
            0.7× Медленно
          </button>
          <button type="button" onClick={handleSave} disabled={saved} className="btn-secondary text-xs py-2">
            <BookmarkPlus className="w-4 h-4" /> {saved ? 'В словаре SRS' : 'В повторение'}
          </button>
          {!aiInsight && (
            <button
              type="button"
              onClick={handleFetchAiInsight}
              disabled={aiLoading}
              className="btn-secondary text-xs py-2"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Грамматика (ИИ)</span>
            </button>
          )}
        </div>

        {/* Grammar Hint */}
        <div className="pt-3 border-t border-[#E5E2DA] dark:border-[#26323A] text-sm space-y-1">
          <div className="text-xs font-medium text-[#596460] dark:text-[#98A6A1]">
            Морфология · {grammar.posRu} ({grammar.posEn})
          </div>
          <p className="text-sm text-[#353E3B] dark:text-[#CBD3CF]">{grammar.noteRu}</p>
        </div>

        {/* Optional Gemini Contextual Insight */}
        {aiInsight && (
          <div className="p-4 rounded-xl bg-[#F2F7F6] dark:bg-[#132524] border border-[#CBE0DC] dark:border-[#234844] text-sm space-y-2">
            <div className="text-xs font-semibold text-[#145F57] dark:text-[#34B3A0]">
              Контекстный разбор · {aiInsight.lemma} · корень {aiInsight.root}
            </div>
            <p className="text-xs text-[#4C5652] dark:text-[#B4C1BC]">{aiInsight.grammarCase}</p>
            <p className="text-sm leading-relaxed">{aiInsight.shortExplanation}</p>
            {aiInsight.relatedWords?.length > 0 && (
              <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
                Однокоренные: {aiInsight.relatedWords.join(' · ')}
              </div>
            )}
          </div>
        )}

        {/* Bolls Lexicon (RUSD / BDBT) */}
        <div className="space-y-3 pt-2 border-t border-[#E5E2DA] dark:border-[#26323A]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#596460] dark:text-[#98A6A1]">
            <BookOpen className="w-4 h-4" />
            <span>Библейский лексикон (Bolls API · RUSD / BDBT)</span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-[#596460] py-3">
              <Loader2 className="w-4 h-4 animate-spin" /> Поиск корня и статьи в словаре...
            </div>
          ) : dictEntries.length > 0 ? (
            dictEntries.map((entry, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] text-sm space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#145F57] dark:text-[#34B3A0]">
                    {entry.lexeme || entry.topic}
                  </span>
                  {entry.transliteration && (
                    <span className="text-xs text-[#596460] italic">{entry.transliteration}</span>
                  )}
                </div>
                {entry.short_definition && <p className="font-medium">{entry.short_definition}</p>}
                <p className="text-xs text-[#4C5652] dark:text-[#B4C1BC] leading-relaxed whitespace-pre-line">
                  {entry.definition.slice(0, 420)}
                  {entry.definition.length > 420 ? '…' : ''}
                </p>
              </div>
            ))
          ) : (
            <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] text-xs text-[#596460] dark:text-[#98A6A1] space-y-1">
              <p>В контексте стиха ({verseRef}) параллельный перевод передаёт смысл:</p>
              <p className="font-serif italic text-sm text-[#1A201E] dark:text-[#EEF1EE]">«{parallelHint}»</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
