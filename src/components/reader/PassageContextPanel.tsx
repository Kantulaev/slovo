import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Compass,
  FileText,
  MapPin,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {BOOK_MAP} from '../../data/books';
import {
  BIBLE_TIMELINE_ERAS,
  BibleTimelineEraId,
  getBooksInEra,
} from '../../data/bibleBookContext';
import {UILanguage} from '../../types';
import {ChapterContextAnalysis} from '../../utils/chapterContextEngine';
import {pickL} from '../../utils/i18n';
import {playTapSound} from '../../utils/soundEffects';

type ContextTab = 'summary' | 'overview' | 'people' | 'places' | 'timeline';

function pickExcerpt(lang: UILanguage, ruText: string, parallelText: string): string {
  if (lang === 'ru' || !parallelText) return ruText;
  if (lang === 'zh' && /[\u4e00-\u9fff]/.test(parallelText)) return parallelText;
  if (lang === 'en' && /[A-Za-z]{4,}/.test(parallelText)) return parallelText;
  return ruText;
}

interface Props {
  lang: UILanguage;
  analysis: ChapterContextAnalysis;
  bookName: string;
  onJumpToVerse: (verseNum: number) => void;
  onJumpToChapter: (bookId: number, chapter: number) => void;
  onOpenPlaceOnMap: (placeId: string, eraMapId: 'patriarchs' | 'exodus' | 'ot' | 'jesus' | 'paul') => void;
  onSpeakWord: (word: string) => void;
  onClose: () => void;
}

export const PassageContextPanel: React.FC<Props> = ({
  lang,
  analysis,
  bookName,
  onJumpToVerse,
  onJumpToChapter,
  onOpenPlaceOnMap,
  onSpeakWord,
  onClose,
}) => {
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);
  const [tab, setTab] = useState<ContextTab>('summary');
  const [inspectedEraId, setInspectedEraId] = useState<BibleTimelineEraId>(analysis.era.id);

  // Keep inspected timeline era synced when switching books
  const activeEraForTimeline = useMemo(() => {
    const found = BIBLE_TIMELINE_ERAS.find((e) => e.id === inspectedEraId);
    return found ?? analysis.era;
  }, [inspectedEraId, analysis.era]);

  const eraBooks = useMemo(
    () => getBooksInEra(activeEraForTimeline.id),
    [activeEraForTimeline.id]
  );

  const tabs: Array<{id: ContextTab; label: string; count?: number; icon: React.ReactNode}> = [
    {
      id: 'summary',
      label: L('Summary', 'Краткое содержание', '本章导读'),
      icon: <FileText className="w-3.5 h-3.5" />,
    },
    {
      id: 'overview',
      label: L('Book', 'О книге', '书卷概况'),
      icon: <BookOpen className="w-3.5 h-3.5" />,
    },
    {
      id: 'people',
      label: L('People', 'Люди', '人物'),
      count: analysis.people.length,
      icon: <Users className="w-3.5 h-3.5" />,
    },
    {
      id: 'places',
      label: L('Places', 'Места', '地点'),
      count: analysis.places.length,
      icon: <MapPin className="w-3.5 h-3.5" />,
    },
    {
      id: 'timeline',
      label: L('Timeline', 'Таймлайн', '时间轴'),
      icon: <Clock className="w-3.5 h-3.5" />,
    },
  ];

  const book = analysis.book;
  const genre = analysis.genre;
  const era = analysis.era;
  const brief = analysis.brief;

  const themes = lang === 'ru' ? book.themesRu : lang === 'zh' ? book.themesZh : book.themesEn;
  const activeMilestones =
    lang === 'ru'
      ? activeEraForTimeline.milestonesRu
      : lang === 'zh'
        ? activeEraForTimeline.milestonesZh
        : activeEraForTimeline.milestonesEn;

  return (
    <section
      aria-label={L('Book and chapter context', 'Контекст книги и главы', '书卷与章节背景')}
      className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] space-y-3"
    >
      {/* Top Bar: Segmented Tabs + Close */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={L('Context sections', 'Разделы контекста', '背景导航')}
          className="flex items-center gap-1 p-0.5 rounded-xl bg-[#F3ECD9] dark:bg-[#1E2722] border border-[#E7DEC9] dark:border-[#2B3830] overflow-x-auto max-w-full"
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  playTapSound();
                  setTab(item.id);
                  if (item.id === 'timeline') setInspectedEraId(analysis.era.id);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#FFFDF8] dark:bg-[#141B17] text-[#1D4835] dark:text-[#7AD4A6] shadow-xs'
                    : 'text-[#5C665E] dark:text-[#98A69C] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            onClose();
          }}
          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#6B766C] dark:text-[#98A69C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition shrink-0 cursor-pointer"
          title={L('Hide Context', 'Скрыть контекст', '收起背景')}
          aria-label={L('Hide Context', 'Скрыть контекст', '收起背景')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* TAB 1 (FIRST & DEFAULT): ALGORITHMIC CHAPTER & BOOK SUMMARY */}
      {tab === 'summary' && (
        <div className="space-y-3.5">
          {/* Header + Unboxed Meta */}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-base sm:text-lg font-bold text-[#1E2720] dark:text-[#F4EFE6] text-balance">
              {bookName} · {L(`Chapter ${analysis.chapter}`, `Глава ${analysis.chapter}`, `第 ${analysis.chapter} 章`)}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
              <span>{pickL(lang, analysis.passageMode.labelEn, analysis.passageMode.labelRu, analysis.passageMode.labelZh)}</span>
              <span aria-hidden="true">·</span>
              <span>{pickL(lang, era.titleEn, era.titleRu, era.titleZh)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {L(
                  `${analysis.verseCount} vv · ~${analysis.readingMinutes} min`,
                  `${analysis.verseCount} ст. · ~${analysis.readingMinutes} мин`,
                  `${analysis.verseCount} 节 · 约 ${analysis.readingMinutes} 分钟`
                )}
              </span>
            </div>
          </div>

          {/* Core 2-Column Synthesis: What Is Happening | Why Written */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 pt-2.5 border-t border-[#EFE7D4] dark:border-[#243029]">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
                {L('What happens in this chapter', 'Что происходит в этой главе', '本章发生了什么')}
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-[#222B24] dark:text-[#E5ECE7]">
                {pickL(lang, brief.happeningEn, brief.happeningRu, brief.happeningZh)}
              </p>
            </div>

            <div className="space-y-1 lg:pl-4 lg:border-l border-[#EFE7D4] dark:border-[#243029]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
                {analysis.chapter === 1
                  ? L('Why this book begins here', 'Зачем написана книга', '全卷开篇与写作目的')
                  : L('Role of this chapter in the book', 'Роль этой главы в книге', '本章在全卷中的作用')}
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-[#354037] dark:text-[#CFD8D1]">
                {pickL(lang, brief.whyWrittenEn, brief.whyWrittenRu, brief.whyWrittenZh)}
              </p>
            </div>
          </div>

          {/* Scene-by-Scene Algorithmic Chapter Breakdown */}
          {brief.beats.length > 0 && (
            <div className="space-y-2 pt-2.5 border-t border-[#EFE7D4] dark:border-[#243029]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1E2720] dark:text-[#F4EFE6]">
                  {L('Chapter flow — step by step', 'Ход главы по частям', '本章脉络分段导读')}
                </span>
                <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                  {L('Tap any step to jump to verse', 'Нажмите, чтобы перейти к стихам', '点击任意段落跳转经文')}
                </span>
              </div>

              <div
                className={`grid grid-cols-1 gap-2 ${
                  brief.beats.length === 2
                    ? 'sm:grid-cols-2'
                    : brief.beats.length === 3
                      ? 'md:grid-cols-3'
                      : brief.beats.length >= 4
                        ? 'sm:grid-cols-2 lg:grid-cols-4'
                        : ''
                }`}
              >
                {brief.beats.map((beat) => {
                  const rangeLabel =
                    beat.endVerse > beat.startVerse
                      ? `${beat.startVerse}–${beat.endVerse}`
                      : `${beat.startVerse}`;
                  const excerpt = pickExcerpt(lang, beat.excerptRu, beat.excerptParallel);
                  return (
                    <button
                      key={beat.index}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onJumpToVerse(beat.startVerse);
                      }}
                      className="p-3 rounded-xl border border-[#EAE0C8] dark:border-[#26322B] bg-[#FCF9F2]/85 dark:bg-[#141B17]/85 hover:border-[#2D6A4F] dark:hover:border-[#52A87E] text-left transition cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#1D4835] dark:text-[#7AD4A6]">
                            {beat.index + 1}. {pickL(lang, beat.stageEn, beat.stageRu, beat.stageZh)}
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-[#6B766C] dark:text-[#98A69C] tabular-nums shrink-0">
                            {L('vv.', 'ст.', '节')} {rangeLabel}
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug text-[#4E5A50] dark:text-[#A4B3A9]">
                          {pickL(lang, beat.cueEn, beat.cueRu, beat.cueZh)}
                        </p>
                      </div>
                      <p className="font-serif text-xs leading-relaxed text-[#222B24] dark:text-[#E5ECE7] line-clamp-3 pt-1.5 border-t border-[#EFE7D4] dark:border-[#232E28]">
                        «{excerpt}»
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bottom Split: Chapter-Specific Highlights + Active Motifs | Key Anchor Verse */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2.5 border-t border-[#EFE7D4] dark:border-[#243029]">
            {/* Left (7 cols): Specific findings from THIS chapter & detected motifs */}
            <div className="lg:col-span-7 space-y-2.5">
              {brief.chapterInsights.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
                    {L('Highlights from this chapter', 'Ключевые детали именно этой главы', '本章独有看点')}
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#2C362E] dark:text-[#DCE4DE]">
                    {brief.chapterInsights.map((ins) => (
                      <li
                        key={ins.id}
                        className="p-2.5 rounded-xl border border-[#EAE0C8] dark:border-[#26322B] bg-[#FCF9F2]/75 dark:bg-[#141B17]/75 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#1D4835] dark:text-[#7AD4A6]">
                            {pickL(lang, ins.labelEn, ins.labelRu, ins.labelZh)}
                          </span>
                          {typeof ins.verse === 'number' && (
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                onJumpToVerse(ins.verse!);
                              }}
                              className="font-mono text-[10px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer tabular-nums shrink-0"
                            >
                              {L('v.', 'ст.', '第')} {ins.verse} →
                            </button>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-[#2C362E] dark:text-[#DCE4DE]">
                          {pickL(lang, ins.textEn, ins.textRu, ins.textZh)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {brief.motifs.length > 0 && (
                <div className={`space-y-1.5 ${brief.chapterInsights.length > 0 ? 'pt-2 border-t border-[#EFE7D4] dark:border-[#232E28]' : ''}`}>
                  <div className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C]">
                    {L('Themes active in this chapter', 'Смысловые мотивы в тексте главы', '本章文本中的主题')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {brief.motifs.slice(0, 4).map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl border border-[#EAE0C8] dark:border-[#26322B] bg-[#FCF9F2]/70 dark:bg-[#141B17]/70 space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1E2720] dark:text-[#F4EFE6]">
                            {pickL(lang, m.titleEn, m.titleRu, m.titleZh)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              onJumpToVerse(m.verses[0]);
                            }}
                            className="font-mono text-[10px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer tabular-nums shrink-0"
                          >
                            {L('v.', 'ст.', '第')} {m.verses.slice(0, 3).join(', ')}
                            {m.verses.length > 3 ? '…' : ''}
                          </button>
                        </div>
                        <p className="text-[11px] leading-snug text-[#4E5A50] dark:text-[#A4B3A9]">
                          {pickL(lang, m.insightEn, m.insightRu, m.insightZh)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right (5 cols): Key Anchor Verse */}
            {brief.anchorVerse && (
              <div className="lg:col-span-5 lg:pl-4 lg:border-l border-[#EFE7D4] dark:border-[#243029] flex flex-col justify-between gap-2">
                <div className="p-3.5 rounded-xl bg-[#F4EFE1] dark:bg-[#16221C] border border-[#E5DAC0] dark:border-[#27382F] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4835] dark:text-[#7AD4A6]">
                      {L('Key Verse of Chapter', 'Ключевой стих главы', '本章核心金句')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onJumpToVerse(brief.anchorVerse!.verse);
                      }}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#E9F5EE] dark:bg-[#1D3B2C] text-[#1D4835] dark:text-[#7AD4A6] hover:brightness-95 transition cursor-pointer tabular-nums"
                    >
                      {analysis.chapter}:{brief.anchorVerse.verse} →
                    </button>
                  </div>
                  <blockquote className="font-serif text-[13px] leading-relaxed text-[#1E2720] dark:text-[#F4EFE6]">
                    «{pickExcerpt(lang, brief.anchorVerse.textRu, brief.anchorVerse.textParallel)}»
                  </blockquote>
                  <p className="text-[11px] leading-snug text-[#4E5A50] dark:text-[#A4B3A9]">
                    {pickL(lang, brief.anchorVerse.reasonEn, brief.anchorVerse.reasonRu, brief.anchorVerse.reasonZh)}
                  </p>
                </div>

                {/* Quick Cross-Navigation into Book / People / Timeline */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setTab('overview');
                    }}
                    className="text-[#2D6A4F] dark:text-[#66BA93] font-semibold hover:underline cursor-pointer"
                  >
                    {L('Full book card →', 'Карточка книги →', '查看完整书卷介绍 →')}
                  </button>
                  {analysis.people.length > 0 && (
                    <>
                      <span className="text-[#C8BFA8] dark:text-[#33433A]" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setTab('people');
                        }}
                        className="text-[#2D6A4F] dark:text-[#66BA93] font-semibold hover:underline cursor-pointer"
                      >
                        {L(`People (${analysis.people.length})`, `Люди (${analysis.people.length})`, `人物 (${analysis.people.length})`)}
                      </button>
                    </>
                  )}
                  {analysis.places.length > 0 && (
                    <>
                      <span className="text-[#C8BFA8] dark:text-[#33433A]" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setTab('places');
                        }}
                        className="text-[#2D6A4F] dark:text-[#66BA93] font-semibold hover:underline cursor-pointer"
                      >
                        {L(`Places (${analysis.places.length})`, `Места (${analysis.places.length})`, `地点 (${analysis.places.length})`)}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BOOK & CHAPTER OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-3">
          {/* Editorial Book Header + Clean Unboxed Metadata */}
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-base sm:text-lg font-bold text-[#1E2720] dark:text-[#F4EFE6] text-balance">
                {bookName} · {L(`Chapter ${analysis.chapter}`, `Глава ${analysis.chapter}`, `第 ${analysis.chapter} 章`)}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                <span>{pickL(lang, genre.nameEn, genre.nameRu, genre.nameZh)}</span>
                <span aria-hidden="true">·</span>
                <span>{pickL(lang, book.dateEn, book.dateRu, book.dateZh)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {L(
                    `~${analysis.readingMinutes} min read`,
                    `~${analysis.readingMinutes} мин чтения`,
                    `约 ${analysis.readingMinutes} 分钟`
                  )}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-[13px] leading-relaxed text-[#2C362E] dark:text-[#DCE4DE]">
              {pickL(lang, analysis.summaryEn, analysis.summaryRu, analysis.summaryZh)}
            </p>
          </div>

          {/* 2-Column Editorial Split: Book Profile | Chapter Arc & Motifs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2.5 border-t border-[#EFE7D4] dark:border-[#243029]">
            {/* Left: Canonical Book Context */}
            <dl className="space-y-2 text-xs">
              <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[112px_1fr] gap-2">
                <dt className="text-[#6B766C] dark:text-[#98A69C] font-medium">
                  {L('Author', 'Автор', '作者')}
                </dt>
                <dd className="text-[#222B24] dark:text-[#EFECE6] font-medium">
                  {pickL(lang, book.authorEn, book.authorRu, book.authorZh)}
                </dd>
              </div>
              <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[112px_1fr] gap-2">
                <dt className="text-[#6B766C] dark:text-[#98A69C] font-medium">
                  {L('Audience', 'Аудитория', '受众')}
                </dt>
                <dd className="text-[#222B24] dark:text-[#EFECE6]">
                  {pickL(lang, book.audienceEn, book.audienceRu, book.audienceZh)}
                </dd>
              </div>
              <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[112px_1fr] gap-2">
                <dt className="text-[#6B766C] dark:text-[#98A69C] font-medium">
                  {L('Era', 'Эпоха', '历史时期')}
                </dt>
                <dd className="text-[#222B24] dark:text-[#EFECE6]">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setInspectedEraId(era.id);
                      setTab('timeline');
                    }}
                    className="text-left text-[#2D6A4F] dark:text-[#66BA93] hover:underline font-semibold cursor-pointer"
                  >
                    {pickL(lang, era.titleEn, era.titleRu, era.titleZh)}
                  </button>{' '}
                  <span className="text-[#6B766C] dark:text-[#98A69C]">
                    ({pickL(lang, era.spanEn, era.spanRu, era.spanZh)})
                  </span>
                </dd>
              </div>
              <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[112px_1fr] gap-2">
                <dt className="text-[#6B766C] dark:text-[#98A69C] font-medium">
                  {L('Purpose', 'Зачем книга', '写作目的')}
                </dt>
                <dd className="text-[#222B24] dark:text-[#EFECE6] leading-relaxed">
                  {pickL(lang, book.purposeEn, book.purposeRu, book.purposeZh)}
                </dd>
              </div>
              <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[112px_1fr] gap-2">
                <dt className="text-[#6B766C] dark:text-[#98A69C] font-medium">
                  {L('Key Themes', 'Темы', '核心主题')}
                </dt>
                <dd className="text-[#222B24] dark:text-[#EFECE6] font-medium">
                  {themes.join(' · ')}
                </dd>
              </div>
            </dl>

            {/* Right: Chapter Arc, Genre Reading Tip & Live Chapter Keywords */}
            <div className="space-y-3 text-xs lg:pl-4 lg:border-l border-[#EFE7D4] dark:border-[#243029]">
              {/* Book Progress & Current Narrative Movement */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                  <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                    {L(
                      `Part ${analysis.currentSectionIndex + 1} of ${book.sections.length}`,
                      `Часть ${analysis.currentSectionIndex + 1} из ${book.sections.length}`,
                      `第 ${analysis.currentSectionIndex + 1} / ${book.sections.length} 部分`
                    )}{' '}
                    ({L('Ch.', 'Гл.', '章')} {analysis.currentSection.startCh}
                    {analysis.currentSection.endCh > analysis.currentSection.startCh
                      ? `–${analysis.currentSection.endCh}`
                      : ''})
                  </span>
                  <span className="font-mono tabular-nums">
                    {analysis.chapter}/{analysis.totalChapters} ({analysis.progressPct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EFE7D4] dark:bg-[#232E28] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2D6A4F] dark:bg-[#52A87E] transition-all duration-300"
                    style={{width: `${Math.max(4, analysis.progressPct)}%`}}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                  {analysis.prevSection ? (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onJumpToChapter(analysis.bookId, analysis.prevSection!.startCh);
                      }}
                      className="hover:text-[#2D6A4F] dark:hover:text-[#7AD4A6] transition cursor-pointer truncate max-w-[48%]"
                    >
                      ← {pickL(lang, analysis.prevSection.titleEn, analysis.prevSection.titleRu, analysis.prevSection.titleZh)}
                    </button>
                  ) : (
                    <span>{L('Opening of the book', 'Начало книги', '书卷开篇')}</span>
                  )}
                  {analysis.nextSection ? (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onJumpToChapter(analysis.bookId, analysis.nextSection!.startCh);
                      }}
                      className="hover:text-[#2D6A4F] dark:hover:text-[#7AD4A6] transition cursor-pointer truncate max-w-[48%]"
                    >
                      {pickL(lang, analysis.nextSection.titleEn, analysis.nextSection.titleRu, analysis.nextSection.titleZh)} →
                    </button>
                  ) : (
                    <span>{L('Closing section', 'Финал книги', '书卷尾声')}</span>
                  )}
                </div>
              </div>

              {/* How to read this genre */}
              <div className="space-y-0.5">
                <div className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C]">
                  {L('How to read this genre', 'Как читать этот жанр', '体裁阅读提示')}
                </div>
                <p className="text-xs leading-relaxed text-[#354037] dark:text-[#CFD8D1]">
                  {pickL(lang, genre.readTipEn, genre.readTipRu, genre.readTipZh)}
                </p>
              </div>

              {/* Recurring Russian Words in This Chapter */}
              {analysis.keywords.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-[#6B766C] dark:text-[#98A69C]">
                    {L('Key repeated words in this chapter', 'Повторяющиеся слова главы', '本章高频关键词')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.keywords.map((kw) => (
                      <button
                        key={kw.word}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          onSpeakWord(kw.word);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-[#E7DEC9] dark:border-[#2A3730] bg-[#FCF9F2] dark:bg-[#141A17] text-[11px] text-[#222B24] dark:text-[#EFECE6] hover:border-[#2D6A4F] transition cursor-pointer"
                        title={L('Tap to pronounce', 'Нажмите, чтобы прослушать', '点击朗读')}
                      >
                        <Volume2 className="w-3 h-3 text-[#2D6A4F] dark:text-[#66BA93]" />
                        <span className="font-serif font-semibold">{kw.stressed}</span>
                        <span className="font-mono text-[10px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                          {kw.count}×
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PEOPLE & GROUPS IN THIS CHAPTER */}
      {tab === 'people' && (
        <div className="space-y-2.5">
          {analysis.people.length === 0 ? (
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] py-2">
              {L(
                'No named historical individuals appear directly in this chapter—this passage speaks in universal or poetic terms.',
                'В этой главе нет конкретных имён — отрывок обращён к читателю в обобщённой или поэтической форме.',
                '本章未直接提及具体人名，内容偏向普世劝勉或诗歌抒情。'
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {analysis.people.map((person) => (
                <article
                  key={person.id}
                  className="p-3 rounded-xl border border-[#EAE0C8] dark:border-[#26322B] bg-[#FCF9F2]/80 dark:bg-[#141B17]/80 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-sm font-bold text-[#1E2720] dark:text-[#F4EFE6]">
                        {lang === 'ru'
                          ? person.nameStressed
                          : lang === 'zh'
                            ? person.nameZh
                            : person.nameEn}
                      </h3>
                      <span className="font-mono text-[10px] text-[#6B766C] dark:text-[#98A69C] tabular-nums shrink-0">
                        {person.mentions}×
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-[#2D6A4F] dark:text-[#66BA93]">
                      {pickL(lang, person.roleEn, person.roleRu, person.roleZh)}
                    </div>
                    <p className="text-xs leading-relaxed text-[#434E45] dark:text-[#BCC8C0]">
                      {pickL(lang, person.bioEn, person.bioRu, person.bioZh)}
                    </p>
                  </div>

                  {/* Clickable Verse Occurrences */}
                  <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-[#EFE7D4] dark:border-[#232E28]">
                    <span className="text-[10px] text-[#6B766C] dark:text-[#98A69C] mr-0.5">
                      {L('Verses:', 'Стихи:', '经节：')}
                    </span>
                    {person.verses.slice(0, 7).map((vNum) => (
                      <button
                        key={vNum}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          onJumpToVerse(vNum);
                        }}
                        className="px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold text-[#1D4835] dark:text-[#7AD4A6] bg-[#E9F5EE] dark:bg-[#173024] hover:brightness-95 transition cursor-pointer tabular-nums"
                      >
                        {vNum}
                      </button>
                    ))}
                    {person.verses.length > 7 && (
                      <span className="text-[10px] font-mono text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                        +{person.verses.length - 7}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PLACES IN THIS CHAPTER (Synced with Bible Atlas) */}
      {tab === 'places' && (
        <div className="space-y-2.5">
          {analysis.places.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
              <span>
                {L(
                  'No specific geographic places are named in this chapter.',
                  'В этой главе не упоминаются конкретные географические места.',
                  '本章未提及具体的圣经地名。'
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onOpenPlaceOnMap('', analysis.era.mapEra);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#171E1A] text-[#2D6A4F] dark:text-[#66BA93] font-semibold hover:border-[#2D6A4F] transition cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{L('Open Era on Bible Map', 'Открыть эпоху на карте', '在圣经地图查看该时代')}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {analysis.places.map((place) => (
                <article
                  key={place.id}
                  className="p-3 rounded-xl border border-[#EAE0C8] dark:border-[#26322B] bg-[#FCF9F2]/80 dark:bg-[#141B17]/80 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-sm font-bold text-[#1E2720] dark:text-[#F4EFE6]">
                        {lang === 'ru'
                          ? place.nameStressed
                          : lang === 'zh'
                            ? `${place.nameZh} · ${place.nameStressed}`
                            : `${place.nameEn} · ${place.nameStressed}`}
                      </h3>
                      <span className="font-mono text-[10px] text-[#6B766C] dark:text-[#98A69C] tabular-nums shrink-0">
                        {place.mentions}×
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                      {place.region}
                    </div>
                    <p className="text-xs leading-relaxed text-[#434E45] dark:text-[#BCC8C0]">
                      {pickL(lang, place.descEn, place.descRu, place.descZh)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#EFE7D4] dark:border-[#232E28]">
                    <div className="flex flex-wrap items-center gap-1">
                      {place.verses.slice(0, 5).map((vNum) => (
                        <button
                          key={vNum}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            onJumpToVerse(vNum);
                          }}
                          className="px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold text-[#1D4835] dark:text-[#7AD4A6] bg-[#E9F5EE] dark:bg-[#173024] hover:brightness-95 transition cursor-pointer tabular-nums"
                        >
                          {vNum}
                        </button>
                      ))}
                      {place.verses.length > 5 && (
                        <span className="text-[10px] font-mono text-[#6B766C] tabular-nums">
                          +{place.verses.length - 5}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onOpenPlaceOnMap(place.mapPlaceId, analysis.era.mapEra);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>{L('On Map', 'На карте', '查看地图')}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: HISTORICAL TIMELINE & BOOK LITERARY ARC */}
      {tab === 'timeline' && (
        <div className="space-y-4">
          {/* Layer A: Current Book Literary Arc */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1E2720] dark:text-[#F4EFE6]">
                {L(`Structure of ${bookName}`, `Ход событий в книге «${bookName}»`, `《${bookName}》全卷脉络`)}
              </span>
              <span className="text-[11px] font-mono text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                {L(`Now: Ch. ${analysis.chapter}`, `Сейчас: гл. ${analysis.chapter}`, `当前：第 ${analysis.chapter} 章`)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {book.sections.map((sec, idx) => {
                const isCurrent = idx === analysis.currentSectionIndex;
                const rangeLabel =
                  sec.endCh > sec.startCh ? `${sec.startCh}–${sec.endCh}` : `${sec.startCh}`;
                return (
                  <button
                    key={`${sec.startCh}-${sec.endCh}-${idx}`}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onJumpToChapter(analysis.bookId, sec.startCh);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                      isCurrent
                        ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] dark:border-[#4EA67E]'
                        : 'bg-[#FCF9F2]/70 dark:bg-[#141B17]/70 border-[#EAE0C8] dark:border-[#26322B] hover:border-[#2D6A4F]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                      <span
                        className={
                          isCurrent
                            ? 'font-bold text-[#1D4835] dark:text-[#7AD4A6]'
                            : 'text-[#6B766C] dark:text-[#98A69C]'
                        }
                      >
                        {L('Ch.', 'Гл.', '章')} {rangeLabel}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-sans font-semibold text-[#1D4835] dark:text-[#7AD4A6]">
                          {L('Current', 'Вы здесь', '当前')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold leading-snug text-[#222B24] dark:text-[#EFECE6]">
                      {pickL(lang, sec.titleEn, sec.titleRu, sec.titleZh)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Layer B: 9-Era Redemptive Bible Timeline */}
          <div className="space-y-2.5 pt-3 border-t border-[#EFE7D4] dark:border-[#243029]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1E2720] dark:text-[#F4EFE6]">
                {L('Biblical History Timeline', 'Линия библейской истории', '圣经历史时间轴')}
              </span>
              <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                {L(
                  'Tap any era to see events & contemporary books',
                  'Нажмите на эпоху, чтобы увидеть события и книги этого времени',
                  '点击任意时期查看历史事件与同时期书卷'
                )}
              </span>
            </div>

            {/* Horizontal Era Strip */}
            <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
              {BIBLE_TIMELINE_ERAS.map((item) => {
                const isBookEra = item.id === analysis.era.id;
                const isSelected = item.id === activeEraForTimeline.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setInspectedEraId(item.id);
                    }}
                    className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer shrink-0 min-w-[126px] max-w-[164px] space-y-0.5 ${
                      isSelected
                        ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] border-transparent text-white'
                        : isBookEra
                          ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/60 text-[#1D4835] dark:text-[#7AD4A6]'
                          : 'bg-[#FCF9F2] dark:bg-[#141B17] border-[#EAE0C8] dark:border-[#26322B] text-[#354037] dark:text-[#CFD8D1] hover:border-[#2D6A4F]/50'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-mono tabular-nums truncate ${
                        isSelected ? 'text-white/80' : 'text-[#6B766C] dark:text-[#98A69C]'
                      }`}
                    >
                      {item.order}. {pickL(lang, item.spanEn, item.spanRu, item.spanZh)}
                    </div>
                    <div className="text-xs font-semibold truncate">
                      {pickL(lang, item.titleEn, item.titleRu, item.titleZh)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Era Detail */}
            <div className="p-3 rounded-xl bg-[#FCF9F2]/90 dark:bg-[#141B17]/90 border border-[#EAE0C8] dark:border-[#26322B] space-y-2 text-xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-serif text-sm font-bold text-[#1E2720] dark:text-[#F4EFE6]">
                  {pickL(
                    lang,
                    activeEraForTimeline.titleEn,
                    activeEraForTimeline.titleRu,
                    activeEraForTimeline.titleZh
                  )}{' '}
                  <span className="font-sans text-xs font-normal text-[#6B766C] dark:text-[#98A69C]">
                    · {pickL(lang, activeEraForTimeline.spanEn, activeEraForTimeline.spanRu, activeEraForTimeline.spanZh)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenPlaceOnMap('', activeEraForTimeline.mapEra);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{L('View Era on Map', 'Эпоха на карте', '在地图查看此时期')}</span>
                </button>
              </div>

              <p className="text-xs leading-relaxed text-[#354037] dark:text-[#CFD8D1]">
                {pickL(
                  lang,
                  activeEraForTimeline.summaryEn,
                  activeEraForTimeline.summaryRu,
                  activeEraForTimeline.summaryZh
                )}
              </p>

              {/* 3 Milestone Events */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#222B24] dark:text-[#E5ECE7]">
                {activeMilestones.map((m, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <ArrowRight className="w-3 h-3 text-[#6B766C] shrink-0" />}
                    <span className="font-medium">{m}</span>
                  </React.Fragment>
                ))}
              </div>

              {/* Contemporary Books (Clickable) */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#EFE7D4] dark:border-[#232E28]">
                <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                  {L('Books of this era:', 'Книги этой эпохи:', '同时期书卷：')}
                </span>
                {eraBooks.map((bId) => {
                  const meta = BOOK_MAP.get(bId);
                  if (!meta) return null;
                  const isCurrentBook = bId === analysis.bookId;
                  const bLabel =
                    lang === 'ru' ? meta.nameRu : lang === 'zh' ? meta.nameZh : meta.nameEn;
                  return (
                    <button
                      key={bId}
                      type="button"
                      onClick={() => {
                        if (isCurrentBook) return;
                        playTapSound();
                        onJumpToChapter(bId, 1);
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                        isCurrentBook
                          ? 'bg-[#2D6A4F] text-white cursor-default'
                          : 'bg-[#F3ECD9] dark:bg-[#1E2722] text-[#2B352D] dark:text-[#D5DDD7] hover:bg-[#E9F5EE] dark:hover:bg-[#173024] hover:text-[#1D4835] dark:hover:text-[#7AD4A6] cursor-pointer'
                      }`}
                    >
                      {bLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
