import React, {useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  Layers,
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
import {pickL} from '../../utils/i18n';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  onClose: () => void;
  onOpenGuidebook: (level: CEFRLevel) => void;
}

interface JumpItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.FC<{className?: string}>;
  action: () => void;
}

export const QuickJumpModal: React.FC<Props> = ({onClose, onOpenGuidebook}) => {
  const {setActiveTab, jumpToBibleChapter, settings, updateSettings} = useApp();
  const lang = settings.uiLang;
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const parsedRefJump = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^([1-3]?\s*[a-zA-Zа-яА-ЯёЁ\u4e00-\u9fff.]+)\s*(\d+)(?::(\d+))?$/);
    if (!match) return null;
    const bookTerm = match[1].toLowerCase().replace(/\./g, '').trim();
    const chapterNum = Math.max(1, parseInt(match[2], 10));
    const verseNum = match[3] ? Math.max(1, parseInt(match[3], 10)) : undefined;
    const foundBook = BIBLE_BOOKS.find(
      (b) =>
        b.nameEn.toLowerCase().startsWith(bookTerm) ||
        b.nameRu.toLowerCase().startsWith(bookTerm) ||
        b.nameZh.includes(bookTerm) ||
        b.shortRu.toLowerCase() === bookTerm
    );
    if (!foundBook) return null;
    const safeCh = Math.min(foundBook.chapters, chapterNum);
    return {book: foundBook, chapter: safeCh, verse: verseNum};
  }, [query]);

  const allItems = useMemo<JumpItem[]>(() => {
    const items: JumpItem[] = [];
    const grpScripture = L('Scripture', 'Писание', '圣经');
    const grpNavigation = L('Navigation', 'Разделы', '导航');
    const grpGuidebooks = L('Guidebooks', 'Справочники', '指南');
    const grpControls = L('Quick Controls', 'Быстрые настройки', '快捷控制');

    if (parsedRefJump) {
      const bookTitle = L(parsedRefJump.book.nameEn, parsedRefJump.book.nameRu, parsedRefJump.book.nameZh);
      items.push({
        id: `direct-ref-${parsedRefJump.book.id}-${parsedRefJump.chapter}`,
        group: grpScripture,
        title: `${L('Open', 'Открыть', '打开')} ${bookTitle} ${parsedRefJump.chapter}${parsedRefJump.verse ? `:${parsedRefJump.verse}` : ''}`,
        subtitle: L(
          `${parsedRefJump.book.nameRu} · Jump directly in Parallel Bible`,
          `${parsedRefJump.book.nameEn} · Открыть в Библии`,
          `${parsedRefJump.book.nameRu} · 在平行圣经中打开`
        ),
        keywords: `${parsedRefJump.book.nameEn} ${parsedRefJump.book.nameRu} ${parsedRefJump.book.nameZh}`,
        icon: BookOpen,
        action: () => {
          jumpToBibleChapter(parsedRefJump.book.id, parsedRefJump.chapter, parsedRefJump.verse);
          onClose();
        },
      });
    }

    // Navigation items
    const navs: Array<{
      tab: 'course' | 'reader' | 'cards' | 'map' | 'games' | 'friends' | 'profile' | 'settings';
      title: string;
      sub: string;
      kw: string;
      icon: React.FC<{className?: string}>;
    }> = [
      {
        tab: 'reader',
        title: L('Parallel Bible Reader', 'Параллельная Библия', '双语平行圣经'),
        sub: L('Read Scripture side-by-side in 1–4 languages', 'Чтение Писания в 1–4 переводах', '多译本对照阅读圣经'),
        kw: 'bible reader библия 圣经',
        icon: BookOpen,
      },
      {
        tab: 'course',
        title: L('Learn · Course Path', 'Обучение · Курс A0–C1', '学习路径 A0–C1'),
        sub: L('Structured CEFR A0–C1 trail & lessons', 'Пошаговый курс русского языка через Писание', '系统圣经俄语分阶课程'),
        kw: 'learn course обучение курс 学习 课程',
        icon: Compass,
      },
      {
        tab: 'cards',
        title: L('Custom Flashcards', 'Мои флешкарточки', '自定义闪卡'),
        sub: L('Paste your own words & practice with RU audio', 'Свои слова, автоударения, перевод и озвучка', '导入词表、双语训练与俄语朗读'),
        kw: 'cards flashcards карточки 闪卡',
        icon: Layers,
      },
      {
        tab: 'games',
        title: L('Mini-Games', 'Игры разума', '圣经小游戏'),
        sub: L('Interactive Russian Scripture brain games', 'Игры для памяти, слуха и лексики', '趣味俄语经文记忆训练游戏'),
        kw: 'games игры 游戏',
        icon: Gamepad2,
      },
      {
        tab: 'map',
        title: L('Interactive Bible Atlas (2D Map)', 'Карта Библии', '圣经互动地图'),
        sub: L('Biblical places, animated journeys & map quiz', 'Библейские места, маршруты и квиз', '圣经地理与历史路线'),
        kw: 'map atlas карта 地图',
        icon: MapPin,
      },
      {
        tab: 'friends',
        title: L('Fellowship & Reading Circles', 'Друзья и кружки чтения', '同伴与读书会'),
        sub: L('Small study groups & shared encouragement', 'Совместное чтение и поддержка', '学习小组与好友榜'),
        kw: 'friends circles друзья кружки 好友 读书会',
        icon: Users,
      },
      {
        tab: 'profile',
        title: L('Learner Profile & Avatar', 'Профиль и герой', '个人档案与成就'),
        sub: L('Level, streaks, avatar studio & achievements', 'Уровень, серия, герой и достижения', '等级、连续天数与徽章'),
        kw: 'profile avatar профиль герой 个人',
        icon: User,
      },
      {
        tab: 'settings',
        title: L('Settings & Offline Audio', 'Настройки и офлайн', '设置与离线包'),
        sub: L('Translations, voice, offline cache & updates', 'Переводы, голос, кэш и обновления', '译本、语音、离线包与更新'),
        kw: 'settings offline updates настройки 离线 设置',
        icon: Settings,
      },
    ];
    for (const n of navs) {
      items.push({
        id: `nav-${n.tab}`,
        group: grpNavigation,
        title: n.title,
        subtitle: n.sub,
        keywords: `${n.tab} ${n.title} ${n.sub} ${n.kw}`,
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
        group: grpGuidebooks,
        title: `${gb.level} ${L('Guidebook', 'Справочник', '指南')} · ${gb.titleEn}`,
        subtitle: `${gb.grammarTitleEn} · ${L('Key words & stress tips', 'Ключевые слова и ударения', '核心词汇与重音规则')}`,
        keywords: `guidebook справочник 指南 ${gb.level} ${gb.titleEn} ${gb.grammarTitleEn}`,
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
        group: grpControls,
        title: settings.showStressMarks
          ? L('Hide Russian Stress Marks', 'Скрыть русские ударения', '隐藏俄语重音符号')
          : L('Show Russian Stress Marks', 'Показать русские ударения', '显示俄语重音符号'),
        subtitle: `${L('Currently', 'Сейчас', '当前')} ${settings.showStressMarks ? L('On', 'Вкл', '开') : L('Off', 'Выкл', '关')}`,
        keywords: 'stress accent ударение marks toggle 重音',
        icon: Sparkles,
        action: () => {
          updateSettings({showStressMarks: !settings.showStressMarks});
          onClose();
        },
      },
      {
        id: 'ctrl-phonetics',
        group: grpControls,
        title: settings.showPhonetics
          ? L('Hide Latin Phonetics', 'Скрыть транскрипцию', '隐藏拉丁音标')
          : L('Show Latin Phonetics', 'Показать транскрипцию', '显示拉丁音标'),
        subtitle: `${L('Currently', 'Сейчас', '当前')} ${settings.showPhonetics ? L('On', 'Вкл', '开') : L('Off', 'Выкл', '关')}`,
        keywords: 'phonetics transliteration транскрипция 音标',
        icon: Sparkles,
        action: () => {
          updateSettings({showPhonetics: !settings.showPhonetics});
          onClose();
        },
      },
      {
        id: 'ctrl-theme',
        group: grpControls,
        title: settings.theme === 'dark'
          ? L('Switch to Light Theme', 'Включить светлую тему', '切换为浅色主题')
          : L('Switch to Dark Theme', 'Включить тёмную тему', '切换为深色主题'),
        subtitle: L('Instant appearance switch', 'Мгновенное переключение темы', '立即切换界面配色'),
        keywords: 'theme dark light тема 主题',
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
        group: grpScripture,
        title: L(`${b.nameEn} (${b.nameRu})`, `${b.nameRu} (${b.nameEn})`, `${b.nameZh} (${b.nameRu})`),
        subtitle: `${
          b.testament === 'OT'
            ? L('Old Testament', 'Ветхий Завет', '旧约')
            : L('New Testament', 'Новый Завет', '新约')
        } · ${b.chapters} ${L('chapters', 'гл.', '章')}`,
        keywords: `${b.nameEn} ${b.nameRu} ${b.nameZh} ${b.shortRu} bible scripture`,
        icon: BookOpen,
        action: () => {
          jumpToBibleChapter(b.id, 1);
          onClose();
        },
      });
    }

    return items;
  }, [parsedRefJump, lang, settings.showStressMarks, settings.showPhonetics, settings.theme, jumpToBibleChapter, onClose, setActiveTab, onOpenGuidebook, updateSettings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const grpScripture = L('Scripture', 'Писание', '圣经');
    if (!q) {
      return allItems
        .filter((item) => item.group !== grpScripture || item.id.startsWith('direct-') || ['book-43', 'book-19', 'book-40', 'book-1'].includes(item.id))
        .slice(0, 12);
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
  }, [allItems, query, lang]);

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
        aria-label={L('Quick Jump Command Palette', 'Быстрый переход', '快速跳转')}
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
            placeholder={L(
              'Jump to verse (John 3, Psalm 23), Map, Cards, or setting...',
              'Перейти к стиху (Иоанна 3, Псалтирь 23), Карте, Играм...',
              '搜索经文 (约翰福音 3 / John 3)、地图、闪卡或设置...'
            )}
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-[#8A948C]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={L('Close Quick Jump', 'Закрыть', '关闭')}
            className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#6B766C] dark:text-[#98A69C]">
              {L(
                `No matches for “${query}”. Try typing a Bible reference like John 3 or Psalm 150.`,
                `Ничего не найдено по запросу «${query}». Попробуйте, например: Иоанна 3 или Псалтирь 23.`,
                `未找到“${query}”。试试输入圣经章节，例如：约翰福音 3 或 Psalm 23。`
              )}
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
          <span>{L('Use ↑ ↓ arrows and Enter to jump', 'Стрелки ↑ ↓ и Enter для перехода', '使用 ↑ ↓ 方向键与 Enter 跳转')}</span>
          <span className="font-mono">{L('Esc to close', 'Esc — закрыть', 'Esc 关闭')}</span>
        </div>
      </motion.div>
    </motion.div>
  );
};
