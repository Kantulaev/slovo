import React, {Suspense, lazy, useMemo, useState} from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  BookmarkPlus,
  Check,
  Cloud,
  Coins,
  Flame,
  HardDrive,
  LogIn,
  LogOut,
  Pencil,
  ScrollText,
  Settings,
  Share2,
  Shield,
  Sparkles,
  User,
  Users,
  Volume2,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {ProfileSection} from '../../types';
import {getLeagueForXp, getLeagueName, getLevelInfo, getRankTitle, HERO_TITLES, MAX_LEVEL, RANKS} from '../../data/progression';
import {COURSE_NODES} from '../../data/curriculum365';
import {DEVOTIONAL_JOURNEYS} from '../../data/studyData';
import {computeBookMastery} from '../../utils/russianPhonetics';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {pickL} from '../../utils/i18n';
import {speakRussian} from '../../services/speechService';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {AvatarCustomizer} from '../avatar/AvatarCustomizer';
import {GamificationPanel} from '../gamification/GamificationPanel';
import {
  MasterScroll66Modal,
  StrongsAtlasModal,
  summarizeWordMasteryTiers,
  WeeklyReportModal,
} from '../gamification/GamificationShowcaseModals';
import {RootTreeExplorer} from '../course/RootTreeExplorer';
import {AchievementCardModal} from './AchievementCardModal';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';

const FriendsView = lazy(() =>
  import('../friends/FriendsView').then((m) => ({default: m.FriendsView}))
);
const SettingsView = lazy(() =>
  import('../settings/SettingsView').then((m) => ({default: m.SettingsView}))
);
const UpdatesChronicleView = lazy(() =>
  import('../updates/UpdatesChronicleView').then((m) => ({default: m.UpdatesChronicleView}))
);
import {DailyMannaCard} from '../course/DailyMannaCard';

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

const SubViewFallback: React.FC = () => (
  <div className="surface-card p-6 space-y-3">
    <div className="h-5 w-48 rounded-lg skeleton-shimmer" />
    <div className="h-24 w-full rounded-xl skeleton-shimmer" />
  </div>
);

export const ProfileView: React.FC = () => {
  const {
    profile,
    settings,
    friends,
    srsCards,
    toughWords,
    importToughWordsToSrs,
    jumpToBibleChapter,
    profileSection,
    setProfileSection,
    updateDisplayName,
    updateAvatar,
    handleGoogleSignIn,
    handleSignOut,
    isCloudEnabled,
    t,
  } = useApp();

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.displayName);
  const [showShareCard, setShowShareCard] = useState(false);
  const [showMasterScroll, setShowMasterScroll] = useState(false);
  const [showStrongsAtlas, setShowStrongsAtlas] = useState(false);
  const [showWeeklyReport, setShowWeeklyReport] = useState(false);

  const lang = settings.uiLang;
  const isRu = lang === 'ru';
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);

  const bookMastery = useMemo(
    () =>
      computeBookMastery({
        courseNodes: COURSE_NODES,
        completedRounds: profile.completedRounds,
        srsCards,
        xp: profile.xp,
      }),
    [profile.completedRounds, srsCards, profile.xp]
  );
  const wordTiers = useMemo(() => summarizeWordMasteryTiers(srsCards), [srsCards]);

  const levelInfo = getLevelInfo(profile.xp);
  const last28 = useMemo(() => getLast28Days(), []);
  const activeSet = useMemo(() => new Set(profile.activeDates), [profile.activeDates]);
  const shieldedSet = useMemo(() => new Set(profile.shieldedDates), [profile.shieldedDates]);
  const incomingFriendsCount = useMemo(
    () => friends.filter((f) => f.status === 'incoming').length,
    [friends]
  );

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftName.trim()) {
      updateDisplayName(draftName);
    }
    setEditingName(false);
  };

  const SECTION_TABS: Array<{
    id: ProfileSection;
    label: string;
    icon: React.FC<{className?: string}>;
    badge?: number;
  }> = [
    {id: 'overview', label: t('profile.overview'), icon: User},
    {id: 'fellowship', label: t('profile.fellowship'), icon: Users, badge: incomingFriendsCount},
    {id: 'updates', label: t('nav.updates'), icon: Sparkles},
    {id: 'settings', label: t('profile.settings'), icon: Settings},
  ];

  return (
    <div className="space-y-6">
      {/* Unified Profile Hub Segmented Bar (Overview · Fellowship · Settings) */}
      <div
        role="tablist"
        aria-label="Profile sections"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#F3ECD9]/80 dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#27332C]"
      >
        {SECTION_TABS.map(({id, label, icon: Icon, badge}) => {
          const active = profileSection === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              title={label}
              aria-label={label}
              onClick={() => {
                playTapSound();
                setProfileSection(id);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-[#FFFDF8] shadow-xs'
                  : 'text-[#556157] dark:text-[#A4B2A8] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {badge && badge > 0 ? (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                    active ? 'bg-white/25 text-white' : 'bg-[#D98A2B] text-white'
                  }`}
                >
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Fellowship Sub-View */}
      {profileSection === 'fellowship' && (
        <Suspense fallback={<SubViewFallback />}>
          <FriendsView />
        </Suspense>
      )}

      {/* Updates Sub-View */}
      {profileSection === 'updates' && (
        <Suspense fallback={<SubViewFallback />}>
          <UpdatesChronicleView />
        </Suspense>
      )}

      {/* Settings Sub-View */}
      {profileSection === 'settings' && (
        <Suspense fallback={<SubViewFallback />}>
          <SettingsView />
        </Suspense>
      )}

      {/* Overview Sub-View */}
      {profileSection === 'overview' && (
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
                      className="px-3 py-1.5 rounded-xl border border-[#2D6A4F] bg-[#FFFDF8] dark:bg-[#151C18] text-sm font-semibold"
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
                        playTapSound();
                        setDraftName(profile.displayName);
                        setEditingName(true);
                      }}
                      className="p-1.5 rounded-lg hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] text-[#6B766C] cursor-pointer"
                      aria-label="Edit display name"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                  <span>
                    {L('Level', 'Уровень', '等级')} {levelInfo.level} / {MAX_LEVEL} · {getRankTitle(levelInfo.rank, lang)}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                    style={{
                      backgroundColor:
                        (HERO_TITLES.find((t) => t.id === (profile.avatar.titleId ?? 'title_wayfarer')) ?? HERO_TITLES[0]).color,
                    }}
                  >
                    <Sparkles className="w-3 h-3" />
                    {lang === 'ru'
                      ? (HERO_TITLES.find((t) => t.id === (profile.avatar.titleId ?? 'title_wayfarer')) ?? HERO_TITLES[0]).titleRu
                      : (HERO_TITLES.find((t) => t.id === (profile.avatar.titleId ?? 'title_wayfarer')) ?? HERO_TITLES[0]).titleEn}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FDF4E2] dark:bg-[#2B2111] text-[#B87A24] dark:text-[#F3C86B]">
                    <Coins className="w-3 h-3" />
                    {profile.talents ?? 0} {L('Talents', 'Талантов', '金币')}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
                  {profile.isGuest ? (
                    <>
                      <HardDrive className="w-3.5 h-3.5" />
                      <span>Local Guest Mode (IndexedDB)</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                      <span>Firebase Cloud Sync · {profile.email}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setProfileSection('fellowship');
                }}
                className="btn-secondary text-xs py-2.5 px-3.5"
              >
                <Users className="w-4 h-4" />
                <span>{t('profile.fellowship')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setProfileSection('settings');
                }}
                className="btn-secondary text-xs py-2.5 px-3.5"
              >
                <Settings className="w-4 h-4" />
                <span>{t('profile.settings')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowShareCard(true);
                }}
                className="btn-secondary text-xs py-2.5 px-3.5"
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </button>
              {profile.isGuest ? (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={!isCloudEnabled}
                  title="Merges your local XP, streak, and SRS cards safely with your Google account"
                  className="btn-primary text-xs py-2.5 px-4 disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in with Google</span>
                </button>
              ) : (
                <button type="button" onClick={handleSignOut} className="btn-secondary text-xs py-2.5 px-4">
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </section>

          {showShareCard && <AchievementCardModal onClose={() => setShowShareCard(false)} />}
          {showMasterScroll && <MasterScroll66Modal onClose={() => setShowMasterScroll(false)} />}
          {showStrongsAtlas && <StrongsAtlasModal onClose={() => setShowStrongsAtlas(false)} />}
          {showWeeklyReport && <WeeklyReportModal onClose={() => setShowWeeklyReport(false)} />}

          {/* Creative Collections & Digest Strip: 66-Book Master Scroll · Strong's Atlas · Weekly Report */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowMasterScroll(true);
              }}
              className="surface-card p-4 text-left hover:border-[#D98A2B] transition cursor-pointer flex items-center gap-3.5"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#FDF4E2] dark:bg-[#2A2213] text-[#C7791C] dark:text-[#F2C16B] flex items-center justify-center shrink-0">
                <ScrollText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-serif font-bold text-sm truncate">
                  {L('Master’s Scroll (66)', 'Свиток Мастера (66)', '66卷书印章')}
                </div>
                <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                  {L('Collect seals for every book', 'Печати всех книг Библии', '收集每卷圣经印章')}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowStrongsAtlas(true);
              }}
              className="surface-card p-4 text-left hover:border-[#2D6A4F] transition cursor-pointer flex items-center gap-3.5"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-serif font-bold text-sm truncate">
                  {L('Strong’s Root Atlas', 'Карта корней Strong’s', '希伯来/希腊词根图谱')}
                </div>
                <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                  {L('Glowing Hebrew & Greek roots', 'Иврит и греческий на карте', '点亮圣经原文词根')}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowWeeklyReport(true);
              }}
              className="surface-card p-4 text-left hover:border-[#3B82A6] transition cursor-pointer flex items-center gap-3.5"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#EDF5FA] dark:bg-[#15232E] text-[#256787] dark:text-[#7CC4E8] flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-serif font-bold text-sm truncate">
                  {L('Weekly Digest', 'Отчёт недели', '每周学习报告')}
                </div>
                <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                  {L('Tiers, top book & share card', 'Уровни слов, книга недели', '掌握等级与分享卡片')}
                </div>
              </div>
            </button>
          </section>

          {/* Key Metrics + XP Progress Bar */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="surface-card p-5 space-y-3 md:col-span-2">
              <div className="flex items-center justify-between text-xs text-[#6B766C] dark:text-[#98A69C]">
                <span className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                  {L('Level Progress', 'Прогресс уровня', '等级进度')} ({levelInfo.level} / {MAX_LEVEL}) ·{' '}
                  {getLeagueName(getLeagueForXp(profile.xp), lang)}
                </span>
                <span className="tabular-nums">
                  {profile.xp} / {levelInfo.nextThreshold} XP
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                <div
                  className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] rounded-full transition-all duration-300"
                  style={{width: `${levelInfo.progressPct}%`}}
                />
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="p-3 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32]">
                  <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">Today</div>
                  <div className="text-lg font-bold tabular-nums mt-0.5">
                    {profile.todayXp} / {settings.dailyXpGoal}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32]">
                  <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">Streak</div>
                  <div className="text-lg font-bold text-[#C7791C] dark:text-[#E7AD56] tabular-nums mt-0.5 flex items-center justify-center gap-1">
                    <Flame className="w-4 h-4" />
                    {profile.streak}d
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32]">
                  <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">Grace Shields</div>
                  <div className="text-lg font-bold text-[#2D6A4F] dark:text-[#66BA93] tabular-nums mt-0.5 flex items-center justify-center gap-1">
                    <Shield className="w-4 h-4" />
                    {profile.graceShields} / 5
                  </div>
                </div>
              </div>
            </div>

            {/* 28-Day Streak Calendar */}
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">28-Day Devotional Calendar</span>
                <span className="text-[#6B766C] dark:text-[#98A69C] tabular-nums">Best: {profile.bestStreak}d</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {last28.map((dateKey) => {
                  const isActive = activeSet.has(dateKey);
                  const isShielded = shieldedSet.has(dateKey);
                  return (
                    <div
                      key={dateKey}
                      title={`${dateKey}${isActive ? ' · Completed study' : isShielded ? ' · Protected by Grace Shield' : ''}`}
                      className={`aspect-square rounded-lg border text-[10px] font-mono flex items-center justify-center tabular-nums ${
                        isActive
                          ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] border-transparent text-white font-bold'
                          : isShielded
                          ? 'bg-[#FDF4E2] dark:bg-[#2C2212] border-[#E7AD56] text-[#9A5E14] dark:text-[#E7AD56]'
                          : 'bg-[#F7F1E4] dark:bg-[#151C18] border-[#E7DEC9] dark:border-[#2C3A32] text-[#7D877E]'
                      }`}
                    >
                      {dateKey.slice(-2)}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-[#2D6A4F] inline-block" /> Active
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-[#E7AD56] inline-block" /> Grace Shield
                </span>
              </div>
            </div>
          </section>

          {/* Customizable Hero Avatar Studio */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl font-bold">
              {L('Hero Studio · Full Customization', 'Студия Героя · Свободная кастомизация', '英雄工作室 · 自由装扮')}
            </h2>
            <AvatarCustomizer
              avatar={profile.avatar}
              unlockedIds={profile.unlockedAvatarItems}
              onChange={updateAvatar}
            />
          </section>

          {/* Biblical Russian Mastery by Book + SRS Word Mastery Tiers */}
          <section className="surface-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-bold">
                  {L('Biblical Russian Mastery by Book', 'Владение библейским русским по книгам', '圣经俄语分卷掌握度')}
                </h2>
                <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                  {L(
                    'Share of key vocabulary mastered across landmark Scripture books.',
                    'Какой процент ключевой лексики главных книг Библии вы уже освоили.',
                    '核心圣经俄语词汇在经典书卷中的掌握比例。'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span className="px-2 py-0.5 rounded-lg bg-[#FDF4E2] dark:bg-[#2B2111] text-[#B07046]">
                  🥉 {wordTiers.bronze}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-[#EDF2F5] dark:bg-[#1E262B] text-[#687780]">
                  🥈 {wordTiers.silver}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-[#FDF4E2] dark:bg-[#2B2111] text-[#C7791C]">
                  🥇 {wordTiers.gold}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93]">
                  👑 {wordTiers.master}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {bookMastery.map((b) => (
                <div
                  key={b.bookId}
                  className="p-3.5 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-serif font-bold text-sm truncate">
                        {isRu ? b.nameRu : b.nameEn}
                      </div>
                      <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] truncate">
                        {isRu ? b.subtitleRu : b.subtitleEn}
                      </div>
                    </div>
                    <span className="text-sm font-bold tabular-nums" style={{color: b.accent}}>
                      {b.masteryPct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFE7D4] dark:bg-[#243029] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{width: `${b.masteryPct}%`, backgroundColor: b.accent}}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                    <span className="tabular-nums">
                      ~{b.knownVocabCount} / {b.totalKeyVocab} {isRu ? 'слов' : 'words'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        jumpToBibleChapter(b.bookId, b.suggestedChapter, 1);
                      }}
                      className="font-semibold hover:underline cursor-pointer"
                      style={{color: b.accent}}
                    >
                      {isRu ? 'Читать →' : 'Read →'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Auto-Tracked "My Tough Words" Dictionary */}
          {toughWords.length > 0 && (
            <section className="surface-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold">
                    {L('My Tough Words', 'Мои трудные слова', '我的难点词汇')} ({toughWords.length})
                  </h2>
                  <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                    {L(
                      'Words you tapped most frequently in the Bible reader — ready for SRS review.',
                      'Слова, на которые вы чаще всего нажимали в читалке — готовы к повторению в SRS.',
                      '你在阅读圣经时最常点击查阅的俄语单词。'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playCorrectSound();
                    importToughWordsToSrs();
                  }}
                  className="btn-primary text-xs py-2 px-3.5"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{L('Send All to SRS', 'Добавить все в SRS', '全部加入复习')}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {toughWords.slice(0, 16).map((tw) => (
                  <button
                    key={tw.word}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      speakRussian(tw.word, {rate: 0.88, voiceName: settings.ttsVoiceName});
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] hover:border-[#2D6A4F] transition cursor-pointer inline-flex items-center gap-2 text-xs"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                    <span className="font-serif font-bold text-sm">{tw.stressed}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F2C16B] font-mono text-[10px] font-bold">
                      {tw.count}×
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Daily Manna & Gamification Hub */}
          <DailyMannaCard />
          <GamificationPanel />

          {/* 12 Thematic Ranks */}
          <section className="surface-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#D98A2B] dark:text-[#E7AD56]" />
              <h2 className="font-serif text-lg font-bold">
                {L('12 Pilgrim Ranks', '12 рангов паломника', '12 个成长称号')}
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {RANKS.map((r) => {
                const reached = levelInfo.level >= r.minLevel;
                return (
                  <div
                    key={r.index}
                    className={`p-3 rounded-2xl border text-xs space-y-0.5 ${
                      reached
                        ? 'bg-[#F7F1E4] dark:bg-[#151C18] border-[#2D6A4F]/40'
                        : 'border-[#EFE7D4] dark:border-[#25312A] opacity-55'
                    }`}
                  >
                    <div className="font-semibold" style={{color: reached ? r.badgeColor : undefined}}>
                      {getRankTitle(r, lang)}
                    </div>
                    <div className="text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                      {L('Lvl', 'Ур.', '级')} {r.minLevel}+
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 7-Day Reading Journey Badges */}
          <section className="surface-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#2D6A4F] dark:text-[#66BA93]" />
              <h2 className="font-serif text-lg font-bold">7-Day Journey Badges</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {DEVOTIONAL_JOURNEYS.map((j) => {
                const doneCount = profile.journeyProgress?.[j.id]?.length ?? 0;
                const complete = doneCount >= 7;
                return (
                  <div
                    key={j.id}
                    className={`p-3.5 rounded-2xl border space-y-1.5 ${
                      complete
                        ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]'
                        : 'bg-[#F7F1E4]/70 dark:bg-[#151C18] border-[#E7DEC9] dark:border-[#2C3A32]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold" style={{color: j.accent}}>
                        {j.badgeTitleEn}
                      </span>
                      <span className="tabular-nums text-[#6B766C] dark:text-[#98A69C]">{doneCount}/7</span>
                    </div>
                    <div className="text-xs font-medium text-[#222B24] dark:text-[#F4EFE6]">{j.titleEn}</div>
                    <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{width: `${Math.round((doneCount / 7) * 100)}%`, backgroundColor: j.accent}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Living Roots Lexicon */}
          <section className="surface-card p-5">
            <RootTreeExplorer embedded />
          </section>
        </div>
      )}
    </div>
  );
};
