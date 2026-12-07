import {CustomFlashcard, MiniGameId} from '../types';

export type AnkiGrade = 'again' | 'hard' | 'good' | 'easy';

export interface CardMemoryState {
  memoryPct: number; // 0..100 (0 = unknown, 100 = completely mastered)
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  streak: number;
  gameHits: number;
  gameMisses: number;
}

export interface AnkiIntervalOption {
  grade: AnkiGrade;
  intervalLabel: string;
  nextPct: number;
  deltaPct: number;
}

const ANKI_STORAGE_KEY = 'slovo_fc_anki_v1';
const DAY_MS = 86_400_000;
const TEN_MIN_MS = 10 * 60_000;

const ACTIVE_RECALL_GAMES = new Set<MiniGameId>([
  'scribe-spelling',
  'audio-cloze',
  'blitz-60',
  'survival-3',
  'word-catcher',
  'scroll-cloze',
  'context-detective',
  'verse-mosaic',
]);

let memoryStoreCache: Record<string, CardMemoryState> | null = null;
const memoryListeners = new Set<() => void>();

function notifyMemoryChange(): void {
  memoryListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore listener failure
    }
  });
}

export function onFlashcardMemoryChanged(listener: () => void): () => void {
  memoryListeners.add(listener);
  return () => {
    memoryListeners.delete(listener);
  };
}

function readMemoryStore(): Record<string, CardMemoryState> {
  if (memoryStoreCache) return memoryStoreCache;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ANKI_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, CardMemoryState>;
        if (parsed && typeof parsed === 'object') {
          memoryStoreCache = parsed;
          return memoryStoreCache;
        }
      }
    }
  } catch {
    // Ignore storage parse error
  }
  memoryStoreCache = {};
  return memoryStoreCache;
}

function writeMemoryStore(store: Record<string, CardMemoryState>): void {
  memoryStoreCache = store;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ANKI_STORAGE_KEY, JSON.stringify(store));
    }
  } catch {
    // Ignore storage quota error
  }
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(notifyMemoryChange);
  } else {
    setTimeout(notifyMemoryChange, 0);
  }
}

export function hydrateMemoryFromCard(card: CustomFlashcard): CardMemoryState {
  if (!card.reviewCount && !card.correctCount && !card.mastered) {
    return {
      memoryPct: 0,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewAt: 0,
      lastReviewedAt: 0,
      streak: 0,
      gameHits: 0,
      gameMisses: 0,
    };
  }
  const basePct = card.mastered
    ? 92
    : Math.min(84, Math.max(16, card.correctCount * 28 + (card.reviewCount > 0 ? 12 : 0)));
  const intervalDays = card.mastered ? 7 : card.correctCount >= 1 ? 1 : 0;
  const lastAt = card.updatedAt || card.createdAt || Date.now();
  return {
    memoryPct: basePct,
    easeFactor: card.mastered ? 2.6 : 2.5,
    intervalDays,
    repetitions: Math.max(0, card.correctCount),
    lapses: 0,
    nextReviewAt: intervalDays > 0 ? lastAt + intervalDays * DAY_MS : lastAt + TEN_MIN_MS,
    lastReviewedAt: lastAt,
    streak: Math.max(0, card.correctCount),
    gameHits: 0,
    gameMisses: 0,
  };
}

export function getCardMemoryState(card: CustomFlashcard): CardMemoryState {
  const store = readMemoryStore();
  const saved = store[card.id];
  if (saved && typeof saved.memoryPct === 'number') {
    return saved;
  }
  return hydrateMemoryFromCard(card);
}

export function setCardMemoryStateForTest(cardId: string, state: CardMemoryState): void {
  const store = {...readMemoryStore(), [cardId]: state};
  writeMemoryStore(store);
}

export function clearAnkiMemoryCache(): void {
  memoryStoreCache = {};
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ANKI_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
  notifyMemoryChange();
}

export function formatIntervalShort(days: number, lang: 'en' | 'ru' | 'zh' = 'ru'): string {
  if (days <= 0.02) {
    return lang === 'ru' ? '10 мин' : lang === 'zh' ? '10分' : '10m';
  }
  if (days < 1) {
    const hrs = Math.max(1, Math.round(days * 24));
    return lang === 'ru' ? `${hrs} ч` : lang === 'zh' ? `${hrs}时` : `${hrs}h`;
  }
  if (days < 30) {
    const d = Math.round(days);
    return lang === 'ru' ? `${d} дн` : lang === 'zh' ? `${d}天` : `${d}d`;
  }
  const mo = Math.round(days / 30);
  return lang === 'ru' ? `${mo} мес` : lang === 'zh' ? `${mo}月` : `${mo}mo`;
}

function computeNextAnkiState(
  prev: CardMemoryState,
  grade: AnkiGrade,
  now: number
): CardMemoryState {
  let ease = prev.easeFactor || 2.5;
  let reps = prev.repetitions || 0;
  let intervalDays = prev.intervalDays || 0;
  let lapses = prev.lapses || 0;
  let memoryPct = prev.memoryPct || 0;
  let streak = prev.streak || 0;
  let nextReviewAt = now;

  if (grade === 'again') {
    reps = 0;
    lapses += 1;
    ease = Math.max(1.3, +(ease - 0.2).toFixed(2));
    intervalDays = 0;
    nextReviewAt = now + TEN_MIN_MS;
    streak = 0;
    memoryPct = Math.max(0, Math.round(memoryPct * 0.45) - 6);
  } else if (grade === 'hard') {
    ease = Math.max(1.3, +(ease - 0.12).toFixed(2));
    intervalDays = 0;
    nextReviewAt = now + TEN_MIN_MS;
    streak = 0;
    memoryPct = memoryPct >= 20 ? Math.max(0, memoryPct - 5) : memoryPct;
  } else if (grade === 'good') {
    reps += 1;
    if (reps === 1) intervalDays = 1;
    else if (reps === 2) intervalDays = 3;
    else intervalDays = Math.max(4, Math.round(intervalDays * ease));
    nextReviewAt = now + intervalDays * DAY_MS;
    streak += 1;
    const gain = memoryPct === 0 ? 28 : memoryPct < 65 ? 24 : memoryPct < 90 ? 18 : 10;
    memoryPct = Math.min(100, memoryPct + gain);
  } else {
    // easy
    reps += 1;
    ease = Math.min(3.0, +(ease + 0.15).toFixed(2));
    if (reps === 1) intervalDays = 4;
    else if (reps === 2) intervalDays = 9;
    else intervalDays = Math.max(6, Math.round(intervalDays * ease * 1.3));
    nextReviewAt = now + intervalDays * DAY_MS;
    streak += 1;
    const gain = memoryPct === 0 ? 45 : memoryPct < 65 ? 36 : 25;
    memoryPct = Math.min(100, memoryPct + gain);
  }

  return {
    ...prev,
    memoryPct: Math.max(0, Math.min(100, Math.round(memoryPct))),
    easeFactor: ease,
    intervalDays,
    repetitions: reps,
    lapses,
    nextReviewAt,
    lastReviewedAt: now,
    streak,
  };
}

export function previewAnkiIntervals(
  card: CustomFlashcard,
  lang: 'en' | 'ru' | 'zh' = 'ru',
  now = Date.now()
): Record<AnkiGrade, AnkiIntervalOption> {
  const prev = getCardMemoryState(card);
  const grades: AnkiGrade[] = ['again', 'hard', 'good', 'easy'];
  const result = {} as Record<AnkiGrade, AnkiIntervalOption>;
  for (const grade of grades) {
    const simulated = computeNextAnkiState(prev, grade, now);
    result[grade] = {
      grade,
      intervalLabel: formatIntervalShort(simulated.intervalDays, lang),
      nextPct: simulated.memoryPct,
      deltaPct: simulated.memoryPct - prev.memoryPct,
    };
  }
  return result;
}

export function applyAnkiReview(
  card: CustomFlashcard,
  grade: AnkiGrade,
  now = Date.now()
): {
  state: CardMemoryState;
  prevPct: number;
  nextPct: number;
  deltaPct: number;
  knewIt: boolean;
} {
  const prev = getCardMemoryState(card);
  const next = computeNextAnkiState(prev, grade, now);
  const store = {...readMemoryStore(), [card.id]: next};
  writeMemoryStore(store);
  return {
    state: next,
    prevPct: prev.memoryPct,
    nextPct: next.memoryPct,
    deltaPct: next.memoryPct - prev.memoryPct,
    knewIt: grade !== 'again',
  };
}

export function applyGameWordOutcome(
  card: CustomFlashcard,
  correct: boolean,
  gameId: MiniGameId,
  now = Date.now()
): {
  state: CardMemoryState;
  prevPct: number;
  nextPct: number;
  deltaPct: number;
} {
  const prev = getCardMemoryState(card);
  const isActiveRecall = ACTIVE_RECALL_GAMES.has(gameId);

  let nextPct = prev.memoryPct;
  let streak = prev.streak;
  let repetitions = prev.repetitions;
  let intervalDays = prev.intervalDays;
  let nextReviewAt = prev.nextReviewAt;
  let lapses = prev.lapses;
  let easeFactor = prev.easeFactor;

  if (correct) {
    streak += 1;
    repetitions += 1;
    const baseGain = isActiveRecall ? 16 : 12;
    const comboBoost = streak >= 3 ? 5 : streak === 2 ? 2 : 0;
    const dimFactor = nextPct >= 85 ? 0.65 : 1;
    const delta = Math.max(3, Math.round((baseGain + comboBoost) * dimFactor));
    nextPct = Math.min(100, nextPct + delta);
    intervalDays = Math.max(1, intervalDays ? Math.round(intervalDays * 1.4) : nextPct >= 80 ? 4 : 1);
    nextReviewAt = now + intervalDays * DAY_MS;
    easeFactor = Math.min(2.9, +(easeFactor + 0.04).toFixed(2));
  } else {
    streak = 0;
    lapses += 1;
    const drop = isActiveRecall ? 10 : 12;
    nextPct = Math.max(0, nextPct - drop);
    intervalDays = 0;
    nextReviewAt = now + TEN_MIN_MS;
    easeFactor = Math.max(1.3, +(easeFactor - 0.1).toFixed(2));
  }

  const next: CardMemoryState = {
    memoryPct: Math.max(0, Math.min(100, Math.round(nextPct))),
    easeFactor,
    intervalDays,
    repetitions,
    lapses,
    nextReviewAt,
    lastReviewedAt: now,
    streak,
    gameHits: prev.gameHits + (correct ? 1 : 0),
    gameMisses: prev.gameMisses + (correct ? 0 : 1),
  };

  const store = {...readMemoryStore(), [card.id]: next};
  writeMemoryStore(store);

  return {
    state: next,
    prevPct: prev.memoryPct,
    nextPct: next.memoryPct,
    deltaPct: next.memoryPct - prev.memoryPct,
  };
}

export function isCardDueForReview(card: CustomFlashcard, now = Date.now()): boolean {
  const st = getCardMemoryState(card);
  if (st.lastReviewedAt === 0 && st.memoryPct === 0) return true;
  if (st.memoryPct >= 100 && st.nextReviewAt > now) return false;
  return st.nextReviewAt <= now;
}

export function sortCardsByAnkiPriority(cards: CustomFlashcard[], now = Date.now()): CustomFlashcard[] {
  return [...cards].sort((a, b) => {
    const sa = getCardMemoryState(a);
    const sb = getCardMemoryState(b);
    const aDue = sa.lastReviewedAt > 0 && sa.nextReviewAt <= now ? 1 : 0;
    const bDue = sb.lastReviewedAt > 0 && sb.nextReviewAt <= now ? 1 : 0;
    if (aDue !== bDue) return bDue - aDue; // due reviews first

    const aNew = sa.lastReviewedAt === 0 && sa.memoryPct === 0 ? 1 : 0;
    const bNew = sb.lastReviewedAt === 0 && sb.memoryPct === 0 ? 1 : 0;
    if (sa.memoryPct < 100 && sb.memoryPct >= 100) return -1;
    if (sb.memoryPct < 100 && sa.memoryPct >= 100) return 1;

    if (aNew !== bNew) {
      // Weak partially-learned words slightly before brand-new words
      return aNew - bNew;
    }
    if (sa.memoryPct !== sb.memoryPct) return sa.memoryPct - sb.memoryPct;
    return sa.nextReviewAt - sb.nextReviewAt;
  });
}

export function getFolderMemorySummary(cards: CustomFlashcard[], now = Date.now()): {
  avgPct: number;
  dueCount: number;
  newCount: number;
  masteredCount: number;
  perfectCount: number;
} {
  if (cards.length === 0) {
    return {avgPct: 0, dueCount: 0, newCount: 0, masteredCount: 0, perfectCount: 0};
  }
  let sum = 0;
  let dueCount = 0;
  let newCount = 0;
  let masteredCount = 0;
  let perfectCount = 0;
  for (const c of cards) {
    const st = getCardMemoryState(c);
    sum += st.memoryPct;
    if (st.lastReviewedAt === 0 && st.memoryPct === 0) newCount++;
    if (isCardDueForReview(c, now)) dueCount++;
    if (st.memoryPct >= 85 || c.mastered) masteredCount++;
    if (st.memoryPct >= 100) perfectCount++;
  }
  return {
    avgPct: Math.round(sum / cards.length),
    dueCount,
    newCount,
    masteredCount,
    perfectCount,
  };
}

export function getMemoryTier(
  pct: number,
  lang: 'en' | 'ru' | 'zh' = 'ru'
): {
  label: string;
  barColor: string;
  badgeClass: string;
} {
  if (pct >= 100) {
    return {
      label: lang === 'ru' ? 'Знаю 100%' : lang === 'zh' ? '完全掌握' : 'Mastered 100%',
      barColor: '#2D6A4F',
      badgeClass: 'bg-[#E9F5EE] dark:bg-[#142A20] text-[#1D5C40] dark:text-[#7AD4A6] border-[#2D6A4F]/35',
    };
  }
  if (pct >= 75) {
    return {
      label: lang === 'ru' ? 'Уверенно' : lang === 'zh' ? '熟练记忆' : 'Strong',
      barColor: '#3B8A68',
      badgeClass: 'bg-[#EBF6F0] dark:bg-[#162D22] text-[#2D6A4F] dark:text-[#66BA93] border-[#3B8A68]/35',
    };
  }
  if (pct >= 40) {
    return {
      label: lang === 'ru' ? 'Закрепляю' : lang === 'zh' ? '巩固中' : 'Growing',
      barColor: '#D98A2B',
      badgeClass: 'bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F3C86B] border-[#D98A2B]/35',
    };
  }
  if (pct > 0) {
    return {
      label: lang === 'ru' ? 'Начато' : lang === 'zh' ? '初学' : 'Learning',
      barColor: '#C96A42',
      badgeClass: 'bg-[#FCF0EB] dark:bg-[#2B1913] text-[#9C4421] dark:text-[#F2A684] border-[#C96A42]/35',
    };
  }
  return {
    label: lang === 'ru' ? 'Новое' : lang === 'zh' ? '新词' : 'New',
    barColor: '#98A69C',
    badgeClass: 'bg-[#F3ECD9]/80 dark:bg-[#1E2622] text-[#6B766C] dark:text-[#98A69C] border-[#DFD4BC] dark:border-[#2C3A32]',
  };
}
