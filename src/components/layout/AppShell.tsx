import React, {useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  Compass,
  BookOpen,
  Gamepad2,
  Users,
  User,
  Settings,
  Flame,
  Shield,
  Sun,
  Moon,
  Download,
  WifiOff,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {AppTab} from '../../types';
import {t} from '../../i18n/translations';
import {getLevelInfo} from '../../data/progression';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {useOnlineStatus, usePWAInstall} from '../../hooks/usePWAInstall';

const NAV_ITEMS: Array<{id: AppTab; labelKey: string; icon: React.FC<{className?: string}>}> = [
  {id: 'course', labelKey: 'navCourse', icon: Compass},
  {id: 'reader', labelKey: 'navReader', icon: BookOpen},
  {id: 'games', labelKey: 'navGames', icon: Gamepad2},
  {id: 'friends', labelKey: 'navFriends', icon: Users},
  {id: 'profile', labelKey: 'navProfile', icon: User},
  {id: 'settings', labelKey: 'navSettings', icon: Settings},
];

export const AppShell: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {activeTab, setActiveTab, profile, settings, updateSettings, toasts} = useApp();
  const {level, rank} = getLevelInfo(profile.xp);
  const dailyPct = Math.min(100, Math.round((profile.todayXp / settings.dailyXpGoal) * 100));
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F7F4] dark:bg-[#0F1417] text-[#1A201E] dark:text-[#EEF1EE]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-r border-[#E5E2DA] dark:border-[#26323A] bg-white dark:bg-[#131A1E] p-5 sticky top-0 h-screen">
        <div className="flex items-center gap-3 px-2 mb-7">
          <div className="w-9 h-9 rounded-xl bg-[#145F57] text-[#F8F7F4] flex items-center justify-center font-serif font-bold text-lg shrink-0">
            С
          </div>
          <span className="font-serif font-bold text-xl tracking-tight whitespace-nowrap shrink-0">
            {t(settings.uiLang, 'appName')}
          </span>
        </div>

        <nav className="space-y-1 flex-1" aria-label="Основная навигация">
          {NAV_ITEMS.map(({id, labelKey, icon: Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#145F57] text-[#F8F7F4] dark:bg-[#238D7E]'
                    : 'text-[#4C5652] dark:text-[#A9B5B0] hover:bg-[#EFECE5] dark:hover:bg-[#1D272D]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{t(settings.uiLang, labelKey)}</span>
              </button>
            );
          })}
        </nav>

        {/* PWA Install Action in Sidebar */}
        {!isInstalled && (isInstallable || isIOS) && (
          <button
            type="button"
            onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
            className="mb-3 w-full btn-secondary text-xs py-2"
          >
            <Download className="w-4 h-4" />
            <span>Установить приложение</span>
          </button>
        )}

        {/* Compact Learner Summary */}
        <div className="pt-4 border-t border-[#E5E2DA] dark:border-[#26323A] space-y-3">
          <div className="flex items-center gap-2.5">
            <BiblicalAvatar config={profile.avatar} size={40} />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{profile.displayName}</div>
              <div className="text-xs text-[#145F57] dark:text-[#34B3A0] font-medium truncate">
                Ур. {level} · {rank.titleRu}
              </div>
            </div>
          </div>
          <div>
            <div className="text-xs flex justify-between text-[#596460] dark:text-[#98A6A1] mb-1.5 tabular-nums">
              <span>{t(settings.uiLang, 'dailyGoal')}</span>
              <span>
                {profile.todayXp} / {settings.dailyXpGoal} XP
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFECE5] dark:bg-[#222E35] overflow-hidden">
              <div
                className="h-full bg-[#B87A24] dark:bg-[#E3AD54] rounded-full transition-all duration-300"
                style={{width: `${dailyPct}%`}}
              />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 bg-[#F8F7F4]/95 dark:bg-[#0F1417]/95 border-b border-[#E5E2DA] dark:border-[#26323A] px-4 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="w-7 h-7 rounded-lg bg-[#145F57] text-[#F8F7F4] font-serif font-bold text-sm flex items-center justify-center shrink-0">
              С
            </div>
            <span className="font-serif font-bold text-base whitespace-nowrap shrink-0">
              {t(settings.uiLang, 'appName')}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[#596460] dark:text-[#98A6A1] whitespace-nowrap">
            <span className="font-mono font-medium text-[#1A201E] dark:text-[#EEF1EE]">
              {settings.ruTranslation}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-mono font-medium text-[#1A201E] dark:text-[#EEF1EE]">
              {settings.parallelTranslation}
            </span>
          </div>

          {/* Unboxed Clean Numeric Metrics + Theme Switch */}
          <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
            <div className="flex items-center gap-1.5 text-[#B87A24] dark:text-[#E3AD54]" title={t(settings.uiLang, 'streak')}>
              <Flame className="w-4 h-4" />
              <span>{profile.streak}</span>
            </div>
            <span aria-hidden="true" className="text-[#D2CEC4] dark:text-[#2E3C45]">·</span>
            <div className="flex items-center gap-1.5 text-[#145F57] dark:text-[#34B3A0]" title={t(settings.uiLang, 'graceShields')}>
              <Shield className="w-4 h-4" />
              <span>{profile.graceShields}</span>
            </div>
            <span aria-hidden="true" className="hidden sm:inline text-[#D2CEC4] dark:text-[#2E3C45]">·</span>
            <div className="hidden sm:block text-[#1A201E] dark:text-[#EEF1EE]">
              {profile.xp} XP
            </div>

            <button
              type="button"
              onClick={() => updateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})}
              className="p-2 rounded-xl hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] transition cursor-pointer"
              aria-label={settings.theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#E3AD54]" />
              ) : (
                <Moon className="w-4 h-4 text-[#4C5652]" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (compact 58px height <= 15% cap) */}
      <nav
        aria-label="Мобильная навигация"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[58px] bg-white/95 dark:bg-[#131A1E]/95 border-t border-[#E5E2DA] dark:border-[#26323A] px-1 flex items-center justify-around"
      >
        {NAV_ITEMS.map(({id, labelKey, icon: Icon}) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center min-w-[48px] h-11 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                active ? 'text-[#145F57] dark:text-[#34B3A0]' : 'text-[#596460] dark:text-[#98A6A1]'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="whitespace-nowrap">{t(settings.uiLang, labelKey)}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Connectivity Notice */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#B87A24] text-white px-3.5 py-2 text-xs font-medium shadow-md"
        >
          <WifiOff className="w-4 h-4" />
          <span>Офлайн-режим · используются сохранённые данные</span>
        </div>
      )}

      {/* iOS PWA Install Modal */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div className="w-full max-w-sm surface-card p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-lg font-bold">Установка на iPhone / iPad</h3>
            <p className="text-sm text-[#4C5652] dark:text-[#A9B5B0] leading-relaxed">
              1. Нажмите кнопку <strong>Поделиться</strong> на панели Safari.
              <br />
              2. Выберите <strong>На экран «Домой»</strong>.
            </p>
            <button type="button" onClick={() => setShowIOSGuide(false)} className="btn-primary w-full">
              Понятно
            </button>
          </div>
        </div>
      )}

      {/* Floating Toasts */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{opacity: 0, y: 14, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 8, scale: 0.96}}
              transition={{duration: 0.18}}
              className={`pointer-events-auto px-4 py-3 rounded-xl shadow-md text-sm font-medium border ${
                toast.tone === 'gold'
                  ? 'bg-[#FDF6E7] dark:bg-[#2A2213] border-[#E3AD54] text-[#5C3D0C] dark:text-[#F5D698]'
                  : toast.tone === 'success'
                  ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57] text-[#0E453F] dark:text-[#9BE2D6]'
                  : 'bg-white dark:bg-[#171F24] border-[#E5E2DA] dark:border-[#26323A]'
              }`}
            >
              {toast.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
