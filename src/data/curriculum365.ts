import {CEFRLevel, CourseNodeDef, MiniGameId, VerseCoord} from '../types';
import {ALL_GAME_IDS} from './gamesCatalog';

// 26 thematic nodes across 6 CEFR levels = EXACTLY 365 unique canonical Bible verses.
// All Psalm chapters belong to {1, 2, 148, 149, 150} for 1-to-1 parallel alignment across BTI, SYNOD, and BSB.
export const COURSE_NODES: CourseNodeDef[] = [
  // ==================== A0 (45 verses) ====================
  {
    id: 'a0-1', level: 'A0', titleRu: 'Свет и начало', titleEn: 'Light & Beginning',
    themeIcon: 'Sun', rewardType: 'avatar_accessory', rewardId: 'acc_lamp',
    verses: [
      [43,11,35],[52,5,16],[52,5,17],[52,5,19],[52,5,20],
      [1,1,1],[1,1,3],[43,1,1],[43,1,4],[43,1,5],
      [62,4,8],[62,1,5],[2,20,13],[2,20,14],[2,20,15],
    ],
  },
  {
    id: 'a0-2', level: 'A0', titleRu: 'Голос и доверие', titleEn: 'Voice & Trust',
    themeIcon: 'Heart', rewardType: 'grace_shield', rewardId: 'shield_1',
    verses: [
      [42,17,32],[52,5,22],[52,5,25],[46,16,14],[46,16,13],
      [43,14,6],[43,8,12],[43,6,35],[43,10,11],[43,10,14],
      [43,15,5],[43,11,25],[40,5,14],[40,5,13],[66,22,21],
    ],
  },
  {
    id: 'a0-3', level: 'A0', titleRu: 'Благословение и мир', titleEn: 'Blessing & Peace',
    themeIcon: 'Sparkles', rewardType: 'avatar_frame', rewardId: 'frame_olive',
    verses: [
      [4,6,24],[4,6,25],[4,6,26],[40,5,3],[40,5,4],
      [40,5,5],[40,5,6],[40,5,7],[40,5,8],[40,5,9],
      [19,150,1],[19,150,2],[19,150,6],[40,6,9],[40,6,11],
    ],
  },
  // ==================== A1 (60 verses) ====================
  {
    id: 'a1-1', level: 'A1', titleRu: 'Небо, земля и жизнь', titleEn: 'Sky, Earth & Life',
    themeIcon: 'Globe', rewardType: 'avatar_robe', rewardId: 'robe_linen',
    verses: [
      [1,1,4],[1,1,5],[1,1,10],[1,1,16],[1,1,27],
      [1,1,31],[1,2,7],[1,2,18],[19,148,4],[19,148,8],
      [19,148,12],[19,148,1],[19,148,3],[19,148,5],[19,148,13],
    ],
  },
  {
    id: 'a1-2', level: 'A1', titleRu: 'Слова любви и доброты', titleEn: 'Words of Love & Kindness',
    themeIcon: 'Flame', rewardType: 'grace_shield', rewardId: 'shield_2',
    verses: [
      [43,3,16],[43,13,34],[43,13,35],[43,15,9],[43,15,12],
      [43,15,13],[62,3,18],[62,4,7],[62,4,11],[62,4,16],
      [62,4,18],[62,4,19],[62,4,21],[46,13,4],[46,13,13],
    ],
  },
  {
    id: 'a1-3', level: 'A1', titleRu: 'Путь, двери и свет', titleEn: 'Way, Doors & Light',
    themeIcon: 'Compass', rewardType: 'avatar_accessory', rewardId: 'acc_staff',
    verses: [
      [40,7,7],[40,7,8],[40,7,12],[40,7,13],[40,7,14],
      [40,11,28],[40,11,29],[40,11,30],[43,10,9],[43,14,1],
      [43,14,2],[43,14,27],[43,16,33],[20,3,5],[20,3,6],
    ],
  },
  {
    id: 'a1-4', level: 'A1', titleRu: 'Сила и надежда', titleEn: 'Strength & Hope',
    themeIcon: 'Shield', rewardType: 'avatar_char', rewardId: 'char_scribe',
    verses: [
      [50,4,4],[50,4,6],[50,4,7],[50,4,13],[50,4,19],
      [6,1,9],[23,40,29],[23,40,31],[23,41,10],[23,43,1],
      [45,8,28],[45,8,31],[45,15,13],[55,1,7],[58,13,8],
    ],
  },
  // ==================== A2 (60 verses) ====================
  {
    id: 'a2-1', level: 'A2', titleRu: 'Призвание и первые шаги', titleEn: 'Calling & First Steps',
    themeIcon: 'Footprints', rewardType: 'avatar_robe', rewardId: 'robe_shepherd',
    verses: [
      [1,12,1],[1,12,2],[1,15,5],[1,15,6],[2,3,4],
      [2,3,14],[8,1,16],[9,3,9],[9,3,10],[9,16,7],
      [40,4,18],[40,4,19],[40,4,20],[41,1,17],[42,5,11],
    ],
  },
  {
    id: 'a2-2', level: 'A2', titleRu: 'Чудеса у моря', titleEn: 'Miracles by the Sea',
    themeIcon: 'Waves', rewardType: 'grace_shield', rewardId: 'shield_3',
    verses: [
      [41,4,37],[41,4,38],[41,4,39],[41,4,40],[41,4,41],
      [40,14,25],[40,14,26],[40,14,27],[40,14,28],[40,14,29],
      [40,14,30],[40,14,31],[43,6,9],[43,6,11],[43,6,12],
    ],
  },
  {
    id: 'a2-3', level: 'A2', titleRu: 'Диалоги у колодца', titleEn: 'Dialogues at the Well',
    themeIcon: 'MessageCircle', rewardType: 'avatar_frame', rewardId: 'frame_scroll',
    verses: [
      [43,4,7],[43,4,9],[43,4,10],[43,4,13],[43,4,14],
      [43,4,15],[42,10,38],[42,10,39],[42,10,40],[42,10,41],
      [42,10,42],[42,19,2],[42,19,5],[42,19,6],[42,19,9],
    ],
  },
  {
    id: 'a2-4', level: 'A2', titleRu: 'Нагорная проповедь', titleEn: 'Sermon on the Mount',
    themeIcon: 'Mountain', rewardType: 'avatar_accessory', rewardId: 'acc_scroll',
    verses: [
      [40,5,15],[40,5,16],[40,5,37],[40,5,44],[40,6,14],
      [40,6,19],[40,6,20],[40,6,21],[40,6,25],[40,6,26],
      [40,6,28],[40,6,33],[40,6,34],[40,7,1],[40,7,24],
    ],
  },
  // ==================== B1 (65 verses) ====================
  {
    id: 'b1-1', level: 'B1', titleRu: 'Притча о сеятеле', titleEn: 'Parable of the Sower',
    themeIcon: 'Sprout', rewardType: 'avatar_char', rewardId: 'char_fisherman',
    verses: [
      [40,13,3],[40,13,4],[40,13,5],[40,13,6],[40,13,7],
      [40,13,8],[40,13,9],[40,13,23],[40,13,31],[40,13,32],
      [40,13,44],[40,13,45],[40,13,46],
    ],
  },
  {
    id: 'b1-2', level: 'B1', titleRu: 'Доброе сердце и прощение', titleEn: 'Good Heart & Forgiveness',
    themeIcon: 'HeartHandshake', rewardType: 'grace_shield', rewardId: 'shield_4',
    verses: [
      [42,10,27],[42,10,30],[42,10,33],[42,10,34],[42,10,37],
      [42,15,4],[42,15,5],[42,15,6],[42,15,17],[42,15,18],
      [42,15,20],[42,15,24],[40,18,22],
    ],
  },
  {
    id: 'b1-3', level: 'B1', titleRu: 'Псалмы утра и хвалы', titleEn: 'Psalms of Morning & Praise',
    themeIcon: 'Music', rewardType: 'avatar_accessory', rewardId: 'acc_lyre',
    verses: [
      [19,1,1],[19,1,2],[19,1,3],[19,1,4],[19,1,6],
      [19,2,11],[19,2,12],[19,149,1],[19,149,2],[19,149,4],
      [19,150,3],[19,150,4],[19,150,5],
    ],
  },
  {
    id: 'b1-4', level: 'B1', titleRu: 'Притчи о слове и мудрости', titleEn: 'Proverbs on Speech & Wisdom',
    themeIcon: 'BookOpen', rewardType: 'avatar_robe', rewardId: 'robe_crimson',
    verses: [
      [20,1,7],[20,3,13],[20,4,23],[20,9,10],[20,10,12],
      [20,12,18],[20,15,1],[20,15,13],[20,16,3],[20,16,9],
      [20,16,24],[20,17,17],[20,17,22],
    ],
  },
  {
    id: 'b1-5', level: 'B1', titleRu: 'Уроки труда и дружбы', titleEn: 'Lessons of Work & Friendship',
    themeIcon: 'Users', rewardType: 'avatar_frame', rewardId: 'frame_gold',
    verses: [
      [20,18,10],[20,18,21],[20,19,21],[20,22,1],[20,22,6],
      [20,25,11],[20,27,17],[20,28,13],[20,29,25],[20,31,26],
      [21,4,9],[21,4,10],[21,4,12],
    ],
  },
  // ==================== B2 (65 verses) ====================
  {
    id: 'b2-1', level: 'B2', titleRu: 'Время всему под небом', titleEn: 'A Time for Everything',
    themeIcon: 'Clock', rewardType: 'avatar_char', rewardId: 'char_prophetess',
    verses: [
      [21,3,1],[21,3,2],[21,3,3],[21,3,4],[21,3,5],
      [21,3,6],[21,3,7],[21,3,8],[21,3,11],[21,3,12],
      [21,3,14],[21,11,1],[21,12,13],
    ],
  },
  {
    id: 'b2-2', level: 'B2', titleRu: 'Гимн любви', titleEn: 'Hymn of Love',
    themeIcon: 'Crown', rewardType: 'avatar_accessory', rewardId: 'acc_quill',
    verses: [
      [46,13,1],[46,13,2],[46,13,3],[46,13,5],[46,13,6],
      [46,13,7],[46,13,8],[46,13,9],[46,13,10],[46,13,11],
      [46,13,12],[46,12,4],[46,12,27],
    ],
  },
  {
    id: 'b2-3', level: 'B2', titleRu: 'Плод духа и обновление', titleEn: 'Fruit of the Spirit',
    themeIcon: 'Leaf', rewardType: 'grace_shield', rewardId: 'shield_5',
    verses: [
      [48,2,20],[48,5,1],[48,5,13],[48,5,22],[48,5,23],
      [48,6,2],[48,6,7],[48,6,9],[49,2,8],[49,2,10],
      [49,4,2],[49,4,29],[49,4,32],
    ],
  },
  {
    id: 'b2-4', level: 'B2', titleRu: 'Мудрость в испытаниях', titleEn: 'Wisdom in Trials',
    themeIcon: 'Anchor', rewardType: 'avatar_robe', rewardId: 'robe_sage',
    verses: [
      [59,1,2],[59,1,3],[59,1,5],[59,1,12],[59,1,17],
      [59,1,19],[59,1,22],[59,2,17],[59,3,17],[59,3,18],
      [59,4,7],[59,4,8],[59,5,16],
    ],
  },
  {
    id: 'b2-5', level: 'B2', titleRu: 'Стойкость и призвание', titleEn: 'Steadfastness & Calling',
    themeIcon: 'Star', rewardType: 'avatar_frame', rewardId: 'frame_stained_glass',
    verses: [
      [50,2,3],[50,2,4],[50,3,13],[50,3,14],[50,4,8],
      [51,3,12],[51,3,13],[51,3,14],[51,3,15],[51,3,16],
      [51,3,17],[51,3,23],[60,5,7],
    ],
  },
  // ==================== C1 (70 verses) ====================
  {
    id: 'c1-1', level: 'C1', titleRu: 'Тайны творения в книге Иова', titleEn: 'Mysteries of Job',
    themeIcon: 'Sparkles', rewardType: 'avatar_char', rewardId: 'char_illuminator',
    verses: [
      [18,12,7],[18,12,10],[18,19,25],[18,26,7],[18,28,12],
      [18,28,28],[18,38,4],[18,38,7],[18,38,8],[18,38,11],
      [18,38,31],[18,38,32],[18,42,2],[18,42,5],
    ],
  },
  {
    id: 'c1-2', level: 'C1', titleRu: 'Поэтика пророка Исаии', titleEn: 'Poetics of Isaiah',
    themeIcon: 'Feather', rewardType: 'avatar_accessory', rewardId: 'acc_dove',
    verses: [
      [23,6,3],[23,6,8],[23,9,2],[23,11,6],[23,26,3],
      [23,40,8],[23,40,28],[23,43,2],[23,43,19],[23,53,5],
      [23,55,8],[23,55,9],[23,55,11],[23,60,1],
    ],
  },
  {
    id: 'c1-3', level: 'C1', titleRu: 'Богословие послания к Римлянам', titleEn: 'Depths of Romans',
    themeIcon: 'ScrollText', rewardType: 'avatar_robe', rewardId: 'robe_starlight',
    verses: [
      [45,1,16],[45,1,20],[45,5,3],[45,5,4],[45,5,5],
      [45,5,8],[45,8,1],[45,8,18],[45,8,38],[45,8,39],
      [45,11,33],[45,11,36],[45,12,2],[45,12,21],
    ],
  },
  {
    id: 'c1-4', level: 'C1', titleRu: 'Облако свидетелей и вера', titleEn: 'Cloud of Witnesses',
    themeIcon: 'Cloud', rewardType: 'grace_shield', rewardId: 'shield_6',
    verses: [
      [58,1,1],[58,1,3],[58,4,12],[58,4,16],[58,11,1],
      [58,11,3],[58,11,6],[58,12,1],[58,12,2],[58,12,11],
      [47,4,16],[47,4,18],[47,5,17],[47,12,9],
    ],
  },
  {
    id: 'c1-5', level: 'C1', titleRu: 'Новое небо и вечное Слово', titleEn: 'New Heaven & Eternal Word',
    themeIcon: 'Crown', rewardType: 'avatar_frame', rewardId: 'frame_celestial',
    verses: [
      [43,1,14],[49,3,18],[49,3,19],[49,3,20],[49,6,11],
      [66,1,8],[66,3,20],[66,4,11],[66,7,17],[66,21,1],
      [66,21,4],[66,21,5],[66,21,6],[66,22,13],
    ],
  },
];

export const CEFR_META: Record<CEFRLevel, {nameRu: string; nameEn: string; accent: string}> = {
  A0: {nameRu: 'Первые слова', nameEn: 'First Words', accent: '#1B8060'},
  A1: {nameRu: 'Простые истины', nameEn: 'Simple Truths', accent: '#145F57'},
  A2: {nameRu: 'Истории и диалоги', nameEn: 'Stories & Dialogues', accent: '#256787'},
  B1: {nameRu: 'Притчи и псалмы', nameEn: 'Parables & Psalms', accent: '#5E4F87'},
  B2: {nameRu: 'Мудрость и послания', nameEn: 'Wisdom & Epistles', accent: '#B87A24'},
  C1: {nameRu: 'Поэтика и глубина', nameEn: 'Poetics & Depth', accent: '#9E4238'},
};

export const ROUNDS_PER_NODE = 3;

export function getNodeRounds(node: CourseNodeDef): VerseCoord[][] {
  const total = node.verses.length;
  const base = Math.floor(total / ROUNDS_PER_NODE);
  const rem = total % ROUNDS_PER_NODE;
  const rounds: VerseCoord[][] = [];
  let cursor = 0;
  for (let r = 0; r < ROUNDS_PER_NODE; r++) {
    const size = base + (r < rem ? 1 : 0);
    rounds.push(node.verses.slice(cursor, cursor + size));
    cursor += size;
  }
  return rounds;
}

export function getNodeRoundMiniGames(nodeId: string, roundIndex: number): [MiniGameId, MiniGameId] {
  const pool = [...ALL_GAME_IDS];
  let seed = 2166136261;
  for (let i = 0; i < nodeId.length; i++) {
    seed ^= nodeId.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const offset = (roundIndex % ROUNDS_PER_NODE) * 2;
  return [pool[offset], pool[offset + 1]];
}
