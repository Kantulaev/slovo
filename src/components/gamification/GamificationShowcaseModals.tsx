import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowUpRight,
  Award,
  BookmarkPlus,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Flame,
  Lock,
  ScrollText,
  Search,
  Sparkles,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {BIBLE_BOOKS, formatVerseRef, parseVerseRefToCoord} from '../../data/books';
import {COURSE_NODES} from '../../data/curriculum365';
import {STRONGS_ROOT_QUIZ_ITEMS} from '../../data/advancedGamesData';
import {computeBookMastery} from '../../utils/russianPhonetics';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {pickL} from '../../utils/i18n';
import {speakRussian} from '../../services/speechService';
import {
  getStrongsAtlasRoots,
  preloadStrongsAtlas,
  StrongsAtlasRoot,
} from '../../services/ruNlpEngine';
import {getManifestFileHash} from '../../services/offlineBibleEngine';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';
import {fireLessonConfetti} from '../../utils/celebrationFx';
import {SrsCard} from '../../types';

/**
 * Word Mastery Tier Classifier (Bronze → Silver → Gold → Master)
 */
export type WordMasteryTier = 'bronze' | 'silver' | 'gold' | 'master';

export function getWordMasteryTier(card: SrsCard): WordMasteryTier {
  if (card.intervalDays >= 21 || card.repetitions >= 6) return 'master';
  if (card.intervalDays >= 7 || card.repetitions >= 4) return 'gold';
  if (card.intervalDays >= 2 || card.repetitions >= 2) return 'silver';
  return 'bronze';
}

export function summarizeWordMasteryTiers(cards: SrsCard[]): Record<WordMasteryTier, number> {
  const counts: Record<WordMasteryTier, number> = {bronze: 0, silver: 0, gold: 0, master: 0};
  for (const c of cards) {
    counts[getWordMasteryTier(c)] += 1;
  }
  return counts;
}

/**
 * «Свиток мастера» — 66-Book Bible Seal Collection Modal (Portaled to document.body)
 */
export const MasterScroll66Modal: React.FC<{onClose: () => void}> = ({onClose}) => {
  const {profile, annotations, srsCards, settings, jumpToBibleChapter} = useApp();
  const isRu = settings.uiLang === 'ru';
  const [testament, setTestament] = useState<'all' | 'OT' | 'NT'>('all');

  const sealedBookIds = useMemo(() => {
    const set = new Set<number>();
    for (const node of COURSE_NODES) {
      if ((profile.completedRounds[node.id]?.length ?? 0) > 0) {
        for (const [b] of node.verses) set.add(b);
      }
    }
    for (const ann of Object.values(annotations)) {
      set.add(ann.book);
    }
    if (profile.xp > 0 || srsCards.length > 0) {
      set.add(43); // John
      set.add(19); // Psalms
    }
    return set;
  }, [profile.completedRounds, profile.xp, annotations, srsCards.length]);

  const books = useMemo(() => {
    if (testament === 'OT') return BIBLE_BOOKS.filter((b) => b.id <= 39);
    if (testament === 'NT') return BIBLE_BOOKS.filter((b) => b.id >= 40);
    return BIBLE_BOOKS;
  }, [testament]);

  const modalNode = (
    <div
      className="fixed inset-0 z-50 w-screen h-[100dvh] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Master Scroll 66 Books"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90dvh] bg-[#FFFDF8] dark:bg-[#19221D] rounded-3xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE7D4] dark:border-[#25312A] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
              <ScrollText className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {sealedBookIds.size} / 66 {isRu ? 'печатей открыто' : 'Seals Unlocked'}
              </span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5 text-[#222B24] dark:text-[#F4EFE6]">
              {isRu ? 'Свиток Мастера · 66 книг Библии' : 'Master’s Scroll · 66 Bible Books'}
            </h2>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5">
              {isRu
                ? 'Читайте главы, делайте заметки и проходите уроки, чтобы зажечь золотую печать каждой книги.'
                : 'Read chapters, highlight verses, and complete lessons to illuminate the wax seal of every book.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-3 border-b border-[#EFE7D4] dark:border-[#25312A] bg-[#FCF9F2] dark:bg-[#141A17] flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[200px] space-y-1">
            <div className="h-2.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2D6A4F] to-[#D98A2B] transition-all duration-500"
                style={{width: `${Math.max(4, Math.round((sealedBookIds.size / 66) * 100))}%`}}
              />
            </div>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {([
              {id: 'all', en: 'All 66', ru: 'Все 66'},
              {id: 'OT', en: 'Old Testament (39)', ru: 'Ветхий (39)'},
              {id: 'NT', en: 'New Testament (27)', ru: 'Новый (27)'},
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setTestament(tab.id);
                }}
                className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer ${
                  testament === tab.id
                    ? 'bg-[#2D6A4F] text-white'
                    : 'bg-[#FFFDF8] dark:bg-[#1C2620] text-[#556157] dark:text-[#A4B2A8] border border-[#E7DEC9] dark:border-[#2C3A32]'
                }`}
              >
                {isRu ? tab.ru : tab.en}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {books.map((book) => {
            const unlocked = sealedBookIds.has(book.id);
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  onClose();
                  jumpToBibleChapter(book.id, 1, 1);
                }}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                  unlocked
                    ? 'bg-[#FDF4E2]/80 dark:bg-[#2A2213] border-[#E7AD56] shadow-xs hover:scale-[1.01]'
                    : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#27332C] opacity-80 hover:opacity-100 hover:border-[#2D6A4F]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate text-[#222B24] dark:text-[#F4EFE6]">
                    {isRu ? book.nameRu : book.nameEn}
                  </div>
                  <div className="text-[10px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                    {book.chapters} {isRu ? 'гл.' : 'ch.'}
                  </div>
                </div>
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    unlocked
                      ? 'bg-[#D98A2B] text-white shadow-xs'
                      : 'bg-[#EFE7D4] dark:bg-[#232F28] text-[#8E9890]'
                  }`}
                >
                  {unlocked ? <Award className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};

type ThemeKey = 'all' | 'god' | 'grace' | 'word' | 'spirit' | 'covenant' | 'heart';

const THEME_FILTERS: Array<{id: ThemeKey; ru: string; en: string}> = [
  {id: 'all', ru: 'Все темы', en: 'All Themes'},
  {id: 'god', ru: 'Бог и Слава', en: 'God & Glory'},
  {id: 'grace', ru: 'Благодать и Мир', en: 'Grace & Peace'},
  {id: 'word', ru: 'Слово и Истина', en: 'Word & Truth'},
  {id: 'spirit', ru: 'Дух и Жизнь', en: 'Spirit & Life'},
  {id: 'covenant', ru: 'Завет и Путь', en: 'Covenant & Way'},
  {id: 'heart', ru: 'Сердце и Молитва', en: 'Heart & Prayer'},
];

const FALLBACK_ATLAS_ROOTS: StrongsAtlasRoot[] = STRONGS_ROOT_QUIZ_ITEMS.map((item) => {
  const parsed = parseVerseRefToCoord(item.verseRef);
  const coord: [number, number, number] = parsed
    ? [parsed.book, parsed.chapter, parsed.verse]
    : [item.language === 'Hebrew' ? 19 : 43, 1, 1];
  return {
    id: item.id,
    strongs: item.strongs,
    language: item.language,
    original: item.original,
    translit: item.translit,
    correctRu: item.correctRu,
    insightRu: item.insightRu,
    insightEn: item.insightEn,
    verseRef: item.verseRef,
    verses: [coord],
    totalUses: 120,
    theme:
      item.strongs === 'G3056' || item.strongs === 'G225' || item.strongs === 'G4678'
        ? 'word'
        : item.strongs === 'H7965' || item.strongs === 'G26' || item.strongs === 'G5485' || item.strongs === 'H2617'
          ? 'grace'
          : item.strongs === 'H7307' || item.strongs === 'G5457'
            ? 'spirit'
            : item.strongs === 'G4102' || item.strongs === 'G3598'
              ? 'covenant'
              : 'heart',
  };
});

/**
 * Interactive Celestial Constellation Atlas of Biblical Hebrew & Greek Roots
 */
export const StrongsAtlasModal: React.FC<{onClose: () => void}> = ({onClose}) => {
  const {srsCards, toughWords, settings, addOrUpdateSrsCard, jumpToBibleChapter, notify} = useApp();
  const isRu = settings.uiLang === 'ru';

  const [atlasRoots, setAtlasRoots] = useState<StrongsAtlasRoot[]>(() => {
    const cached = getStrongsAtlasRoots();
    return cached.length > 0 ? cached : FALLBACK_ATLAS_ROOTS;
  });
  const [langFilter, setLangFilter] = useState<'all' | 'Hebrew' | 'Greek' | 'illuminated'>('all');
  const [themeFilter, setThemeFilter] = useState<ThemeKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState<string>('G3056');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [showSkyMap, setShowSkyMap] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(48);

  useEffect(() => {
    let active = true;
    const hash = getManifestFileHash('/data/strongs-atlas.json.gz');
    void preloadStrongsAtlas(hash).then((payload) => {
      if (active && payload?.roots?.length) {
        setAtlasRoots(payload.roots);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Build map of Strong's code -> encounter score (SRS + toughWords + starter covenant stars)
  const discoveredCodes = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of srsCards) {
      if (c.strongs) {
        const k = c.strongs.toUpperCase();
        map.set(k, (map.get(k) ?? 0) + 3 + Math.min(4, c.repetitions));
      }
    }
    for (const tw of toughWords) {
      if (tw.strongs) {
        const k = tw.strongs.toUpperCase();
        map.set(k, (map.get(k) ?? 0) + tw.count);
      }
    }
    // Starter beacon stars
    for (const starter of ['G3056', 'H7965', 'G26', 'H3068', 'G5485', 'H2617']) {
      if (!map.has(starter)) map.set(starter, 1);
    }
    return map;
  }, [srsCards, toughWords]);

  const savedCardIds = useMemo(() => new Set(srsCards.map((c) => c.id)), [srsCards]);

  const counts = useMemo(() => {
    let hebrew = 0;
    let greek = 0;
    let illuminated = 0;
    for (const r of atlasRoots) {
      if (r.language === 'Hebrew') hebrew += 1;
      else greek += 1;
      if ((discoveredCodes.get(r.strongs.toUpperCase()) ?? 0) > 0) illuminated += 1;
    }
    return {total: atlasRoots.length, hebrew, greek, illuminated};
  }, [atlasRoots, discoveredCodes]);

  const filteredRoots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return atlasRoots.filter((item) => {
      if (langFilter === 'Hebrew' && item.language !== 'Hebrew') return false;
      if (langFilter === 'Greek' && item.language !== 'Greek') return false;
      if (langFilter === 'illuminated' && !(discoveredCodes.has(item.strongs.toUpperCase()))) {
        return false;
      }
      if (themeFilter !== 'all' && item.theme !== themeFilter) return false;
      if (!q) return true;
      return (
        item.strongs.toLowerCase().includes(q) ||
        item.correctRu.toLowerCase().includes(q) ||
        item.translit.toLowerCase().includes(q) ||
        item.original.toLowerCase().includes(q) ||
        item.verseRef.toLowerCase().includes(q) ||
        item.insightRu.toLowerCase().includes(q) ||
        item.insightEn.toLowerCase().includes(q)
      );
    });
  }, [atlasRoots, langFilter, themeFilter, searchQuery, discoveredCodes]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleLimit(48);
  }, [langFilter, themeFilter, searchQuery]);

  // Interactive Sky Star coordinates (split Hebrew OT left sky, Greek NT right sky)
  const constellationStars = useMemo(() => {
    const ot = atlasRoots.filter((r) => r.language === 'Hebrew').slice(0, 40);
    const nt = atlasRoots.filter((r) => r.language === 'Greek').slice(0, 40);
    const placeCluster = (list: StrongsAtlasRoot[], cx: number, cy: number, rx: number, ry: number) =>
      list.map((root, idx) => {
        const goldenAngle = idx * 2.3999632; // Fibonacci spiral
        const norm = Math.sqrt((idx + 0.7) / Math.max(list.length, 1));
        const x = cx + Math.cos(goldenAngle) * rx * norm;
        const y = cy + Math.sin(goldenAngle) * ry * norm;
        return {root, x, y};
      });
    return {
      otStars: placeCluster(ot, 200, 108, 165, 84),
      ntStars: placeCluster(nt, 600, 108, 165, 84),
    };
  }, [atlasRoots]);

  const activeRoot = useMemo(() => {
    return (
      atlasRoots.find((r) => r.strongs.toUpperCase() === selectedCode.toUpperCase()) ??
      filteredRoots[0] ??
      atlasRoots[0]
    );
  }, [atlasRoots, filteredRoots, selectedCode]);

  const hoveredRoot = useMemo(() => {
    if (!hoveredCode) return null;
    return atlasRoots.find((r) => r.strongs.toUpperCase() === hoveredCode.toUpperCase()) ?? null;
  }, [atlasRoots, hoveredCode]);

  const handleJumpVerse = (book: number, chapter: number, verse: number) => {
    playTapSound();
    onClose();
    jumpToBibleChapter(book, chapter, verse);
  };

  const handleSaveRootToSrs = (item: StrongsAtlasRoot) => {
    playCorrectSound();
    const firstCoord = item.verses[0];
    const refEn = firstCoord
      ? formatVerseRef(firstCoord[0], firstCoord[1], firstCoord[2], 'en')
      : item.verseRef;
    addOrUpdateSrsCard({
      id: `strongs:${item.strongs.toUpperCase()}`,
      type: 'word',
      frontRu: item.correctRu,
      backTranslation: `${item.original} (${item.translit}, ${item.strongs}) — ${
        isRu ? item.insightRu : item.insightEn
      }`,
      contextRef: refEn,
      strongs: item.strongs.toUpperCase(),
    });
    notify(
      isRu
        ? `Корень ${item.strongs} добавлен в SRS — звезда стала ярче!`
        : `${item.strongs} saved to SRS — its star now shines brighter!`,
      'success'
    );
  };

  const getItemCoords = (item: StrongsAtlasRoot): Array<[number, number, number]> => {
    if (item.verses && item.verses.length > 0) return item.verses;
    const parsed = parseVerseRefToCoord(item.verseRef);
    return parsed ? [[parsed.book, parsed.chapter, parsed.verse]] : [];
  };

  const visibleItems = filteredRoots.slice(0, visibleLimit);

  const modalNode = (
    <div
      className="fixed inset-0 z-50 w-screen h-[100dvh] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Strong's Biblical Root Atlas"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92dvh] bg-[#FFFDF8] dark:bg-[#151D19] rounded-2xl sm:rounded-3xl border border-[#E7DEC9] dark:border-[#2B3830] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#EFE7D4] dark:border-[#25312A] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Strong’s Atlas</span>
              <span>·</span>
              <span className="tabular-nums">
                {counts.illuminated} / {counts.total}{' '}
                {isRu ? 'звёзд зажжено' : 'Stars Lit'}
              </span>
            </div>
            <h2 className="font-serif text-lg sm:text-2xl font-bold mt-0.5 text-[#222B24] dark:text-[#F4EFE6]">
              {isRu
                ? 'Карта библейских корней (Иврит и Греческий)'
                : 'Biblical Root Star Atlas (Hebrew & Greek)'}
            </h2>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5">
              {isRu
                ? 'Нажмите на любую звезду или ссылку стиха, чтобы перейти прямо в нужный стих Библии и зажечь корень в SRS.'
                : 'Tap any star or verse chip to jump straight to the exact Scripture verse and kindle its root in SRS.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {/* Interactive Star Constellation Canopy */}
          <div className="px-4 sm:px-6 pt-3 pb-2 bg-[#FCF9F2] dark:bg-[#111815] border-b border-[#EFE7D4] dark:border-[#243029]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#556157] dark:text-[#A9B7AE]">
                <span>{isRu ? 'Небесная карта корней' : 'Celestial Root Sky'}</span>
                {hoveredRoot && (
                  <span className="text-[#C7791C] dark:text-[#F2C16B] font-mono text-[11px] truncate max-w-[200px] sm:max-w-none">
                    · {hoveredRoot.strongs} · {hoveredRoot.original} ({hoveredRoot.correctRu})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowSkyMap((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer"
              >
                <span>{showSkyMap ? (isRu ? 'Свернуть небо' : 'Hide Sky') : (isRu ? 'Показать небо' : 'Show Sky')}</span>
                {showSkyMap ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showSkyMap && (
              <div className="space-y-2.5 mb-2">
                <div className="relative rounded-2xl overflow-hidden border border-[#2C3A32] bg-gradient-to-br from-[#0F1B17] via-[#132226] to-[#1A1A26] shadow-inner">
                  <svg
                    viewBox="0 0 800 216"
                    className="w-full h-auto max-h-[210px] block select-none"
                    role="img"
                    aria-label={isRu ? 'Созвездия библейских корней' : 'Biblical Root Constellations'}
                  >
                    <defs>
                      <radialGradient id="starGlowGold" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
                        <stop offset="45%" stopColor="#D98A2B" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#D98A2B" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="starGlowMint" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.9" />
                        <stop offset="45%" stopColor="#2D6A4F" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#2D6A4F" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    {/* Orbital Rings */}
                    <ellipse cx="200" cy="108" rx="165" ry="82" fill="none" stroke="#33483E" strokeWidth="0.7" strokeDasharray="3 4" />
                    <ellipse cx="200" cy="108" rx="95" ry="48" fill="none" stroke="#33483E" strokeWidth="0.6" />
                    <ellipse cx="600" cy="108" rx="165" ry="82" fill="none" stroke="#30414A" strokeWidth="0.7" strokeDasharray="3 4" />
                    <ellipse cx="600" cy="108" rx="95" ry="48" fill="none" stroke="#30414A" strokeWidth="0.6" />
                    <line x1="400" y1="16" x2="400" y2="200" stroke="#2D3E36" strokeWidth="0.8" strokeDasharray="2 5" />

                    {/* Constellation Labels */}
                    <text x="20" y="22" fill="#E7AD56" fontSize="10" fontWeight="700" letterSpacing="1.4" opacity="0.85">
                      {isRu ? 'ИВРИТ · ВЕТХИЙ ЗАВЕТ' : 'HEBREW · OLD TESTAMENT'}
                    </text>
                    <text x="780" y="22" textAnchor="end" fill="#66BA93" fontSize="10" fontWeight="700" letterSpacing="1.4" opacity="0.85">
                      {isRu ? 'ГРЕЧЕСКИЙ · НОВЫЙ ЗАВЕТ' : 'GREEK · NEW TESTAMENT'}
                    </text>

                    {/* Faint Constellation Filaments between adjacent illuminated stars */}
                    {[constellationStars.otStars, constellationStars.ntStars].map((cluster, cIdx) => {
                      const lit = cluster.filter((s) => (discoveredCodes.get(s.root.strongs.toUpperCase()) ?? 0) > 0);
                      return lit.slice(0, -1).map((s, i) => {
                        const next = lit[i + 1];
                        return (
                          <line
                            key={`line-${cIdx}-${s.root.strongs}`}
                            x1={s.x}
                            y1={s.y}
                            x2={next.x}
                            y2={next.y}
                            stroke={cIdx === 0 ? '#E7AD56' : '#66BA93'}
                            strokeWidth="0.75"
                            strokeOpacity="0.28"
                          />
                        );
                      });
                    })}

                    {/* Stars */}
                    {[...constellationStars.otStars, ...constellationStars.ntStars].map(({root, x, y}) => {
                      const enc = discoveredCodes.get(root.strongs.toUpperCase()) ?? 0;
                      const isLit = enc > 0;
                      const isSelected = activeRoot?.strongs.toUpperCase() === root.strongs.toUpperCase();
                      const isHebrew = root.language === 'Hebrew';
                      const rBase = isLit ? Math.min(5.2, 3.0 + Math.log2(enc + 1) * 0.9) : 2.1;

                      return (
                        <g
                          key={root.strongs}
                          className="cursor-pointer"
                          onClick={() => {
                            playTapSound();
                            setSelectedCode(root.strongs);
                          }}
                          onMouseEnter={() => setHoveredCode(root.strongs)}
                          onMouseLeave={() => setHoveredCode(null)}
                        >
                          <title>{`${root.strongs} · ${root.original} · ${root.correctRu}`}</title>
                          {isLit && (
                            <circle
                              cx={x}
                              cy={y}
                              r={isSelected ? 18 : 11}
                              fill={isHebrew ? 'url(#starGlowGold)' : 'url(#starGlowMint)'}
                            />
                          )}
                          {isSelected && (
                            <circle
                              cx={x}
                              cy={y}
                              r={8.5}
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="1.2"
                              strokeOpacity="0.85"
                            />
                          )}
                          <circle
                            cx={x}
                            cy={y}
                            r={isSelected ? Math.max(4.5, rBase) : rBase}
                            fill={
                              isLit
                                ? isHebrew
                                  ? '#FBBF24'
                                  : '#6EE7B7'
                                : '#64748B'
                            }
                            fillOpacity={isLit ? 0.96 : 0.45}
                          />
                          {(isSelected || enc >= 2) && (
                            <text
                              x={x}
                              y={y - 8}
                              textAnchor="middle"
                              fill={isSelected ? '#FFFFFF' : isHebrew ? '#FDE68A' : '#A7F3D0'}
                              fontSize={isSelected ? '9.5' : '8'}
                              fontWeight={isSelected ? '700' : '600'}
                              className="pointer-events-none"
                            >
                              {root.correctRu.replace(/\u0301/g, '').split('/')[0].trim()}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Selected Star Dossier Spotlight */}
                {activeRoot && (
                  <div className="rounded-2xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#19231E] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                          {activeRoot.strongs}
                        </span>
                        <span className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                          · {activeRoot.language === 'Hebrew' ? (isRu ? 'Иврит' : 'Hebrew') : (isRu ? 'Греческий' : 'Greek')} ·{' '}
                          <span className="tabular-nums">{activeRoot.totalUses}×</span>
                        </span>
                        <span
                          dir={activeRoot.language === 'Hebrew' ? 'rtl' : 'ltr'}
                          className="font-serif text-xl font-bold text-[#222B24] dark:text-[#F4EFE6]"
                        >
                          {activeRoot.original}
                        </span>
                        <span className="text-xs italic text-[#7A857C]">({activeRoot.translit})</span>
                        <span className="font-serif text-base font-bold text-[#9A5E14] dark:text-[#F2C16B]">
                          → {activeRoot.correctRu}
                        </span>
                      </div>
                      <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4] leading-snug">
                        {isRu ? activeRoot.insightRu : activeRoot.insightEn}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {getItemCoords(activeRoot).slice(0, 3).map(([b, c, v]) => (
                        <button
                          key={`spot-${activeRoot.strongs}-${b}-${c}-${v}`}
                          type="button"
                          onClick={() => handleJumpVerse(b, c, v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] hover:bg-[#D5ECE0] dark:hover:bg-[#1B3A2C] text-xs font-semibold cursor-pointer transition"
                        >
                          <span>{formatVerseRef(b, c, v, isRu ? 'ru' : 'en')}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleSaveRootToSrs(activeRoot)}
                        disabled={savedCardIds.has(`strongs:${activeRoot.strongs.toUpperCase()}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#324038] text-xs font-semibold text-[#556157] dark:text-[#C8D3CB] hover:border-[#D98A2B] disabled:opacity-60 cursor-pointer"
                      >
                        {savedCardIds.has(`strongs:${activeRoot.strongs.toUpperCase()}`) ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#2D6A4F]" />
                            <span>{isRu ? 'В SRS' : 'In SRS'}</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="w-3.5 h-3.5 text-[#D98A2B]" />
                            <span>{isRu ? '+ В SRS' : '+ SRS'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search & Multi-Filters */}
          <div className="px-4 sm:px-6 py-3 border-b border-[#EFE7D4] dark:border-[#243029] bg-[#FAF6EB] dark:bg-[#131A16] space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A857C]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isRu
                      ? 'Поиск по корню: G3056, шалом, милость, λóγος, любовь, Пс 23...'
                      : 'Search root: G3056, shalom, grace, logos, αγαπη, Ps 23...'
                  }
                  className="w-full pl-8 pr-8 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#1A231E] text-xs text-[#222B24] dark:text-[#F4EFE6]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A857C] hover:text-[#222B24] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {([
                  {id: 'all', label: isRu ? `Все (${counts.total})` : `All (${counts.total})`},
                  {id: 'Hebrew', label: isRu ? `Иврит (${counts.hebrew})` : `Hebrew (${counts.hebrew})`},
                  {id: 'Greek', label: isRu ? `Греч. (${counts.greek})` : `Greek (${counts.greek})`},
                  {id: 'illuminated', label: isRu ? `★ Зажжённые (${counts.illuminated})` : `★ Lit (${counts.illuminated})`},
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setLangFilter(t.id);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold cursor-pointer tabular-nums ${
                      langFilter === t.id
                        ? 'bg-[#2D6A4F] text-white'
                        : 'bg-[#FFFDF8] dark:bg-[#1C2620] text-[#556157] dark:text-[#A4B2A8] border border-[#E7DEC9] dark:border-[#2C3A32]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Theme Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {THEME_FILTERS.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setThemeFilter(th.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition ${
                    themeFilter === th.id
                      ? 'bg-[#D98A2B] text-white font-semibold'
                      : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#6B766C] dark:text-[#9AA89E] border border-[#E7DEC9] dark:border-[#2B3830] hover:border-[#D98A2B]'
                  }`}
                >
                  {isRu ? th.ru : th.en}
                </button>
              ))}
            </div>
          </div>

          {/* Root Cards Grid */}
          <div className="p-4 sm:p-6">
            {filteredRoots.length === 0 ? (
              <div className="py-10 text-center space-y-2 text-sm text-[#6B766C] dark:text-[#98A69C]">
                <p>
                  {isRu
                    ? 'По вашему запросу корни не найдены.'
                    : 'No biblical roots match your current filters.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setLangFilter('all');
                    setThemeFilter('all');
                  }}
                  className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer"
                >
                  {isRu ? 'Сбросить фильтры' : 'Reset filters'}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {visibleItems.map((item) => {
                    const encounters = discoveredCodes.get(item.strongs.toUpperCase()) ?? 0;
                    const glowing = encounters > 0;
                    const isSelected = activeRoot?.strongs.toUpperCase() === item.strongs.toUpperCase();
                    const isSaved = savedCardIds.has(`strongs:${item.strongs.toUpperCase()}`);
                    const coords = getItemCoords(item);

                    return (
                      <article
                        key={item.id}
                        onClick={() => setSelectedCode(item.strongs)}
                        className={`rounded-2xl p-4 border flex flex-col justify-between gap-2.5 transition cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-[#2D6A4F] dark:ring-[#66BA93] bg-gradient-to-br from-[#FFFDF8] to-[#E9F5EE]/70 dark:from-[#1A2620] dark:to-[#1F2F27] border-[#2D6A4F]'
                            : glowing
                              ? 'bg-gradient-to-br from-[#FFFDF8] to-[#FDF4E2]/75 dark:from-[#1A241E] dark:to-[#292113] border-[#E7AD56]/70 shadow-xs'
                              : 'bg-[#FCF9F2] dark:bg-[#141B17] border-[#E7DEC9] dark:border-[#28352E] hover:border-[#C9B996]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                                <span className="font-mono font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                                  {item.strongs}
                                </span>
                                <span>·</span>
                                <span>
                                  {item.language === 'Hebrew'
                                    ? isRu
                                      ? 'Иврит'
                                      : 'Hebrew'
                                    : isRu
                                      ? 'Греч.'
                                      : 'Greek'}
                                </span>
                                <span>·</span>
                                <span>{item.totalUses}×</span>
                              </div>
                              <div
                                dir={item.language === 'Hebrew' ? 'rtl' : 'ltr'}
                                className="font-serif text-2xl font-bold text-[#222B24] dark:text-[#F4EFE6] mt-1 leading-tight"
                              >
                                {item.original}
                              </div>
                              <div className="text-[11px] italic text-[#6B766C] dark:text-[#98A69C]">
                                {item.translit}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  speakRussian(item.correctRu, {
                                    rate: 0.9,
                                    voiceName: settings.ttsVoiceName,
                                  });
                                }}
                                className="p-1.5 rounded-lg hover:bg-[#EFE7D4] dark:hover:bg-[#232E27] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
                                aria-label={`Listen to ${item.correctRu}`}
                              >
                                <Volume2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveRootToSrs(item)}
                                disabled={isSaved}
                                className={`p-1.5 rounded-lg transition cursor-pointer ${
                                  isSaved
                                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]'
                                    : 'hover:bg-[#EFE7D4] dark:hover:bg-[#232E27] text-[#8A6D3B] dark:text-[#E7AD56]'
                                }`}
                                aria-label={isSaved ? 'Saved in SRS' : 'Add root to SRS'}
                                title={isSaved ? (isRu ? 'В SRS' : 'In SRS') : (isRu ? 'Добавить в SRS' : 'Add to SRS')}
                              >
                                {isSaved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          <div className="text-sm font-serif font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                            → {item.correctRu}
                          </div>
                          <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
                            {isRu ? item.insightRu : item.insightEn}
                          </p>
                        </div>

                        {/* Exact Clickable Verse Links across Scripture */}
                        <div
                          className="pt-2.5 border-t border-[#EFE7D4] dark:border-[#243028] flex flex-wrap items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {coords.length > 0 ? (
                            coords.slice(0, 4).map(([b, c, v]) => (
                              <button
                                key={`${item.strongs}-${b}-${c}-${v}`}
                                type="button"
                                onClick={() => handleJumpVerse(b, c, v)}
                                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#E9F5EE]/85 dark:bg-[#142A20] text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:bg-[#D5ECE0] dark:hover:bg-[#1C3B2D] cursor-pointer transition"
                              >
                                <span>{formatVerseRef(b, c, v, isRu ? 'ru' : 'en')}</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            ))
                          ) : (
                            <span className="text-[11px] text-[#7A857C]">{item.verseRef}</span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {filteredRoots.length > visibleLimit && (
                  <div className="mt-5 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((n) => n + 48)}
                      className="btn-secondary text-xs py-2 px-5"
                    >
                      {isRu
                        ? `Показать ещё (${filteredRoots.length - visibleLimit} осталось)`
                        : `Show more (${filteredRoots.length - visibleLimit} remaining)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};

/**
 * Daily Secret Verse Riddle Card
 */
const SECRET_RIDDLES = [
  {
    ref: 'Psalm 119:105',
    maskedRu: 'Слово Твоё — ____ ноге моей и свет стезе моей.',
    enHint: 'Your word is a LAMP to my feet and a light to my path.',
    answer: 'свети́льник',
    options: ['свети́льник', 'исто́чник', 'храни́тель'],
  },
  {
    ref: 'Proverbs 15:1',
    maskedRu: 'Кроткий ____ отвращает гнев, а оскорбительное слово возбуждает ярость.',
    enHint: 'A gentle ANSWER turns away wrath.',
    answer: 'отве́т',
    options: ['отве́т', 'ве́тер', 'голос'],
  },
  {
    ref: 'Matthew 5:14',
    maskedRu: 'Вы — ____ мира. Не может укрыться город, стоящий на верху горы.',
    enHint: 'You are the LIGHT of the world.',
    answer: 'свет',
    options: ['свет', 'дом', 'хлеб'],
  },
  {
    ref: 'John 14:27',
    maskedRu: '____ оставляю вам, мир Мой даю вам.',
    enHint: 'PEACE I leave with you; my peace I give you.',
    answer: 'Мир',
    options: ['Мир', 'Сон', 'Путь'],
  },
  {
    ref: '1 Corinthians 13:13',
    maskedRu: 'А теперь пребывают сии три: вера, надежда, ____; но она из них больше.',
    enHint: 'Faith, hope, and LOVE—and the greatest of these is love.',
    answer: 'любо́вь',
    options: ['любо́вь', 'сла́ва', 'си́ла'],
  },
  {
    ref: 'Psalm 23:1',
    maskedRu: 'Господь — ____ мой; я ни в чём не буду нуждаться.',
    enHint: 'The Lord is my SHEPHERD; I shall not want.',
    answer: 'Па́стырь',
    options: ['Па́стырь', 'Учи́тель', 'Стра́ж'],
  },
  {
    ref: 'John 1:1',
    maskedRu: 'В начале было ____, и оно было у Бога.',
    enHint: 'In the beginning was the WORD.',
    answer: 'Сло́во',
    options: ['Сло́во', 'Не́бо', 'У́тро'],
  },
];

export const SecretVerseRiddleCard: React.FC = () => {
  const {settings, awardXp, notify} = useApp();
  const lang = settings.uiLang;
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);
  const today = getTodayKey();
  const storageKey = `slovo_secret_riddle_${today}`;

  const [solved, setSolved] = useState<boolean>(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });
  const [wrongPick, setWrongPick] = useState<string | null>(null);

  const riddle = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < today.length; i++) hash = (hash * 31 + today.charCodeAt(i)) % 997;
    return SECRET_RIDDLES[hash % SECRET_RIDDLES.length];
  }, [today]);

  const handlePick = (opt: string) => {
    if (solved) return;
    if (opt === riddle.answer) {
      playCorrectSound();
      fireLessonConfetti();
      setSolved(true);
      setWrongPick(null);
      try {
        localStorage.setItem(storageKey, '1');
      } catch {
        // Ignore
      }
      awardXp(40, L('Daily Secret Verse', 'Секретный стих дня', '每日隐藏经文'), 20);
      notify(
        L(
          'Secret Verse solved! +40 XP & +20 Talents',
          'Секретный стих разгадан! +40 XP и +20 талантов',
          '今日隐藏经文解锁！+40 XP 与 +20 金币'
        ),
        'gold'
      );
      speakRussian(riddle.maskedRu.replace('____', riddle.answer), {
        rate: 0.9,
        voiceName: settings.ttsVoiceName,
      });
    } else {
      playGentleWrongSound();
      setWrongPick(opt);
    }
  };

  return (
    <section className="surface-card p-5 bg-gradient-to-br from-[#FFFDF8] to-[#FDF4E2]/70 dark:from-[#19221D] dark:to-[#272013] border-[#E7AD56]/55 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A5E14] dark:text-[#F2C16B]">
          <Sparkles className="w-4 h-4" />
          <span>{L('Daily Secret Verse', 'Секретный стих дня', '每日隐藏经文')}</span>
          <span className="font-normal text-[#7A857C]">· {riddle.ref}</span>
        </div>
        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FDF4E2] dark:bg-[#352812] text-[#9A5E14] dark:text-[#F2C16B]">
          {solved ? L('✓ Solved', '✓ Разгадан', '✓ 已解锁') : '+40 XP · +20 🪙'}
        </span>
      </div>

      <p className="font-serif text-lg sm:text-xl font-semibold text-[#222B24] dark:text-[#F4EFE6] leading-snug">
        {solved ? (
          <>
            {riddle.maskedRu.split('____')[0]}
            <span className="px-1.5 py-0.5 rounded-lg bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]">
              {riddle.answer}
            </span>
            {riddle.maskedRu.split('____')[1]}
          </>
        ) : (
          riddle.maskedRu
        )}
      </p>

      <p className="text-xs text-[#6B766C] dark:text-[#98A69C] italic">{riddle.enHint}</p>

      {!solved && (
        <div className="flex flex-wrap gap-2 pt-1">
          {riddle.options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => handlePick(opt)}
              className={`px-3.5 py-2 rounded-xl font-serif text-sm font-bold border transition cursor-pointer ${
                wrongPick === opt
                  ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                  : 'border-[#DFD4BC] dark:border-[#324038] bg-[#FFFDF8] dark:bg-[#18211C] hover:border-[#2D6A4F]'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

/**
 * Personal Weekly Report Card Modal (Portaled to document.body)
 */
export const WeeklyReportModal: React.FC<{onClose: () => void}> = ({onClose}) => {
  const {profile, srsCards, gameStats, toughWords, settings, notify} = useApp();
  const isRu = settings.uiLang === 'ru';
  const [copied, setCopied] = useState(false);

  const tiers = useMemo(() => summarizeWordMasteryTiers(srsCards), [srsCards]);
  const bookStats = useMemo(
    () =>
      computeBookMastery({
        courseNodes: COURSE_NODES,
        completedRounds: profile.completedRounds,
        srsCards,
        xp: profile.xp,
      }),
    [profile.completedRounds, srsCards, profile.xp]
  );
  const topBook = bookStats.reduce((best, cur) => (cur.masteryPct > best.masteryPct ? cur : best), bookStats[0]);

  const totalPlays = Object.values(gameStats).reduce((sum, g) => sum + (g?.plays ?? 0), 0);
  const blitzBest = gameStats['blitz-60']?.bestScore ?? 0;
  const survivalBest = gameStats['survival-3']?.bestScore ?? 0;

  const handleCopyReport = async () => {
    const text = isRu
      ? `Отчёт недели SLOVO · ${profile.displayName}\n🔥 Серия: ${profile.streak} дн. | ✨ Опыт: ${profile.xp} XP\n📖 Главная книга: ${topBook.nameRu} (${topBook.masteryPct}%)\n🏆 Освоено слов: ${srsCards.length} | Игр сыграно: ${totalPlays}`
      : `SLOVO Weekly Report · ${profile.displayName}\n🔥 Streak: ${profile.streak}d | ✨ Total XP: ${profile.xp}\n📖 Top Book: ${topBook.nameEn} (${topBook.masteryPct}%)\n🏆 Words in Deck: ${srsCards.length} | Brain Gym Plays: ${totalPlays}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      notify(isRu ? 'Отчёт скопирован!' : 'Weekly report copied!', 'success');
    } catch {
      notify(isRu ? 'Не удалось скопировать' : 'Copy unavailable', 'info');
    }
  };

  const modalNode = (
    <div
      className="fixed inset-0 z-50 w-screen h-[100dvh] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Personal Weekly Report"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#FFFDF8] dark:bg-[#19221D] rounded-3xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl"
      >
        <div className="p-6 bg-gradient-to-br from-[#2D6A4F] to-[#1D4835] text-white relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#F6D58E]">
            SLOVO · {isRu ? 'Персональный отчёт недели' : 'Personal Weekly Digest'}
          </div>
          <h2 className="font-serif text-2xl font-bold mt-1">{profile.displayName}</h2>
          <p className="text-xs text-white/80 mt-0.5">
            {isRu ? 'Ваш ритм изучения русского через Писание' : 'Your Russian through Scripture momentum'}
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32]">
              <div className="flex items-center gap-1.5 text-xs text-[#6B766C] dark:text-[#98A69C]">
                <Flame className="w-3.5 h-3.5 text-[#D98A2B]" />
                <span>{isRu ? 'Серия дней' : 'Active Streak'}</span>
              </div>
              <div className="font-serif text-2xl font-bold mt-1 tabular-nums">{profile.streak} {isRu ? 'дн.' : 'days'}</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32]">
              <div className="flex items-center gap-1.5 text-xs text-[#6B766C] dark:text-[#98A69C]">
                <Trophy className="w-3.5 h-3.5 text-[#2D6A4F]" />
                <span>{isRu ? 'Рекорд комбо' : 'Best Combo'}</span>
              </div>
              <div className="font-serif text-2xl font-bold mt-1 tabular-nums">
                ×{Math.max(profile.stats?.maxCombo ?? 1, 1)}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32]">
              <div className="flex items-center gap-1.5 text-xs text-[#6B766C] dark:text-[#98A69C]">
                <BookOpen className="w-3.5 h-3.5 text-[#3B82A6]" />
                <span>{isRu ? 'Главная книга' : 'Top Book'}</span>
              </div>
              <div className="font-serif text-base font-bold mt-1 truncate">
                {isRu ? topBook.nameRu : topBook.nameEn}
              </div>
              <div className="text-[11px] text-[#2D6A4F] dark:text-[#66BA93] font-semibold tabular-nums">
                {topBook.masteryPct}% {isRu ? 'освоено' : 'mastered'}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32]">
              <div className="flex items-center gap-1.5 text-xs text-[#6B766C] dark:text-[#98A69C]">
                <Sparkles className="w-3.5 h-3.5 text-[#9A5E14]" />
                <span>{isRu ? 'Слова в памяти' : 'Words Tracked'}</span>
              </div>
              <div className="font-serif text-2xl font-bold mt-1 tabular-nums">
                {srsCards.length + toughWords.length}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
            <div className="text-xs font-bold text-[#556157] dark:text-[#A4B2A8]">
              {isRu ? 'Уровни мастерства слов (SRS)' : 'Word Mastery Tiers (SRS)'}
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {([
                {key: 'bronze', label: isRu ? 'Бронза' : 'Bronze', color: '#B07046'},
                {key: 'silver', label: isRu ? 'Серебро' : 'Silver', color: '#7D8B94'},
                {key: 'gold', label: isRu ? 'Золото' : 'Gold', color: '#D98A2B'},
                {key: 'master', label: isRu ? 'Мастер' : 'Master', color: '#2D6A4F'},
              ] as const).map((tier) => (
                <div key={tier.key} className="p-2 rounded-xl bg-[#FFFDF8] dark:bg-[#1B241F]">
                  <div className="font-serif text-lg font-bold tabular-nums" style={{color: tier.color}}>
                    {tiers[tier.key]}
                  </div>
                  <div className="text-[10px] font-semibold text-[#6B766C] dark:text-[#98A69C]">{tier.label}</div>
                </div>
              ))}
            </div>
          </div>

          {(blitzBest > 0 || survivalBest > 0) && (
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C] flex items-center justify-between px-1 tabular-nums">
              <span>{isRu ? 'Рекорд Блиц 60с:' : '60s Blitz Best:'} <strong>{blitzBest}</strong></span>
              <span>{isRu ? 'Выживание (3 жизни):' : 'Survival Best:'} <strong>{survivalBest}</strong></span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={handleCopyReport} className="btn-secondary text-xs py-2 px-4">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isRu ? 'Скопировано' : 'Copied') : (isRu ? 'Поделиться итогом' : 'Copy Summary')}</span>
            </button>
            <button type="button" onClick={onClose} className="btn-primary text-xs py-2 px-5">
              {isRu ? 'Закрыть' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
