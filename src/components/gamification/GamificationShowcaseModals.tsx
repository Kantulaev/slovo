import React, {useMemo, useState} from 'react';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  Flame,
  Lock,
  ScrollText,
  Sparkles,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {BIBLE_BOOKS} from '../../data/books';
import {COURSE_NODES} from '../../data/curriculum365';
import {STRONGS_ROOT_QUIZ_ITEMS} from '../../data/advancedGamesData';
import {computeBookMastery} from '../../utils/russianPhonetics';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';
import {fireLessonConfetti} from '../../utils/celebrationFx';
import {SrsCard} from '../../types';

/**
 * Idea #5 (Set 2): Word Mastery Tier Classifier (Bronze → Silver → Gold → Master)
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
 * Idea #1 (Set 2): «Свиток мастера» — 66-Book Bible Seal Collection Modal
 */
export const MasterScroll66Modal: React.FC<{onClose: () => void}> = ({onClose}) => {
  const {profile, annotations, srsCards, settings, jumpToBibleChapter} = useApp();
  const isRu = settings.uiLang === 'ru';
  const [testament, setTestament] = useState<'all' | 'OT' | 'NT'>('all');

  const sealedBookIds = useMemo(() => {
    const set = new Set<number>();
    // Completed course nodes seal their books
    for (const node of COURSE_NODES) {
      if ((profile.completedRounds[node.id]?.length ?? 0) > 0) {
        for (const [b] of node.verses) set.add(b);
      }
    }
    // Annotated verses seal their books
    for (const ann of Object.values(annotations)) {
      set.add(ann.book);
    }
    // Starter flagship books if user has started learning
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Master Scroll 66 Books"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] bg-[#FFFDF8] dark:bg-[#19221D] rounded-3xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE7D4] dark:border-[#25312A] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
              <ScrollText className="w-3.5 h-3.5" />
              <span>{sealedBookIds.size} / 66 {isRu ? 'печатей открыто' : 'Seals Unlocked'}</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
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
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress bar + Testament filter */}
        <div className="px-5 sm:px-6 py-3 border-b border-[#EFE7D4] dark:border-[#25312A] bg-[#FCF9F2] dark:bg-[#141A17] flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[200px] space-y-1">
            <div className="h-2.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2D6A4F] to-[#D98A2B] transition-all duration-500"
                style={{width: `${Math.max(4, Math.round((sealedBookIds.size / 66) * 100))}%`}}
              />
            </div>
          </div>
          <div className="flex gap-1.5">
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

        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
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
                    : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#27332C] opacity-75 hover:opacity-100 hover:border-[#2D6A4F]'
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
};

/**
 * Idea #2 (Set 2): Strong's Atlas — Glowing Interactive Collection of Greek & Hebrew Roots
 */
export const StrongsAtlasModal: React.FC<{onClose: () => void}> = ({onClose}) => {
  const {srsCards, toughWords, settings, jumpToBibleChapter} = useApp();
  const isRu = settings.uiLang === 'ru';
  const [langFilter, setLangFilter] = useState<'all' | 'Greek' | 'Hebrew'>('all');

  const discoveredCodes = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of srsCards) {
      if (c.strongs) map.set(c.strongs.toUpperCase(), (map.get(c.strongs.toUpperCase()) ?? 0) + 2);
    }
    for (const tw of toughWords) {
      if (tw.strongs) map.set(tw.strongs.toUpperCase(), (map.get(tw.strongs.toUpperCase()) ?? 0) + tw.count);
    }
    // Always illuminate foundational John 1:1 / Psalm roots as starter stars
    if (!map.has('G3056')) map.set('G3056', 1);
    if (!map.has('H7965')) map.set('H7965', 1);
    if (!map.has('G26')) map.set('G26', 1);
    return map;
  }, [srsCards, toughWords]);

  const items = useMemo(
    () =>
      langFilter === 'all'
        ? STRONGS_ROOT_QUIZ_ITEMS
        : STRONGS_ROOT_QUIZ_ITEMS.filter((it) => it.language === langFilter),
    [langFilter]
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Strong's Biblical Root Atlas"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] bg-[#FFFDF8] dark:bg-[#19221D] rounded-3xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE7D4] dark:border-[#25312A] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Strong’s Atlas · {discoveredCodes.size} {isRu ? 'корней зажжено' : 'Roots Illuminated'}</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
              {isRu ? 'Карта библейских корней (Иврит и Греческий)' : 'Biblical Root Atlas (Hebrew & Greek)'}
            </h2>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5">
              {isRu
                ? 'Чем чаще вы изучаете корень в Библии или играх, тем ярче сияет его звезда на карте.'
                : 'The more you encounter a root in Scripture and Brain Gym, the brighter its star glows.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-2.5 border-b border-[#EFE7D4] dark:border-[#25312A] bg-[#FCF9F2] dark:bg-[#141A17] flex gap-1.5">
          {([
            {id: 'all', label: isRu ? 'Все корни' : 'All Roots'},
            {id: 'Greek', label: isRu ? 'Греческий (NT)' : 'Koine Greek (NT)'},
            {id: 'Hebrew', label: isRu ? 'Иврит (OT)' : 'Biblical Hebrew (OT)'},
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setLangFilter(t.id)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer ${
                langFilter === t.id
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#FFFDF8] dark:bg-[#1C2620] text-[#556157] dark:text-[#A4B2A8] border border-[#E7DEC9] dark:border-[#2C3A32]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {items.map((item) => {
            const encounters = discoveredCodes.get(item.strongs) ?? 0;
            const glowing = encounters > 0;
            return (
              <div
                key={item.id}
                className={`rounded-2xl p-4 border space-y-2 transition ${
                  glowing
                    ? 'bg-gradient-to-br from-[#FFFDF8] to-[#FDF4E2]/70 dark:from-[#1A251F] dark:to-[#292113] border-[#E7AD56]/70 shadow-sm'
                    : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#28352E]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]">
                        {item.strongs}
                      </span>
                      <span className="text-[10px] text-[#7A857C]">{item.language}</span>
                    </div>
                    <div
                      dir={item.language === 'Hebrew' ? 'rtl' : 'ltr'}
                      className="font-serif text-2xl font-bold text-[#222B24] dark:text-[#F4EFE6] mt-1"
                    >
                      {item.original}
                    </div>
                    <div className="text-[11px] italic text-[#6B766C] dark:text-[#98A69C]">
                      {item.translit}
                    </div>
                  </div>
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
                    aria-label="Listen"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-sm font-serif font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                  → {item.correctRu}
                </div>
                <p className="text-xs text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
                  {isRu ? item.insightRu : item.insightEn}
                </p>

                <div className="pt-2 border-t border-[#EFE7D4] dark:border-[#243028] flex items-center justify-between text-[11px]">
                  <span className="text-[#7A857C]">{item.verseRef}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onClose();
                      jumpToBibleChapter(item.language === 'Hebrew' ? 19 : 43, 1, 1);
                    }}
                    className="font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer"
                  >
                    {isRu ? 'Изучать →' : 'Study →'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * Idea #17 (Set 2): Daily Secret Verse Riddle Card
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
  const isRu = settings.uiLang === 'ru';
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
      awardXp(40, isRu ? 'Секретный стих дня' : 'Daily Secret Verse', 20);
      notify(isRu ? 'Секретный стих разгадан! +40 XP и +20 талантов' : 'Secret Verse solved! +40 XP & +20 Talents', 'gold');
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
          <span>{isRu ? 'Секретный стих дня' : 'Daily Secret Verse'}</span>
          <span className="font-normal text-[#7A857C]">· {riddle.ref}</span>
        </div>
        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FDF4E2] dark:bg-[#352812] text-[#9A5E14] dark:text-[#F2C16B]">
          {solved ? (isRu ? '✓ Разгадан' : '✓ Solved') : '+40 XP · +20 🪙'}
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
 * Idea #20 (Set 2): Personal Weekly Report Card Modal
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Personal Weekly Report"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#FFFDF8] dark:bg-[#19221D] rounded-3xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl overflow-hidden"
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
              <div className="text-[11px] text-[#2D6A4F] dark:text-[#66BA93] font-semibold">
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

          {/* Word Mastery Tiers Strip (Bronze -> Silver -> Gold -> Master) */}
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
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C] flex items-center justify-between px-1">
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
};
