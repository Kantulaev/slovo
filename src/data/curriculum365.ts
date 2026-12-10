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
    titleRu: 'Пе́рвые зву́ки кири́ллицы',
    titleEn: 'Cyrillic False Friends & First Sounds',
    subtitleEn: 'Absolute zero warm-up: decode В/Н/Р/С/У/Х in 2–5 word verses',
    keyWordsRu: ['Сло́во', 'свет', 'мир', 'хлеб', 'Бог'],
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
    titleRu: 'Свет и нача́ло',
    titleEn: 'Light & Beginning',
    subtitleEn: 'Short verses introducing light, word, life, and creation',
    keyWordsRu: ['Сло́во', 'свет', 'жизнь', 'Бог', 'нача́ло'],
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
    titleRu: 'Го́лос и дове́рие',
    titleEn: 'Voice & Trust',
    subtitleEn: 'Famous "I Am" statements and everyday calls to trust',
    keyWordsRu: ['путь', 'и́стина', 'па́стырь', 'хлеб', 'го́лос'],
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
    titleRu: 'Благослове́ние и мир',
    titleEn: 'Blessing & Peace',
    subtitleEn: 'The Beatitudes, Aaronic blessing, and songs of joy',
    keyWordsRu: ['мир', 'блаже́нны', 'ми́лость', 'хвала́', 'дар'],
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
    titleRu: 'Ра́дость и моли́тва',
    titleEn: 'Joy & Prayer',
    subtitleEn: 'Simple imperatives of gratitude, prayer, and peace',
    keyWordsRu: ['ра́дость', 'моли́тва', 'проси́ть', 'и́мя', 'се́рдце'],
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
    titleRu: 'Не́бо, земля́ и жизнь',
    titleEn: 'Sky, Earth & Creation',
    subtitleEn: 'Nature nouns: heaven, earth, waters, stars, and living breath',
    keyWordsRu: ['не́бо', 'земля́', 'день', 'ночь', 'челове́к'],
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
    titleRu: 'Слова́ любви́ и доброты́',
    titleEn: 'Words of Love & Kindness',
    subtitleEn: 'Seeing любовь (love) across John, 1 John, and 1 Corinthians',
    keyWordsRu: ['любо́вь', 'люби́ть', 'брат', 'друг', 'за́поведь'],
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
    titleRu: 'Путь, две́ри и свет',
    titleEn: 'Way, Doors & Rest',
    subtitleEn: 'Verbs of motion and rest in varied Gospel contexts',
    keyWordsRu: ['путь', 'дверь', 'поко́й', 'идти́', 'найти́'],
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
    titleRu: 'Си́ла и наде́жда',
    titleEn: 'Strength & Hope',
    subtitleEn: 'Courage, peace of heart, and steadfast hope in every season',
    keyWordsRu: ['си́ла', 'наде́жда', 'дух', 'страх', 'мир'],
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
    titleRu: 'Призва́ние и пе́рвые шаги́',
    titleEn: 'Calling & First Steps',
    subtitleEn: 'Past-tense narrative verbs: Abraham, Ruth, Samuel, and the fishermen',
    keyWordsRu: ['сказа́л', 'пошёл', 'услы́шал', 'наро́д', 'сле́довать'],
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
    titleRu: 'Чудеса́ у мо́ря',
    titleEn: 'Miracles by the Sea',
    subtitleEn: 'Wind, waves, boat, faith, and feeding the multitude',
    keyWordsRu: ['мо́ре', 'ве́тер', 'ло́дка', 'ве́ра', 'хлеб'],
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
    titleRu: 'Диало́ги у коло́дца',
    titleEn: 'Dialogues at the Well',
    subtitleEn: 'Living water, hospitality in Bethany, and Zacchaeus in Jericho',
    keyWordsRu: ['вода́', 'дом', 'господи́н', 'ра́дость', 'спасе́ние'],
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
    titleRu: 'Наго́рная про́поведь',
    titleEn: 'Sermon on the Mount',
    subtitleEn: 'Treasures in heaven, lilies of the field, and building on rock',
    keyWordsRu: ['сокро́вище', 'пти́цы', 'ца́рство', 'ка́мень', 'дом'],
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
    titleRu: 'При́тча о се́ятеле',
    titleEn: 'Parables of the Kingdom',
    subtitleEn: 'Seed, soil, mustard tree, hidden treasure, and pearl of great value',
    keyWordsRu: ['се́мя', 'земля́', 'плод', 'ца́рство', 'жемчу́жина'],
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
    titleRu: 'До́брое се́рдце и проще́ние',
    titleEn: 'Mercy & Forgiveness',
    subtitleEn: 'The Good Samaritan, the Lost Sheep, and the Prodigal Son',
    keyWordsRu: ['бли́жний', 'милосе́рдие', 'проще́ние', 'оте́ц', 'сын'],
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
    titleRu: 'Псалмы́ утра́ и хвалы́',
    titleEn: 'Psalms of Morning & Praise',
    subtitleEn: 'Poetic imagery of trees by water, music, and joyful praise',
    keyWordsRu: ['де́рево', 'пото́к', 'песнь', 'хвала́', 'пра́вда'],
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
    titleRu: 'При́тчи о сло́ве и му́дрости',
    titleEn: 'Proverbs on Speech & Wisdom',
    subtitleEn: 'Gentle answers, guarding the heart, and the beauty of wise words',
    keyWordsRu: ['му́дрость', 'язы́к', 'отве́т', 'се́рдце', 'ра́зум'],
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
    titleRu: 'Уро́ки труда́ и дру́жбы',
    titleEn: 'Work, Integrity & Friendship',
    subtitleEn: 'Two are better than one, iron sharpens iron, and faithful character',
    keyWordsRu: ['друг', 'труд', 'и́мя', 'ве́рность', 'по́мощь'],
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
    titleRu: 'Вид глаго́ла в живо́й ре́чи',
    titleEn: 'Verbal Aspect in Living Action',
    subtitleEn: 'Master Imperfective vs. Perfective pairs across Gospels & Acts',
    keyWordsRu: ['иска́ть', 'найти́', 'слу́шать', 'услы́шать', 'ви́деть'],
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
    titleRu: 'Вре́мя всему́ под не́бом',
    titleEn: 'A Time for Everything',
    subtitleEn: 'Paired Russian infinitives and contrasts from Ecclesiastes',
    keyWordsRu: ['вре́мя', 'де́ло', 'ве́чность', 'ра́дость', 'со́лнце'],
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
    titleRu: 'Гимн любви́',
    titleEn: 'The Hymn of Love',
    subtitleEn: '1 Corinthians 13 — poetic virtues, patience, unity, and endurance',
    keyWordsRu: ['любо́вь', 'долготе́рпит', 'и́стина', 'ве́ра', 'наде́жда'],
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
    titleRu: 'Плод ду́ха и обновле́ние',
    titleEn: 'Fruit of the Spirit & Grace',
    subtitleEn: 'Abstract nouns of character in Galatians and Ephesians',
    keyWordsRu: ['благода́ть', 'свобо́да', 'плод', 'кро́тость', 'добро́'],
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
    titleRu: 'Му́дрость в испыта́ниях',
    titleEn: 'Wisdom in Trials',
    subtitleEn: 'Practical Russian verbs and metaphors from the Epistle of James',
    keyWordsRu: ['испыта́ние', 'терпе́ние', 'де́ло', 'мир', 'моли́тва'],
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
    titleRu: 'Сто́йкость и призва́ние',
    titleEn: 'Steadfastness & Calling',
    subtitleEn: 'Humility, gratitude, and wholehearted purpose in Philippians & Colossians',
    keyWordsRu: ['смире́ние', 'цель', 'благода́рность', 'сло́во', 'мир'],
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
    titleRu: 'Та́йны творе́ния в кни́ге Ио́ва',
    titleEn: 'Mysteries of Job',
    subtitleEn: 'Elevated Russian poetic vocabulary of cosmos, wisdom, and wonder',
    keyWordsRu: ['прему́дрость', 'земля́', 'мирозда́ние', 'бе́здна', 'дыха́ние'],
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
    titleRu: 'Поэ́тика проро́ка Иса́ии',
    titleEn: 'Poetics of Isaiah',
    subtitleEn: 'Prophetic imagery of light, renewal, rivers in the desert, and peace',
    keyWordsRu: ['велеле́пие', 'свет', 'пусты́ня', 'помышле́ния', 'сло́во'],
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
    titleRu: 'Богосло́вие посла́ния к Ри́млянам',
    titleEn: 'Depths of Romans',
    subtitleEn: 'Complex clauses, participles, and deep reasoning on grace & peace',
    keyWordsRu: ['пра́ведность', 'благода́ть', 'ра́зум', 'любо́вь', 'сла́ва'],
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
    titleRu: 'О́блако свиде́телей и ве́ра',
    titleEn: 'Cloud of Witnesses',
    subtitleEn: 'Hebrews & 2 Corinthians — invisible realities, endurance, and grace',
    keyWordsRu: ['ве́ра', 'свиде́тель', 'творе́ние', 'обновле́ние', 'си́ла'],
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
    titleRu: 'Но́вое не́бо и ве́чное Сло́во',
    titleEn: 'New Heaven & Eternal Word',
    subtitleEn: 'Culmination of Scripture — fullness, renewal, and eternal light',
    keyWordsRu: ['но́вый', 'жизнь', 'исто́чник', 'обетова́ние', 'непреходя́щий'],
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

export const COURSE_SECTIONS: Array<{
  id: 'sec-1' | 'sec-2' | 'sec-3' | 'sec-4' | 'sec-5';
  order: number;
  cefr: CEFRLevel[];
  titleEn: string;
  titleRu: string;
  titleZh: string;
  goalEn: string;
  goalRu: string;
  goalZh: string;
  accent: string;
}> = [
  {
    id: 'sec-1',
    order: 1,
    cefr: ['A0'],
    titleEn: 'Section 1 · Living Alphabet & First Words',
    titleRu: 'Разде́л 1 · Пе́рвые зву́ки и живы́е слова́',
    titleZh: '第 1 阶段 · 字母发音与核心初词',
    goalEn: 'Decode Cyrillic, feel Russian stress melody, and recognize 25 foundational words of light and peace.',
    goalRu: 'Осво́ить кири́ллицу без «ло́жных друзе́й», слы́шать ударе́ние и узна́ть 25 ба́зовых слов Писа́ния.',
    goalZh: '掌握西里尔字母发音与重音节奏，认识 25 个《圣经》高频基础俄语词汇。',
    accent: '#2D6A4F',
  },
  {
    id: 'sec-2',
    order: 2,
    cefr: ['A1'],
    titleEn: 'Section 2 · Core Grammar & Everyday Truths',
    titleRu: 'Разде́л 2 · Осно́вы грамма́тики и просты́е и́стины',
    titleZh: '第 2 阶段 · 基础语法与日常真理',
    goalEn: 'Spot noun genders at a glance, build simple phrases about creation and love, and read short promises.',
    goalRu: 'Научи́ться ви́деть род слов, вини́тельный и предло́жный падежи́ в коро́тких стиха́х о творе́нии и любви́.',
    goalZh: '学会分辨俄语词性、直接宾语与方位格，理解关于创造、爱与盼望的短句。',
    accent: '#2A7268',
  },
  {
    id: 'sec-3',
    order: 3,
    cefr: ['A2'],
    titleEn: 'Section 3 · Gospel Stories & Dialogues',
    titleRu: 'Разде́л 3 · Исто́рии и живы́е диало́ги',
    titleZh: '第 3 阶段 · 福音故事与日常对话',
    goalEn: 'Follow past-tense Gospel narratives, listen to dialogues at the well, and retell key events.',
    goalRu: 'Свобо́дно понима́ть проше́дшее вре́мя и живы́е ева́нгельские бесе́ды у мо́ря и коло́дца.',
    goalZh: '掌握俄语过去时叙事，听懂并复述加利利海与井旁对话等经典故事。',
    accent: '#2C678A',
  },
  {
    id: 'sec-4',
    order: 4,
    cefr: ['B1'],
    titleEn: 'Section 4 · Parables, Psalms & Verbal Aspect',
    titleRu: 'Разде́л 4 · При́тчи, псалмы́ и ви́ды глаго́ла',
    titleZh: '第 4 阶段 · 比喻、诗篇与动词体',
    goalEn: 'Master Imperfective vs. Perfective pairs, Proverbs wisdom, and expressive Psalms of praise.',
    goalRu: 'Осво́ить ви́ды ру́сского глаго́ла (НСВ/СВ), язы́к Притч и поэти́ческий строй Псалти́ри.',
    goalZh: '精通俄语未完成体与完成体动词对比，读懂《箴言》智慧与《诗篇》诗歌。',
    accent: '#64548C',
  },
  {
    id: 'sec-5',
    order: 5,
    cefr: ['B2', 'C1'],
    titleEn: 'Section 5 · Epistles, Wisdom & Eternal Poetics',
    titleRu: 'Разде́л 5 · Посла́ния, проро́ки и высо́кая поэ́тика',
    titleZh: '第 5 阶段 · 书信神学与先知诗意',
    goalEn: 'Read elevated Russian across 1 Corinthians 13, Romans, Job, Isaiah, and Revelation fluently.',
    goalRu: 'Чита́ть высо́кие те́ксты Посла́ний, Ио́ва, Иса́ии и Открове́ния с то́нким чу́вством сти́ля и смы́сла.',
    goalZh: '流利阅读《哥林多前书》《罗马书》《约伯记》《以赛亚书》与《启示录》的高阶文学俄语。',
    accent: '#A14A3B',
  },
];

export const NODE_LOCALIZED_ZH: Record<string, {titleZh: string; subtitleZh: string; subtitleRu: string}> = {
  'a0-0': {
    titleZh: '西里尔字母“伪友”与初音',
    subtitleZh: '零基础热身：在 2–5 词短经文中读准 В/Н/Р/С/У/Х',
    subtitleRu: 'Разми́нка с нуля́: чита́ем В/Н/Р/С/У/Х в стиха́х из 2–5 слов',
  },
  'a0-1': {
    titleZh: '光与起初',
    subtitleZh: '学习关于光、道、生命与创造的简短经文',
    subtitleRu: 'Коро́ткие стихи́ о све́те, Сло́ве, жи́зни и творе́нии',
  },
  'a0-2': {
    titleZh: '声音与信靠',
    subtitleZh: '经典“我是”宣告与呼召信靠的日常词句',
    subtitleRu: 'Знамени́тые слова́ «Я есмь» и призы́в к дове́рию',
  },
  'a0-3': {
    titleZh: '祝福与平安',
    subtitleZh: '八福、亚伦祝福与赞美之歌',
    subtitleRu: 'За́поведи блаже́нства, благослове́ние и пе́сни хвалы́',
  },
  'a0-4': {
    titleZh: '喜乐与祷告',
    subtitleZh: '关于感恩、祷告与平安的祈使句入门',
    subtitleRu: 'Просты́е повели́тельные фо́рмы благода́рности и моли́твы',
  },
  'a1-1': {
    titleZh: '天空、大地与生命',
    subtitleZh: '自然名词：天、地、水、星辰与气息的词性分辨',
    subtitleRu: 'Слова́ приро́ды и род существи́тельных: не́бо, земля́, вода́',
  },
  'a1-2': {
    titleZh: '爱与良善的话语',
    subtitleZh: '在《约翰福音》与《哥林多前书》中认识“爱”与直接宾语',
    subtitleRu: 'Слова́ о любви́ и вини́тельный паде́ж в Посла́ниях Иоа́нна',
  },
  'a1-3': {
    titleZh: '道路、门与安息',
    subtitleZh: '方位与行进动词：进入门、寻得安息',
    subtitleRu: 'Предло́ги ме́ста и движе́ния в ева́нгельских обеща́ниях поко́я',
  },
  'a1-4': {
    titleZh: '力量与盼望',
    subtitleZh: '刚强壮胆、心灵平安与稳固盼望',
    subtitleRu: 'Сто́йкость, мир се́рдца и двойно́е отрица́ние в ру́сском языке́',
  },
  'a2-1': {
    titleZh: '呼召与最初脚步',
    subtitleZh: '过去时叙事动词：亚伯拉罕、路得与加利利渔夫',
    subtitleRu: 'Глаго́лы проше́дшего вре́мени в исто́риях призва́ния',
  },
  'a2-2': {
    titleZh: '海上的神迹',
    subtitleZh: '风、浪、船、信心与喂饱众人的故事',
    subtitleRu: 'Ве́тер, во́лны, ло́дка, ве́ра и чу́до насыще́ния',
  },
  'a2-3': {
    titleZh: '井旁的对话',
    subtitleZh: '活水对话、伯大尼款待与耶利哥的撒该',
    subtitleRu: 'Жива́я вода́, гостеприи́мство и встре́ча в Иерихо́не',
  },
  'a2-4': {
    titleZh: '登山宝训',
    subtitleZh: '天上财宝、天空飞鸟、百合花与磐石根基',
    subtitleRu: 'Сокро́вища на не́бе, пти́цы, ли́лии и дом на ка́мне',
  },
  'b1-1': {
    titleZh: '天国的比喻',
    subtitleZh: '撒种、好土、芥菜种与重价珍珠',
    subtitleRu: 'Се́мя, до́брая по́чва, горчи́чное зерно́ и жемчу́жина',
  },
  'b1-2': {
    titleZh: '怜悯与饶恕',
    subtitleZh: '好撒玛利亚人、迷羊与浪子归家',
    subtitleRu: 'При́тчи о милосе́рдии, до́бром самаря́нине и проще́нии',
  },
  'b1-3': {
    titleZh: '清晨与赞美的诗篇',
    subtitleZh: '溪水旁的树、新歌与赞美意象',
    subtitleRu: 'О́бразы дере́вьев у пото́ков вод и у́тренних пе́сен хвалы́',
  },
  'b1-4': {
    titleZh: '言语与智慧的箴言',
    subtitleZh: '柔和的回答、保守人心与智慧言语',
    subtitleRu: 'Му́дрость ре́чи, кро́ткий отве́т и хране́ние се́рдца',
  },
  'b1-5': {
    titleZh: '劳作、诚实与友谊',
    subtitleZh: '铁磨铁、两人总比一人好与忠信品格',
    subtitleRu: 'По́мощь дру́га, ве́рность, труд и желе́зо остри́т желе́зо',
  },
  'b1-6': {
    titleZh: '活生生的俄语动词体',
    subtitleZh: '掌握寻求/寻见、倾听/听见等未完成体与完成体对比',
    subtitleRu: 'Па́ры НСВ/СВ (иска́ть–найти́, слу́шать–услы́шать) в Дея́ниях',
  },
  'b2-1': {
    titleZh: '天下万务都有定时',
    subtitleZh: '《传道书》对偶不定式与人生季节的对比',
    subtitleRu: 'Па́рные инфинити́вы и поэ́зия времён в кни́ге Екклесиа́ста',
  },
  'b2-2': {
    titleZh: '爱的颂歌',
    subtitleZh: '《哥林多前书》13章：恒久忍耐、信望爱与合一',
    subtitleRu: '1 Кор. 13 — гимн любви́, терпе́ние и еди́нство',
  },
  'b2-3': {
    titleZh: '圣灵的果子与恩典',
    subtitleZh: '《加拉太书》与《以弗所书》中的抽象美德词汇',
    subtitleRu: 'Плод Ду́ха, благода́ть и обновле́ние ду́ха ума́',
  },
  'b2-4': {
    titleZh: '试炼中的智慧',
    subtitleZh: '《雅各书》的实用动词与信心行道比喻',
    subtitleRu: 'Испыта́ние ве́ры, терпе́ние и жива́я пра́ктика сло́ва у Иа́кова',
  },
  'b2-5': {
    titleZh: '坚忍与呼召',
    subtitleZh: '《腓立比书》与《歌罗西书》中的谦卑、感恩与标竿',
    subtitleRu: 'Смире́ние, благода́рность и стремле́ние к высо́кой це́ли',
  },
  'c1-1': {
    titleZh: '约伯记的创造奥秘',
    subtitleZh: '宇宙、星辰、深渊与高阶诗意词汇',
    subtitleRu: 'Возвы́шенная поэ́тика ко́смоса, прему́дрости и дыха́ния жи́зни',
  },
  'c1-2': {
    titleZh: '以赛亚先知的诗篇',
    subtitleZh: '光明、如鹰展翅、旷野开道路的先知语言',
    subtitleRu: 'О́бразы обновле́ния, све́та и проро́ческого утеше́ния Иса́ии',
  },
  'c1-3': {
    titleZh: '罗马书的神学深度',
    subtitleZh: '复合从句、形动词与因信称义的精密表达',
    subtitleRu: 'Прича́стия, сло́жные сою́зы и глубина́ мы́сли посла́ния к Ри́млянам',
  },
  'c1-4': {
    titleZh: '如云彩的见证人',
    subtitleZh: '《希伯来书》与《哥林多后书》的坚忍与新造之人',
    subtitleRu: 'Ве́ра в неви́димое, сто́йкость и но́вое творе́ние во Христе́',
  },
  'c1-5': {
    titleZh: '新天新地与永恒之道',
    subtitleZh: '圣经俄语学习终点站：生命水泉与永恒光明',
    subtitleRu: 'Кульмина́ция ку́рса: исто́чник воды́ жи́зни и ве́чный свет',
  },
};

export function getLocalizedNodeTitle(node: CourseNodeDef, lang: 'en' | 'ru' | 'zh'): string {
  if (lang === 'ru') return node.titleRu;
  if (lang === 'zh') return node.titleZh ?? NODE_LOCALIZED_ZH[node.id]?.titleZh ?? node.titleEn;
  return node.titleEn;
}

export function getLocalizedNodeSubtitle(node: CourseNodeDef, lang: 'en' | 'ru' | 'zh'): string {
  if (lang === 'ru') return node.subtitleRu ?? NODE_LOCALIZED_ZH[node.id]?.subtitleRu ?? node.subtitleEn;
  if (lang === 'zh') return node.subtitleZh ?? NODE_LOCALIZED_ZH[node.id]?.subtitleZh ?? node.subtitleEn;
  return node.subtitleEn;
}

export function getSectionForLevel(level: CEFRLevel) {
  return COURSE_SECTIONS.find((s) => s.cefr.includes(level)) ?? COURSE_SECTIONS[0];
}

/**
 * Deterministic Duolingo Path step progression inside every unit circle:
 * - Step 0: Core Structured Lesson (Vocab Visual -> Pairs -> Verse -> Cloze -> Audio -> Write -> Speak)
 * - Step 1: Interactive Biblical Story (Dialogue + inline comprehension)
 * - Step 2: Radio Audio Lesson OR Personalized Practice (depending on unit position & length)
 * - Final Step: Unit Review Mastery Checkpoint
 */
export function getUnitStepKinds(
  node: CourseNodeDef
): Array<'lesson' | 'story' | 'radio' | 'practice' | 'review'> {
  if (node.stepKinds && node.stepKinds.length === node.lessonsCount) {
    return node.stepKinds;
  }
  if (node.lessonsCount === 3) {
    return ['lesson', 'story', 'review'];
  }
  if (node.lessonsCount === 4) {
    // Alternate Radio & Practice across units so every Section gets both!
    const numSuffix = parseInt(node.id.split('-')[1] || '0', 10);
    return numSuffix % 2 === 1
      ? ['lesson', 'story', 'radio', 'review']
      : ['lesson', 'story', 'practice', 'review'];
  }
  return ['lesson', 'story', 'radio', 'practice', 'review'];
}

export const CEFR_META: Record<
  CEFRLevel,
  {
    nameRu: string;
    nameEn: string;
    nameZh: string;
    subtitleEn: string;
    subtitleRu: string;
    subtitleZh: string;
    accent: string;
    bgSoft: string;
  }
> = {
  A0: {
    nameRu: 'Ю́нит 1 · Пе́рвые слова́ све́та',
    nameEn: 'Unit 1 · First Words of Light',
    nameZh: '第 1 单元 · 最初的光明之词',
    subtitleEn: 'Gentle 2–6 word verses, Cyrillic reading, stress marks, and core greetings',
    subtitleRu: 'Стихи́ из 2–6 слов, чте́ние кири́ллицы, ударе́ния и пе́рвые благослове́ния',
    subtitleZh: '2–6 词简短经文、西里尔字母认读、重音节奏与基础问候',
    accent: '#2D6A4F',
    bgSoft: '#EBF5EE',
  },
  A1: {
    nameRu: 'Ю́нит 2 · Просты́е и́стины',
    nameEn: 'Unit 2 · Everyday Truths',
    nameZh: '第 2 单元 · 日常真理与爱',
    subtitleEn: 'Creation, love, peace, and hope with recurring roots in fresh contexts',
    subtitleRu: 'Творе́ние, любо́вь, мир и наде́жда — просты́е падежи́ и знако́мые ко́рни',
    subtitleZh: '创造、爱、平安与盼望：在新鲜语境中巩固基础格位与词根',
    accent: '#2A7268',
    bgSoft: '#E8F4F2',
  },
  A2: {
    nameRu: 'Ю́нит 3 · Исто́рии и диало́ги',
    nameEn: 'Unit 3 · Gospel Stories & Dialogues',
    nameZh: '第 3 单元 · 福音故事与对话',
    subtitleEn: 'Past-tense narratives, sea miracles, and conversations at the well',
    subtitleRu: 'Проше́дшее вре́мя, чудеса́ у мо́ря и живы́е диало́ги у коло́дца',
    subtitleZh: '过去时叙事、加利利海神迹与井旁活水对话',
    accent: '#2C678A',
    bgSoft: '#E9F2F7',
  },
  B1: {
    nameRu: 'Ю́нит 4 · При́тчи, псалмы́ и ви́ды глаго́ла',
    nameEn: 'Unit 4 · Parables, Psalms & Proverbs',
    nameZh: '第 4 单元 · 比喻、诗篇与箴言',
    subtitleEn: 'Richer clauses, forgiveness stories, and timeless sayings of wisdom',
    subtitleRu: 'При́тчи о проще́нии, псалмы́ хвалы́, му́дрость Притч и ви́ды глаго́ла',
    subtitleZh: '丰富从句、饶恕的比喻、赞美诗篇与箴言智慧',
    accent: '#64548C',
    bgSoft: '#F1EFF7',
  },
  B2: {
    nameRu: 'Ю́нит 5 · Му́дрость и посла́ния',
    nameEn: 'Unit 5 · Wisdom & Epistles',
    nameZh: '第 5 单元 · 智慧书与使徒书信',
    subtitleEn: 'Abstract nouns, poetic contrasts, and heartfelt letters of encouragement',
    subtitleRu: 'Абстра́ктные поня́тия благода́ти, терпе́ния и поэ́тика посла́ний',
    subtitleZh: '抽象品格名词、诗歌对比与充满勉励的使徒书信',
    accent: '#B97822',
    bgSoft: '#FAF2E4',
  },
  C1: {
    nameRu: 'Ю́нит 6 · Поэ́тика и ве́чное Сло́во',
    nameEn: 'Unit 6 · Poetics & Eternal Word',
    nameZh: '第 6 单元 · 高阶诗意与永恒之道',
    subtitleEn: 'Elevated literary Russian from Job, Isaiah, Romans, Hebrews & Revelation',
    subtitleRu: 'Высо́кий литерату́рный ру́сский язы́к Ио́ва, Иса́ии, Ри́млянам и Открове́ния',
    subtitleZh: '来自《约伯记》《以赛亚书》《罗马书》《希伯来书》与《启示录》的高阶俄语',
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
 * Deterministic 5 unique non-repeating mini-games retained for game hub compatibility.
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

