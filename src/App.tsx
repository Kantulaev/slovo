import React, {Suspense, lazy, useEffect, useRef} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {Loader2} from 'lucide-react';
import {useApp} from './store/AppContext';
import {AppShell} from './components/layout/AppShell';
import {ErrorBoundary} from './components/common/ErrorBoundary';
import {AppTab} from './types';
// Primary & secondary views with resilient lazy loading & idle pre-warming
const loadCoursePathView = () =>
  import('./components/course/CoursePathView').then((m) => ({default: m.CoursePathView}));
const loadParallelBibleView = () =>
  import('./components/reader/ParallelBibleView').then((m) => ({default: m.ParallelBibleView}));
const loadBibleMapView = () =>
  import('./components/map/BibleMapView').then((m) => ({default: m.BibleMapView}));
const loadGameHubView = () =>
  import('./components/games/GameHubView').then((m) => ({default: m.GameHubView}));
const loadCustomFlashcardsGame = () =>
  import('./components/games/CustomFlashcardsGame').then((m) => ({default: m.CustomFlashcardsGame}));
const loadProfileView = () =>
  import('./components/profile/ProfileView').then((m) => ({default: m.ProfileView}));

const CoursePathView = lazy(loadCoursePathView);
const ParallelBibleView = lazy(loadParallelBibleView);
const BibleMapView = lazy(loadBibleMapView);
const GameHubView = lazy(loadGameHubView);
const CustomFlashcardsView = lazy(loadCustomFlashcardsGame);
const ProfileView = lazy(loadProfileView);

const TabFallback: React.FC = () => (
  <div className="space-y-4 py-4">
    <div className="h-9 w-64 rounded-xl skeleton-shimmer" />
    <div className="surface-card p-6 space-y-3">
      <div className="h-4 w-3/4 rounded-lg skeleton-shimmer" />
      <div className="h-4 w-1/2 rounded-lg skeleton-shimmer" />
      <div className="h-24 w-full rounded-xl skeleton-shimmer" />
    </div>
  </div>
);

export default function App() {
  const {ready, activeTab, setActiveTab, joinReadingCircle, jumpToBibleChapter, readerTarget, settings} =
    useApp();
  const prevTabRef = useRef<AppTab>(activeTab);
  const suppressNextScrollTopRef = useRef(false);

  // Keep <html lang="..."> and document.title dynamically synced for accessibility & SEO
  useEffect(() => {
    const lang = settings.uiLang || 'ru';
    document.documentElement.lang = lang;
    const baseTitle = 'СЛОВО — Русский язык через Библию';
    const sectionTitles: Record<AppTab, {ru: string; en: string; zh: string}> = {
      course: {ru: 'Путь обучения A0–C1', en: 'Learn Path A0–C1', zh: '学习路径 A0–C1'},
      reader: {ru: 'Параллельная Библия', en: 'Parallel Bible Reader', zh: '双语平行圣经'},
      cards: {ru: 'Мои флешкарточки', en: 'Custom Flashcards', zh: '自定义闪卡'},
      map: {ru: 'Библейский Атлас 2D', en: 'Interactive Bible Atlas', zh: '圣经历史地图'},
      games: {ru: 'Игры разума', en: 'Brain Gym Mini-Games', zh: '圣经俄语小游戏'},
      profile: {ru: 'Профиль и достижения', en: 'Profile & Mastery', zh: '个人档案与成就'},
      friends: {ru: 'Сообщество и кружки', en: 'Fellowship & Circles', zh: '同伴与读书会'},
      updates: {ru: 'Летопись обновлений', en: 'Updates Chronicle', zh: '更新日志'},
      settings: {ru: 'Настройки и офлайн', en: 'Settings & Offline', zh: '设置与离线包'},
    };
    const sub = sectionTitles[activeTab]?.[lang] ?? sectionTitles.reader.ru;
    document.title = activeTab === 'reader' ? baseTitle : `${sub} · ${baseTitle}`;
  }, [activeTab, settings.uiLang]);

  // Optional ?tab=course|reader|map|games|updates|friends|profile|settings, ?book=&chapter=&verse=, and ?circle=CODE deep-link support
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as AppTab | null;
    const bookParam = Number(params.get('book'));
    const chapterParam = Number(params.get('chapter'));
    const verseParam = Number(params.get('verse'));

    if (
      Number.isInteger(bookParam) &&
      bookParam >= 1 &&
      bookParam <= 66 &&
      Number.isInteger(chapterParam) &&
      chapterParam >= 1
    ) {
      suppressNextScrollTopRef.current = true;
      jumpToBibleChapter(
        bookParam,
        chapterParam,
        Number.isInteger(verseParam) && verseParam >= 1 ? verseParam : 1
      );
      params.delete('tab');
      params.delete('book');
      params.delete('chapter');
      params.delete('verse');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    } else if (
      tabParam &&
      ['course', 'reader', 'cards', 'map', 'games', 'updates', 'friends', 'profile', 'settings'].includes(
        tabParam
      )
    ) {
      setActiveTab(tabParam);
    }
    const circleCode = params.get('circle');
    if (circleCode && circleCode.trim().length >= 4) {
      joinReadingCircle(circleCode);
      setActiveTab('friends');
      params.delete('circle');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
    const shortShareParam = params.get('s');
    if (shortShareParam && /^[A-Za-z0-9]{5,12}$/.test(shortShareParam.trim())) {
      const token = `SHORT:${shortShareParam.trim().toUpperCase()}`;
      try {
        sessionStorage.setItem('slovo_pending_shared_deck', token);
      } catch {
        // Ignore storage error
      }
      setActiveTab('cards');
      window.dispatchEvent(new CustomEvent('slovo-shared-deck', {detail: token}));
      params.delete('s');
      params.delete('tab');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
    const deckParam = params.get('deck');
    if (deckParam && deckParam.trim().length > 6) {
      try {
        sessionStorage.setItem('slovo_pending_shared_deck', deckParam.trim());
      } catch {
        // Ignore storage error
      }
      setActiveTab('cards');
      window.dispatchEvent(new CustomEvent('slovo-shared-deck', {detail: deckParam.trim()}));
      params.delete('deck');
      params.delete('tab');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [ready, setActiveTab, jumpToBibleChapter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gently reset scroll position only when switching top-level tabs without a target verse jump
  useEffect(() => {
    if (!ready) return;
    const tabChanged = prevTabRef.current !== activeTab;
    prevTabRef.current = activeTab;
    if (!tabChanged) return;
    if (suppressNextScrollTopRef.current) {
      suppressNextScrollTopRef.current = false;
      return;
    }
    if (readerTarget) return;
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, [activeTab, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-warm frequently used tab chunks during browser idle time without blocking initial paint
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let idleId: number | null = null;
    let fallbackTimer: number | null = null;
    const warmTimers: number[] = [];

    const startWarming = () => {
      if (cancelled) return;
      const loaders = [
        loadParallelBibleView,
        loadCustomFlashcardsGame,
        loadCoursePathView,
        loadGameHubView,
        loadProfileView,
      ];
      loaders.forEach((loadFn, idx) => {
        const t = window.setTimeout(() => {
          if (!cancelled) void loadFn();
        }, idx * 250);
        warmTimers.push(t);
      });
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: {timeout: number}) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(startWarming, {timeout: 1200});
    } else {
      fallbackTimer = window.setTimeout(startWarming, 450);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      warmTimers.forEach((t) => window.clearTimeout(t));
    };
  }, [ready]);

  if (!ready) {
    return (
      <div className="min-h-screen min-h-[100dvh] flex items-center justify-center bg-[#FCF9F2] dark:bg-[#121614] text-[#222B24] dark:text-[#F4EFE6]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#2D6A4F] dark:text-[#66BA93]" />
          <p className="text-sm text-[#6B766C] dark:text-[#98A69C]">Opening SLOVO...</p>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.16, ease: 'easeOut'}}
        >
          <Suspense fallback={<TabFallback />}>
            {activeTab === 'course' && (
              <ErrorBoundary name="Learn Path">
                <CoursePathView />
              </ErrorBoundary>
            )}
            {activeTab === 'reader' && (
              <ErrorBoundary name="Bible Reader">
                <ParallelBibleView />
              </ErrorBoundary>
            )}
            {activeTab === 'cards' && (
              <ErrorBoundary name="Custom Flashcards">
                <CustomFlashcardsView />
              </ErrorBoundary>
            )}
            {activeTab === 'map' && (
              <ErrorBoundary name="Bible Map">
                <BibleMapView />
              </ErrorBoundary>
            )}
            {activeTab === 'games' && (
              <ErrorBoundary name="Brain Gym">
                <GameHubView />
              </ErrorBoundary>
            )}
            {(activeTab === 'profile' || activeTab === 'friends' || activeTab === 'updates' || activeTab === 'settings') && (
              <ErrorBoundary name="Profile">
                <ProfileView />
              </ErrorBoundary>
            )}
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}
