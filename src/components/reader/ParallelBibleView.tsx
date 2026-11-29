import React, {useEffect, useMemo, useState} from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Columns2,
  HardDrive,
  Loader2,
  Mic,
  Rows2,
  Search,
  Shuffle,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import {BIBLE_BOOKS, BOOK_MAP, formatVerseRef} from '../../data/books';
import {
  FALLBACK_TRANSLATIONS,
  fetchBollsTranslations,
  fetchParallelChapter,
  fetchRandomVerse,
  searchBollsText,
} from '../../services/bollsApi';
import {speakRussian, stopSpeech} from '../../services/speechService';
import {addRussianStress} from '../../utils/russianLinguistics';
import {BibleVerseItem, BollsTranslationMeta, ParsedWordToken} from '../../types';
import {useApp} from '../../store/AppContext';
import {WordInspectorSheet} from '../common/WordInspectorSheet';
import {PronunciationModal} from '../common/PronunciationModal';
import {OfflineManagerModal} from './OfflineManagerModal';

const PARALLEL_FONT_CLASSES: Record<string, string> = {
  serif: 'font-serif',
  sans: 'font-sans',
  arabic: 'font-sans leading-[1.9]',
  hebrew: 'font-serif leading-[1.9]',
  cjk: 'font-sans tracking-wide',
};

export const ParallelBibleView: React.FC = () => {
  const {settings, updateSettings, srsCards, addOrUpdateSrsCard} = useApp();
  const [bookId, setBookId] = useState(43); // Gospel of John
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<BibleVerseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [translations, setTranslations] = useState<BollsTranslationMeta[]>(FALLBACK_TRANSLATIONS);

  const [showTypography, setShowTypography] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [inspected, setInspected] = useState<{token: ParsedWordToken; verse: BibleVerseItem} | null>(null);
  const [pronounceVerse, setPronounceVerse] = useState<BibleVerseItem | null>(null);
  const [speakingVerseNum, setSpeakingVerseNum] = useState<number | null>(null);

  // Search & Random Verse
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{book: number; chapter: number; verse: number; text: string}>
  >([]);
  const [randomVerse, setRandomVerse] = useState<BibleVerseItem | null>(null);

  const currentBook = BOOK_MAP.get(bookId) ?? BIBLE_BOOKS[0];

  useEffect(() => {
    fetchBollsTranslations().then((list) => {
      if (list.length > 0) setTranslations(list);
    });
    return () => stopSpeech();
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchParallelChapter(
      settings.ruTranslation,
      settings.parallelTranslation,
      bookId,
      chapter,
      settings.parallelDir
    )
      .then((rows) => {
        if (!alive) return;
        setVerses(rows);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [bookId, chapter, settings.ruTranslation, settings.parallelTranslation, settings.parallelDir]);

  const ruTranslations = useMemo(() => {
    const list = translations.filter((tr) => /rus|рус/i.test(tr.language) || ['BTI', 'SYNOD', 'NRT'].includes(tr.short_name));
    return list.length > 0 ? list : FALLBACK_TRANSLATIONS.filter((tr) => tr.language === 'Russian');
  }, [translations]);

  const handleBookChange = (nextBookId: number) => {
    setBookId(nextBookId);
    setChapter(1);
    setRandomVerse(null);
  };

  const handlePrevChapter = () => {
    if (chapter > 1) {
      setChapter(chapter - 1);
    } else if (bookId > 1) {
      const prevBook = BOOK_MAP.get(bookId - 1);
      if (prevBook) {
        setBookId(prevBook.id);
        setChapter(prevBook.chapters);
      }
    }
  };

  const handleNextChapter = () => {
    if (chapter < currentBook.chapters) {
      setChapter(chapter + 1);
    } else if (bookId < 66) {
      setBookId(bookId + 1);
      setChapter(1);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    const rows = await searchBollsText(settings.ruTranslation, searchQuery);
    setSearchResults(rows);
    setSearching(false);
  };

  const handleRandom = async () => {
    const v = await fetchRandomVerse(settings.ruTranslation, settings.parallelTranslation);
    setRandomVerse(v);
  };

  const handleSpeakVerse = async (v: BibleVerseItem, slow = false) => {
    setSpeakingVerseNum(v.verse);
    await speakRussian(v.ruText, {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      slow,
      onEnd: () => setSpeakingVerseNum(null),
    });
  };

  const handleParallelTrChange = (shortName: string) => {
    const found = translations.find((tr) => tr.short_name === shortName);
    updateSettings({
      parallelTranslation: shortName,
      parallelDir: found?.dir === 'rtl' ? 'rtl' : 'ltr',
    });
  };

  const srsIds = useMemo(() => new Set(srsCards.map((c) => c.id)), [srsCards]);

  return (
    <div className="space-y-5">
      {/* Reader Header & Navigation Controls */}
      <section className="surface-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Book + Chapter Pickers */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Выбор книги Библии"
              value={bookId}
              onChange={(e) => handleBookChange(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-[#F8F7F4] dark:bg-[#131A1E] text-sm font-semibold focus:outline-none focus:border-[#145F57]"
            >
              <optgroup label="Ветхий Завет (39)">
                {BIBLE_BOOKS.filter((b) => b.testament === 'OT').map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nameRu}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Новый Завет (27)">
                {BIBLE_BOOKS.filter((b) => b.testament === 'NT').map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nameRu}
                  </option>
                ))}
              </optgroup>
            </select>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevChapter}
                className="p-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] cursor-pointer"
                aria-label="Предыдущая глава"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                aria-label="Выбор главы"
                value={chapter}
                onChange={(e) => setChapter(Number(e.target.value))}
                className="px-2.5 py-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-[#F8F7F4] dark:bg-[#131A1E] text-sm font-semibold tabular-nums focus:outline-none focus:border-[#145F57]"
              >
                {Array.from({length: currentBook.chapters}, (_, i) => i + 1).map((ch) => (
                  <option key={ch} value={ch}>
                    Гл. {ch}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleNextChapter}
                className="p-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] cursor-pointer"
                aria-label="Следующая глава"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Translation Selectors (BTI / BSB default) */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Русский перевод"
              value={settings.ruTranslation}
              onChange={(e) => updateSettings({ruTranslation: e.target.value})}
              className="px-2.5 py-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-xs font-mono font-semibold focus:outline-none focus:border-[#145F57]"
            >
              {ruTranslations.map((tr) => (
                <option key={tr.short_name} value={tr.short_name}>
                  {tr.short_name} · {tr.full_name.slice(0, 28)}
                </option>
              ))}
            </select>

            <select
              aria-label="Параллельный перевод"
              value={settings.parallelTranslation}
              onChange={(e) => handleParallelTrChange(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-xs font-mono font-semibold focus:outline-none focus:border-[#145F57] max-w-[210px]"
            >
              {translations.map((tr) => (
                <option key={tr.short_name} value={tr.short_name}>
                  {tr.short_name} · {tr.language}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Secondary Compact Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#EFECE5] dark:border-[#243038]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateSettings({readerMode: settings.readerMode === 'columns' ? 'stacked' : 'columns'})
              }
              className="btn-secondary text-xs py-1.5 px-3"
            >
              {settings.readerMode === 'columns' ? (
                <>
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Колонки</span>
                </>
              ) : (
                <>
                  <Rows2 className="w-3.5 h-3.5" />
                  <span>Построчно</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => updateSettings({showStressMarks: !settings.showStressMarks})}
              className={`text-xs py-1.5 px-3 rounded-xl font-medium border transition cursor-pointer whitespace-nowrap ${
                settings.showStressMarks
                  ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57] text-[#145F57] dark:text-[#66D7C6]'
                  : 'border-[#D8D4C9] dark:border-[#2D3B44] text-[#596460] dark:text-[#98A6A1]'
              }`}
            >
              Ударе́ния: {settings.showStressMarks ? 'Вкл' : 'Выкл'}
            </button>

            <button
              type="button"
              onClick={() => setShowTypography((v) => !v)}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Шрифты</span>
            </button>

            <button
              type="button"
              onClick={handleRandom}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Случайный стих</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOfflineModal(true)}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Офлайн-пакеты</span>
            </button>
          </div>

          <form onSubmit={handleSearch} className="flex items-center gap-1.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7D8783]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по Писанию..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-[#F8F7F4] dark:bg-[#131A1E] text-xs focus:outline-none focus:border-[#145F57]"
              />
            </div>
            <button type="submit" disabled={searching} className="btn-primary text-xs py-1.5 px-3">
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Найти'}
            </button>
          </form>
        </div>

        {/* Collapsible Independent Typography Controls */}
        {showTypography && (
          <div className="pt-3 border-t border-[#EFECE5] dark:border-[#243038] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-[#145F57] dark:text-[#34B3A0]">
                Русский текст ({settings.ruTranslation})
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={settings.ruFontFamily}
                  onChange={(e) => updateSettings({ruFontFamily: e.target.value as 'serif' | 'sans'})}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E]"
                >
                  <option value="serif">Literata (Serif)</option>
                  <option value="sans">Plus Jakarta (Sans)</option>
                </select>
                <label className="flex items-center gap-2 flex-1">
                  <span className="tabular-nums w-10">{settings.ruFontSize}px</span>
                  <input
                    type="range"
                    min={15}
                    max={30}
                    value={settings.ruFontSize}
                    onChange={(e) => updateSettings({ruFontSize: Number(e.target.value)})}
                    className="flex-1 accent-[#145F57]"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[#B87A24] dark:text-[#E3AD54]">
                Параллельный текст ({settings.parallelTranslation})
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={settings.parallelFontFamily}
                  onChange={(e) =>
                    updateSettings({
                      parallelFontFamily: e.target.value as 'serif' | 'sans' | 'arabic' | 'hebrew' | 'cjk',
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E]"
                >
                  <option value="serif">Serif (Latin/Cyrillic)</option>
                  <option value="sans">Sans-Serif</option>
                  <option value="arabic">Arabic (RTL)</option>
                  <option value="hebrew">Hebrew (RTL)</option>
                  <option value="cjk">CJK (中文/日本語)</option>
                </select>
                <label className="flex items-center gap-2 flex-1">
                  <span className="tabular-nums w-10">{settings.parallelFontSize}px</span>
                  <input
                    type="range"
                    min={14}
                    max={28}
                    value={settings.parallelFontSize}
                    onChange={(e) => updateSettings({parallelFontSize: Number(e.target.value)})}
                    className="flex-1 accent-[#B87A24]"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Random Verse Spotlight */}
      {randomVerse && (
        <section className="surface-card p-5 bg-[#FDF6E7]/60 dark:bg-[#221D12] border-[#E3AD54]/60 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#8A5A11] dark:text-[#E3AD54]">
              Случайный стих · {formatVerseRef(randomVerse.book, randomVerse.chapter, randomVerse.verse)}
            </span>
            <button
              type="button"
              onClick={() => setRandomVerse(null)}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              aria-label="Скрыть случайный стих"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="font-serif text-lg leading-relaxed">{randomVerse.ruText}</p>
          <p dir={randomVerse.parallelDir} className="text-sm text-[#4C5652] dark:text-[#A9B5B0]">
            {randomVerse.parallelText}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setBookId(randomVerse.book);
                setChapter(randomVerse.chapter);
                setRandomVerse(null);
              }}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              Открыть главу
            </button>
            <button
              type="button"
              onClick={() => handleSpeakVerse(randomVerse)}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Озвучить</span>
            </button>
          </div>
        </section>
      )}

      {/* Search Results Drawer */}
      {searchResults.length > 0 && (
        <section className="surface-card p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">
              Результаты поиска «{searchQuery}» ({searchResults.length})
            </span>
            <button
              type="button"
              onClick={() => setSearchResults([])}
              className="text-[#596460] hover:text-[#1A201E] dark:hover:text-white cursor-pointer"
            >
              Очистить
            </button>
          </div>
          <div className="max-h-60 overflow-y-auto divide-y divide-[#EFECE5] dark:divide-[#243038]">
            {searchResults.map((hit, idx) => (
              <button
                key={`${hit.book}-${hit.chapter}-${hit.verse}-${idx}`}
                type="button"
                onClick={() => {
                  setBookId(hit.book);
                  setChapter(hit.chapter);
                  setSearchResults([]);
                }}
                className="w-full py-2.5 text-left hover:bg-[#F8F7F4] dark:hover:bg-[#131A1E] px-2 rounded-lg transition cursor-pointer"
              >
                <div className="text-xs font-semibold text-[#145F57] dark:text-[#34B3A0]">
                  {formatVerseRef(hit.book, hit.chapter, hit.verse)}
                </div>
                <div className="text-sm line-clamp-2 mt-0.5">{hit.text}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Chapter Title */}
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">
          {currentBook.nameRu}, глава {chapter}
        </h1>
        <span className="text-xs text-[#596460] dark:text-[#98A6A1]">
          Нажмите на любое русское слово для словаря и ударения
        </span>
      </div>

      {/* Parallel Verses List */}
      {loading ? (
        <div className="surface-card p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#145F57] dark:text-[#34B3A0] mx-auto" />
          <p className="text-sm text-[#596460] dark:text-[#98A6A1]">
            Загружаем {currentBook.nameRu} {chapter} ({settings.ruTranslation} / {settings.parallelTranslation})...
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {verses.map((v) => {
            const srsId = `verse:${v.book}:${v.chapter}:${v.verse}`;
            const saved = srsIds.has(srsId);
            const isSpeaking = speakingVerseNum === v.verse;

            return (
              <article
                key={v.verse}
                className="surface-card p-4 sm:p-5 space-y-3 hover:border-[#D2CEC4] dark:hover:border-[#34444F] transition"
              >
                <div
                  className={
                    settings.readerMode === 'columns'
                      ? 'grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6'
                      : 'space-y-2.5'
                  }
                >
                  {/* Russian Column */}
                  <div className="flex items-start gap-2.5">
                    <span className="text-xs font-mono font-bold text-[#145F57] dark:text-[#34B3A0] pt-1.5 tabular-nums w-6 shrink-0">
                      {v.verse}
                    </span>
                    <p
                      className={`${settings.ruFontFamily === 'serif' ? 'font-serif' : 'font-sans'} leading-[1.65] flex-1`}
                      style={{fontSize: `${settings.ruFontSize}px`}}
                    >
                      {v.ruTokens.map((tok, tIdx) => {
                        const wordText = settings.showStressMarks ? addRussianStress(tok.clean) : tok.clean;
                        return (
                          <React.Fragment key={`${tIdx}-${tok.clean}`}>
                            {tok.leadingPunct}
                            {tok.clean ? (
                              <button
                                type="button"
                                onClick={() => setInspected({token: tok, verse: v})}
                                className="inline rounded px-0.5 -mx-0.5 hover:bg-[#EAF5F2] dark:hover:bg-[#19332F] hover:text-[#145F57] dark:hover:text-[#57D3C2] transition cursor-pointer"
                              >
                                {wordText}
                              </button>
                            ) : null}
                            {tok.trailingPunct}{' '}
                          </React.Fragment>
                        );
                      })}
                    </p>
                  </div>

                  {/* Parallel Translation Column */}
                  <div
                    dir={v.parallelDir ?? settings.parallelDir}
                    className={`text-[#4C5652] dark:text-[#A9B5B0] ${
                      settings.readerMode === 'columns'
                        ? 'md:border-l md:border-[#EFECE5] dark:md:border-[#243038] md:pl-5'
                        : 'pl-8'
                    } ${PARALLEL_FONT_CLASSES[settings.parallelFontFamily] ?? 'font-serif'}`}
                    style={{fontSize: `${settings.parallelFontSize}px`, lineHeight: 1.65}}
                  >
                    {v.parallelText || '—'}
                  </div>
                </div>

                {/* Subtle Per-Verse Action Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F2EFE8] dark:border-[#1E282E] pl-8 text-xs">
                  <button
                    type="button"
                    onClick={() => handleSpeakVerse(v, false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] transition cursor-pointer ${
                      isSpeaking ? 'text-[#B87A24] font-semibold' : 'text-[#596460] dark:text-[#98A6A1]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Озвучить</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSpeakVerse(v, true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#596460] dark:text-[#98A6A1] hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] transition cursor-pointer"
                  >
                    <span>Медленно</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPronounceVerse(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#596460] dark:text-[#98A6A1] hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] transition cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Произношение</span>
                  </button>

                  <button
                    type="button"
                    disabled={saved}
                    onClick={() =>
                      addOrUpdateSrsCard({
                        id: srsId,
                        type: 'verse',
                        frontRu: v.ruText,
                        backTranslation: v.parallelText,
                        contextRef: formatVerseRef(v.book, v.chapter, v.verse),
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#596460] dark:text-[#98A6A1] hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] transition cursor-pointer disabled:text-[#145F57] dark:disabled:text-[#34B3A0]"
                  >
                    {saved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                    <span>{saved ? 'В SRS' : 'В повторение'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bottom Chapter Pager */}
      <div className="flex items-center justify-between pt-2">
        <button type="button" onClick={handlePrevChapter} className="btn-secondary text-xs">
          <ChevronLeft className="w-4 h-4" />
          <span>Предыдущая глава</span>
        </button>
        <button type="button" onClick={handleNextChapter} className="btn-primary text-xs">
          <span>Следующая глава</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Modals */}
      {inspected && (
        <WordInspectorSheet
          token={inspected.token}
          verseRef={formatVerseRef(inspected.verse.book, inspected.verse.chapter, inspected.verse.verse)}
          verseRuText={inspected.verse.ruText}
          parallelHint={inspected.verse.parallelText}
          onClose={() => setInspected(null)}
        />
      )}

      {pronounceVerse && (
        <PronunciationModal
          ruText={pronounceVerse.ruText}
          verseRef={formatVerseRef(pronounceVerse.book, pronounceVerse.chapter, pronounceVerse.verse)}
          onClose={() => setPronounceVerse(null)}
        />
      )}

      {showOfflineModal && (
        <OfflineManagerModal translations={translations} onClose={() => setShowOfflineModal(false)} />
      )}
    </div>
  );
};
