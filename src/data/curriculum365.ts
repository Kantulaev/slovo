import {CEFRLevel, CourseNodeDef, MiniGameId, VerseCoord} from '../types';
import {ALL_GAME_IDS} from './gamesCatalog';
import {getAdaptiveNodeVerses} from '../services/ruNlpEngine';

/**
 * Enriched Duolingo-style Scripture Curriculum across 6 CEFR Levels (A0 -> C1).
 * - 28 stepping-stone path circles along 6 warm thematic units
 * - 3 to 5 lessons inside EVERY circle (111 total lessons)
 * - 5 to 8 canonical Bible verses per lesson sharing recurring Russian keywords in varied contexts
 * - Over 700 unique canonical verses with 1:1 BTI <-> BSB alignment
 */
export const COURSE_NODES: CourseNodeDef[] = [
  // ==================== A0: FIRST WORDS OF LIGHT ====================
  {
    id: 'a0-0',
    level: 'A0',
    titleRu: 'Первые звуки кириллицы',
    titleEn: 'Cyrillic False Friends & First Sounds',
    subtitleEn: 'Absolute zero warm-up: decode В/Н/Р/С/У/Х in 2–5 word verses',
    keyWordsRu: ['Слово', 'свет', 'мир', 'хлеб', 'Бог'],
    lessonsCount: 3,
    themeIcon: 'Compass',
    rewardType: 'grace_shield',
    rewardId: 'shield_a0_start',
    verses: [
      [43, 11, 35], [52, 5, 16], [52, 5, 17], [62, 4, 8], [1, 1, 1], [1, 1, 3],
      [43, 1, 1], [43, 1, 4], [43, 1, 5], [43, 8, 12], [43, 14, 6], [43, 6, 35],
      [50, 4, 4], [45, 12, 12], [19, 150, 1], [19, 150, 6], [62, 1, 5], [43, 20, 19],
    ],
  },
  {
    id: 'a0-1',
    level: 'A0',
    titleRu: 'Свет и начало',
    titleEn: 'Light & Beginning',
    subtitleEn: 'Short verses introducing light, word, life, and creation',
    keyWordsRu: ['Слово', 'свет', 'жизнь', 'Бог', 'начало'],
    lessonsCount: 4,
    themeIcon: 'Sun',
    rewardType: 'avatar_accessory',
    rewardId: 'acc_lamp',
    verses: [
      [43, 11, 35], [52, 5, 16], [52, 5, 17], [52, 5, 18], [52, 5, 19], [52, 5, 20],
      [1, 1, 1], [1, 1, 2], [1, 1, 3], [43, 1, 1], [43, 1, 2], [43, 1, 3],
      [43, 1, 4], [43, 1, 5], [43, 1, 9], [62, 1, 5], [62, 1, 7], [62, 4, 8],
      [2, 20, 12], [2, 20, 13], [2, 20, 14], [2, 20, 15], [2, 20, 16], [43, 12, 46],
    ],
  },
  {
    id: 'a0-2',
    level: 'A0',
    titleRu: 'Голос и доверие',
    titleEn: 'Voice & Trust',
    subtitleEn: 'Famous "I Am" statements and everyday calls to trust',
    keyWordsRu: ['путь', 'истина', 'пастырь', 'хлеб', 'голос'],
    lessonsCount: 4,
    themeIcon: 'Heart',
    rewardType: 'grace_shield',
    rewardId: 'shield_1',
    verses: [
      [42, 17, 32], [52, 5, 21], [52, 5, 22], [52, 5, 24], [52, 5, 25], [46, 16, 13],
      [46, 16, 14], [43, 14, 6], [43, 8, 12], [43, 6, 35], [43, 6, 48], [43, 10, 7],
      [43, 10, 11], [43, 10, 14], [43, 10, 27], [43, 15, 1], [43, 15, 5], [43, 11, 25],
      [40, 5, 13], [40, 5, 14], [40, 28, 20], [43, 14, 15], [43, 15, 14], [66, 22, 21],
    ],
  },
  {
    id: 'a0-3',
    level: 'A0',
    titleRu: 'Благословение и мир',
    titleEn: 'Blessing & Peace',
    subtitleEn: 'The Beatitudes, Aaronic blessing, and songs of joy',
    keyWordsRu: ['мир', 'блаженны', 'милость', 'хвала', 'благословение'],
    lessonsCount: 4,
    themeIcon: 'Sparkles',
    rewardType: 'avatar_frame',
    rewardId: 'frame_olive',
    verses: [
      [4, 6, 24], [4, 6, 25], [4, 6, 26], [40, 5, 3], [40, 5, 4], [40, 5, 5],
      [40, 5, 6], [40, 5, 7], [40, 5, 8], [40, 5, 9], [40, 5, 10], [40, 5, 11],
      [19, 150, 1], [19, 150, 2], [19, 150, 6], [40, 6, 9], [40, 6, 10], [40, 6, 11],
      [40, 6, 12], [40, 6, 13], [43, 20, 19], [43, 20, 21], [45, 15, 33], [53, 3, 16],
    ],
  },
  {
    id: 'a0-4',
    level: 'A0',
    titleRu: 'Радость и молитва',
    titleEn: 'Joy & Prayer',
    subtitleEn: 'Simple imperatives of gratitude, prayer, and peace',
    keyWordsRu: ['радость', 'молитва', 'благодарение', 'имя', 'сердце'],
    lessonsCount: 3,
    themeIcon: 'Sun',
    rewardType: 'grace_shield',
    rewardId: 'shield_a0',
    verses: [
      [50, 4, 4], [50, 4, 5], [51, 4, 2], [45, 12, 12], [40, 7, 7], [40, 7, 8],
      [40, 21, 22], [41, 11, 24], [42, 11, 9], [42, 11, 10], [43, 16, 24], [43, 15, 11],
      [19, 148, 1], [19, 148, 2], [19, 148, 3], [19, 148, 4], [19, 148, 5], [19, 148, 13],
    ],
  },

  // ==================== A1: EVERYDAY TRUTHS ====================
  {
    id: 'a1-1',
    level: 'A1',
    titleRu: 'Небо, земля и жизнь',
    titleEn: 'Sky, Earth & Creation',
    subtitleEn: 'Nature nouns: heaven, earth, waters, stars, and living breath',
    keyWordsRu: ['небо', 'земля', 'день', 'ночь', 'человек'],
    lessonsCount: 4,
    themeIcon: 'Globe',
    rewardType: 'avatar_robe',
    rewardId: 'robe_linen',
    verses: [
      [1, 1, 4], [1, 1, 5], [1, 1, 6], [1, 1, 8], [1, 1, 9], [1, 1, 10],
      [1, 1, 11], [1, 1, 14], [1, 1, 16], [1, 1, 20], [1, 1, 26], [1, 1, 27],
      [1, 1, 28], [1, 1, 31], [1, 2, 1], [1, 2, 2], [1, 2, 3], [1, 2, 7],
      [1, 2, 8], [1, 2, 18], [19, 148, 7], [19, 148, 8], [19, 148, 9], [19, 148, 12],
    ],
  },
  {
    id: 'a1-2',
    level: 'A1',
    titleRu: 'Слова любви и доброты',
    titleEn: 'Words of Love & Kindness',
    subtitleEn: 'Seeing любовь (love) across John, 1 John, and 1 Corinthians',
    keyWordsRu: ['любовь', 'любить', 'брат', 'друг', 'заповедь'],
    lessonsCount: 5,
    themeIcon: 'Flame',
    rewardType: 'grace_shield',
    rewardId: 'shield_2',
    verses: [
      [43, 3, 16], [43, 3, 17], [43, 13, 34], [43, 13, 35], [43, 15, 9], [43, 15, 10],
      [43, 15, 12], [43, 15, 13], [43, 15, 17], [62, 3, 1], [62, 3, 11], [62, 3, 16],
      [62, 3, 18], [62, 4, 7], [62, 4, 9], [62, 4, 10], [62, 4, 11], [62, 4, 12],
      [62, 4, 16], [62, 4, 18], [62, 4, 19], [62, 4, 20], [62, 4, 21], [46, 13, 4],
      [46, 13, 13], [45, 12, 9], [45, 12, 10], [45, 13, 8], [45, 13, 10], [60, 4, 8],
    ],
  },
  {
    id: 'a1-3',
    level: 'A1',
    titleRu: 'Путь, двери и свет',
    titleEn: 'Way, Doors & Rest',
    subtitleEn: 'Verbs of motion and rest in varied Gospel contexts',
    keyWordsRu: ['путь', 'дверь', 'покой', 'идти', 'найти'],
    lessonsCount: 4,
    themeIcon: 'Compass',
    rewardType: 'avatar_accessory',
    rewardId: 'acc_staff',
    verses: [
      [40, 7, 12], [40, 7, 13], [40, 7, 14], [40, 11, 28], [40, 11, 29], [40, 11, 30],
      [43, 10, 9], [43, 10, 10], [43, 14, 1], [43, 14, 2], [43, 14, 3], [43, 14, 4],
      [43, 14, 27], [43, 16, 33], [20, 3, 5], [20, 3, 6], [20, 3, 7], [20, 4, 18],
      [20, 16, 9], [43, 12, 35], [43, 12, 36], [42, 1, 79], [23, 30, 21], [23, 2, 5],
    ],
  },
  {
    id: 'a1-4',
    level: 'A1',
    titleRu: 'Сила и надежда',
    titleEn: 'Strength & Hope',
    subtitleEn: 'Courage, peace of heart, and steadfast hope in every season',
    keyWordsRu: ['сила', 'надежда', 'дух', 'страх', 'мир'],
    lessonsCount: 4,
    themeIcon: 'Shield',
    rewardType: 'avatar_char',
    rewardId: 'char_scribe',
    verses: [
      [50, 4, 6], [50, 4, 7], [50, 4, 13], [50, 4, 19], [6, 1, 8], [6, 1, 9],
      [23, 40, 29], [23, 40, 30], [23, 40, 31], [23, 41, 10], [23, 41, 13], [23, 43, 1],
      [45, 8, 28], [45, 8, 31], [45, 8, 32], [45, 8, 37], [45, 15, 4], [45, 15, 13],
      [55, 1, 7], [58, 13, 5], [58, 13, 6], [58, 13, 8], [5, 31, 6], [24, 29, 11],
    ],
  },

  // ==================== A2: GOSPEL STORIES & DIALOGUES ====================
  {
    id: 'a2-1',
    level: 'A2',
    titleRu: 'Призвание и первые шаги',
    titleEn: 'Calling & First Steps',
    subtitleEn: 'Past-tense narrative verbs: Abraham, Ruth, Samuel, and the fishermen',
    keyWordsRu: ['сказал', 'пошёл', 'услышал', 'народ', 'следовать'],
    lessonsCount: 4,
    themeIcon: 'Footprints',
    rewardType: 'avatar_robe',
    rewardId: 'robe_shepherd',
    verses: [
      [1, 12, 1], [1, 12, 2], [1, 12, 3], [1, 12, 4], [1, 15, 5], [1, 15, 6],
      [2, 3, 4], [2, 3, 5], [2, 3, 12], [2, 3, 14], [8, 1, 16], [8, 1, 17],
      [9, 3, 8], [9, 3, 9], [9, 3, 10], [9, 16, 7], [40, 4, 18], [40, 4, 19],
      [40, 4, 20], [40, 4, 21], [40, 4, 22], [41, 1, 17], [41, 1, 18], [42, 5, 11],
    ],
  },
  {
    id: 'a2-2',
    level: 'A2',
    titleRu: 'Чудеса у моря',
    titleEn: 'Miracles by the Sea',
    subtitleEn: 'Wind, waves, boat, faith, and feeding the multitude',
    keyWordsRu: ['море', 'ветер', 'лодка', 'вера', 'хлеб'],
    lessonsCount: 4,
    themeIcon: 'Waves',
    rewardType: 'grace_shield',
    rewardId: 'shield_3',
    verses: [
      [41, 4, 35], [41, 4, 36], [41, 4, 37], [41, 4, 38], [41, 4, 39], [41, 4, 40],
      [41, 4, 41], [40, 14, 24], [40, 14, 25], [40, 14, 26], [40, 14, 27], [40, 14, 28],
      [40, 14, 29], [40, 14, 30], [40, 14, 31], [40, 14, 32], [40, 14, 33], [43, 6, 5],
      [43, 6, 8], [43, 6, 9], [43, 6, 10], [43, 6, 11], [43, 6, 12], [43, 6, 14],
    ],
  },
  {
    id: 'a2-3',
    level: 'A2',
    titleRu: 'Диалоги у колодца',
    titleEn: 'Dialogues at the Well',
    subtitleEn: 'Living water, hospitality in Bethany, and Zacchaeus in Jericho',
    keyWordsRu: ['вода', 'дом', 'господин', 'радость', 'спасение'],
    lessonsCount: 4,
    themeIcon: 'MessageCircle',
    rewardType: 'avatar_frame',
    rewardId: 'frame_scroll',
    verses: [
      [43, 4, 6], [43, 4, 7], [43, 4, 9], [43, 4, 10], [43, 4, 13], [43, 4, 14],
      [43, 4, 15], [43, 4, 23], [43, 4, 24], [42, 10, 38], [42, 10, 39], [42, 10, 40],
      [42, 10, 41], [42, 10, 42], [42, 19, 1], [42, 19, 2], [42, 19, 3], [42, 19, 4],
      [42, 19, 5], [42, 19, 6], [42, 19, 8], [42, 19, 9], [42, 19, 10], [43, 7, 38],
    ],
  },
  {
    id: 'a2-4',
    level: 'A2',
    titleRu: 'Нагорная проповедь',
    titleEn: 'Sermon on the Mount',
    subtitleEn: 'Treasures in heaven, lilies of the field, and building on rock',
    keyWordsRu: ['сокровище', 'птицы', 'царство', 'камень', 'дом'],
    lessonsCount: 5,
    themeIcon: 'Mountain',
    rewardType: 'avatar_accessory',
    rewardId: 'acc_scroll',
    verses: [
      [40, 5, 15], [40, 5, 16], [40, 5, 37], [40, 5, 44], [40, 5, 45], [40, 6, 14],
      [40, 6, 19], [40, 6, 20], [40, 6, 21], [40, 6, 22], [40, 6, 24], [40, 6, 25],
      [40, 6, 26], [40, 6, 27], [40, 6, 28], [40, 6, 29], [40, 6, 30], [40, 6, 31],
      [40, 6, 33], [40, 6, 34], [40, 7, 1], [40, 7, 2], [40, 7, 16], [40, 7, 24],
      [40, 7, 25], [40, 7, 26], [40, 7, 27], [40, 7, 28], [42, 6, 31], [42, 6, 38],
    ],
  },

  // ==================== B1: PARABLES & PSALMS ====================
  {
    id: 'b1-1',
    level: 'B1',
    titleRu: 'Притча о сеятеле',
    titleEn: 'Parables of the Kingdom',
    subtitleEn: 'Seed, soil, mustard tree, hidden treasure, and pearl of great value',
    keyWordsRu: ['семя', 'земля', 'плод', 'царство', 'жемчужина'],
    lessonsCount: 4,
    themeIcon: 'Sprout',
    rewardType: 'avatar_char',
    rewardId: 'char_fisherman',
    verses: [
      [40, 13, 3], [40, 13, 4], [40, 13, 5], [40, 13, 6], [40, 13, 7], [40, 13, 8],
      [40, 13, 9], [40, 13, 18], [40, 13, 19], [40, 13, 20], [40, 13, 22], [40, 13, 23],
      [40, 13, 31], [40, 13, 32], [40, 13, 33], [40, 13, 44], [40, 13, 45], [40, 13, 46],
      [40, 13, 47], [40, 13, 52], [41, 4, 26], [41, 4, 27], [41, 4, 28], [41, 4, 29],
    ],
  },
  {
    id: 'b1-2',
    level: 'B1',
    titleRu: 'Доброе сердце и прощение',
    titleEn: 'Mercy & Forgiveness',
    subtitleEn: 'The Good Samaritan, the Lost Sheep, and the Prodigal Son',
    keyWordsRu: ['ближний', 'милосердие', 'прощение', 'отец', 'сын'],
    lessonsCount: 5,
    themeIcon: 'HeartHandshake',
    rewardType: 'grace_shield',
    rewardId: 'shield_4',
    verses: [
      [42, 10, 27], [42, 10, 28], [42, 10, 30], [42, 10, 33], [42, 10, 34], [42, 10, 36],
      [42, 10, 37], [42, 15, 4], [42, 15, 5], [42, 15, 6], [42, 15, 7], [42, 15, 8],
      [42, 15, 9], [42, 15, 10], [42, 15, 11], [42, 15, 17], [42, 15, 18], [42, 15, 19],
      [42, 15, 20], [42, 15, 21], [42, 15, 22], [42, 15, 24], [42, 15, 31], [42, 15, 32],
      [40, 18, 21], [40, 18, 22], [42, 6, 36], [42, 6, 37], [49, 4, 31], [49, 4, 32],
    ],
  },
  {
    id: 'b1-3',
    level: 'B1',
    titleRu: 'Псалмы утра и хвалы',
    titleEn: 'Psalms of Morning & Praise',
    subtitleEn: 'Poetic imagery of trees by water, music, and joyful praise',
    keyWordsRu: ['дерево', 'поток', 'песнь', 'хвала', 'правда'],
    lessonsCount: 4,
    themeIcon: 'Music',
    rewardType: 'avatar_accessory',
    rewardId: 'acc_lyre',
    verses: [
      [19, 1, 1], [19, 1, 2], [19, 1, 3], [19, 1, 4], [19, 1, 5], [19, 1, 6],
      [19, 2, 10], [19, 2, 11], [19, 2, 12], [19, 148, 6], [19, 148, 10], [19, 148, 11],
      [19, 148, 14], [19, 149, 1], [19, 149, 2], [19, 149, 3], [19, 149, 4], [19, 149, 5],
      [19, 150, 3], [19, 150, 4], [19, 150, 5], [13, 16, 8], [13, 16, 9], [13, 16, 34],
    ],
  },
  {
    id: 'b1-4',
    level: 'B1',
    titleRu: 'Притчи о слове и мудрости',
    titleEn: 'Proverbs on Speech & Wisdom',
    subtitleEn: 'Gentle answers, guarding the heart, and the beauty of wise words',
    keyWordsRu: ['мудрость', 'язык', 'ответ', 'сердце', 'разум'],
    lessonsCount: 4,
    themeIcon: 'BookOpen',
    rewardType: 'avatar_robe',
    rewardId: 'robe_crimson',
    verses: [
      [20, 1, 7], [20, 2, 6], [20, 3, 13], [20, 3, 15], [20, 4, 23], [20, 9, 10],
      [20, 10, 12], [20, 10, 19], [20, 11, 25], [20, 12, 18], [20, 12, 25], [20, 13, 20],
      [20, 15, 1], [20, 15, 4], [20, 15, 13], [20, 15, 23], [20, 16, 3], [20, 16, 24],
      [20, 17, 17], [20, 17, 22], [20, 17, 27], [20, 17, 28], [20, 21, 21], [20, 21, 23],
    ],
  },
  {
    id: 'b1-5',
    level: 'B1',
    titleRu: 'Уроки труда и дружбы',
    titleEn: 'Work, Integrity & Friendship',
    subtitleEn: 'Two are better than one, iron sharpens iron, and faithful character',
    keyWordsRu: ['друг', 'труд', 'имя', 'верность', 'помощь'],
    lessonsCount: 4,
    themeIcon: 'Users',
    rewardType: 'avatar_frame',
    rewardId: 'frame_gold',
    verses: [
      [20, 18, 10], [20, 18, 21], [20, 18, 24], [20, 19, 21], [20, 22, 1], [20, 22, 6],
      [20, 22, 9], [20, 25, 11], [20, 25, 25], [20, 27, 6], [20, 27, 9], [20, 27, 17],
      [20, 28, 13], [20, 29, 25], [20, 31, 25], [20, 31, 26], [20, 31, 30], [21, 4, 9],
      [21, 4, 10], [21, 4, 11], [21, 4, 12], [21, 9, 10], [33, 6, 8], [44, 20, 35],
    ],
  },
  {
    id: 'b1-6',
    level: 'B1',
    titleRu: 'Вид глагола в живой речи',
    titleEn: 'Verbal Aspect in Living Action',
    subtitleEn: 'Master Imperfective vs. Perfective pairs across Gospels & Acts',
    keyWordsRu: ['искать', 'найти', 'слушать', 'услышать', 'видеть'],
    lessonsCount: 4,
    themeIcon: 'Flame',
    rewardType: 'grace_shield',
    rewardId: 'shield_b1_aspect',
    verses: [
      [40, 7, 7], [40, 7, 8], [40, 7, 9], [40, 7, 10], [40, 7, 11], [42, 11, 13],
      [43, 1, 38], [43, 1, 39], [43, 1, 43], [43, 1, 46], [43, 1, 50], [43, 1, 51],
      [43, 9, 25], [43, 10, 3], [43, 10, 4], [43, 10, 16], [43, 10, 27], [43, 10, 28],
      [44, 1, 8], [44, 2, 42], [44, 2, 46], [44, 2, 47], [44, 4, 12], [44, 17, 27],
    ],
  },

  // ==================== B2: WISDOM & EPISTLES ====================
  {
    id: 'b2-1',
    level: 'B2',
    titleRu: 'Время всему под небом',
    titleEn: 'A Time for Everything',
    subtitleEn: 'Paired Russian infinitives and contrasts from Ecclesiastes',
    keyWordsRu: ['время', 'дело', 'вечность', 'радость', 'солнце'],
    lessonsCount: 4,
    themeIcon: 'Clock',
    rewardType: 'avatar_char',
    rewardId: 'char_prophetess',
    verses: [
      [21, 3, 1], [21, 3, 2], [21, 3, 3], [21, 3, 4], [21, 3, 5], [21, 3, 6],
      [21, 3, 7], [21, 3, 8], [21, 3, 9], [21, 3, 10], [21, 3, 11], [21, 3, 12],
      [21, 3, 13], [21, 3, 14], [21, 5, 2], [21, 7, 8], [21, 7, 9], [21, 7, 12],
      [21, 11, 1], [21, 11, 4], [21, 11, 6], [21, 12, 1], [21, 12, 13], [21, 12, 14],
    ],
  },
  {
    id: 'b2-2',
    level: 'B2',
    titleRu: 'Гимн любви',
    titleEn: 'The Hymn of Love',
    subtitleEn: '1 Corinthians 13 — poetic virtues, patience, unity, and endurance',
    keyWordsRu: ['любовь', 'долготерпит', 'истина', 'вера', 'надежда'],
    lessonsCount: 4,
    themeIcon: 'Crown',
    rewardType: 'avatar_accessory',
    rewardId: 'acc_quill',
    verses: [
      [46, 13, 1], [46, 13, 2], [46, 13, 3], [46, 13, 5], [46, 13, 6], [46, 13, 7],
      [46, 13, 8], [46, 13, 9], [46, 13, 10], [46, 13, 11], [46, 13, 12], [46, 12, 4],
      [46, 12, 5], [46, 12, 6], [46, 12, 12], [46, 12, 14], [46, 12, 26], [46, 12, 27],
      [46, 1, 18], [46, 2, 9], [46, 3, 16], [46, 10, 13], [46, 10, 31], [46, 15, 58],
    ],
  },
  {
    id: 'b2-3',
    level: 'B2',
    titleRu: 'Плод духа и обновление',
    titleEn: 'Fruit of the Spirit & Grace',
    subtitleEn: 'Abstract nouns of character in Galatians and Ephesians',
    keyWordsRu: ['благодать', 'свобода', 'плод', 'кротость', 'добро'],
    lessonsCount: 4,
    themeIcon: 'Leaf',
    rewardType: 'grace_shield',
    rewardId: 'shield_5',
    verses: [
      [48, 2, 20], [48, 5, 1], [48, 5, 13], [48, 5, 14], [48, 5, 16], [48, 5, 22],
      [48, 5, 23], [48, 5, 25], [48, 6, 2], [48, 6, 7], [48, 6, 8], [48, 6, 9],
      [48, 6, 10], [49, 2, 4], [49, 2, 8], [49, 2, 9], [49, 2, 10], [49, 4, 2],
      [49, 4, 3], [49, 4, 15], [49, 4, 23], [49, 4, 24], [49, 4, 29], [49, 5, 8],
    ],
  },
  {
    id: 'b2-4',
    level: 'B2',
    titleRu: 'Мудрость в испытаниях',
    titleEn: 'Wisdom in Trials',
    subtitleEn: 'Practical Russian verbs and metaphors from the Epistle of James',
    keyWordsRu: ['испытание', 'терпение', 'дело', 'мир', 'молитва'],
    lessonsCount: 4,
    themeIcon: 'Anchor',
    rewardType: 'avatar_robe',
    rewardId: 'robe_sage',
    verses: [
      [59, 1, 2], [59, 1, 3], [59, 1, 4], [59, 1, 5], [59, 1, 6], [59, 1, 12],
      [59, 1, 17], [59, 1, 19], [59, 1, 20], [59, 1, 22], [59, 1, 25], [59, 1, 27],
      [59, 2, 14], [59, 2, 17], [59, 2, 18], [59, 3, 13], [59, 3, 17], [59, 3, 18],
      [59, 4, 6], [59, 4, 7], [59, 4, 8], [59, 4, 10], [59, 5, 13], [59, 5, 16],
    ],
  },
  {
    id: 'b2-5',
    level: 'B2',
    titleRu: 'Стойкость и призвание',
    titleEn: 'Steadfastness & Calling',
    subtitleEn: 'Humility, gratitude, and wholehearted purpose in Philippians & Colossians',
    keyWordsRu: ['смирение', 'цель', 'благодарность', 'слово', 'мир'],
    lessonsCount: 4,
    themeIcon: 'Star',
    rewardType: 'avatar_frame',
    rewardId: 'frame_stained_glass',
    verses: [
      [50, 1, 6], [50, 2, 3], [50, 2, 4], [50, 2, 5], [50, 2, 14], [50, 2, 15],
      [50, 3, 13], [50, 3, 14], [50, 4, 8], [50, 4, 9], [51, 3, 1], [51, 3, 2],
      [51, 3, 12], [51, 3, 13], [51, 3, 14], [51, 3, 15], [51, 3, 16], [51, 3, 17],
      [51, 3, 23], [51, 4, 6], [60, 1, 3], [60, 2, 9], [60, 5, 6], [60, 5, 7],
    ],
  },

  // ==================== C1: POETICS & DEPTH ====================
  {
    id: 'c1-1',
    level: 'C1',
    titleRu: 'Тайны творения в книге Иова',
    titleEn: 'Mysteries of Job',
    subtitleEn: 'Elevated Russian poetic vocabulary of cosmos, wisdom, and wonder',
    keyWordsRu: ['премудрость', 'земля', 'звёзды', 'бездна', 'дыхание'],
    lessonsCount: 4,
    themeIcon: 'Sparkles',
    rewardType: 'avatar_char',
    rewardId: 'char_illuminator',
    verses: [
      [18, 12, 7], [18, 12, 8], [18, 12, 9], [18, 12, 10], [18, 12, 13], [18, 19, 25],
      [18, 23, 10], [18, 26, 7], [18, 26, 14], [18, 28, 12], [18, 28, 23], [18, 28, 28],
      [18, 37, 5], [18, 38, 4], [18, 38, 6], [18, 38, 7], [18, 38, 8], [18, 38, 11],
      [18, 38, 12], [18, 38, 31], [18, 38, 32], [18, 38, 33], [18, 42, 2], [18, 42, 5],
    ],
  },
  {
    id: 'c1-2',
    level: 'C1',
    titleRu: 'Поэтика пророка Исаии',
    titleEn: 'Poetics of Isaiah',
    subtitleEn: 'Prophetic imagery of light, renewal, rivers in the desert, and peace',
    keyWordsRu: ['слава', 'свет', 'пустыня', 'мысли', 'слово'],
    lessonsCount: 4,
    themeIcon: 'Feather',
    rewardType: 'avatar_accessory',
    rewardId: 'acc_dove',
    verses: [
      [23, 6, 3], [23, 6, 8], [23, 9, 2], [23, 9, 6], [23, 11, 6], [23, 12, 2],
      [23, 25, 1], [23, 26, 3], [23, 26, 4], [23, 35, 1], [23, 40, 8], [23, 40, 28],
      [23, 42, 3], [23, 43, 2], [23, 43, 18], [23, 43, 19], [23, 52, 7], [23, 53, 5],
      [23, 55, 6], [23, 55, 8], [23, 55, 9], [23, 55, 11], [23, 55, 12], [23, 60, 1],
    ],
  },
  {
    id: 'c1-3',
    level: 'C1',
    titleRu: 'Богословие послания к Римлянам',
    titleEn: 'Depths of Romans',
    subtitleEn: 'Complex clauses, participles, and deep reasoning on grace & peace',
    keyWordsRu: ['праведность', 'благодать', 'разум', 'любовь', 'слава'],
    lessonsCount: 4,
    themeIcon: 'ScrollText',
    rewardType: 'avatar_robe',
    rewardId: 'robe_starlight',
    verses: [
      [45, 1, 16], [45, 1, 17], [45, 1, 20], [45, 5, 1], [45, 5, 2], [45, 5, 3],
      [45, 5, 4], [45, 5, 5], [45, 5, 8], [45, 8, 1], [45, 8, 14], [45, 8, 18],
      [45, 8, 26], [45, 8, 35], [45, 8, 38], [45, 8, 39], [45, 11, 33], [45, 11, 36],
      [45, 12, 1], [45, 12, 2], [45, 12, 15], [45, 12, 18], [45, 12, 21], [45, 14, 17],
    ],
  },
  {
    id: 'c1-4',
    level: 'C1',
    titleRu: 'Облако свидетелей и вера',
    titleEn: 'Cloud of Witnesses',
    subtitleEn: 'Hebrews & 2 Corinthians — invisible realities, endurance, and grace',
    keyWordsRu: ['вера', 'свидетель', 'творение', 'обновление', 'сила'],
    lessonsCount: 4,
    themeIcon: 'Cloud',
    rewardType: 'grace_shield',
    rewardId: 'shield_6',
    verses: [
      [58, 1, 1], [58, 1, 2], [58, 1, 3], [58, 4, 12], [58, 4, 15], [58, 4, 16],
      [58, 10, 23], [58, 10, 24], [58, 11, 1], [58, 11, 3], [58, 11, 6], [58, 12, 1],
      [58, 12, 2], [58, 12, 11], [58, 12, 14], [58, 12, 28], [58, 13, 1], [58, 13, 2],
      [58, 13, 5], [58, 13, 6], [58, 13, 8], [58, 13, 15], [58, 13, 16], [47, 1, 3],
      [47, 3, 17], [47, 4, 6], [47, 4, 16], [47, 4, 17], [47, 4, 18], [47, 5, 17],
      [47, 12, 9],
    ],
  },
  {
    id: 'c1-5',
    level: 'C1',
    titleRu: 'Новое небо и вечное Слово',
    titleEn: 'New Heaven & Eternal Word',
    subtitleEn: 'Culmination of Scripture — fullness, renewal, and eternal light',
    keyWordsRu: ['новый', 'жизнь', 'источник', 'свет', 'вечный'],
    lessonsCount: 5,
    themeIcon: 'Crown',
    rewardType: 'avatar_frame',
    rewardId: 'frame_celestial',
    verses: [
      [43, 1, 14], [43, 1, 16], [49, 3, 16], [49, 3, 17], [49, 3, 18], [49, 3, 19],
      [49, 3, 20], [49, 3, 21], [49, 6, 10], [49, 6, 11], [49, 6, 13], [49, 6, 14],
      [49, 6, 15], [49, 6, 16], [49, 6, 17], [49, 6, 18], [66, 1, 8], [66, 3, 20],
      [66, 4, 8], [66, 4, 11], [66, 5, 12], [66, 5, 13], [66, 7, 16], [66, 7, 17],
      [66, 19, 6], [66, 21, 1], [66, 21, 3], [66, 21, 4], [66, 21, 5], [66, 21, 6],
      [66, 21, 23], [66, 22, 1], [66, 22, 2], [66, 22, 5], [66, 22, 13], [66, 22, 17],
      [66, 22, 21],
    ],
  },
];

export const CEFR_META: Record<
  CEFRLevel,
  {nameRu: string; nameEn: string; subtitleEn: string; accent: string; bgSoft: string}
> = {
  A0: {
    nameRu: 'Первые слова',
    nameEn: 'Unit 1 · First Words of Light',
    subtitleEn: 'Gentle 2–6 word verses, Cyrillic reading, stress marks, and core greetings',
    accent: '#2D6A4F',
    bgSoft: '#EBF5EE',
  },
  A1: {
    nameRu: 'Простые истины',
    nameEn: 'Unit 2 · Everyday Truths',
    subtitleEn: 'Creation, love, peace, and hope with recurring roots in fresh contexts',
    accent: '#2A7268',
    bgSoft: '#E8F4F2',
  },
  A2: {
    nameRu: 'Истории и диалоги',
    nameEn: 'Unit 3 · Gospel Stories & Dialogues',
    subtitleEn: 'Past-tense narratives, sea miracles, and conversations at the well',
    accent: '#2C678A',
    bgSoft: '#E9F2F7',
  },
  B1: {
    nameRu: 'Притчи и псалмы',
    nameEn: 'Unit 4 · Parables, Psalms & Proverbs',
    subtitleEn: 'Richer clauses, forgiveness stories, and timeless sayings of wisdom',
    accent: '#64548C',
    bgSoft: '#F1EFF7',
  },
  B2: {
    nameRu: 'Мудрость и послания',
    nameEn: 'Unit 5 · Wisdom & Epistles',
    subtitleEn: 'Abstract nouns, poetic contrasts, and heartfelt letters of encouragement',
    accent: '#B97822',
    bgSoft: '#FAF2E4',
  },
  C1: {
    nameRu: 'Поэтика и глубина',
    nameEn: 'Unit 6 · Poetics & Eternal Word',
    subtitleEn: 'Elevated literary Russian from Job, Isaiah, Romans, Hebrews & Revelation',
    accent: '#A14A3B',
    bgSoft: '#F9ECEA',
  },
};

export const LESSON_STEPS_COUNT = 10;

/**
 * Splits a node's curated verses into 3–5 non-overlapping lessons (5–7 verses each).
 */
export function getNodeRounds(node: CourseNodeDef): VerseCoord[][] {
  const count = node.lessonsCount;
  const activeVerses = getAdaptiveNodeVerses(node.id) ?? node.verses;
  const total = activeVerses.length;
  const base = Math.floor(total / count);
  const rem = total % count;
  const rounds: VerseCoord[][] = [];
  let cursor = 0;
  for (let r = 0; r < count; r++) {
    const size = base + (r < rem ? 1 : 0);
    rounds.push(activeVerses.slice(cursor, cursor + size));
    cursor += size;
  }
  return rounds;
}

/**
 * Deterministic 5 unique non-repeating mini-games for each 10-step lesson,
 * smoothly weighted by CEFR level so A0 focuses on phonics/audio/recognition
 * while B1–C1 bring in richer context, roots, cloze, and syntax mastery.
 */
export function getNodeRoundMiniGames(
  nodeId: string,
  roundIndex: number
): [MiniGameId, MiniGameId, MiniGameId, MiniGameId, MiniGameId] {
  const isBeginner = nodeId.startsWith('a0-') || nodeId.startsWith('a1-');
  const isAdvanced = nodeId.startsWith('b2-') || nodeId.startsWith('c1-');

  const priorityPool: MiniGameId[] = isBeginner
    ? ['meaning-flash', 'audio-echo', 'memory-pairs', 'stress-hunter', 'scribe-spelling', 'word-catcher', 'verse-mosaic']
    : isAdvanced
    ? ['context-detective', 'scroll-cloze', 'root-tree', 'verse-mosaic', 'stress-hunter', 'audio-echo', 'meaning-flash']
    : [...ALL_GAME_IDS];

  const pool = [...priorityPool];
  let seed = 2166136261;
  const key = `${nodeId}:${roundIndex}`;
  for (let i = 0; i < key.length; i++) {
    seed ^= key.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [pool[0], pool[1], pool[2], pool[3], pool[4]];
}
