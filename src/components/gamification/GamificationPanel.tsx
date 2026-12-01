import React, {useMemo, useState} from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Check,
  Coins,
  Compass,
  Crown,
  Flame,
  Footprints,
  Gamepad2,
  Gift,
  Grid,
  Headphones,
  Highlighter,
  Layers,
  Library,
  Mic,
  Palette,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Trophy,
  Users,
  Volume2,
  Zap,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {
  ACHIEVEMENTS_CATALOG,
  AchievementContext,
  AchievementDef,
  getDailyQuestsForDate,
  getLeagueForXp,
  getLevelInfo,
  LEAGUE_TIERS,
  LEVEL_THRESHOLDS,
  MAX_LEVEL,
} from '../../data/progression';
import {playTapSound} from '../../utils/soundEffects';

const ICON_MAP: Record<string, React.FC<{className?: string}>> = {
  Award,
  BookOpen,
  CalendarCheck,
  Compass,
  Crown,
  Flame,
  Footprints,
  Gamepad2,
  Gift,
  Grid,
  Headphones,
  Highlighter,
  Layers,
  Library,
  Mic,
  Palette,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Trophy,
  Users,
  Volume2,
  Zap,
};

const RARITY_BADGE: Record<AchievementDef['rarity'], string> = {
  bronze: 'bg-[#F5E6DC] text-[#8E4B2B] dark:bg-[#2F1E16] dark:text-[#E2A586]',
  silver: 'bg-[#E8EEEC] text-[#455B54] dark:bg-[#1E2A26] dark:text-[#A9C2BA]',
  gold: 'bg-[#FDF3DC] text-[#9E6716] dark:bg-[#31240E] dark:text-[#F3C86B]',
  mythic: 'bg-[#EFE7FA] text-[#6B3FA0] dark:bg-[#261B38] dark:text-[#CEB0FA]',
};

const CATEGORY_TABS: Array<{id: 'all' | AchievementDef['category']; label: string}> = [
  {id: 'all', label: 'Все'},
  {id: 'learning', label: 'Путь и XP'},
  {id: 'voice', label: 'Голос (Edge TTS)'},
  {id: 'games', label: 'Игры'},
  {id: 'memory', label: 'Память и стиль'},
  {id: 'streak', label: 'Серия'},
];

interface Props {
  compact?: boolean;
}

export const GamificationPanel: React.FC<Props> = ({compact = false}) => {
  const {
    profile,
    srsCards,
    gameStats,
    annotations,
    friends,
    claimAchievement,
    claimDailyQuest,
    buyGraceShieldWithTalents,
  } = useApp();

  const [catFilter, setCatFilter] = useState<'all' | AchievementDef['category']>('all');
  const [showLevelRoad, setShowLevelRoad] = useState(false);

  const ctx: AchievementContext = useMemo(
    () => ({
      profile,
      srsCards,
      gameStats,
      annotations,
      friendsCount: friends.filter((f) => f.status === 'accepted').length,
    }),
    [profile, srsCards, gameStats, annotations, friends]
  );

  const dailyQuests = useMemo(() => getDailyQuestsForDate(profile.todayDate), [profile.todayDate]);
  const claimedToday = new Set(profile.claimedDailyQuests?.[profile.todayDate] ?? []);
  const claimedAchievements = new Set(profile.claimedAchievements ?? []);
  const league = getLeagueForXp(profile.xp);
  const levelInfo = getLevelInfo(profile.xp);
  const talents = profile.talents ?? 0;

  const unlockedAchCount = useMemo(
    () => ACHIEVEMENTS_CATALOG.filter((a) => a.getProgress(ctx) >= a.target).length,
    [ctx]
  );

  const filteredAchievements = useMemo(() => {
    const list =
      catFilter === 'all'
        ? ACHIEVEMENTS_CATALOG
        : ACHIEVEMENTS_CATALOG.filter((a) => a.category === catFilter);
    return [...list].sort((a, b) => {
      const aReady = a.getProgress(ctx) >= a.target && !claimedAchievements.has(a.id) ? 1 : 0;
      const bReady = b.getProgress(ctx) >= b.target && !claimedAchievements.has(b.id) ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      const aClaimed = claimedAchievements.has(a.id) ? 1 : 0;
      const bClaimed = claimedAchievements.has(b.id) ? 1 : 0;
      return aClaimed - bClaimed;
    });
  }, [catFilter, ctx, claimedAchievements]);

  if (compact) {
    return (
      <section className="surface-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{backgroundColor: league.bg, color: league.color}}
            >
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold flex items-center gap-2">
                <span>Задания дня</span>
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{backgroundColor: league.bg, color: league.color}}
                >
                  {league.nameRu}
                </span>
              </div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Уровень {levelInfo.level} · {levelInfo.rank.titleRu} · Достижения {unlockedAchCount}/
                {ACHIEVEMENTS_CATALOG.length}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-[#B87A24] dark:text-[#F3C86B] px-3 py-1.5 rounded-xl bg-[#FDF4E2] dark:bg-[#2B2111] border border-[#E7AD56]/40">
            <Coins className="w-3.5 h-3.5" />
            <span className="tabular-nums">{talents} Талантов</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {dailyQuests.map((q) => {
            const prog = Math.min(q.target, q.getProgress(ctx));
            const pct = Math.round((prog / q.target) * 100);
            const done = prog >= q.target;
            const claimed = claimedToday.has(q.id);
            return (
              <div
                key={q.id}
                className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 transition ${
                  claimed
                    ? 'bg-[#E9F5EE]/50 dark:bg-[#142A20]/50 border-[#2D6A4F]/40 opacity-80'
                    : done
                    ? 'bg-[#FDF4E2]/70 dark:bg-[#2B2111]/60 border-[#D98A2B]'
                    : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1 text-xs font-bold">
                    <span className="truncate">{q.titleRu}</span>
                    <span className="tabular-nums text-[#6B766C] dark:text-[#98A69C]">
                      {prog}/{q.target}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">{q.descRu}</div>
                </div>

                <div className="space-y-1.5">
                  <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${done ? 'bg-[#D98A2B]' : 'bg-[#2D6A4F]'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                  {claimed ? (
                    <div className="text-[11px] font-bold text-[#2D6A4F] dark:text-[#66BA93] flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Награда получена</span>
                    </div>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => claimDailyQuest(q.id)}
                      className="w-full py-1 px-2.5 rounded-lg bg-[#D98A2B] hover:bg-[#C27820] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Gift className="w-3 h-3" />
                      <span>Забрать +{q.xpReward} XP · +{q.talentReward}</span>
                    </button>
                  ) : (
                    <div className="text-[11px] text-[#8E9790] font-medium">
                      Награда: +{q.xpReward} XP · +{q.talentReward} Талантов
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* League + Treasury + Shield Shop */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{backgroundColor: league.bg, color: league.color}}
            >
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold">Лига: {league.nameRu}</h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Казна Талантов: <strong className="text-[#B87A24] dark:text-[#F3C86B]">{talents}</strong> ·
                Уровень {levelInfo.level} из {MAX_LEVEL}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={buyGraceShieldWithTalents}
              disabled={talents < 50 || profile.graceShields >= 5}
              className="btn-secondary text-xs py-2 px-3 disabled:opacity-50"
            >
              <Shield className="w-3.5 h-3.5 text-[#2D6A4F]" />
              <span>Щит Благодати (+1) · 50 Талантов</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowLevelRoad((v) => !v);
              }}
              className="btn-primary text-xs py-2 px-3"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{showLevelRoad ? 'Скрыть 30 уровней' : 'Карта 30 уровней'}</span>
            </button>
          </div>
        </div>

        {/* 5 Leagues Progress Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {LEAGUE_TIERS.map((tier) => {
            const reached = profile.xp >= tier.minXp;
            const current = league.id === tier.id;
            return (
              <div
                key={tier.id}
                className={`p-2.5 rounded-2xl border text-xs transition ${
                  current
                    ? 'border-[#D98A2B] ring-2 ring-[#D98A2B]/25'
                    : reached
                    ? 'border-[#2D6A4F]/40'
                    : 'border-[#E7DEC9] dark:border-[#2C3A32] opacity-55'
                }`}
                style={{backgroundColor: reached ? tier.bg : undefined}}
              >
                <div className="font-bold truncate" style={{color: tier.color}}>
                  {tier.nameRu}
                </div>
                <div className="text-[11px] text-[#556157] tabular-nums">{tier.minXp} XP+</div>
              </div>
            );
          })}
        </div>

        {/* 30-Level Interactive Progression Road */}
        {showLevelRoad && (
          <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A]">
            <div className="text-xs font-bold mb-2.5 text-[#6B766C] dark:text-[#98A69C]">
              Путь 30 уровней (+50 Талантов за каждый новый уровень)
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {LEVEL_THRESHOLDS.map((xpReq, i) => {
                const lvl = i + 1;
                const reached = levelInfo.level >= lvl;
                const isCurrent = levelInfo.level === lvl;
                return (
                  <div
                    key={lvl}
                    className={`p-2 rounded-xl border text-center transition ${
                      isCurrent
                        ? 'bg-[#2D6A4F] text-white border-transparent shadow-sm scale-105'
                        : reached
                        ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F]/40 text-[#1D4835] dark:text-[#9BE2BC]'
                        : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32] opacity-60'
                    }`}
                  >
                    <div className="text-xs font-extrabold">Ур.{lvl}</div>
                    <div className="text-[10px] opacity-80 tabular-nums">{xpReq}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Daily Quests */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#D98A2B]" />
          <h2 className="font-serif text-lg font-bold">Ежедневные задания</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {dailyQuests.map((q) => {
            const prog = Math.min(q.target, q.getProgress(ctx));
            const pct = Math.round((prog / q.target) * 100);
            const done = prog >= q.target;
            const claimed = claimedToday.has(q.id);
            return (
              <div
                key={q.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                  claimed
                    ? 'bg-[#E9F5EE]/50 dark:bg-[#142A20]/50 border-[#2D6A4F]/40'
                    : done
                    ? 'bg-[#FDF4E2]/70 dark:bg-[#2B2111]/60 border-[#D98A2B]'
                    : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>{q.titleRu}</span>
                    <span className="text-xs tabular-nums text-[#6B766C] dark:text-[#98A69C]">
                      {prog}/{q.target}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-1">{q.descRu}</p>
                </div>
                <div className="space-y-2">
                  <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${done ? 'bg-[#D98A2B]' : 'bg-[#2D6A4F]'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                  {claimed ? (
                    <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93] flex items-center gap-1">
                      <Check className="w-4 h-4" />
                      <span>Выполнено</span>
                    </div>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => claimDailyQuest(q.id)}
                      className="btn-primary w-full text-xs py-2"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Забрать +{q.xpReward} XP · +{q.talentReward} Талантов</span>
                    </button>
                  ) : (
                    <div className="text-[11px] font-semibold text-[#8E9790]">
                      +{q.xpReward} XP · +{q.talentReward} Талантов
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 24 Achievements Showcase */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#D98A2B]" />
            <div>
              <h2 className="font-serif text-lg font-bold">
                Достижения ({unlockedAchCount} / {ACHIEVEMENTS_CATALOG.length})
              </h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Выполняйте испытания, забирайте XP и Таланты для Студии Героя
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playTapSound();
                setCatFilter(t.id);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                catFilter === t.id
                  ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white border-transparent'
                  : 'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredAchievements.map((ach) => {
            const Icon = ICON_MAP[ach.icon] ?? Trophy;
            const rawProg = ach.getProgress(ctx);
            const prog = Math.min(ach.target, rawProg);
            const pct = Math.round((prog / ach.target) * 100);
            const unlocked = rawProg >= ach.target;
            const claimed = claimedAchievements.has(ach.id);

            return (
              <div
                key={ach.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition ${
                  claimed
                    ? 'bg-[#E9F5EE]/55 dark:bg-[#142A20]/55 border-[#2D6A4F]/50'
                    : unlocked
                    ? 'bg-[#FDF4E2]/80 dark:bg-[#2B2111]/70 border-[#D98A2B] shadow-xs'
                    : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      unlocked
                        ? 'bg-[#D98A2B] text-white'
                        : 'bg-[#EFE7D4] dark:bg-[#222C26] text-[#6B766C] dark:text-[#98A69C]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-bold truncate">{ach.titleRu}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${RARITY_BADGE[ach.rarity]}`}
                      >
                        {ach.rarity}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5 leading-snug">
                      {ach.descRu}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-semibold tabular-nums text-[#6B766C] dark:text-[#98A69C]">
                    <span>
                      {prog} / {ach.target}
                    </span>
                    <span>
                      +{ach.xpReward} XP · +{ach.talentReward} Талантов
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        unlocked ? 'bg-[#D98A2B]' : 'bg-[#2D6A4F]'
                      }`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                  {claimed ? (
                    <div className="text-[11px] font-bold text-[#2D6A4F] dark:text-[#66BA93] flex items-center gap-1 pt-0.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>Награда получена</span>
                    </div>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => claimAchievement(ach.id)}
                      className="w-full mt-1 py-1.5 px-3 rounded-xl bg-[#D98A2B] hover:bg-[#C27820] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Получить награду</span>
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
