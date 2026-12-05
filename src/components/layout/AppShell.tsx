import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  Compass,
  BookOpen,
  Gamepad2,
  MapPin,
  User,
  Settings,
  Flame,
  Shield,
  Sun,
  Moon,
  Download,
  WifiOff,
  Volume2,
  VolumeX,
  BookHeart,
  Bell,
  Search,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  EyeOff,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {AppTab, CEFRLevel} from '../../types';
import {getLevelInfo, getRankTitle} from '../../data/progression';
import {pickL} from '../../utils/i18n';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {useOnlineStatus, usePWAInstall} from '../../hooks/usePWAInstall';
import {playTapSound} from '../../utils/soundEffects';
import {QuickJumpModal} from '../common/QuickJumpModal';
import {UnitGuidebookModal} from '../course/UnitGuidebookModal';
import {LevelUpModal} from '../gamification/LevelUpModal';
import {Coins} from 'lucide-react';

import {I18nKey} from '../../utils/i18n';

const NAV_ITEMS: Array<{
  id: AppTab;
  labelKey: I18nKey;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'course', labelKey: 'nav.learn', icon: Compass},
  {id: 'reader', labelKey: 'nav.bible', icon: BookOpen},
  {id: 'map', labelKey: 'nav.map', icon: MapPin},
  {id: 'games', labelKey: 'nav.games', icon: Gamepad2},
  {id: 'profile', labelKey: 'nav.profile', icon: User},
];

export const AppShell: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {activeTab, setActiveTab, profile, settings, updateSettings, toasts, t} = useApp();
  const {level, rank} = getLevelInfo(profile.xp);
  const dailyPct = Math.min(100, Math.round((profile.todayXp / settings.dailyXpGoal) * 100));
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissedReminder, setDismissedReminder] = useState(false);
  const [showQuickJump, setShowQuickJump] = useState(false);
  const [quickGuidebookLevel, setQuickGuidebookLevel] = useState<CEFRLevel | null>(null);
  const [sidebarMode, setSidebarMode] = useState<'expanded' | 'rail' | 'hidden'>(() => {
    if (typeof window === 'undefined') return 'expanded';
    const saved = window.localStorage.getItem('slovo_sidebar_mode');
    return saved === 'rail' || saved === 'hidden' ? saved : 'expanded';
  });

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
    <div className="min-h-[100dvh] flex flex-col lg:flex-row overflow-x-clip bg-[#FCF9F2] dark:bg-[#121614] text-[#222B24] dark:text-[#F4EFE6]">
      {/* Desktop Sidebar (Expanded / Slim Icon Rail / Hidden) */}
      {sidebarMode !== 'hidden' && (
        <aside
          className={`hidden lg:flex lg:flex-col shrink-0 border-r border-[#E7DEC9] dark:border-[#27332C] bg-[#FFFDF8] dark:bg-[#171E1A] sticky top-0 h-[100dvh] transition-all duration-200 ${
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

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FCF9F2]/95 dark:bg-[#121614]/95 safari-glass safe-top border-b border-[#E7DEC9] dark:border-[#27332C] px-2.5 sm:px-4 lg:px-8 min-h-14 flex items-center justify-between gap-1.5 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-2 lg:hidden min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => switchTab('course')}
              className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0 cursor-pointer"
              aria-label="SLOVO Home"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#2D6A4F] text-[#FFFDF8] flex items-center justify-center shrink-0">
                <BookHeart className="w-4 h-4" />
              </div>
              <span className="font-serif font-bold text-sm sm:text-base whitespace-nowrap shrink-0">SLOVO</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('profile')}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#EFE7D4]/80 dark:bg-[#222C26] text-[10px] font-bold text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
              title={`${profile.displayName} · ${pickL(settings.uiLang, 'Lvl', 'Ур.', '级')} ${level}`}
            >
              <span>{pickL(settings.uiLang, 'Lvl', 'Ур.', '级')} {level}</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2.5 text-xs text-[#6B766C] dark:text-[#98A69C] whitespace-nowrap">
            {sidebarMode === 'hidden' && (
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  onClick={() => updateSidebarMode('rail')}
                  className="p-1.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] hover:border-[#2D6A4F] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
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
                    className={`p-1.5 rounded-xl transition cursor-pointer ${
                      activeTab === id
                        ? 'bg-[#2D6A4F] text-white'
                        : 'hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#5C665E] dark:text-[#A4B2A8]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                {settings.ruTranslation}
              </span>
              <span aria-hidden="true">/</span>
              <span className="font-mono font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                {settings.parallelTranslation}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowQuickJump(true);
              }}
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] hover:border-[#2D6A4F] text-[#5C665E] dark:text-[#A4B2A8] transition cursor-pointer"
              aria-label="Open Quick Jump (Cmd+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t('nav.quickJump')}</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F3ECD9] dark:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C]">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Unboxed Clean Numeric Metrics + Sound + Theme Switch */}
          <div className="flex items-center gap-1 sm:gap-3 text-xs font-semibold tabular-nums shrink-0">
            <div
              className="flex items-center gap-1 sm:gap-1.5 text-[#C7791C] dark:text-[#E7AD56]"
              title={pickL(settings.uiLang, 'Daily Study Streak', 'Серия дней', '每日连续学习')}
            >
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{profile.streak}</span>
            </div>
            <span aria-hidden="true" className="hidden min-[380px]:inline text-[#DDD2B8] dark:text-[#334239]">
              ·
            </span>
            <div
              className="flex items-center gap-1 sm:gap-1.5 text-[#2D6A4F] dark:text-[#66BA93]"
              title={pickL(settings.uiLang, 'Grace Shields', 'Щиты благодати', '恩典护盾')}
            >
              <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{profile.graceShields}</span>
            </div>
            <span aria-hidden="true" className="hidden sm:inline text-[#DDD2B8] dark:text-[#334239]">
              ·
            </span>
            <div className="hidden sm:block text-[#222B24] dark:text-[#F4EFE6]">
              {profile.xp} XP
            </div>
            <span aria-hidden="true" className="hidden sm:inline text-[#DDD2B8] dark:text-[#334239]">
              ·
            </span>
            <div
              className="hidden sm:flex items-center gap-1 text-[#B87A24] dark:text-[#F3C86B]"
              title={pickL(settings.uiLang, 'Talents', 'Таланты', '金币')}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{profile.talents ?? 0}</span>
            </div>

            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  if (isInstallable) install();
                  else setShowIOSGuide(true);
                }}
                className="lg:hidden p-1.5 sm:p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#2D6A4F] dark:text-[#66BA93] transition cursor-pointer"
                aria-label={t('nav.installApp')}
                title={t('nav.installApp')}
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowQuickJump(true);
              }}
              className="lg:hidden p-1.5 sm:p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
              aria-label={t('nav.quickJump')}
              title={t('nav.quickJump')}
            >
              <Search className="w-4 h-4 text-[#556157] dark:text-[#B1BDB4]" />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !settings.soundEffects;
                updateSettings({soundEffects: next});
                if (next) playTapSound();
              }}
              className="p-1.5 sm:p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
              aria-label={
                settings.soundEffects
                  ? pickL(settings.uiLang, 'Mute sound effects', 'Выключить звуки', '关闭音效')
                  : pickL(settings.uiLang, 'Enable sound effects', 'Включить звуки', '开启音效')
              }
              title={
                settings.soundEffects
                  ? pickL(settings.uiLang, 'Sound effects on', 'Звуки включены', '音效已开启')
                  : pickL(settings.uiLang, 'Sound effects muted', 'Звуки выключены', '音效已静音')
              }
            >
              {settings.soundEffects ? (
                <Volume2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#8C968E]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'});
              }}
              className="p-1.5 sm:p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
              aria-label={
                settings.theme === 'dark'
                  ? pickL(settings.uiLang, 'Switch to light theme', 'Светлая тема', '切换为浅色主题')
                  : pickL(settings.uiLang, 'Switch to dark theme', 'Тёмная тема', '切换为深色主题')
              }
              title={
                settings.theme === 'dark'
                  ? pickL(settings.uiLang, 'Switch to light theme', 'Светлая тема', '切换为浅色主题')
                  : pickL(settings.uiLang, 'Switch to dark theme', 'Тёмная тема', '切换为深色主题')
              }
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#E7AD56]" />
              ) : (
                <Moon className="w-4 h-4 text-[#556157]" />
              )}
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

        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-4 lg:px-8 py-4 sm:py-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 min-h-[60px] bg-[#FFFDF8]/95 dark:bg-[#171E1A]/95 safari-glass safe-bottom border-t border-[#E7DEC9] dark:border-[#27332C] px-1 pt-1 flex items-center justify-around gap-0.5"
      >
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
              className={`relative flex-1 min-w-0 flex flex-col items-center justify-center px-1 min-h-[46px] py-1 rounded-xl text-[10px] sm:text-[11px] font-semibold transition cursor-pointer ${
                active ? 'text-[#2D6A4F] dark:text-[#66BA93]' : 'text-[#6B766C] dark:text-[#98A69C]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-indicator"
                  transition={{type: 'spring', stiffness: 450, damping: 32}}
                  className="absolute -top-1 w-7 h-0.5 rounded-full bg-[#2D6A4F] dark:bg-[#66BA93]"
                />
              )}
              <Icon className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 shrink-0" />
              <span className="truncate max-w-full leading-tight">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Connectivity Notice */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#D98A2B] text-white px-3.5 py-2 text-xs font-semibold shadow-md"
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
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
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
    </div>
  );
};
