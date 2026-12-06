import React, {useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  History,
  Layers,
  Loader2,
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
import {BIBLE_BOOKS, formatVerseRef, getBookLangForTranslation} from '../../data/books';
import {COURSE_NODES} from '../../data/curriculum365';
import {GAMES_CATALOG} from '../../data/gamesCatalog';
import {UNIT_GUIDEBOOKS} from '../../data/unitGuidebooks';
import {searchBollsBibleFull} from '../../services/bibleRepository';
import {useApp} from '../../store/AppContext';
import {CEFRLevel} from '../../types';
import {pickL} from '../../utils/i18n';
import {
  matchesBibleBookQuery,
  normalizeSearchField,
  parseQuickBibleReference,
  pickSearchTranslationOrder,
} from '../../utils/quickSearch';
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
  priority?: number;
}

interface BibleVerseSearchItem {
  book: number;
  chapter: number;
  verse: number;
  text: string;
  translation: string;
}

export const QuickJumpModal: React.FC<Props> = ({onClose, onOpenGuidebook}) => {
  const {setActiveTab, jumpToBibleChapter, settings, updateSettings, customFlashcards} = useApp();
  const lang = settings.uiLang;
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [bibleHits, setBibleHits] = useState<BibleVerseSearchItem[]>([]);
  const [bibleTotal, setBibleTotal] = useState(0);
  const [bibleSearching, setBibleSearching] = useState(false);
  const [bibleTrUsed, setBibleTrUsed] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const parsedRefJump = useMemo(() => parseQuickBibleReference(query), [query]);

  // Full 66-book Bible verse search across EN / RU / ZH (debounced)
  useEffect(() => {
    const trimmed = query.trim();
    const hasCjk = /[\u4e00-\u9fff]/.test(trimmed);
    const shouldSearchText =
      trimmed.length >= 2 || (hasCjk && trimmed.length >= 1);

    if (!shouldSearchText) {
      setBibleHits([]);
      setBibleTotal(0);
      setBibleSearching(false);
      setBibleTrUsed('');
      return;
    }

    let cancelled = false;
    setBibleSearching(true);

    const timer = window.setTimeout(async () => {
      try {
        const order = pickSearchTranslationOrder(
          trimmed,
          settings.ruTranslation,
          settings.parallelTranslation,
          settings.thirdTranslation
        );
        let chosenHits: BibleVerseSearchItem[] = [];
        let chosenTotal = 0;
        let chosenTr = order[0] || 'BTI';

        for (const tr of order) {
          const res = await searchBollsBibleFull(tr, trimmed, 'all', 10);
          if (cancelled) return;
          if (res.hits.length > 0) {
            chosenHits = res.hits.slice(0, 8).map((h) => ({...h, translation: tr}));
            chosenTotal = res.stats.total || res.hits.length;
            chosenTr = tr;
            break;
          }
        }

        if (!cancelled) {
          setBibleHits(chosenHits);
          setBibleTotal(chosenTotal);
          setBibleTrUsed(chosenTr);
        }
      } catch {
        if (!cancelled) {
          setBibleHits([]);
          setBibleTotal(0);
        }
      } finally {
        if (!cancelled) setBibleSearching(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, settings.ruTranslation, settings.parallelTranslation, settings.thirdTranslation]);

  const staticItems = useMemo<JumpItem[]>(() => {
    const items: JumpItem[] = [];
    const grpScripture = L('Scripture', 'Писание', '圣经');
    const grpNavigation = L('Sections', 'Разделы', '导航');
    const grpGames = L('Games', 'Игры', '游戏');
    const grpCourse = L('Course', 'Курс', '课程');
    const grpCards = L('My Flashcards', 'Карточки', '我的闪卡');
    const grpGuidebooks = L('Guidebooks', 'Справочники', '指南');
    const grpControls = L('Settings', 'Настройки', '设置');

    if (parsedRefJump) {
      const bookTitle = L(parsedRefJump.book.nameEn, parsedRefJump.book.nameRu, parsedRefJump.book.nameZh);
      items.push({
        id: `direct-ref-${parsedRefJump.book.id}-${parsedRefJump.chapter}-${parsedRefJump.verse ?? 0}`,
        group: grpScripture,
        priority: 100,
        title: `${L('Open', 'Открыть', '打开')} ${bookTitle} ${parsedRefJump.chapter}${parsedRefJump.verse ? `:${parsedRefJump.verse}` : ''}`,
        subtitle: L(
          `${parsedRefJump.book.nameRu} · Jump directly in Bible`,
          `${parsedRefJump.book.nameEn} · Открыть сразу в Библии`,
          `${parsedRefJump.book.nameRu} · 立即在圣经中打开`
        ),
        keywords: `${parsedRefJump.book.nameEn} ${parsedRefJump.book.nameRu} ${parsedRefJump.book.nameZh} ${parsedRefJump.book.shortRu}`,
        icon: BookOpen,
        action: () => {
          jumpToBibleChapter(parsedRefJump.book.id, parsedRefJump.chapter, parsedRefJump.verse);
          onClose();
        },
      });
    }

    // Core navigation sections
    const navs: Array<{
      id: string;
      tab: 'course' | 'reader' | 'cards' | 'map' | 'games' | 'friends' | 'profile' | 'settings' | 'updates';
      title: string;
      sub: string;
      kw: string;
      icon: React.FC<{className?: string}>;
    }> = [
      {
        id: 'nav-reader',
        tab: 'reader',
        title: L('Parallel Bible', 'Библия', '双语平行圣经'),
        sub: L('Read Scripture in RU / EN / ZH (BTI, NIV, ESV, BSB, CUV)', 'Чтение Писания на русском, английском и китайском', '多译本对照阅读圣经'),
        kw: 'bible reader scripture библия писание читать 圣经 阅读',
        icon: BookOpen,
      },
      {
        id: 'nav-cards',
        tab: 'cards',
        title: L('Flashcards & Folders', 'Карточки и папки слов', '单词闪卡与文件夹'),
        sub: L('Add your words in any format, auto stress & EN/ZH', 'Свои слова, автоударения, перевод и озвучка', '导入词表、俄语重音与朗读'),
        kw: 'cards flashcards deck folders карточки слова папка 闪卡 单词 文件夹',
        icon: Layers,
      },
      {
        id: 'nav-games',
        tab: 'games',
        title: L('Mini-Games & Atlas', 'Игры и карта Библии', '圣经游戏与地图'),
        sub: L('Brain games, audio training, random verse & Bible map', 'Игры для памяти и слуха, случайный стих и карта', '俄语脑力游戏、随机经文与地图'),
        kw: 'games mini games игры тренировка память слух 游戏 练习',
        icon: Gamepad2,
      },
      {
        id: 'nav-course',
        tab: 'course',
        title: L('Learn · Course A0–C1', 'Курс обучения A0–C1', '学习路径 A0–C1'),
        sub: L('Step-by-step Biblical Russian path', 'Пошаговый курс русского языка через Писание', '系统圣经俄语分阶课程'),
        kw: 'learn course path cefr обучение курс уроки алфавит 学习 课程',
        icon: Compass,
      },
      {
        id: 'nav-map',
        tab: 'map',
        title: L('Bible Atlas (Map)', 'Карта Библии', '圣经互动地图'),
        sub: L('Biblical cities, routes & geography quiz', 'Библейские города, маршруты и квиз', '圣经地理与历史路线'),
        kw: 'map atlas geography places карта география маршруты 地图 地理',
        icon: MapPin,
      },
      {
        id: 'nav-friends',
        tab: 'friends',
        title: L('Fellowship & Circles', 'Друзья и общение', '同伴与读书会'),
        sub: L('Friends, reading circles & leaderboard', 'Друзья, кружки чтения и таблица лидеров', '好友榜与读书小组'),
        kw: 'friends circles community друзья кружки общение 好友 读书会',
        icon: Users,
      },
      {
        id: 'nav-profile',
        tab: 'profile',
        title: L('Profile & Daily Verse', 'Профиль и секретный стих', '个人主页与每日经文'),
        sub: L('Level, avatar, daily verse & progress', 'Уровень, герой, стих дня и статистика', '等级、头像、每日金句与成就'),
        kw: 'profile avatar stats verse профиль герой статистика стих дня 个人 档案',
        icon: User,
      },
      {
        id: 'nav-settings',
        tab: 'settings',
        title: L('Settings & Offline', 'Настройки и офлайн', '设置与离线包'),
        sub: L('UI language, Bible translations, voice & offline cache', 'Язык, переводы Библии, голос и офлайн-пакеты', '语言、译本、语音与离线包'),
        kw: 'settings preferences language voice offline настройки язык голос офлайн 设置 语言 语音',
        icon: Settings,
      },
      {
        id: 'nav-updates',
        tab: 'updates',
        title: L('Release Chronicle & Updates', 'Обновления и история версий', '更新日志与版本记录'),
        sub: L('Full changelog & compressed dataset manifest', 'Полная история улучшений и состав офлайн-баз', '完整更新记录与数据包清单'),
        kw: 'updates changelog release history обновления история версии 更新 日志',
        icon: History,
      },
    ];
    for (const n of navs) {
      items.push({
        id: n.id,
        group: grpNavigation,
        priority: 40,
        title: n.title,
        subtitle: n.sub,
        keywords: `${n.tab} ${n.title} ${n.sub} ${n.kw}`,
        icon: n.icon,
        action: () => {
          setActiveTab(n.tab);
          if (n.tab === 'updates') {
            window.setTimeout(() => {
              document.getElementById('settings-updates')?.scrollIntoView({behavior: 'smooth', block: 'start'});
            }, 140);
          }
          onClose();
        },
      });
    }

    // All Mini-Games
    for (const g of GAMES_CATALOG) {
      const title = L(g.titleEn, g.titleRu, g.titleZh);
      const skill = L(g.skillEn, g.skillRu, g.skillZh);
      const desc = L(g.descEn, g.descRu, g.descZh);
      items.push({
        id: `game-${g.id}`,
        group: grpGames,
        priority: 35,
        title,
        subtitle: `${skill} · ${desc}`,
        keywords: `${g.titleEn} ${g.titleRu} ${g.titleZh} ${g.skillEn} ${g.skillRu} ${g.skillZh} ${g.descEn} ${g.descRu} ${g.descZh}`,
        icon: Gamepad2,
        action: () => {
          try {
            window.sessionStorage.setItem('slovo_pending_game_id', g.id);
          } catch {
            // Ignore storage errors
          }
          setActiveTab('games');
          onClose();
        },
      });
    }

    // Course Path Circles & Key Words
    for (const node of COURSE_NODES) {
      items.push({
        id: `course-${node.id}`,
        group: grpCourse,
        priority: 25,
        title: `${node.level} · ${L(node.titleEn, node.titleRu, node.titleEn)}`,
        subtitle: `${node.keyWordsRu.join(', ')} · ${node.subtitleEn}`,
        keywords: `${node.level} ${node.titleEn} ${node.titleRu} ${node.subtitleEn} ${node.keyWordsRu.join(' ')}`,
        icon: Compass,
        action: () => {
          setActiveTab('course');
          onClose();
        },
      });
    }

    // Custom Flashcards Folders + Cards (searchable in EN / RU / ZH without stress)
    const seenDecks = new Set<string>();
    for (const card of customFlashcards) {
      const dName = (card.deckName || '').trim();
      if (dName && !seenDecks.has(dName.toLowerCase())) {
        seenDecks.add(dName.toLowerCase());
        items.push({
          id: `deck-${dName}`,
          group: grpCards,
          priority: 30,
          title: dName,
          subtitle: L('Open flashcard folder', 'Открыть папку карточек', '打开词组文件夹'),
          keywords: `${dName} folder папка 文件夹 flashcards карточки`,
          icon: Layers,
          action: () => {
            setActiveTab('cards');
            onClose();
          },
        });
      }
      items.push({
        id: `card-${card.id}`,
        group: grpCards,
        priority: 20,
        title: `${card.front} — ${card.back}`,
        subtitle: [card.thirdLang, dName, card.note].filter(Boolean).join(' · ') || L('Saved Flashcard', 'Карточка', '已存词卡'),
        keywords: `${card.front} ${card.back} ${card.thirdLang ?? ''} ${dName} ${card.note ?? ''}`,
        icon: Layers,
        action: () => {
          setActiveTab('cards');
          onClose();
        },
      });
    }

    // CEFR Guidebooks
    for (const gb of Object.values(UNIT_GUIDEBOOKS)) {
      items.push({
        id: `gb-${gb.level}`,
        group: grpGuidebooks,
        priority: 22,
        title: `${gb.level} ${L('Guidebook', 'Справочник', '指南')} · ${gb.titleEn}`,
        subtitle: `${gb.grammarTitleEn} · ${gb.keyVocab.map((v) => v.ru).join(', ')}`,
        keywords: `guidebook справочник 指南 ${gb.level} ${gb.titleEn} ${gb.grammarTitleEn} ${gb.keyVocab.map((v) => `${v.ru} ${v.en}`).join(' ')}`,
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
        priority: 15,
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
        priority: 15,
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
        id: 'ctrl-pinyin',
        group: grpControls,
        priority: 15,
        title: settings.showChinesePinyin
          ? L('Hide Chinese Pinyin', 'Скрыть китайский пиньинь', '隐藏中文拼音')
          : L('Show Chinese Pinyin', 'Показать китайский пиньинь', '显示中文拼音'),
        subtitle: `${L('Currently', 'Сейчас', '当前')} ${settings.showChinesePinyin ? L('On', 'Вкл', '开') : L('Off', 'Выкл', '关')}`,
        keywords: 'pinyin chinese пиньинь китайский 拼音 中文',
        icon: Sparkles,
        action: () => {
          updateSettings({showChinesePinyin: !settings.showChinesePinyin});
          onClose();
        },
      },
      {
        id: 'ctrl-theme',
        group: grpControls,
        priority: 15,
        title:
          settings.theme === 'dark'
            ? L('Switch to Light Theme', 'Включить светлую тему', '切换为浅色主题')
            : L('Switch to Dark Theme', 'Включить тёмную тему', '切换为深色主题'),
        subtitle: L('Instant appearance switch', 'Мгновенное переключение темы', '立即切换界面配色'),
        keywords: 'theme dark light тема 主题 深色 浅色',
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
        priority: 32,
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
  }, [
    parsedRefJump,
    lang,
    customFlashcards,
    settings.showStressMarks,
    settings.showPhonetics,
    settings.showChinesePinyin,
    settings.theme,
    jumpToBibleChapter,
    onClose,
    setActiveTab,
    onOpenGuidebook,
    updateSettings,
  ]);

  // Combine synchronous site-wide matches + live 66-book Bible verse matches
  const filtered = useMemo<JumpItem[]>(() => {
    const rawQ = query.trim();
    const normQ = normalizeSearchField(rawQ);
    const grpVerseText = bibleTrUsed
      ? `${L('Bible', 'Библия', '经文')} · ${bibleTrUsed}`
      : L('Bible Verse', 'Стих Библии', '圣经经文');

    const verseItems: JumpItem[] = bibleHits.map((hit, idx) => {
      const bookLang = getBookLangForTranslation(hit.translation);
      const refText = formatVerseRef(hit.book, hit.chapter, hit.verse, bookLang);
      return {
        id: `bible-hit-${hit.translation}-${hit.book}-${hit.chapter}-${hit.verse}-${idx}`,
        group: grpVerseText,
        priority: 50,
        title: refText,
        subtitle: hit.text,
        keywords: hit.text,
        icon: BookOpen,
        action: () => {
          jumpToBibleChapter(hit.book, hit.chapter, hit.verse);
          onClose();
        },
      };
    });

    if (!normQ) {
      return staticItems
        .filter((item) => item.id.startsWith('nav-') || ['book-43', 'book-19', 'book-40', 'book-1'].includes(item.id))
        .slice(0, 12);
    }

    const matchedStatic = staticItems
      .filter((item) => {
        if (item.id.startsWith('direct-')) return true;
        if (item.id.startsWith('book-')) {
          const idNum = Number(item.id.replace('book-', ''));
          const b = BIBLE_BOOKS.find((x) => x.id === idNum);
          if (b && matchesBibleBookQuery(b, rawQ)) return true;
        }
        return (
          normalizeSearchField(item.title).includes(normQ) ||
          normalizeSearchField(item.subtitle).includes(normQ) ||
          normalizeSearchField(item.keywords).includes(normQ)
        );
      })
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

    // Order: Direct Ref Jump -> Books & Sections/Games/Cards (top 8) -> Live Bible Verses (top 8)
    const directAndBooks = matchedStatic.filter((i) => i.id.startsWith('direct-') || i.id.startsWith('book-')).slice(0, 4);
    const siteHits = matchedStatic.filter((i) => !i.id.startsWith('direct-') && !i.id.startsWith('book-')).slice(0, 8);

    // If user typed a pure Bible ref like "John 3:16", prioritize direct ref first, otherwise blend cleanly
    if (parsedRefJump) {
      return [...directAndBooks, ...verseItems, ...siteHits].slice(0, 18);
    }
    return [...directAndBooks, ...siteHits, ...verseItems].slice(0, 18);
  }, [staticItems, bibleHits, bibleTrUsed, query, parsedRefJump, lang, jumpToBibleChapter, onClose]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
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
      className="fixed inset-0 z-50 flex items-start justify-center pt-[6vh] sm:pt-[9vh] bg-black/50 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={L('Search Bible & App', 'Поиск по Библии и сайту', '搜索全本圣经与功能')}
        initial={{opacity: 0, scale: 0.96, y: -10}}
        animate={{opacity: 1, scale: 1, y: 0}}
        transition={{type: 'spring', stiffness: 400, damping: 28}}
        className="w-full max-w-2xl surface-card overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#EFE7D4] dark:border-[#25312A]">
          {bibleSearching ? (
            <Loader2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0 animate-spin" />
          ) : (
            <Search className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={L(
              'Search any verse (John 3:16, grace, Yahweh), flashcards, games, or settings...',
              'Стих (Ин 3:16), слово в Библии (благодать, Яхве), карточка, игра...',
              '搜索经文 (约3:16 / 恩典)、单词卡、游戏或设置...'
            )}
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-[#8A948C] min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={L('Clear search', 'Очистить', '清空')}
              className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#6B766C] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={L('Close', 'Закрыть', '关闭')}
            className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live 66-book Bible match summary strip when verse search runs */}
        {query.trim().length >= 2 && (bibleTotal > 0 || bibleSearching) && (
          <div className="px-4 py-1.5 bg-[#F8F3E8] dark:bg-[#151D19] border-b border-[#EFE7D4] dark:border-[#25312A] flex items-center justify-between text-[11px] text-[#5C665E] dark:text-[#98A69C] tabular-nums">
            <span>
              {bibleSearching
                ? L('Searching 66 books...', 'Поиск по всем 66 книгам Библии...', '正在检索 66 卷圣经...')
                : L(
                    `Found ${bibleTotal} verses in ${bibleTrUsed}`,
                    `Найдено стихов в ${bibleTrUsed}: ${bibleTotal}`,
                    `在 ${bibleTrUsed} 中共找到 ${bibleTotal} 节经文`
                  )}
            </span>
          </div>
        )}

        <div className="max-h-[60vh] max-h-[60dvh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#6B766C] dark:text-[#98A69C]">
              {bibleSearching
                ? L('Searching Bible & app...', 'Ищем по Библии и разделам сайта...', '正在搜索...')
                : L(
                    `No matches for “${query}”. Try a word like "grace", "John 3:16", or a flashcard word.`,
                    `Ничего не найдено по запросу «${query}». Попробуйте: Ин 3:16, благодать, Яхве или слово из карточки.`,
                    `未找到“${query}”。试试输入“恩典”、“约3:16”或卡片中的词。`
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
                      <div className="text-xs text-[#6B766C] dark:text-[#98A69C] line-clamp-2 sm:truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#7D877E] shrink-0 hidden sm:inline">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#EFE7D4] dark:border-[#25312A] bg-[#FCF9F2] dark:bg-[#141A17] flex items-center justify-between text-[11px] text-[#6B766C] dark:text-[#98A69C]">
          <span>{L('Use ↑ ↓ arrows and Enter to open', 'Стрелки ↑ ↓ и Enter для перехода', '使用 ↑ ↓ 方向键与 Enter 打开')}</span>
          <span className="font-mono hidden sm:inline">{L('Esc to close', 'Esc — закрыть', 'Esc 关闭')}</span>
        </div>
      </motion.div>
    </motion.div>
  );
};
