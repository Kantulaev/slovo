import React, {useEffect, useMemo, useRef, useState} from 'react';
import {BookOpen, ChevronRight, Loader2, Search, X} from 'lucide-react';
import {BIBLE_BOOKS, BibleBookMeta, BOOK_MAP, parseVerseRefToCoord} from '../../data/books';
import {UILanguage} from '../../types';
import {pickL} from '../../utils/i18n';
import {fetchChapterRaw} from '../../services/bollsApi';
import {playTapSound} from '../../utils/soundEffects';

export type NavigatorStep = 'book' | 'chapter' | 'verse';
type TestamentTab = 'all' | 'OT' | 'NT';

interface BookCategory {
  id: string;
  testament: 'OT' | 'NT';
  minId: number;
  maxId: number;
  labelEn: string;
  labelRu: string;
  labelZh: string;
}

const BOOK_CATEGORIES: BookCategory[] = [
  {id: 'pentateuch', testament: 'OT', minId: 1, maxId: 5, labelEn: 'Pentateuch (Law)', labelRu: 'Пятикнижие', labelZh: '摩西五经'},
  {id: 'history', testament: 'OT', minId: 6, maxId: 17, labelEn: 'History', labelRu: 'Исторические', labelZh: '历史书'},
  {id: 'poetry', testament: 'OT', minId: 18, maxId: 22, labelEn: 'Poetry & Wisdom', labelRu: 'Поэзия и мудрость', labelZh: '诗歌智慧书'},
  {id: 'major', testament: 'OT', minId: 23, maxId: 27, labelEn: 'Major Prophets', labelRu: 'Большие пророки', labelZh: '大先知书'},
  {id: 'minor', testament: 'OT', minId: 28, maxId: 39, labelEn: 'Minor Prophets', labelRu: 'Малые пророки', labelZh: '小先知书'},
  {id: 'gospels', testament: 'NT', minId: 40, maxId: 43, labelEn: 'Gospels', labelRu: 'Евангелия', labelZh: '福音书'},
  {id: 'acts', testament: 'NT', minId: 44, maxId: 44, labelEn: 'Acts', labelRu: 'Деяния', labelZh: '使徒行传'},
  {id: 'epistles', testament: 'NT', minId: 45, maxId: 65, labelEn: 'Epistles', labelRu: 'Послания', labelZh: '使徒书信'},
  {id: 'revelation', testament: 'NT', minId: 66, maxId: 66, labelEn: 'Revelation', labelRu: 'Откровение', labelZh: '启示录'},
];

interface BibleNavigatorModalProps {
  open: boolean;
  initialStep?: NavigatorStep;
  currentBookId: number;
  currentChapter: number;
  currentChapterVerseCount: number;
  ruTranslation: string;
  uiLang: UILanguage;
  onSelectLocation: (bookId: number, chapter: number, verse?: number) => void;
  onClose: () => void;
}

export const BibleNavigatorModal: React.FC<BibleNavigatorModalProps> = ({
  open,
  initialStep = 'book',
  currentBookId,
  currentChapter,
  currentChapterVerseCount,
  ruTranslation,
  uiLang,
  onSelectLocation,
  onClose,
}) => {
  const [step, setStep] = useState<NavigatorStep>(initialStep);
  const [draftBookId, setDraftBookId] = useState<number>(currentBookId);
  const [draftChapter, setDraftChapter] = useState<number>(currentChapter);
  const [testament, setTestament] = useState<TestamentTab>('all');
  const [bookQuery, setBookQuery] = useState('');
  const [fetchedVerseNums, setFetchedVerseNums] = useState<number[]>([]);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const wasOpenRef = useRef(false);

  // Sync draft state strictly when modal transitions from closed -> open
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setStep(initialStep);
      setDraftBookId(currentBookId);
      setDraftChapter(currentChapter);
      setBookQuery('');
    }
    wasOpenRef.current = open;
  }, [open, initialStep, currentBookId, currentChapter]);

  // Fetch exact verse numbers for the drafted book + chapter when on the Verse tab
  useEffect(() => {
    if (!open || step !== 'verse') return;
    let alive = true;
    setLoadingVerses(true);
    fetchChapterRaw(ruTranslation, draftBookId, draftChapter)
      .then((rows) => {
        if (!alive) return;
        const nums = rows.map((r) => r.verse).filter((n) => Number.isFinite(n) && n > 0);
        if (nums.length > 0) {
          setFetchedVerseNums(Array.from(new Set(nums)).sort((a, b) => a - b));
        } else if (draftBookId === currentBookId && draftChapter === currentChapter && currentChapterVerseCount > 0) {
          setFetchedVerseNums(Array.from({length: currentChapterVerseCount}, (_, i) => i + 1));
        } else {
          setFetchedVerseNums([]);
        }
        setLoadingVerses(false);
      })
      .catch(() => {
        if (alive) {
          if (draftBookId === currentBookId && draftChapter === currentChapter && currentChapterVerseCount > 0) {
            setFetchedVerseNums(Array.from({length: currentChapterVerseCount}, (_, i) => i + 1));
          } else {
            setFetchedVerseNums([]);
          }
          setLoadingVerses(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [open, step, draftBookId, draftChapter, currentBookId, currentChapter, currentChapterVerseCount, ruTranslation]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const draftBook = BOOK_MAP.get(draftBookId) ?? BIBLE_BOOKS[0];

  const bookDisplayName = (b: BibleBookMeta) =>
    uiLang === 'zh' ? b.nameZh : uiLang === 'ru' ? b.nameRu : b.nameEn;

  // Allow direct quick-jump reference parsing inside book search box (e.g. "Ин 3:16", "Пс 22")
  const directRefMatch = useMemo(() => {
    const q = bookQuery.trim();
    if (!q) return null;
    const full = parseVerseRefToCoord(q);
    if (full) {
      const bm = BOOK_MAP.get(full.book);
      if (bm && full.chapter <= bm.chapters) return full;
    }
    const chOnly = /^(.*?)\s+(\d{1,3})$/.exec(q);
    if (chOnly) {
      const probe = parseVerseRefToCoord(`${chOnly[1]} ${chOnly[2]}:1`);
      if (probe) {
        const bm = BOOK_MAP.get(probe.book);
        if (bm && probe.chapter <= bm.chapters) {
          return {book: probe.book, chapter: probe.chapter, verse: undefined as number | undefined};
        }
      }
    }
    return null;
  }, [bookQuery]);

  const filteredCategories = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    return BOOK_CATEGORIES.filter((cat) => testament === 'all' || cat.testament === testament)
      .map((cat) => {
        const books = BIBLE_BOOKS.filter((b) => {
          if (b.id < cat.minId || b.id > cat.maxId) return false;
          if (!q) return true;
          return (
            b.nameRu.toLowerCase().includes(q) ||
            b.shortRu.toLowerCase().includes(q) ||
            b.nameEn.toLowerCase().includes(q) ||
            b.nameZh.includes(bookQuery.trim())
          );
        });
        return {cat, books};
      })
      .filter((group) => group.books.length > 0);
  }, [testament, bookQuery]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={pickL(uiLang, 'Choose Book, Chapter, and Verse', 'Выбор книги, главы и стиха', '选择书卷、章与节')}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFE7D4] dark:border-[#26322B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
            <span className="font-serif font-bold text-base sm:text-lg truncate">
              {bookDisplayName(draftBook)} · {draftChapter}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#6B766C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
            aria-label="Close navigator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Tabs: Book / Chapter / Verse */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-[#EFE7D4] dark:border-[#26322B] flex items-center gap-1.5 bg-[#FCF9F2]/70 dark:bg-[#141A17]">
          {(
            [
              {id: 'book' as const, label: pickL(uiLang, '1. Book', '1. Книга', '1. 书卷')},
              {id: 'chapter' as const, label: pickL(uiLang, '2. Chapter', '2. Глава', '2. 章')},
              {id: 'verse' as const, label: pickL(uiLang, '3. Verse', '3. Стих', '3. 节')},
            ]
          ).map((t) => {
            const active = step === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setStep(t.id);
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white shadow-xs'
                    : 'text-[#556157] dark:text-[#A4B2A8] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {step === 'book' && (
            <>
              {/* Search + Testament Segmented Filter */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7D877E]" />
                  <input
                    type="text"
                    value={bookQuery}
                    onChange={(e) => setBookQuery(e.target.value)}
                    placeholder={pickL(
                      uiLang,
                      'Find book or type "John 3:16"...',
                      'Найти книгу или "Ин 3:16"...',
                      '搜索书卷或输入 "约翰福音 3:16"...'
                    )}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#121614] text-xs sm:text-sm focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F3ECD9]/80 dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#27332C] shrink-0">
                  {(
                    [
                      {id: 'all' as const, label: pickL(uiLang, 'All (66)', 'Все (66)', '全部 (66)')},
                      {id: 'OT' as const, label: pickL(uiLang, 'Old Test.', 'Ветхий (39)', '旧约 (39)')},
                      {id: 'NT' as const, label: pickL(uiLang, 'New Test.', 'Новый (27)', '新约 (27)')},
                    ]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setTestament(tab.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        testament === tab.id
                          ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white'
                          : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Instant Direct Ref Jump Banner */}
              {directRefMatch && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onSelectLocation(directRefMatch.book, directRefMatch.chapter, directRefMatch.verse);
                    onClose();
                  }}
                  className="w-full p-3 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] border border-[#2D6A4F]/40 flex items-center justify-between text-xs font-semibold text-[#1D4835] dark:text-[#86E0B4] hover:border-[#2D6A4F] transition cursor-pointer"
                >
                  <span>
                    {pickL(uiLang, 'Open directly:', 'Открыть сразу:', '直接跳转：')}{' '}
                    {bookDisplayName(BOOK_MAP.get(directRefMatch.book)!)} {directRefMatch.chapter}
                    {directRefMatch.verse ? `:${directRefMatch.verse}` : ''}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {/* Categorized OT / NT Sections */}
              {filteredCategories.length === 0 ? (
                <p className="text-xs text-[#6B766C] dark:text-[#98A69C] text-center py-6">
                  {pickL(uiLang, 'No matching Bible book found.', 'Книга не найдена.', '未找到匹配的书卷。')}
                </p>
              ) : (
                <div className="space-y-4">
                  {filteredCategories.map(({cat, books}) => (
                    <div key={cat.id} className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
                        <span>{pickL(uiLang, cat.labelEn, cat.labelRu, cat.labelZh)}</span>
                        <span
                          className={
                            cat.testament === 'OT'
                              ? 'text-[#9A5E14] dark:text-[#E7AD56]'
                              : 'text-[#2D6A4F] dark:text-[#66BA93]'
                          }
                        >
                          {cat.testament === 'OT'
                            ? pickL(uiLang, 'OT', 'ВЗ', '旧约')
                            : pickL(uiLang, 'NT', 'НЗ', '新约')}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {books.map((b) => {
                          const isSelected = b.id === draftBookId;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setDraftBookId(b.id);
                                setDraftChapter(1);
                                setStep('chapter');
                              }}
                              className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                                isSelected
                                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white border-transparent shadow-xs'
                                  : b.testament === 'OT'
                                    ? 'bg-[#FCF9F2] dark:bg-[#1C1A14] border-[#E7DEC9] dark:border-[#342E22] hover:border-[#D98A2B] text-[#222B24] dark:text-[#F4EFE6]'
                                    : 'bg-[#FCF9F2] dark:bg-[#131C18] border-[#E7DEC9] dark:border-[#26362E] hover:border-[#2D6A4F] text-[#222B24] dark:text-[#F4EFE6]'
                              }`}
                            >
                              <span className="text-xs sm:text-sm font-semibold truncate">
                                {bookDisplayName(b)}
                              </span>
                              <span
                                className={`text-[10px] font-mono tabular-nums shrink-0 ${
                                  isSelected ? 'text-white/80' : 'text-[#7D877E]'
                                }`}
                              >
                                {b.chapters}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'chapter' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#6B766C] dark:text-[#98A69C]">
                  {bookDisplayName(draftBook)} ·{' '}
                  {pickL(
                    uiLang,
                    `${draftBook.chapters} chapters`,
                    `${draftBook.chapters} гл.`,
                    `共 ${draftBook.chapters} 章`
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onSelectLocation(draftBookId, draftChapter);
                    onClose();
                  }}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  {pickL(
                    uiLang,
                    `Open Ch. ${draftChapter}`,
                    `Открыть гл. ${draftChapter}`,
                    `打开第 ${draftChapter} 章`
                  )}
                </button>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
                {Array.from({length: draftBook.chapters}, (_, i) => i + 1).map((ch) => {
                  const isActive = draftBookId === currentBookId ? ch === currentChapter : ch === draftChapter;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setDraftChapter(ch);
                        onSelectLocation(draftBookId, ch);
                        setStep('verse');
                      }}
                      className={`h-11 rounded-xl border font-mono text-sm font-bold tabular-nums transition cursor-pointer ${
                        isActive
                          ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white border-transparent shadow-xs'
                          : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F] text-[#222B24] dark:text-[#F4EFE6]'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'verse' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#6B766C] dark:text-[#98A69C]">
                  {bookDisplayName(draftBook)} {draftChapter} ·{' '}
                  {pickL(uiLang, 'Tap a verse to jump directly', 'Нажмите на стих для перехода', '点击节数直接定位')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onSelectLocation(draftBookId, draftChapter, 1);
                    onClose();
                  }}
                  className="btn-primary text-xs py-1.5 px-3.5"
                >
                  {pickL(
                    uiLang,
                    `Read ${bookDisplayName(draftBook)} ${draftChapter}`,
                    `Читать ${bookDisplayName(draftBook)} ${draftChapter}`,
                    `阅读 ${bookDisplayName(draftBook)} 第${draftChapter}章`
                  )}
                </button>
              </div>

              {loadingVerses ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#6B766C]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
                  <span>{pickL(uiLang, 'Loading verses...', 'Загрузка стихов...', '加载节数中...')}</span>
                </div>
              ) : fetchedVerseNums.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                    {pickL(
                      uiLang,
                      'Open chapter to view all verses.',
                      'Откройте главу для просмотра стихов.',
                      '请打开本章查看所有经文。'
                    )}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
                  {fetchedVerseNums.map((vNum) => (
                    <button
                      key={vNum}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onSelectLocation(draftBookId, draftChapter, vNum);
                        onClose();
                      }}
                      className="h-11 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] hover:bg-[#2D6A4F] hover:text-white hover:border-transparent font-mono text-sm font-bold tabular-nums transition cursor-pointer text-[#222B24] dark:text-[#F4EFE6]"
                    >
                      {vNum}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
