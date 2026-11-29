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
  Volume2,
  VolumeX,
  BookHeart,
  Bell,
  X,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {AppTab} from '../../types';
import {getLevelInfo} from '../../data/progression';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {useOnlineStatus, usePWAInstall} from '../../hooks/usePWAInstall';
import {playTapSound} from '../../utils/soundEffects';

const NAV_ITEMS: Array<{id: AppTab; label: string; icon: React.FC<{className?: string}>}> = [
  {id: 'course', label: 'Learn', icon: Compass},
  {id: 'reader', label: 'Bible', icon: BookOpen},
  {id: 'games', label: 'Games', icon: Gamepad2},
  {id: 'friends', label: 'Fellowship', icon: Users},
  {id: 'profile', label: 'Profile', icon: User},
  {id: 'settings', label: 'Settings', icon: Settings},
];

export const AppShell: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {activeTab, setActiveTab, profile, settings, updateSettings, toasts} = useApp();
  const {level, rank} = getLevelInfo(profile.xp);
  const dailyPct = Math.min(100, Math.round((profile.todayXp / settings.dailyXpGoal) * 100));
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissedReminder, setDismissedReminder] = useState(false);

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
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[#FCF9F2] dark:bg-[#121614] text-[#222B24] dark:text-[#F4EFE6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-r border-[#E7DEC9] dark:border-[#27332C] bg-[#FFFDF8] dark:bg-[#171E1A] p-5 sticky top-0 h-[100dvh]">
        <div className="flex items-center gap-3 px-2 mb-7">
          <div className="w-10 h-10 rounded-2xl bg-[#2D6A4F] dark:bg-[#3A8A67] text-[#FFFDF8] flex items-center justify-center shadow-sm shrink-0 border-b-2 border-[#1E4B37]">
            <BookHeart className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="font-serif font-bold text-xl tracking-tight whitespace-nowrap block leading-tight">
              SLOVO
            </span>
            <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C] block">
              Russian via Scripture
            </span>
          </div>
        </div>

        <nav className="space-y-1.5 flex-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({id, label, icon: Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl font-semibold text-sm whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#2D6A4F] text-[#FFFDF8] dark:bg-[#3A8A67] shadow-sm border-b-2 border-[#1E4B37]'
                    : 'text-[#4F5B52] dark:text-[#B1BDB4] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* PWA Install Action in Sidebar */}
        {!isInstalled && (isInstallable || isIOS) && (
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
            <span>Install App</span>
          </button>
        )}

        {/* Compact Learner Summary */}
        <div className="pt-4 border-t border-[#E7DEC9] dark:border-[#27332C] space-y-3">
          <div className="flex items-center gap-2.5">
            <BiblicalAvatar config={profile.avatar} size={42} />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{profile.displayName}</div>
              <div className="text-xs text-[#2D6A4F] dark:text-[#66BA93] font-semibold truncate">
                Lvl {level} · {rank.titleEn}
              </div>
            </div>
          </div>
          <div>
            <div className="text-xs flex justify-between text-[#6B766C] dark:text-[#98A69C] mb-1.5 tabular-nums">
              <span>Daily Goal</span>
              <span>
                {profile.todayXp} / {settings.dailyXpGoal} XP
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
              <div
                className="h-full bg-[#D98A2B] dark:bg-[#E7AD56] rounded-full transition-all duration-300"
                style={{width: `${dailyPct}%`}}
              />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FCF9F2]/95 dark:bg-[#121614]/95 safari-glass safe-top border-b border-[#E7DEC9] dark:border-[#27332C] px-4 lg:px-8 min-h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="w-8 h-8 rounded-xl bg-[#2D6A4F] text-[#FFFDF8] flex items-center justify-center shrink-0">
              <BookHeart className="w-4 h-4" />
            </div>
            <span className="font-serif font-bold text-base whitespace-nowrap shrink-0">SLOVO</span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[#6B766C] dark:text-[#98A69C] whitespace-nowrap">
            <span className="font-mono font-semibold text-[#222B24] dark:text-[#F4EFE6]">
              {settings.ruTranslation}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-mono font-semibold text-[#222B24] dark:text-[#F4EFE6]">
              {settings.parallelTranslation}
            </span>
          </div>

          {/* Unboxed Clean Numeric Metrics + Sound + Theme Switch */}
          <div className="flex items-center gap-3.5 text-xs font-semibold tabular-nums">
            <div
              className="flex items-center gap-1.5 text-[#C7791C] dark:text-[#E7AD56]"
              title="Daily Study Streak"
            >
              <Flame className="w-4 h-4" />
              <span>{profile.streak}</span>
            </div>
            <span aria-hidden="true" className="text-[#DDD2B8] dark:text-[#334239]">
              ·
            </span>
            <div
              className="flex items-center gap-1.5 text-[#2D6A4F] dark:text-[#66BA93]"
              title="Grace Shields"
            >
              <Shield className="w-4 h-4" />
              <span>{profile.graceShields}</span>
            </div>
            <span aria-hidden="true" className="hidden sm:inline text-[#DDD2B8] dark:text-[#334239]">
              ·
            </span>
            <div className="hidden sm:block text-[#222B24] dark:text-[#F4EFE6]">
              {profile.xp} XP
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !settings.soundEffects;
                updateSettings({soundEffects: next});
                if (next) playTapSound();
              }}
              className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
              aria-label={settings.soundEffects ? 'Mute sound effects' : 'Enable sound effects'}
              title={settings.soundEffects ? 'Sound effects on' : 'Sound effects muted'}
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
              className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
              aria-label={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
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
                <strong>Time for your daily Russian verse!</strong> Just 2 peaceful minutes keeps your faith &amp; language growing.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeTab !== 'course' && (
                <button
                  type="button"
                  onClick={() => switchTab('course')}
                  className="px-2.5 py-1 rounded-lg bg-[#D98A2B] text-white font-semibold cursor-pointer"
                >
                  Open Path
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

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 py-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 min-h-[58px] bg-[#FFFDF8]/95 dark:bg-[#171E1A]/95 safari-glass safe-bottom border-t border-[#E7DEC9] dark:border-[#27332C] px-1 pt-1 flex items-center justify-around"
      >
        {NAV_ITEMS.map(({id, label, icon: Icon}) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => switchTab(id)}
              className={`flex flex-col items-center justify-center min-w-[48px] h-11 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                active ? 'text-[#2D6A4F] dark:text-[#66BA93]' : 'text-[#6B766C] dark:text-[#98A69C]'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="whitespace-nowrap">{label}</span>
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
          <span>Offline Mode · Using locally cached Scripture</span>
        </div>
      )}

      {/* iOS PWA Install Modal */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div className="w-full max-w-sm surface-card p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-lg font-bold">Install on iPhone or iPad</h3>
            <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
              1. Tap the <strong>Share</strong> button in Safari.
              <br />
              2. Choose <strong>Add to Home Screen</strong>.
            </p>
            <button type="button" onClick={() => setShowIOSGuide(false)} className="btn-primary w-full">
              Got It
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
    </div>
  );
};
