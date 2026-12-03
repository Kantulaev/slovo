import React, {useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  MapPin,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import {BIBLE_BOOKS} from '../../data/books';
import {UNIT_GUIDEBOOKS} from '../../data/unitGuidebooks';
import {useApp} from '../../store/AppContext';
import {CEFRLevel} from '../../types';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  onClose: () => void;
  onOpenGuidebook: (level: CEFRLevel) => void;
}

interface JumpItem {
  id: string;
  group: 'Scripture' | 'Guidebooks' | 'Navigation' | 'Quick Controls';
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.FC<{className?: string}>;
  action: () => void;
}

export const QuickJumpModal: React.FC<Props> = ({onClose, onOpenGuidebook}) => {
  const {setActiveTab, jumpToBibleChapter, settings, updateSettings} = useApp();
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const parsedRefJump = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^([1-3]?\s*[a-zA-Zа-яА-ЯёЁ.]+)\s+(\d+)(?::(\d+))?$/);
    if (!match) return null;
    const bookTerm = match[1].toLowerCase().replace(/\./g, '').trim();
    const chapterNum = Math.max(1, parseInt(match[2], 10));
    const verseNum = match[3] ? Math.max(1, parseInt(match[3], 10)) : undefined;
    const foundBook = BIBLE_BOOKS.find(
      (b) =>
        b.nameEn.toLowerCase().startsWith(bookTerm) ||
        b.nameRu.toLowerCase().startsWith(bookTerm) ||
        b.shortRu.toLowerCase() === bookTerm
    );
    if (!foundBook) return null;
    const safeCh = Math.min(foundBook.chapters, chapterNum);
    return {book: foundBook, chapter: safeCh, verse: verseNum};
  }, [query]);

  const allItems = useMemo<JumpItem[]>(() => {
    const items: JumpItem[] = [];

    if (parsedRefJump) {
      items.push({
        id: `direct-ref-${parsedRefJump.book.id}-${parsedRefJump.chapter}`,
        group: 'Scripture',
        title: `Open ${parsedRefJump.book.nameEn} ${parsedRefJump.chapter}${parsedRefJump.verse ? `:${parsedRefJump.verse}` : ''}`,
        subtitle: `${parsedRefJump.book.nameRu} · Jump directly in Parallel Bible`,
        keywords: `${parsedRefJump.book.nameEn} ${parsedRefJump.book.nameRu}`,
        icon: BookOpen,
        action: () => {
          jumpToBibleChapter(parsedRefJump.book.id, parsedRefJump.chapter, parsedRefJump.verse);
          onClose();
        },
      });
    }

    // Navigation items
    const navs: Array<{tab: 'course' | 'reader' | 'map' | 'games' | 'friends' | 'profile' | 'settings'; title: string; sub: string; icon: React.FC<{className?: string}>}> = [
      {tab: 'course', title: 'Learn · Course Path', sub: 'Structured CEFR A0–C1 trail & lessons', icon: Compass},
      {tab: 'reader', title: 'Parallel Bible Reader', sub: 'Read Russian Scripture side-by-side', icon: BookOpen},
      {tab: 'map', title: 'Interactive Bible Atlas (2D Map)', sub: '56 Biblical places, animated journeys & map quiz', icon: MapPin},
      {tab: 'games', title: 'Mini-Games & Daily Mix', sub: '12 interactive Russian Scripture games', icon: Gamepad2},
      {tab: 'friends', title: 'Fellowship & Reading Circles', sub: 'Small study groups & friend leaderboard', icon: Users},
      {tab: 'profile', title: 'Learner Profile & Avatar', sub: 'Level, streaks, avatar studio & share card', icon: User},
      {tab: 'settings', title: 'Settings & Offline Audio', sub: 'Translations, voice, cache & backup', icon: Settings},
    ];
    for (const n of navs) {
      items.push({
        id: `nav-${n.tab}`,
        group: 'Navigation',
        title: n.title,
        subtitle: n.sub,
        keywords: `${n.tab} ${n.title} ${n.sub}`,
        icon: n.icon,
        action: () => {
          setActiveTab(n.tab);
          onClose();
        },
      });
    }

    // CEFR Guidebooks
    for (const gb of Object.values(UNIT_GUIDEBOOKS)) {
      items.push({
        id: `gb-${gb.level}`,
        group: 'Guidebooks',
        title: `${gb.level} Guidebook · ${gb.titleEn}`,
        subtitle: `${gb.grammarTitleEn} · Key words & stress tips`,
        keywords: `guidebook ${gb.level} ${gb.titleEn} ${gb.grammarTitleEn} grammar`,
        icon: GraduationCap,
        action: () => {
          onClose();
          onOpenGuidebook(gb.level);
        },
      });
    }

    // Quick Controls
    items.push(
      {
        id: 'ctrl-stress',
        group: 'Quick Controls',
        title: settings.showStressMarks ? 'Hide Russian Stress Marks' : 'Show Russian Stress Marks',
        subtitle: `Currently ${settings.showStressMarks ? 'On' : 'Off'} across lessons & Bible`,
        keywords: 'stress accent ударение marks toggle',
        icon: Sparkles,
        action: () => {
          updateSettings({showStressMarks: !settings.showStressMarks});
          onClose();
        },
      },
      {
        id: 'ctrl-phonetics',
        group: 'Quick Controls',
        title: settings.showPhonetics ? 'Hide Latin Phonetics' : 'Show Latin Phonetics',
        subtitle: `Currently ${settings.showPhonetics ? 'On' : 'Off'}`,
        keywords: 'phonetics transliteration pronunciation toggle',
        icon: Sparkles,
        action: () => {
          updateSettings({showPhonetics: !settings.showPhonetics});
          onClose();
        },
      },
      {
        id: 'ctrl-theme',
        group: 'Quick Controls',
        title: settings.theme === 'dark' ? 'Switch to Light Linen Theme' : 'Switch to Dark Sanctuary Theme',
        subtitle: 'Instant appearance switch',
        keywords: 'theme dark light mode night appearance',
        icon: settings.theme === 'dark' ? Sun : Moon,
        action: () => {
          updateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'});
          onClose();
        },
      }
    );

    // Bible books
    for (const b of BIBLE_BOOKS) {
      items.push({
        id: `book-${b.id}`,
        group: 'Scripture',
        title: `${b.nameEn} (${b.nameRu})`,
        subtitle: `${b.testament === 'OT' ? 'Old Testament' : 'New Testament'} · ${b.chapters} chapters`,
        keywords: `${b.nameEn} ${b.nameRu} ${b.shortRu} bible scripture`,
        icon: BookOpen,
        action: () => {
          jumpToBibleChapter(b.id, 1);
          onClose();
        },
      });
    }

    return items;
  }, [parsedRefJump, settings.showStressMarks, settings.showPhonetics, settings.theme, jumpToBibleChapter, onClose, setActiveTab, onOpenGuidebook, updateSettings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return allItems.filter((item) => item.group !== 'Scripture' || item.id.startsWith('direct-') || ['book-43', 'book-19', 'book-40', 'book-1'].includes(item.id)).slice(0, 12);
    }
    return allItems
      .filter(
        (item) =>
          item.id.startsWith('direct-') ||
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [allItems, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[selectedIdx]) {
      e.preventDefault();
      playTapSound();
      filtered[selectedIdx].action();
    }
  };

  return (
    <motion.div
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[10vh] bg-black/50 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Jump Command Palette"
        initial={{opacity: 0, scale: 0.96, y: -10}}
        animate={{opacity: 1, scale: 1, y: 0}}
        transition={{type: 'spring', stiffness: 400, damping: 28}}
        className="w-full max-w-xl surface-card overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#EFE7D4] dark:border-[#25312A]">
          <Search className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to verse (e.g. John 3, Psalm 23), Map, Guidebook, or setting..."
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-[#8A948C]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Jump"
            className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#6B766C] dark:text-[#98A69C]">
              No matches for “{query}”. Try typing a Bible reference like <strong>John 3</strong> or <strong>Ps 150</strong>.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    playTapSound();
                    item.action();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                    active
                      ? 'bg-[#EBF5EE] dark:bg-[#172D23] text-[#1D4835] dark:text-[#A5DFC1]'
                      : 'hover:bg-[#F7F1E4] dark:hover:bg-[#151C18]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#FCF9F2] dark:bg-[#151C18] border border-[#EAE1CE] dark:border-[#2C3630] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{item.title}</div>
                      <div className="text-xs text-[#6B766C] dark:text-[#98A69C] truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#7D877E] shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#EFE7D4] dark:border-[#25312A] bg-[#FCF9F2] dark:bg-[#141A17] flex items-center justify-between text-[11px] text-[#6B766C] dark:text-[#98A69C]">
          <span>Use ↑ ↓ arrows and Enter to jump</span>
          <span className="font-mono">Esc to close</span>
        </div>
      </motion.div>
    </motion.div>
  );
};
