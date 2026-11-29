import React, {useMemo, useState} from 'react';
import {Award, Check, Cloud, Flame, HardDrive, LogIn, LogOut, Pencil, Shield} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {getLevelInfo, RANKS} from '../../data/progression';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {AvatarCustomizer} from '../avatar/AvatarCustomizer';

function getLast28Days(): string[] {
  const days: string[] = [];
  const today = new Date();
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    days.push(getTodayKey(d));
  }
  return days;
}

export const ProfileView: React.FC = () => {
  const {
    profile,
    settings,
    updateDisplayName,
    updateAvatar,
    handleGoogleSignIn,
    handleSignOut,
    isCloudEnabled,
  } = useApp();

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.displayName);

  const levelInfo = getLevelInfo(profile.xp);
  const last28 = useMemo(() => getLast28Days(), []);
  const activeSet = useMemo(() => new Set(profile.activeDates), [profile.activeDates]);
  const shieldedSet = useMemo(() => new Set(profile.shieldedDates), [profile.shieldedDates]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftName.trim()) {
      updateDisplayName(draftName);
    }
    setEditingName(false);
  };

  return (
    <div className="space-y-6">
      {/* Identity & Account Sync Header */}
      <section className="surface-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <BiblicalAvatar config={profile.avatar} size={76} />
          <div className="space-y-1 min-w-0">
            {editingName ? (
              <form onSubmit={handleSaveName} className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  maxLength={50}
                  className="px-3 py-1.5 rounded-lg border border-[#145F57] bg-white dark:bg-[#131A1E] text-sm font-semibold"
                  autoFocus
                />
                <button type="submit" className="btn-primary text-xs py-1.5 px-2.5">
                  <Check className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-2xl font-bold truncate">{profile.displayName}</h1>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(profile.displayName);
                    setEditingName(true);
                  }}
                  className="p-1.5 rounded-lg hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] text-[#596460] cursor-pointer"
                  aria-label="Изменить имя"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="text-sm font-medium text-[#145F57] dark:text-[#34B3A0]">
              Уровень {levelInfo.level} · {levelInfo.rank.titleRu} ({levelInfo.rank.titleEn})
            </div>

            <div className="flex items-center gap-2 text-xs text-[#596460] dark:text-[#98A6A1]">
              {profile.isGuest ? (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>Локальный режим (IndexedDB)</span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-[#145F57] dark:text-[#34B3A0]" />
                  <span>Облачная синхронизация · {profile.email}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {profile.isGuest ? (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={!isCloudEnabled}
              className="btn-primary text-xs py-2.5 px-4 disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>Войти через Google</span>
            </button>
          ) : (
            <button type="button" onClick={handleSignOut} className="btn-secondary text-xs py-2.5 px-4">
              <LogOut className="w-4 h-4" />
              <span>Выйти</span>
            </button>
          )}
        </div>
      </section>

      {/* Key Metrics + XP Progress Bar */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="surface-card p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between text-xs text-[#596460] dark:text-[#98A6A1]">
            <span className="font-semibold text-[#1A201E] dark:text-[#EEF1EE]">
              Прогресс уровня ({levelInfo.level} / 20)
            </span>
            <span className="tabular-nums">
              {profile.xp} / {levelInfo.nextThreshold} XP
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[#EFECE5] dark:bg-[#222E35] overflow-hidden">
            <div
              className="h-full bg-[#145F57] dark:bg-[#238D7E] rounded-full transition-all duration-300"
              style={{width: `${levelInfo.progressPct}%`}}
            />
          </div>
          <div className="grid grid-cols-3 gap-3 pt-2 text-center">
            <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A]">
              <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Сегодня</div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {profile.todayXp} / {settings.dailyXpGoal}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A]">
              <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Серия</div>
              <div className="text-lg font-bold text-[#B87A24] dark:text-[#E3AD54] tabular-nums mt-0.5 flex items-center justify-center gap-1">
                <Flame className="w-4 h-4" />
                {profile.streak} дн.
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A]">
              <div className="text-xs text-[#596460] dark:text-[#98A6A1]">Щиты благодати</div>
              <div className="text-lg font-bold text-[#145F57] dark:text-[#34B3A0] tabular-nums mt-0.5 flex items-center justify-center gap-1">
                <Shield className="w-4 h-4" />
                {profile.graceShields} / 5
              </div>
            </div>
          </div>
        </div>

        {/* 28-Day Streak Calendar */}
        <div className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Календарь серии (28 дн.)</span>
            <span className="text-[#596460] dark:text-[#98A6A1] tabular-nums">Рекорд: {profile.bestStreak}</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {last28.map((dateKey) => {
              const isActive = activeSet.has(dateKey);
              const isShielded = shieldedSet.has(dateKey);
              return (
                <div
                  key={dateKey}
                  title={`${dateKey}${isActive ? ' · Занятие выполнено' : isShielded ? ' · Защищено Щитом благодати' : ''}`}
                  className={`aspect-square rounded-lg border text-[10px] font-mono flex items-center justify-center tabular-nums ${
                    isActive
                      ? 'bg-[#145F57] dark:bg-[#238D7E] border-transparent text-white font-bold'
                      : isShielded
                      ? 'bg-[#FDF6E7] dark:bg-[#2A2213] border-[#E3AD54] text-[#8A5A11] dark:text-[#E3AD54]'
                      : 'bg-[#F8F7F4] dark:bg-[#131A1E] border-[#E5E2DA] dark:border-[#26323A] text-[#7D8783]'
                  }`}
                >
                  {dateKey.slice(-2)}
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#596460] dark:text-[#98A6A1]">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-[#145F57] inline-block" /> Активный
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-[#E3AD54] inline-block" /> Щит благодати
            </span>
          </div>
        </div>
      </section>

      {/* 10 Thematic Ranks */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-[#B87A24] dark:text-[#E3AD54]" />
          <h2 className="font-serif text-lg font-bold">10 тематических званий</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {RANKS.map((r) => {
            const reached = levelInfo.level >= r.minLevel;
            return (
              <div
                key={r.index}
                className={`p-3 rounded-xl border text-xs space-y-0.5 ${
                  reached
                    ? 'bg-[#F8F7F4] dark:bg-[#131A1E] border-[#145F57]/40'
                    : 'border-[#EFECE5] dark:border-[#243038] opacity-55'
                }`}
              >
                <div className="font-semibold" style={{color: reached ? r.badgeColor : undefined}}>
                  {r.titleRu}
                </div>
                <div className="text-[#596460] dark:text-[#98A6A1] tabular-nums">Ур. {r.minLevel}+</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Customizable Biblical SVG Avatar */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold">Конструктор библейского аватара</h2>
        <AvatarCustomizer
          avatar={profile.avatar}
          unlockedIds={profile.unlockedAvatarItems}
          onChange={updateAvatar}
        />
      </section>
    </div>
  );
};
