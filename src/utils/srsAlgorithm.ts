import {SrsCard, UserProfile} from '../types';

export type SrsQuality = 0 | 3 | 4 | 5;

const DAY_MS = 24 * 60 * 60 * 1000;

export function createSrsCard(params: {
  id: string;
  type: 'verse' | 'word';
  frontRu: string;
  backTranslation: string;
  contextRef?: string;
  strongs?: string;
}): SrsCard {
  const now = Date.now();
  return {
    ...params,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    nextReviewAt: now,
    createdAt: now,
  };
}

export function scheduleSrsCard(card: SrsCard, quality: SrsQuality, nowMs = Date.now()): SrsCard {
  let {easeFactor, repetitions, intervalDays, lapses} = card;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
    lapses += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  } else {
    if (repetitions === 0) {
      intervalDays = quality === 3 ? 1 : quality === 4 ? 2 : 4;
    } else if (repetitions === 1) {
      intervalDays = quality === 3 ? 4 : quality === 4 ? 6 : 9;
    } else {
      const mult = quality === 3 ? 0.8 : quality === 4 ? 1.0 : 1.3;
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor * mult));
    }
    repetitions += 1;
    const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
    easeFactor = Math.max(1.3, Number((easeFactor + delta).toFixed(2)));
  }

  return {
    ...card,
    easeFactor,
    repetitions,
    intervalDays,
    lapses,
    nextReviewAt: nowMs + intervalDays * DAY_MS,
  };
}

export function getDueCards(cards: SrsCard[], nowMs = Date.now()): SrsCard[] {
  return cards
    .filter((c) => c.nextReviewAt <= nowMs)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysDiff(fromKey: string, toKey: string): number {
  const a = new Date(`${fromKey}T00:00:00Z`).getTime();
  const b = new Date(`${toKey}T00:00:00Z`).getTime();
  return Math.round((b - a) / DAY_MS);
}

export function addDaysToKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function applyStreakActivity(
  profile: UserProfile,
  todayKey: string
): {updated: UserProfile; usedShields: number} {
  if (profile.lastActiveDate === todayKey) {
    return {updated: profile, usedShields: 0};
  }

  let streak = profile.streak;
  let graceShields = profile.graceShields;
  let usedShields = 0;
  const shieldedDates = new Set(profile.shieldedDates);
  const activeDates = new Set(profile.activeDates);

  if (!profile.lastActiveDate) {
    streak = 1;
  } else {
    const gap = daysDiff(profile.lastActiveDate, todayKey);
    if (gap === 1) {
      streak += 1;
    } else if (gap > 1) {
      const missed = gap - 1;
      if (graceShields >= missed) {
        graceShields -= missed;
        usedShields = missed;
        for (let i = 1; i <= missed; i++) {
          shieldedDates.add(addDaysToKey(profile.lastActiveDate, i));
        }
        streak += 1;
      } else {
        streak = 1;
      }
    }
  }

  activeDates.add(todayKey);
  if (streak > 0 && streak % 7 === 0 && graceShields < 5) {
    graceShields += 1;
  }

  return {
    usedShields,
    updated: {
      ...profile,
      streak,
      bestStreak: Math.max(profile.bestStreak, streak),
      graceShields,
      lastActiveDate: todayKey,
      activeDates: Array.from(activeDates).slice(-90),
      shieldedDates: Array.from(shieldedDates).slice(-90),
    },
  };
}

export function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = () => Array.from({length: 4}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `SLOVO-${seg()}-${seg()}`;
}
