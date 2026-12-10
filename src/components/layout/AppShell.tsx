import React, {Suspense, lazy, useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  Compass,
  BookOpen,
  Gamepad2,
  Layers,
  User,
  Settings,
  Download,
  WifiOff,
  BookHeart,
  Bell,
  Search,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  EyeOff,
  ArrowUp,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {AppTab, CEFRLevel} from '../../types';
import {getLevelInfo, getRankTitle} from '../../data/progression';
import {pickL} from '../../utils/i18n';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {useOnlineStatus, usePWAInstall} from '../../hooks/usePWAInstall';
import {playTapSound} from '../../utils/soundEffects';

const QuickJumpModal = lazy(() =>
  import('../common/QuickJumpModal').then((m) => ({default: m.QuickJumpModal}))
);
const UnitGuidebookModal = lazy(() =>
  import('../course/UnitGuidebookModal').then((m) => ({default: m.UnitGuidebookModal}))
);
const LevelUpModal = lazy(() =>
  import('../gamification/LevelUpModal').then((m) => ({default: m.LevelUpModal}))
);

import {I18nKey} from '../../utils/i18n';

const NAV_ITEMS: Array<{
  id: AppTab;
  labelKey: I18nKey;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'course', labelKey: 'nav.learn', icon: Compass},
  {id: 'reader', labelKey: 'nav.bible', icon: BookOpen},
  {id: 'cards', labelKey: 'nav.cards', icon: Layers},
  {id: 'games', labelKey: 'nav.games', icon: Gamepad2},
  {id: 'profile', labelKey: 'nav.profile', icon: User},
];

export const AppShell: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {activeTab, setActiveTab, profile, settings, toasts, t} = useApp();
  const {level, rank} = getLevelInfo(profile.xp);
  const dailyPct = Math.min(100, Math.round((profile.todayXp / settings.dailyXpGoal) * 100));
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissedReminder, setDismissedReminder] = useState(false);
  const [showQuickJump, setShowQuickJump] = useState(false);
  const [quickGuidebookLevel, setQuickGuidebookLevel] = useState<CEFRLevel | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<'expanded' | 'rail' | 'hidden'>(() => {
    if (typeof window === 'undefined') return 'expanded';
    const saved = window.localStorage.getItem('slovo_sidebar_mode');
    return saved === 'rail' || saved === 'hidden' ? saved : 'expanded';
  });

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 180);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeTab]);

  const updateSidebarMode = (next: 'expanded' | 'rail' | 'hidden') => {
    playTapSound();
    setSidebarMode(next);
    try {
      window.localStorage.setItem('slovo_sidebar_mode', next);
    } catch {
      // Ignore storage error
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowQuickJump((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showDailyReminder = (() => {
    if (!settings.reminderEnabled || dismissedReminder) return false;
    if (profile.todayXp >= settings.dailyXpGoal) return false;
    const [hh, mm] = (settings.reminderTime || '08:30').split(':').map(Number);
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const targetMins = (hh || 0) * 60 + (mm || 0);
    return nowMins >= targetMins;
  })();

  const switchTab = (tab: AppTab) => {
    playTapSound();
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col lg:flex-row overflow-x-clip bg-[#FCF9F2] dark:bg-[#121614] text-[#222B24] dark:text-[#F4EFE6]">
      {/* Desktop Sidebar (Expanded / Slim Icon Rail / Hidden) */}
      {sidebarMode !== 'hidden' && (
        <aside
          className={`hidden lg:flex lg:flex-col shrink-0 border-r border-[#E7DEC9] dark:border-[#27332C] bg-[#FFFDF8] dark:bg-[#171E1A] sticky top-0 h-screen h-[100dvh] transition-all duration-200 ${
            sidebarMode === 'rail' ? 'lg:w-[74px] p-3 items-center' : 'lg:w-64 p-5'
          }`}
        >
          <div className={`flex items-center mb-6 ${sidebarMode === 'rail' ? 'flex-col gap-2' : 'justify-between gap-2 px-1'}`}>
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-2xl bg-[#2D6A4F] dark:bg-[#3A8A67] text-[#FFFDF8] flex items-center justify-center shadow-sm shrink-0 border-b-2 border-[#1E4B37]"
                title="SLOVO"
              >
                <BookHeart className="w-5 h-5" />
              </div>
              {sidebarMode === 'expanded' && (
                <div className="min-w-0">
                  <span className="font-serif font-bold text-xl tracking-tight whitespace-nowrap block leading-tight">
                    SLOVO
                  </span>
                  <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C] block truncate">
                    {t('brand.subtitle')}
                  </span>
                </div>
              )}
            </div>

            <div className={`flex items-center gap-1 shrink-0 ${sidebarMode === 'rail' ? 'w-full justify-center' : ''}`}>
              <button
                type="button"
                onClick={() => updateSidebarMode(sidebarMode === 'expanded' ? 'rail' : 'expanded')}
                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C] transition-colors cursor-pointer"
                title={
                  sidebarMode === 'expanded'
                    ? pickL(settings.uiLang, 'Collapse to icons', 'Свернуть в иконки', '收起为图标')
                    : pickL(settings.uiLang, 'Expand sidebar', 'Развернуть панель', '展开侧栏')
                }
                aria-label={sidebarMode === 'expanded' ? 'Collapse sidebar to icons' : 'Expand sidebar'}
              >
                {sidebarMode === 'expanded' ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => updateSidebarMode('hidden')}
                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C] transition-colors cursor-pointer"
                title={pickL(settings.uiLang, 'Hide sidebar', 'Скрыть левую панель', '隐藏侧栏')}
                aria-label="Hide sidebar"
              >
                <EyeOff className="w-4 h-4" />
              </button>
            </div>
          </div>

          <nav className="space-y-1.5 flex-1 w-full" aria-label="Main navigation">
            {NAV_ITEMS.map(({id, labelKey, icon: Icon}) => {
              const active = activeTab === id;
              const label = t(labelKey);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchTab(id)}
                  title={label}
                  aria-label={label}
                  className={`relative w-full flex items-center ${
                    sidebarMode === 'rail' ? 'justify-center px-2 py-2.5' : 'gap-3 px-3.5 py-2.5'
                  } rounded-2xl font-semibold text-sm whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-[#FFFDF8]'
                      : 'text-[#4F5B52] dark:text-[#B1BDB4] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-active"
                      transition={{type: 'spring', stiffness: 420, damping: 32}}
                      className="absolute inset-0 rounded-2xl bg-[#2D6A4F] dark:bg-[#3A8A67] shadow-sm border-b-2 border-[#1E4B37]"
                    />
                  )}
                  <Icon className="w-5 h-5 shrink-0 relative z-10" />
                  {sidebarMode === 'expanded' && <span className="relative z-10">{label}</span>}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowQuickJump(true);
              }}
              title={`${t('nav.quickJump')} (⌘K)`}
              aria-label={t('nav.quickJump')}
              className={`w-full flex items-center ${
                sidebarMode === 'rail' ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3.5 py-2.5'
              } rounded-2xl font-semibold text-sm whitespace-nowrap text-[#4F5B52] dark:text-[#B1BDB4] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition-colors cursor-pointer`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Search className="w-5 h-5 shrink-0 text-[#2D6A4F] dark:text-[#66BA93]" />
                {sidebarMode === 'expanded' && <span className="truncate">{t('nav.quickJump')}</span>}
              </span>
              {sidebarMode === 'expanded' && (
                <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F3ECD9] dark:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C] shrink-0">
                  ⌘K
                </kbd>
              )}
            </button>
          </nav>

          {/* PWA Install Action in Sidebar */}
          {!isInstalled && (isInstallable || isIOS) && sidebarMode === 'expanded' && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                if (isInstallable) install();
                else setShowIOSGuide(true);
              }}
              className="mb-3 w-full btn-secondary text-xs py-2"
            >
              <Download className="w-4 h-4" />
              <span>{t('nav.installApp')}</span>
            </button>
          )}

          {/* Compact Learner Summary */}
          <div className="pt-3 border-t border-[#E7DEC9] dark:border-[#27332C] space-y-3 w-full">
            {sidebarMode === 'rail' ? (
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => switchTab('profile')}
                  title={`${profile.displayName} · ${pickL(settings.uiLang, 'Lvl', 'Ур.', '级')} ${level}`}
                  className="hover:opacity-85 transition cursor-pointer"
                >
                  <BiblicalAvatar config={profile.avatar} size={38} />
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('settings')}
                  className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C] transition cursor-pointer"
                  aria-label={t('profile.settings')}
                  title={t('profile.settings')}
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => switchTab('profile')}
                    className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition cursor-pointer"
                  >
                    <BiblicalAvatar config={profile.avatar} size={42} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{profile.displayName}</div>
                      <div className="text-xs text-[#2D6A4F] dark:text-[#66BA93] font-semibold truncate">
                        {pickL(settings.uiLang, 'Lvl', 'Ур.', '级')} {level} · {getRankTitle(rank, settings.uiLang)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('settings')}
                    className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C] transition cursor-pointer shrink-0"
                    aria-label={t('profile.settings')}
                    title={t('profile.settings')}
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <div className="text-xs flex justify-between text-[#6B766C] dark:text-[#98A69C] mb-1.5 tabular-nums">
                    <span>{dailyPct >= 100 ? t('nav.dailyGoalMet') : t('nav.dailyGoal')}</span>
                    <span className={dailyPct >= 100 ? 'text-[#2D6A4F] dark:text-[#66BA93] font-bold' : ''}>
                      {profile.todayXp} / {settings.dailyXpGoal} XP
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        dailyPct >= 100 ? 'bg-[#2D6A4F] dark:bg-[#49A078]' : 'bg-[#D98A2B] dark:bg-[#E7AD56]'
                      }`}
                      style={{width: `${dailyPct}%`}}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {/* Desktop Floating Dock when Left Sidebar is Hidden */}
      {sidebarMode === 'hidden' && (
        <div className="hidden lg:flex fixed top-3 left-3 z-40 items-center gap-1 p-1.5 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8]/85 dark:bg-[#171E1A]/85 backdrop-blur-md shadow-md">
          <button
            type="button"
            onClick={() => updateSidebarMode('rail')}
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
            title={pickL(settings.uiLang, 'Show sidebar', 'Показать левую панель', '显示侧栏')}
            aria-label="Show sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
          {NAV_ITEMS.map(({id, labelKey, icon: Icon}) => (
            <button
              key={id}
              type="button"
              onClick={() => switchTab(id)}
              title={t(labelKey)}
              aria-label={t(labelKey)}
              className={`p-2 rounded-xl transition cursor-pointer ${
                activeTab === id
                  ? 'bg-[#2D6A4F] text-white'
                  : 'hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#5C665E] dark:text-[#A4B2A8]'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setShowQuickJump(true);
            }}
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
            aria-label={t('nav.quickJump')}
            title={`${t('nav.quickJump')} (⌘K)`}
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(2.65rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {/* Compact Minimal Top Bar (Phones & Tablets only, semi-transparent) */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#FCF9F2]/75 dark:bg-[#121614]/75 backdrop-blur-md safari-glass safe-top border-b border-[#E7DEC9]/80 dark:border-[#27332C]/80 px-2.5 sm:px-5 min-h-10 sm:min-h-11">
          <div className="h-10 sm:h-11 flex items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-1.5 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => switchTab('reader')}
                className="flex items-center gap-1.5 min-w-0 shrink-0 cursor-pointer"
                aria-label="SLOVO Home"
              >
                <div className="w-7 h-7 rounded-lg bg-[#2D6A4F] text-[#FFFDF8] flex items-center justify-center shrink-0">
                  <BookHeart className="w-3.5 h-3.5" />
                </div>
                <span className="font-serif font-bold text-sm whitespace-nowrap shrink-0">SLOVO</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowQuickJump(true);
              }}
              className="inline-flex items-center justify-center sm:gap-2 p-2 sm:px-3 sm:py-1.5 rounded-xl border border-[#E7DEC9]/80 dark:border-[#2C3A32]/80 bg-[#FFFDF8]/80 dark:bg-[#171E1A]/80 hover:border-[#2D6A4F] text-xs font-semibold text-[#5C665E] dark:text-[#A4B2A8] transition cursor-pointer shrink-0"
              aria-label={t('nav.quickJump')}
              title={t('nav.quickJump')}
            >
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
              <span className="hidden sm:inline">{t('nav.quickJump')}</span>
              <kbd className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F3ECD9] dark:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C]">
                ⌘K
              </kbd>
            </button>
          </div>
        </header>

        {showDailyReminder && (
          <div className="bg-[#FDF4E2] dark:bg-[#2A2213] border-b border-[#E7C675]/70 dark:border-[#5C471E] px-4 lg:px-8 py-2.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#6B4411] dark:text-[#F8DDA6]">
              <Bell className="w-4 h-4 shrink-0" />
              <span>
                <strong>{t('nav.reminderTitle')}</strong> {t('nav.reminderBody')}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeTab !== 'course' && (
                <button
                  type="button"
                  onClick={() => switchTab('course')}
                  className="px-2.5 py-1 rounded-lg bg-[#D98A2B] text-white font-semibold cursor-pointer"
                >
                  {t('nav.openPath')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setDismissedReminder(true)}
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#6B4411] dark:text-[#F8DDA6] cursor-pointer"
                aria-label="Dismiss daily reminder"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-2.5 sm:px-4 lg:px-8 py-2.5 sm:py-5">{children}</main>
      </div>

      {/* Mobile Bottom Navigation (Semi-transparent frosted dock + Scroll-to-Top Morph) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF8]/75 dark:bg-[#171E1A]/75 backdrop-blur-md safari-glass safe-bottom border-t border-[#E7DEC9]/80 dark:border-[#27332C]/80 px-1.5"
      >
        <div className="h-10 flex items-center justify-around gap-0.5">
          {NAV_ITEMS.map(({id, labelKey, icon: Icon}) => {
            const active = activeTab === id;
            const isUpArrow = active && showScrollTop;
            const label = isUpArrow
              ? pickL(settings.uiLang, 'Back to top', 'Наверх', '返回顶部')
              : t(labelKey);
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (isUpArrow) {
                    playTapSound();
                    window.scrollTo({top: 0, behavior: 'smooth'});
                    return;
                  }
                  switchTab(id);
                }}
                title={label}
                aria-label={label}
                className={`relative flex-1 min-w-0 flex items-center justify-center h-9 rounded-xl transition-colors cursor-pointer ${
                  active ? 'text-[#2D6A4F] dark:text-[#66BA93]' : 'text-[#6B766C] dark:text-[#98A69C]'
                }`}
              >
                <motion.span
                  animate={{
                    scale: active ? 1.24 : 0.94,
                    opacity: active ? 1 : 0.72,
                  }}
                  whileTap={{scale: 0.9}}
                  transition={{type: 'spring', stiffness: 440, damping: 24}}
                  className="flex items-center justify-center"
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    {isUpArrow ? (
                      <motion.span
                        key="up"
                        initial={{opacity: 0, y: 6, scale: 0.75}}
                        animate={{opacity: 1, y: 0, scale: 1}}
                        exit={{opacity: 0, y: -6, scale: 0.75}}
                        transition={{type: 'spring', stiffness: 460, damping: 26}}
                        className="flex items-center justify-center"
                      >
                        <ArrowUp className="w-[18px] h-[18px] stroke-[2.4]" />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="icon"
                        initial={{opacity: 0, y: -6, scale: 0.75}}
                        animate={{opacity: 1, y: 0, scale: 1}}
                        exit={{opacity: 0, y: 6, scale: 0.75}}
                        transition={{type: 'spring', stiffness: 460, damping: 26}}
                        className="flex items-center justify-center"
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Connectivity Notice */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#D98A2B] text-white px-3.5 py-2 text-xs font-semibold shadow-md"
        >
          <WifiOff className="w-4 h-4" />
          <span>{t('nav.offlineNotice')}</span>
        </div>
      )}

      {/* iOS PWA Install Modal */}
      <AnimatePresence>
        {showIOSGuide && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <motion.div
              initial={{opacity: 0, scale: 0.95, y: 10}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={{opacity: 0, scale: 0.95, y: 8}}
              transition={{type: 'spring', stiffness: 380, damping: 28}}
              className="w-full max-w-sm surface-card p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-serif text-lg font-bold">
                {pickL(settings.uiLang, 'Install on iPhone or iPad', 'Установить на iPhone или iPad', '在 iPhone 或 iPad 上安装')}
              </h3>
              <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
                {settings.uiLang === 'zh' ? (
                  <>
                    1. 点击 Safari 浏览器中的 <strong>共享</strong> 按钮。
                    <br />
                    2. 选择 <strong>添加到主屏幕</strong>。
                  </>
                ) : settings.uiLang === 'ru' ? (
                  <>
                    1. Нажмите кнопку <strong>Поделиться</strong> в Safari.
                    <br />
                    2. Выберите <strong>На экран «Домой»</strong>.
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in Safari.
                    <br />
                    2. Choose <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button type="button" onClick={() => setShowIOSGuide(false)} className="btn-primary w-full">
                {pickL(settings.uiLang, 'Got It', 'Понятно', '知道了')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toasts */}
      <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{opacity: 0, y: 14, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 8, scale: 0.96}}
              transition={{type: 'spring', stiffness: 360, damping: 26}}
              className={`pointer-events-auto px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold border ${
                toast.tone === 'gold'
                  ? 'bg-[#FDF4E2] dark:bg-[#2C2212] border-[#E7AD56] text-[#6B4411] dark:text-[#F8DDA6]'
                  : toast.tone === 'success'
                  ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1A4B36] dark:text-[#9BE2BC]'
                  : 'bg-[#FFFDF8] dark:bg-[#1A231E] border-[#E7DEC9] dark:border-[#2C3A32]'
              }`}
            >
              {toast.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <Suspense fallback={null}>
        {showQuickJump && (
          <QuickJumpModal
            onClose={() => setShowQuickJump(false)}
            onOpenGuidebook={(lvl) => setQuickGuidebookLevel(lvl)}
          />
        )}

        {quickGuidebookLevel && (
          <UnitGuidebookModal
            level={quickGuidebookLevel}
            onClose={() => setQuickGuidebookLevel(null)}
          />
        )}

        <LevelUpModal />
      </Suspense>
    </div>
  );
};
