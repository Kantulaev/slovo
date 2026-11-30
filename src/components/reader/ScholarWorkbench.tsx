import React, {useEffect, useMemo, useState} from 'react';
import {
  BarChart3,
  BookOpen,
  BookmarkCheck,
  BookmarkPlus,
  Columns3,
  Download,
  ExternalLink,
  GraduationCap,
  Languages,
  Loader2,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import {
  BibleVerseItem,
  BollsDictEntry,
  ParsedWordToken,
  VerseAnnotation,
} from '../../types';
import {formatVerseRef} from '../../data/books';
import {
  BollsSearchHit,
  fetchDictionaryDefinition,
  fetchVerseMultiTranslation,
  searchBollsConcordance,
} from '../../services/bollsApi';
import {speakRussian} from '../../services/speechService';
import {
  analyzeRussianGrammar,
  applyStressToSentence,
  stressWordInSentence,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {analyzeRussianWordForm, diffRussianVerses} from '../../utils/russianGrammar';
import {
  ChapterVocabStat,
  computeConcordanceStats,
  CURATED_ORIGINAL_EXEGESIS,
  exportScholarStudyMarkdown,
  normalizeRussianToken,
} from '../../utils/scholarUtils';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';

export type ScholarTab = 'concordance' | 'synopsis' | 'lexicon' | 'chapter';

interface Props {
  bookId: number;
  bookNameEn: string;
  bookNameRu: string;
  chapter: number;
  verses: BibleVerseItem[];
  selectedVerse: BibleVerseItem | null;
  selectedToken: ParsedWordToken | null;
  activeTab: ScholarTab;
  onTabChange: (tab: ScholarTab) => void;
  originalCodeUsed: string;
  originalLabel: string;
  originalVerseText?: string;
  originalDir: 'ltr' | 'rtl';
  vocabStats: ChapterVocabStat[];
  highlightLemma: string | null;
  onSelectHighlightLemma: (lemma: string | null) => void;
  onJumpToVerse: (book: number, chapter: number, verse: number) => void;
  annotations: Record<string, VerseAnnotation>;
  onClose?: () => void;
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const clean = query.trim();
  if (clean.length < 2) return text;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((p, i) =>
    p.toLowerCase() === clean.toLowerCase() ? (
      <mark
        key={i}
        className="bg-[#FCE8B2] dark:bg-[#4A3815] text-[#222B24] dark:text-[#FFF2CC] rounded px-0.5 font-semibold"
      >
        {p}
      </mark>
    ) : (
      <React.Fragment key={i}>{p}</React.Fragment>
    )
  );
}

export const ScholarWorkbench: React.FC<Props> = ({
  bookId,
  bookNameEn,
  bookNameRu,
  chapter,
  verses,
  selectedVerse,
  selectedToken,
  activeTab,
  onTabChange,
  originalCodeUsed,
  originalLabel,
  originalVerseText,
  originalDir,
  vocabStats,
  highlightLemma,
  onSelectHighlightLemma,
  onJumpToVerse,
  annotations,
  onClose,
}) => {
  const {settings, addOrUpdateSrsCard, notify} = useApp();

  // Active target verse defaults to verse 1 if none selected yet
  const targetVerse = selectedVerse ?? verses[0] ?? null;

  // 1. Concordance state
  const [concQuery, setConcQuery] = useState('');
  const [concLoading, setConcLoading] = useState(false);
  const [concHits, setConcHits] = useState<BollsSearchHit[]>([]);
  const [concScope, setConcScope] = useState<'all' | 'ot' | 'nt'>('all');

  // 2. Synopsis state
  const [synopsisRows, setSynopsisRows] = useState<Array<{code: string; text: string; dir: 'ltr' | 'rtl'}>>([]);
  const [synopsisLoading, setSynopsisLoading] = useState(false);

  // 3. Lexicon state
  const [dictEntries, setDictEntries] = useState<BollsDictEntry[]>([]);
  const [origDictEntries, setOrigDictEntries] = useState<BollsDictEntry[]>([]);
  const [lexLoading, setLexLoading] = useState(false);
  const [savedWordKey, setSavedWordKey] = useState<string | null>(null);

  // Sync concordance search when user taps a word in the chapter
  useEffect(() => {
    if (selectedToken?.clean) {
      setConcQuery(selectedToken.clean);
    }
  }, [selectedToken?.clean]);

  // Run live Bible-wide concordance query
  useEffect(() => {
    const q = concQuery.trim();
    if (q.length < 2) {
      setConcHits([]);
      return;
    }
    let alive = true;
    setConcLoading(true);
    const useTranslation = /[а-яА-ЯёЁ]/.test(q) ? settings.ruTranslation : settings.parallelTranslation;
    searchBollsConcordance(useTranslation, q, 60)
      .then((hits) => {
        if (!alive) return;
        setConcHits(hits);
        setConcLoading(false);
      })
      .catch(() => {
        if (alive) setConcLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [concQuery, settings.ruTranslation, settings.parallelTranslation]);

  const concStats = useMemo(() => computeConcordanceStats(concHits), [concHits]);
  const filteredConcHits = useMemo(() => {
    if (concScope === 'ot') return concHits.filter((h) => h.book <= 39);
    if (concScope === 'nt') return concHits.filter((h) => h.book >= 40);
    return concHits;
  }, [concHits, concScope]);

  // Load Multi-Translation Synopsis when viewing Synopsis tab
  useEffect(() => {
    if (activeTab !== 'synopsis' || !targetVerse) return;
    let alive = true;
    setSynopsisLoading(true);
    const codes = [
      settings.ruTranslation,
      'SYNOD',
      'NRT',
      settings.parallelTranslation,
      settings.parallelTranslation === 'KJV' ? 'BSB' : 'KJV',
      originalCodeUsed,
    ];
    fetchVerseMultiTranslation(targetVerse.book, targetVerse.chapter, targetVerse.verse, codes)
      .then((rows) => {
        if (!alive) return;
        setSynopsisRows(rows);
        setSynopsisLoading(false);
      })
      .catch(() => {
        if (alive) setSynopsisLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [
    activeTab,
    targetVerse?.book,
    targetVerse?.chapter,
    targetVerse?.verse,
    settings.ruTranslation,
    settings.parallelTranslation,
    originalCodeUsed,
  ]);

  // Curated scholarly Hebrew/Greek exegesis for current chapter & verse
  const curatedVerseExegesis = useMemo(() => {
    if (!targetVerse) return null;
    const ch = CURATED_ORIGINAL_EXEGESIS[`${targetVerse.book}:${targetVerse.chapter}`];
    const vData = ch?.verses[targetVerse.verse];
    if (!ch || !vData) return null;
    return {...vData, language: ch.language};
  }, [targetVerse]);

  // Load RUSD + BDBT dictionary definitions for selected word / Strong's
  useEffect(() => {
    if (activeTab !== 'lexicon') return;
    const word = selectedToken?.clean?.trim();
    const strongs = selectedToken?.strongs || curatedVerseExegesis?.keyTerms[0]?.strongs;
    if (!word && !strongs) return;

    let alive = true;
    setLexLoading(true);

    Promise.all([
      word ? fetchDictionaryDefinition('RUSD', word) : Promise.resolve([]),
      strongs ? fetchDictionaryDefinition('BDBT', strongs) : Promise.resolve([]),
    ])
      .then(([rusd, bdbt]) => {
        if (!alive) return;
        setDictEntries(rusd);
        setOrigDictEntries(bdbt);
        setLexLoading(false);
      })
      .catch(() => {
        if (alive) setLexLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [activeTab, selectedToken?.clean, selectedToken?.strongs, curatedVerseExegesis]);

  const morphAnalysis = useMemo(() => {
    if (!selectedToken?.clean || !targetVerse) return null;
    return {
      stressed: stressWordInSentence(selectedToken.clean, targetVerse.ruText),
      translit: transliterateRussian(selectedToken.clean),
      grammar: analyzeRussianGrammar(selectedToken.clean),
      morph: analyzeRussianWordForm(selectedToken.clean, targetVerse.ruText),
    };
  }, [selectedToken?.clean, targetVerse]);

  const handleExportStudySheet = () => {
    playTapSound();
    const md = exportScholarStudyMarkdown({
      bookId,
      bookNameEn,
      bookNameRu,
      chapter,
      ruTranslation: settings.ruTranslation,
      parallelTranslation: settings.parallelTranslation,
      originalLabel: `${originalLabel} (${originalCodeUsed || 'Curated'})`,
      verses,
      annotations,
      vocabStats,
    });
    const blob = new Blob([md], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SLOVO-Scholar-${bookNameEn.replace(/\s+/g, '-')}-Ch${chapter}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported Scholar Study Brief (.md)', 'success');
  };

  const TABS: Array<{id: ScholarTab; label: string; icon: React.FC<{className?: string}>}> = [
    {id: 'concordance', label: 'Concordance', icon: Search},
    {id: 'synopsis', label: 'Synopsis', icon: Columns3},
    {id: 'lexicon', label: 'Lexicon', icon: Languages},
    {id: 'chapter', label: 'Chapter', icon: BarChart3},
  ];

  const maxVocabCount = vocabStats[0]?.count ?? 1;

  return (
    <aside
      aria-label="Scholar Exegesis Workbench"
      className="surface-card p-4 space-y-4 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6.25rem)] xl:flex xl:flex-col"
    >
      {/* Workbench Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E7DEC9] dark:border-[#27332C]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#2D6A4F]/12 dark:bg-[#3A8A67]/20 text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-serif font-bold text-sm truncate">Scholar Workbench</div>
            <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
              {targetVerse
                ? `${bookNameEn} ${targetVerse.chapter}:${targetVerse.verse}`
                : `${bookNameEn} ${chapter}`}{' '}
              · {originalLabel}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleExportStudySheet}
            title="Export chapter study notes & key vocabulary (.md)"
            className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Scholar Workbench"
              className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 4 Clean Exegesis Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F3ECD9]/70 dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#27332C]">
        {TABS.map(({id, label, icon: Icon}) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                playTapSound();
                onTabChange(id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Body */}
      <div className="xl:flex-1 xl:overflow-y-auto space-y-4 pr-0.5">
        {/* ==================== TAB 1: CONCORDANCE ==================== */}
        {activeTab === 'concordance' && (
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C] block">
                Find every occurrence across Scripture (tap any word in text or type below)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={concQuery}
                  onChange={(e) => setConcQuery(e.target.value)}
                  placeholder="e.g. слово, свет, благодать..."
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-xs focus:outline-none focus:border-[#2D6A4F]"
                />
                {concQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectHighlightLemma(normalizeRussianToken(concQuery));
                    }}
                    className="btn-secondary text-[11px] py-1.5 px-2.5 shrink-0"
                    title="Highlight matches in current chapter"
                  >
                    Highlight
                  </button>
                )}
              </div>
            </div>

            {/* Curated Canonical Cross-References for current verse */}
            {curatedVerseExegesis && curatedVerseExegesis.keyTerms.length > 0 && (
              <div className="p-3 rounded-xl bg-[#FDF4E2]/70 dark:bg-[#261F13] border border-[#E7AD56]/45 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#E7AD56]">
                  Canonical Cross-References ({bookNameEn} {targetVerse?.chapter}:{targetVerse?.verse})
                </div>
                <div className="space-y-1.5">
                  {curatedVerseExegesis.keyTerms.flatMap((t) =>
                    t.crossRefs.map((xr) => (
                      <button
                        key={`${t.strongs}-${xr.refEn}`}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          onJumpToVerse(xr.book, xr.chapter, xr.verse);
                        }}
                        className="w-full text-left p-2 rounded-lg bg-[#FFFDF8]/85 dark:bg-[#181E1B] hover:border-[#2D6A4F] border border-transparent transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                          <span>
                            {xr.refEn} · <span className="font-mono text-[10px]">{t.lemma} ({t.strongs})</span>
                          </span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </div>
                        <div className="text-[11px] text-[#4F5B52] dark:text-[#B1BDB4] mt-0.5">{xr.note}</div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Live Concordance Distribution & Occurrences */}
            {concLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#6B766C]">
                <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
                Searching Bible concordance...
              </div>
            ) : concQuery.trim().length < 2 ? (
              <div className="p-4 rounded-xl bg-[#F7F1E4]/70 dark:bg-[#151C18] text-xs text-[#6B766C] dark:text-[#98A69C] space-y-2">
                <p>Tap any Russian word in the passage to inspect every verse where it appears across Old &amp; New Testaments.</p>
                {vocabStats.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {vocabStats.slice(0, 6).map((v) => (
                      <button
                        key={v.normalized}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setConcQuery(v.displayRu);
                          onSelectHighlightLemma(v.normalized);
                        }}
                        className="px-2 py-1 rounded-lg bg-[#FFFDF8] dark:bg-[#1C2420] border border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F] font-serif text-xs cursor-pointer"
                      >
                        {v.displayRu} ({v.count})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : concHits.length === 0 ? (
              <p className="text-xs text-[#6B766C] py-3">
                No occurrences found for «{concQuery}». Try the word root (e.g. first 4–5 letters).
              </p>
            ) : (
              <div className="space-y-3">
                {/* OT vs NT Distribution Bar */}
                <div className="p-3 rounded-xl bg-[#F7F1E4]/80 dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                    <span>
                      {concStats.total}
                      {concStats.total >= 60 ? '+' : ''} matches for «{concQuery}»
                    </span>
                    <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                      OT {concStats.otCount} · NT {concStats.ntCount}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden flex">
                    <div
                      className="h-full bg-[#D98A2B]"
                      style={{
                        width: `${Math.round((concStats.otCount / Math.max(1, concStats.total)) * 100)}%`,
                      }}
                      title={`Old Testament: ${concStats.otCount}`}
                    />
                    <div
                      className="h-full bg-[#2D6A4F]"
                      style={{
                        width: `${Math.round((concStats.ntCount / Math.max(1, concStats.total)) * 100)}%`,
                      }}
                      title={`New Testament: ${concStats.ntCount}`}
                    />
                  </div>
                  {concStats.topBooks.length > 0 && (
                    <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] leading-snug">
                      Top books:{' '}
                      {concStats.topBooks.map((b) => `${b.nameEn} (${b.count})`).join(' · ')}
                    </div>
                  )}
                  <div className="flex gap-1 pt-0.5">
                    {(['all', 'ot', 'nt'] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setConcScope(sc)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          concScope === sc
                            ? 'bg-[#2D6A4F] text-white'
                            : 'bg-[#FFFDF8] dark:bg-[#1C2420] text-[#556157] dark:text-[#A4B2A8]'
                        }`}
                      >
                        {sc === 'all' ? `All (${concStats.total})` : sc === 'ot' ? `OT (${concStats.otCount})` : `NT (${concStats.ntCount})`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Occurrence Verse Cards */}
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                  {filteredConcHits.map((h, i) => (
                    <button
                      key={`${h.book}-${h.chapter}-${h.verse}-${i}`}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onJumpToVerse(h.book, h.chapter, h.verse);
                      }}
                      className="w-full text-left p-2.5 rounded-xl border border-[#EFE7D4] dark:border-[#26322B] hover:border-[#2D6A4F] bg-[#FFFDF8] dark:bg-[#171E1A] transition cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                        <span>{formatVerseRef(h.book, h.chapter, h.verse, 'en')}</span>
                        <span className="text-[10px] opacity-75">Jump →</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#3F4A41] dark:text-[#D1DACF]">
                        {highlightMatch(h.text, concQuery)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: MULTI-VERSION SYNOPSIS ==================== */}
        {activeTab === 'synopsis' && targetVerse && (
          <div className="space-y-3">
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              Comparing <strong>{bookNameEn} {targetVerse.chapter}:{targetVerse.verse}</strong> across Russian, English &amp; Original texts (amber marks wording differences vs. {settings.ruTranslation}).
            </div>

            {synopsisLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#6B766C]">
                <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
                Fetching parallel manuscripts...
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Original Language Row first (from live Bolls or Curated) */}
                {(originalVerseText || curatedVerseExegesis?.originalText) && (
                  <div className="p-3 rounded-xl bg-[#FDF4E2]/70 dark:bg-[#261F13] border border-[#E7AD56]/50 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#E7AD56]">
                      <span>{originalLabel}</span>
                      <span>{originalCodeUsed || 'CRITICAL'}</span>
                    </div>
                    <p
                      dir={originalDir}
                      className="font-serif text-base leading-relaxed text-[#222B24] dark:text-[#F4EFE6]"
                    >
                      {originalVerseText || curatedVerseExegesis?.originalText}
                    </p>
                    {curatedVerseExegesis?.translit && (
                      <p className="text-[11px] italic text-[#6B6153] dark:text-[#C5B9A5]">
                        {curatedVerseExegesis.translit}
                      </p>
                    )}
                  </div>
                )}

                {synopsisRows
                  .filter((r) => r.code !== originalCodeUsed)
                  .map((row) => {
                    const isRussian = ['BTI', 'SYNOD', 'NRT', 'RSP', 'CARS'].includes(row.code);
                    const showDiff = isRussian && row.code !== settings.ruTranslation;
                    return (
                      <div
                        key={row.code}
                        className="p-3 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] space-y-1"
                      >
                        <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                          {row.code}
                        </div>
                        <p dir={row.dir} className="font-serif text-sm leading-relaxed">
                          {showDiff
                            ? diffRussianVerses(
                                targetVerse.ruText,
                                settings.showStressMarks ? applyStressToSentence(row.text) : row.text
                              ).map((dt, idx) =>
                                dt.changed ? (
                                  <span
                                    key={idx}
                                    className="bg-[#FDF2DF] dark:bg-[#2F2414] border-b border-[#D98A2B]/60 rounded px-0.5"
                                  >
                                    {dt.word}
                                  </span>
                                ) : (
                                  <React.Fragment key={idx}>{dt.word}</React.Fragment>
                                )
                              )
                            : isRussian && settings.showStressMarks
                            ? applyStressToSentence(row.text)
                            : row.text}
                        </p>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: LEXICON & ORIGINAL MORPHOLOGY ==================== */}
        {activeTab === 'lexicon' && (
          <div className="space-y-3.5">
            {/* Selected Russian Word Morphological Breakdown */}
            {selectedToken?.clean && morphAnalysis ? (
              <div className="p-3.5 rounded-xl bg-[#F7F1E4]/80 dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-serif text-2xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                        {morphAnalysis.stressed}
                      </span>
                      {selectedToken.strongs && (
                        <span className="font-mono text-xs font-bold text-[#C7791C] dark:text-[#E7AD56]">
                          {selectedToken.strongs}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                      /{morphAnalysis.translit}/ · {morphAnalysis.grammar.posEn} · {morphAnalysis.morph.caseOrTenseEn}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        speakRussian(selectedToken.clean, {
                          engine: settings.ttsEngine,
                          geminiVoice: settings.geminiVoice,
                          rate: settings.ttsRate,
                          voiceName: settings.ttsVoiceName,
                        })
                      }
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      aria-label="Pronounce word"
                    >
                      <Volume2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playCorrectSound();
                        addOrUpdateSrsCard({
                          id: `word:${selectedToken.clean.toLowerCase()}`,
                          type: 'word',
                          frontRu: morphAnalysis.stressed,
                          backTranslation:
                            dictEntries[0]?.short_definition ||
                            dictEntries[0]?.definition?.slice(0, 100) ||
                            targetVerse?.parallelText ||
                            selectedToken.clean,
                          contextRef: targetVerse
                            ? formatVerseRef(targetVerse.book, targetVerse.chapter, targetVerse.verse, 'en')
                            : undefined,
                          strongs: selectedToken.strongs,
                        });
                        setSavedWordKey(selectedToken.clean.toLowerCase());
                      }}
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title="Save to SRS deck"
                    >
                      {savedWordKey === selectedToken.clean.toLowerCase() ? (
                        <BookmarkCheck className="w-4 h-4 text-[#2D6A4F]" />
                      ) : (
                        <BookmarkPlus className="w-4 h-4 text-[#556157] dark:text-[#A4B2A8]" />
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-[#3F4A41] dark:text-[#D1DACF] leading-relaxed">
                  {morphAnalysis.morph.whyHereEn}
                </p>

                {morphAnalysis.morph.paradigm.length > 0 && (
                  <details className="rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-2.5">
                    <summary className="text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer">
                      {morphAnalysis.morph.paradigmTitle} ({morphAnalysis.morph.paradigm.length} forms)
                    </summary>
                    <div className="mt-2 space-y-1 text-xs">
                      {morphAnalysis.morph.paradigm.map((row) => (
                        <div key={`${row.label}-${row.form}`} className="flex justify-between gap-2">
                          <span className="font-serif font-semibold">{row.form}</span>
                          <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">{row.label}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Tap any Russian word in the chapter to view full case morphology, Strong&apos;s lexicon, and original Hebrew/Greek notes.
              </p>
            )}

            {/* Curated Original Hebrew/Greek Key Terms */}
            {curatedVerseExegesis && curatedVerseExegesis.keyTerms.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
                  Original {curatedVerseExegesis.language} Exegesis Notes
                </div>
                {curatedVerseExegesis.keyTerms.map((term) => (
                  <div
                    key={term.strongs}
                    className="p-3 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] space-y-1.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif text-lg font-bold text-[#222B24] dark:text-[#F4EFE6]">
                        {term.lemma}{' '}
                        <span className="text-xs font-normal italic text-[#6B766C]">({term.translit})</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#C7791C] dark:text-[#E7AD56]">
                        {term.strongs}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                      {term.glossEn}
                    </div>
                    <p className="text-[11px] text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
                      {term.grammarNote}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setConcQuery(term.ruMatch);
                        onSelectHighlightLemma(normalizeRussianToken(term.ruMatch));
                        onTabChange('concordance');
                      }}
                      className="text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer"
                    >
                      Find «{term.ruMatch}» across entire Bible →
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Live RUSD / BDBT Lexicon Entries */}
            {lexLoading ? (
              <div className="py-4 flex items-center gap-2 text-xs text-[#6B766C]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2D6A4F]" />
                Querying BDBT / RUSD lexicons...
              </div>
            ) : (
              <>
                {origDictEntries.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#E7AD56]">
                      BDB / Thayer Original Lexicon
                    </div>
                    {origDictEntries.slice(0, 2).map((d, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] text-xs space-y-1"
                      >
                        <div className="font-semibold">
                          {d.lexeme || d.topic} {d.transliteration ? `(${d.transliteration})` : ''}
                        </div>
                        <p className="text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed line-clamp-5">
                          {d.short_definition || d.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {dictEntries.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                      Russian Biblical Dictionary (RUSD)
                    </div>
                    {dictEntries.slice(0, 2).map((d, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] text-xs space-y-1"
                      >
                        <div className="font-semibold">{d.topic}</div>
                        <p className="text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed line-clamp-5">
                          {d.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ==================== TAB 4: CHAPTER ANALYTICS & EXPORT ==================== */}
        {activeTab === 'chapter' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32]">
                <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">Verses</div>
                <div className="text-lg font-bold tabular-nums">{verses.length}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32]">
                <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">Key Lemmas</div>
                <div className="text-lg font-bold tabular-nums">{vocabStats.length}</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Key Words in {bookNameEn} {chapter}</span>
                {highlightLemma && (
                  <button
                    type="button"
                    onClick={() => onSelectHighlightLemma(null)}
                    className="text-[11px] text-[#C7791C] underline cursor-pointer"
                  >
                    Clear highlight
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                Tap any word to highlight all occurrences in this chapter &amp; run a Bible-wide concordance.
              </p>

              <div className="space-y-1.5">
                {vocabStats.map((item) => {
                  const active = highlightLemma === item.normalized;
                  const pct = Math.max(12, Math.round((item.count / maxVocabCount) * 100));
                  return (
                    <button
                      key={item.normalized}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onSelectHighlightLemma(active ? null : item.normalized);
                        setConcQuery(item.displayRu);
                      }}
                      className={`w-full text-left p-2 rounded-xl border transition cursor-pointer space-y-1 ${
                        active
                          ? 'border-[#2D6A4F] bg-[#E9F5EE]/80 dark:bg-[#142A20]'
                          : 'border-[#EFE7D4] dark:border-[#26322B] bg-[#FFFDF8] dark:bg-[#171E1A] hover:border-[#2D6A4F]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-serif font-bold">{item.displayRu}</span>
                        <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                          {item.count}× · vv. {item.verses.slice(0, 4).join(', ')}
                          {item.verses.length > 4 ? '…' : ''}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2D6A4F] dark:bg-[#66BA93]"
                          style={{width: `${pct}%`}}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportStudySheet}
              className="btn-primary w-full text-xs py-2.5"
            >
              <Download className="w-4 h-4" />
              <span>Export Chapter Study Brief (.md)</span>
            </button>

            <div className="flex items-center gap-1.5 text-[11px] text-[#6B766C] dark:text-[#98A69C]">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Includes top vocabulary, highlights, and personal exegesis notes.</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
