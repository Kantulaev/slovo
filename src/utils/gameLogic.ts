import {MiniGameId} from '../types';

export type GameDifficulty = 'gentle' | 'standard' | 'scholar';
export type BrainDomain = 'memory' | 'attention' | 'auditory' | 'logic';

export interface DifficultyConfig {
  id: GameDifficulty;
  label: string;
  labelZh: string;
  desc: string;
  descZh: string;
  roundsPerSession: number;
  flashSecondsPerCard: number;
  memoryPairCount: number;
  catcherWaves: number;
  xpMultiplier: number;
}

export const DIFFICULTY_CONFIGS: Record<GameDifficulty, DifficultyConfig> = {
  gentle: {
    id: 'gentle',
    label: 'Gentle',
    labelZh: '轻松',
    desc: 'Relaxed pace & helpful hints · 6 rounds',
    descZh: '节奏舒缓，附带贴心提示 · 6 轮',
    roundsPerSession: 6,
    flashSecondsPerCard: 12,
    memoryPairCount: 6,
    catcherWaves: 4,
    xpMultiplier: 1,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    labelZh: '标准',
    desc: 'Balanced challenge & combos · 10 rounds',
    descZh: '难度适中，支持连击加成 · 10 轮',
    roundsPerSession: 10,
    flashSecondsPerCard: 7.5,
    memoryPairCount: 10,
    catcherWaves: 6,
    xpMultiplier: 1.25,
  },
  scholar: {
    id: 'scholar',
    label: 'Scholar',
    labelZh: '学者',
    desc: 'Brisk timer & full brain workout · 10 rounds',
    descZh: '紧凑计时，全脑深度训练 · 10 轮',
    roundsPerSession: 10,
    flashSecondsPerCard: 5,
    memoryPairCount: 10,
    catcherWaves: 6,
    xpMultiplier: 1.5,
  },
};

export function getDifficultyParams(difficulty: GameDifficulty = 'standard'): DifficultyConfig {
  return DIFFICULTY_CONFIGS[difficulty] ?? DIFFICULTY_CONFIGS.standard;
}

export function computeStarRating(accuracyPct: number): 1 | 2 | 3 {
  if (accuracyPct >= 90) return 3;
  if (accuracyPct >= 65) return 2;
  return 1;
}

export function computeComboBonus(streak: number, basePoints = 20): {multiplier: number; points: number} {
  const multiplier = streak >= 6 ? 3 : streak >= 4 ? 2 : streak >= 2 ? 1.5 : 1;
  return {multiplier, points: Math.round(basePoints * multiplier)};
}

const DOMAIN_BUCKETS: Record<BrainDomain, MiniGameId[]> = {
  memory: ['memory-pairs', 'scribe-spelling', 'verse-mosaic', 'chronicle-timeline'],
  attention: ['meaning-flash', 'word-catcher'],
  auditory: ['audio-echo', 'stress-hunter', 'audio-cloze'],
  logic: ['scroll-cloze', 'root-tree', 'context-detective', 'aspect-duel', 'strongs-match', 'case-architect', 'parable-riddle'],
};

/**
 * Picks 3 daily games from 3 DIFFERENT brain domains so every Daily Brain Workout
 * exercises memory, attention/speed, listening/prosody, and linguistic logic in balance.
 */
export function pickBrainWorkoutMix(dateStr: string): [MiniGameId, MiniGameId, MiniGameId] {
  let seed = 0x811c9dc5;
  for (let i = 0; i < dateStr.length; i++) {
    seed ^= dateStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };

  const domains: BrainDomain[] = ['memory', 'attention', 'auditory', 'logic'];
  for (let i = domains.length - 1; i > 0; i--) {
    const j = nextRand() % (i + 1);
    [domains[i], domains[j]] = [domains[j], domains[i]];
  }

  const chosen = domains.slice(0, 3).map((dom) => {
    const bucket = DOMAIN_BUCKETS[dom];
    return bucket[nextRand() % bucket.length];
  });

  return [chosen[0], chosen[1], chosen[2]];
}

export interface StressContextChallenge {
  word: string;
  stressed: string;
  meaningEn: string;
  contextRu: string;
  contrastNote: string;
}

/**
 * Contextual Russian stress challenges including genuine stress homographs
 * (words whose meaning or grammatical case changes purely by vowel stress!).
 */
export const STRESS_CONTEXT_CHALLENGES: StressContextChallenge[] = [
  {
    word: 'слова',
    stressed: 'сло́ва',
    meaningEn: 'of the word (Genitive singular)',
    contextRu: 'Без этого сло́ва смысл не полон.',
    contrastNote: 'сло́ва (gen. sg. "of a word") vs. слова́ (nom. pl. "words")',
  },
  {
    word: 'слова',
    stressed: 'слова́',
    meaningEn: 'words (Nominative plural)',
    contextRu: 'Твои слова́ приносят мир сердцу.',
    contrastNote: 'слова́ (plural "words") vs. сло́ва (gen. sg. "of a word")',
  },
  {
    word: 'земли',
    stressed: 'земли́',
    meaningEn: 'of the earth (Genitive singular)',
    contextRu: 'От края до края земли́.',
    contrastNote: 'земли́ (gen. sg. "of earth") vs. зе́мли (plural "lands")',
  },
  {
    word: 'земли',
    stressed: 'зе́мли',
    meaningEn: 'lands / territories (Plural)',
    contextRu: 'Он благословил все эти зе́мли.',
    contrastNote: 'зе́мли (plural "lands") vs. земли́ (gen. sg. "of the earth")',
  },
  {
    word: 'воды',
    stressed: 'воды́',
    meaningEn: 'of water (Genitive singular)',
    contextRu: 'Дай мне чистой живой воды́.',
    contrastNote: 'воды́ (gen. sg. "of water") vs. во́ды (plural "waters")',
  },
  {
    word: 'воды',
    stressed: 'во́ды',
    meaningEn: 'waters (Nominative plural)',
    contextRu: 'Дух Божий носился над во́дами; тихие во́ды.',
    contrastNote: 'во́ды (plural "waters") vs. воды́ (gen. sg. "of water")',
  },
  {
    word: 'руки',
    stressed: 'ру́ки',
    meaningEn: 'hands (Nominative plural)',
    contextRu: 'Поднимите ваши ру́ки в молитве.',
    contrastNote: 'ру́ки (plural "hands") vs. руки́ (gen. sg. "of a hand")',
  },
  {
    word: 'руки',
    stressed: 'руки́',
    meaningEn: 'of the hand (Genitive singular)',
    contextRu: 'Никто не похитит их из руки́ Моей.',
    contrastNote: 'руки́ (gen. sg. "from My hand") vs. ру́ки (plural "hands")',
  },
  {
    word: 'дома',
    stressed: 'до́ма',
    meaningEn: 'at home / of the house',
    contextRu: 'Мир пребывает внутри этого до́ма.',
    contrastNote: 'до́ма ("at home / of the house") vs. дома́ (plural "houses")',
  },
  {
    word: 'глаза',
    stressed: 'глаза́',
    meaningEn: 'eyes (Plural)',
    contextRu: 'Открой мои глаза́, чтобы видеть свет.',
    contrastNote: 'глаза́ (plural "eyes") vs. гла́за (gen. sg. "of an eye")',
  },
  {
    word: 'благодать',
    stressed: 'благода́ть',
    meaningEn: 'grace / unmerited favor',
    contextRu: 'Благода́ть и истина пришли через Него.',
    contrastNote: 'Compound благ-о-да́ть keeps main stress on the root да́ть (give).',
  },
  {
    word: 'истина',
    stressed: 'и́стина',
    meaningEn: 'truth',
    contextRu: 'И познаете и́стину, и она освободит вас.',
    contrastNote: 'Fixed initial stress on и́- across all cases (и́стины, и́стине).',
  },
  {
    word: 'спасение',
    stressed: 'спасе́ние',
    meaningEn: 'salvation / rescue',
    contextRu: 'Господь — свет мой и спасе́ние моё.',
    contrastNote: 'Abstract -е́ние nouns always stress the е́ before -ние.',
  },
  {
    word: 'надежда',
    stressed: 'наде́жда',
    meaningEn: 'hope',
    contextRu: 'Вера, наде́жда и любовь пребывают.',
    contrastNote: 'Fixed stem stress on -де́- across all singular & plural forms.',
  },
  {
    word: 'молитва',
    stressed: 'моли́тва',
    meaningEn: 'prayer',
    contextRu: 'Тихая моли́тва укрепляет сердце.',
    contrastNote: 'Derived from моли́ть ("to pray"); stress stays on -ли́-.',
  },
  {
    word: 'милосердие',
    stressed: 'милосе́рдие',
    meaningEn: 'mercy / tender-heartedness',
    contextRu: 'Милосе́рдие превозносится над судом.',
    contrastNote: 'Lit. "gentle-heartedness" (ми́лый + се́рдце); stress lands on се́р-.',
  },
];
