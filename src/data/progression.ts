import {
  AvatarConfig,
  AvatarItem,
  AvatarStyleId,
  GameStat,
  MiniGameId,
  SrsCard,
  UserProfile,
  VerseAnnotation,
} from '../types';

export interface RankDef {
  index: number;
  titleRu: string;
  titleEn: string;
  badgeColor: string;
  minLevel: number;
  iconName: string;
}

export const RANKS: RankDef[] = [
  {index: 0, titleRu: 'Странник', titleEn: 'Wayfarer', badgeColor: '#6C7D77', minLevel: 1, iconName: 'Compass'},
  {index: 1, titleRu: 'Искатель', titleEn: 'Seeker', badgeColor: '#3C7C6E', minLevel: 3, iconName: 'Sparkles'},
  {index: 2, titleRu: 'Чтец', titleEn: 'Reader', badgeColor: '#1E7469', minLevel: 5, iconName: 'BookOpen'},
  {index: 3, titleRu: 'Ученик', titleEn: 'Disciple', badgeColor: '#256787', minLevel: 7, iconName: 'Feather'},
  {index: 4, titleRu: 'Книжник', titleEn: 'Scribe', badgeColor: '#525A96', minLevel: 10, iconName: 'ScrollText'},
  {index: 5, titleRu: 'Переводчик', titleEn: 'Translator', badgeColor: '#81527A', minLevel: 13, iconName: 'Languages'},
  {index: 6, titleRu: 'Хранитель Слова', titleEn: 'Keeper of the Word', badgeColor: '#A65F43', minLevel: 16, iconName: 'Shield'},
  {index: 7, titleRu: 'Псалмопевец', titleEn: 'Psalmist', badgeColor: '#B87A24', minLevel: 19, iconName: 'Music'},
  {index: 8, titleRu: 'Наставник', titleEn: 'Mentor', badgeColor: '#9F6E17', minLevel: 22, iconName: 'Flame'},
  {index: 9, titleRu: 'Мудрец', titleEn: 'Sage', badgeColor: '#C88D22', minLevel: 25, iconName: 'Star'},
  {index: 10, titleRu: 'Просветитель', titleEn: 'Illuminator', badgeColor: '#2D6A4F', minLevel: 28, iconName: 'Sun'},
  {index: 11, titleRu: 'Мастер Слова', titleEn: 'Living Word Master', badgeColor: '#D49A2A', minLevel: 30, iconName: 'Crown'},
];

export const MAX_LEVEL = 30;

export const LEVEL_THRESHOLDS: number[] = Array.from({length: MAX_LEVEL}, (_, idx) => {
  const lvl = idx + 1;
  if (lvl === 1) return 0;
  return Math.round((45 * Math.pow(lvl - 1, 1.55)) / 10) * 10;
});

export function getLevelInfo(xp: number) {
  let level = 1;
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
      break;
    }
  }
  const currentThreshold = LEVEL_THRESHOLDS[level - 1];
  const nextThreshold = level < MAX_LEVEL ? LEVEL_THRESHOLDS[level] : LEVEL_THRESHOLDS[MAX_LEVEL - 1];
  const progressPct =
    level >= MAX_LEVEL
      ? 100
      : Math.min(100, Math.round(((xp - currentThreshold) / Math.max(1, nextThreshold - currentThreshold)) * 100));

  let rank = RANKS[0];
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (level >= RANKS[i].minLevel) {
      rank = RANKS[i];
      break;
    }
  }
  return {level, rank, currentThreshold, nextThreshold, progressPct, maxLevel: MAX_LEVEL};
}

export interface AvatarStyleMeta {
  id: AvatarStyleId;
  nameRu: string;
  nameEn: string;
  badge: string;
  descRu: string;
}

export const AVATAR_STYLES: AvatarStyleMeta[] = [
  {id: 'classic', nameRu: 'Библейский SVG', nameEn: 'Biblical SVG', badge: 'Classic', descRu: 'Авторские персонажи и одеяния'},
  {id: 'adventurer', nameRu: 'RPG Искатель', nameEn: 'Adventurer RPG', badge: 'DiceBear', descRu: 'Стильные герои приключений'},
  {id: 'lorelei', nameRu: 'Иллюстрация', nameEn: 'Lorelei Art', badge: 'DiceBear', descRu: 'Художественный портрет'},
  {id: 'avataaars', nameRu: 'Персонаж Pro', nameEn: 'Avataaars', badge: 'DiceBear', descRu: 'Выразительный стиль с эмоциями'},
  {id: 'personas', nameRu: 'Минимализм', nameEn: 'Personas', badge: 'DiceBear', descRu: 'Мягкий современный портрет'},
  {id: 'toonHead', nameRu: 'Мульт-герой', nameEn: 'Toon Hero', badge: 'DiceBear', descRu: 'Яркий сказочный герой'},
  {id: 'pixelArt', nameRu: 'Пиксель-Арт', nameEn: '16-bit Pixel', badge: 'Retro', descRu: 'Ретро-герой из 16-битной эпохи'},
];

export interface HeroTitleDef {
  id: string;
  titleRu: string;
  titleEn: string;
  color: string;
  unlockLevel: number;
}

export const HERO_TITLES: HeroTitleDef[] = [
  {id: 'title_wayfarer', titleRu: 'Странник Слова', titleEn: 'Word Wayfarer', color: '#2D6A4F', unlockLevel: 1},
  {id: 'title_dawn', titleRu: 'Искатель Света', titleEn: 'Seeker of Dawn', color: '#C7791C', unlockLevel: 1},
  {id: 'title_psalm', titleRu: 'Поющий Псалмы', titleEn: 'Psalm Singer', color: '#3C7C6E', unlockLevel: 1},
  {id: 'title_scribe', titleRu: 'Хранитель Свитков', titleEn: 'Scroll Keeper', color: '#525A96', unlockLevel: 1},
  {id: 'title_olive', titleRu: 'Миротворец', titleEn: 'Peacemaker', color: '#5E8C61', unlockLevel: 3},
  {id: 'title_echo', titleRu: 'Чуткое Ухо', titleEn: 'Echo Master', color: '#256787', unlockLevel: 5},
  {id: 'title_gold', titleRu: 'Златоуст', titleEn: 'Golden Tongue', color: '#B87A24', unlockLevel: 8},
  {id: 'title_star', titleRu: 'Путеводная Звезда', titleEn: 'Guiding Star', color: '#81527A', unlockLevel: 12},
  {id: 'title_sage', titleRu: 'Мудрец Писания', titleEn: 'Scripture Sage', color: '#A65F43', unlockLevel: 18},
  {id: 'title_crown', titleRu: 'Венец Мудрости', titleEn: 'Crown of Wisdom', color: '#D49A2A', unlockLevel: 25},
];

export const DEFAULT_AVATAR: AvatarConfig = {
  character: 'char_shepherd',
  robe: 'robe_sand',
  frame: 'frame_parchment',
  accessory: 'acc_lamp',
  style: 'classic',
  seed: 'slovo-pilgrim',
  aura: 'aura_none',
  pet: 'pet_none',
  bgColor: '#E9F5EE',
  titleId: 'title_wayfarer',
};

export const AVATAR_CATALOG: AvatarItem[] = [
  // === CHARACTERS (12 total — 8 unlocked at Level 1!) ===
  {id: 'char_shepherd', category: 'character', nameRu: 'Пастух', nameEn: 'Shepherd', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#E4B894', colorSecondary: '#4A3426'},
  {id: 'char_pilgrim', category: 'character', nameRu: 'Странница', nameEn: 'Pilgrim', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#EBC6A6', colorSecondary: '#5D3A29'},
  {id: 'char_scribe', category: 'character', nameRu: 'Книжник', nameEn: 'Scribe', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#D8A47F', colorSecondary: '#312A27'},
  {id: 'char_fisherman', category: 'character', nameRu: 'Рыбак', nameEn: 'Fisherman', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#C68E68', colorSecondary: '#2C2523'},
  {id: 'char_prophetess', category: 'character', nameRu: 'Пророчица', nameEn: 'Prophetess', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#DFB08C', colorSecondary: '#1E1B1A'},
  {id: 'char_david', category: 'character', nameRu: 'Псалмопевец Давид', nameEn: 'Psalmist David', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#E8BC96', colorSecondary: '#5A321F'},
  {id: 'char_esther', category: 'character', nameRu: 'Царица Есфирь', nameEn: 'Queen Esther', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#F1CBB0', colorSecondary: '#2D1D1A'},
  {id: 'char_lydia', category: 'character', nameRu: 'Лидия из Фиатир', nameEn: 'Lydia the Weaver', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#E3B492', colorSecondary: '#4D2B38'},
  {id: 'char_illuminator', category: 'character', nameRu: 'Переписчик', nameEn: 'Illuminator', unlockHintRu: 'Ур. 4 или 40 Талантов', unlockLevel: 4, talentCost: 40, rarity: 'epic', colorPrimary: '#F0CFAF', colorSecondary: '#6F5849'},
  {id: 'char_paul', category: 'character', nameRu: 'Путешественник', nameEn: 'Apostle Traveler', unlockHintRu: 'Ур. 7 или 60 Талантов', unlockLevel: 7, talentCost: 60, rarity: 'epic', colorPrimary: '#D49E79', colorSecondary: '#3E332E'},
  {id: 'char_watchman', category: 'character', nameRu: 'Страж Рассвета', nameEn: 'Dawn Watchman', unlockHintRu: 'Ур. 10 или 90 Талантов', unlockLevel: 10, talentCost: 90, rarity: 'epic', colorPrimary: '#C7936E', colorSecondary: '#1D2926'},
  {id: 'char_seraph', category: 'character', nameRu: 'Вестник Света', nameEn: 'Herald of Light', unlockHintRu: 'Ур. 15 или 140 Талантов', unlockLevel: 15, talentCost: 140, rarity: 'mythic', colorPrimary: '#FAE4C8', colorSecondary: '#B87A24'},

  // === ROBES / ATTIRE (10 total — 7 unlocked at Level 1!) ===
  {id: 'robe_sand', category: 'robe', nameRu: 'Песчаный хитон', nameEn: 'Sand Tunic', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#B89B72', colorSecondary: '#8A6F4D'},
  {id: 'robe_linen', category: 'robe', nameRu: 'Льняная туника', nameEn: 'Linen Tunic', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#145F57', colorSecondary: '#0E453F'},
  {id: 'robe_shepherd', category: 'robe', nameRu: 'Плащ пастуха', nameEn: 'Shepherd Cloak', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#5D6E52', colorSecondary: '#3E4B36'},
  {id: 'robe_crimson', category: 'robe', nameRu: 'Багряная мантия', nameEn: 'Crimson Mantle', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#8E353A', colorSecondary: '#632226'},
  {id: 'robe_sapphire', category: 'robe', nameRu: 'Сапфировый плащ', nameEn: 'Sapphire Cloak', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#256787', colorSecondary: '#17445B'},
  {id: 'robe_emerald', category: 'robe', nameRu: 'Изумрудная ряса', nameEn: 'Emerald Robe', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#2D6A4F', colorSecondary: '#D98A2B'},
  {id: 'robe_ivory', category: 'robe', nameRu: 'Праздничный лён', nameEn: 'Festival Linen', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#EDE4D0', colorSecondary: '#B87A24'},
  {id: 'robe_sage', category: 'robe', nameRu: 'Одеяние мудреца', nameEn: 'Sage Robe', unlockHintRu: 'Ур. 5 или 45 Талантов', unlockLevel: 5, talentCost: 45, rarity: 'epic', colorPrimary: '#364A72', colorSecondary: '#E3AD54'},
  {id: 'robe_royal', category: 'robe', nameRu: 'Царский пурпур', nameEn: 'Royal Purple', unlockHintRu: 'Ур. 9 или 75 Талантов', unlockLevel: 9, talentCost: 75, rarity: 'epic', colorPrimary: '#5B2C6F', colorSecondary: '#F2C14E'},
  {id: 'robe_starlight', category: 'robe', nameRu: 'Звёздная риза', nameEn: 'Starlight Vestment', unlockHintRu: 'Ур. 14 или 120 Талантов', unlockLevel: 14, talentCost: 120, rarity: 'mythic', colorPrimary: '#1E2544', colorSecondary: '#F3C86B'},

  // === FRAMES (10 total — 6 unlocked at Level 1!) ===
  {id: 'frame_parchment', category: 'frame', nameRu: 'Пергамент', nameEn: 'Parchment', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#D8C7A6', colorSecondary: '#A8936D'},
  {id: 'frame_olive', category: 'frame', nameRu: 'Оливковый венок', nameEn: 'Olive Wreath', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#5E8C61', colorSecondary: '#3F6342'},
  {id: 'frame_scroll', category: 'frame', nameRu: 'Древний свиток', nameEn: 'Ancient Scroll', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#C59A5B', colorSecondary: '#8A6432'},
  {id: 'frame_emerald', category: 'frame', nameRu: 'Изумрудный щит', nameEn: 'Emerald Crest', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#2D6A4F', colorSecondary: '#66BA93'},
  {id: 'frame_sapphire', category: 'frame', nameRu: 'Лазурная печать', nameEn: 'Sapphire Seal', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#256787', colorSecondary: '#73B9D7'},
  {id: 'frame_gold', category: 'frame', nameRu: 'Золотой орнамент', nameEn: 'Gold Filigree', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'epic', colorPrimary: '#E3AD54', colorSecondary: '#9B651A'},
  {id: 'frame_stained_glass', category: 'frame', nameRu: 'Витраж собора', nameEn: 'Stained Glass', unlockHintRu: 'Ур. 6 или 50 Талантов', unlockLevel: 6, talentCost: 50, rarity: 'epic', colorPrimary: '#256787', colorSecondary: '#D49A2A'},
  {id: 'frame_laurel', category: 'frame', nameRu: 'Лавр победителя', nameEn: 'Victory Laurel', unlockHintRu: 'Ур. 10 или 80 Талантов', unlockLevel: 10, talentCost: 80, rarity: 'epic', colorPrimary: '#D98A2B', colorSecondary: '#2D6A4F'},
  {id: 'frame_phoenix', category: 'frame', nameRu: 'Огненный круг', nameEn: 'Ember Ring', unlockHintRu: 'Ур. 13 или 100 Талантов', unlockLevel: 13, talentCost: 100, rarity: 'mythic', colorPrimary: '#E06D3B', colorSecondary: '#F6C65B'},
  {id: 'frame_celestial', category: 'frame', nameRu: 'Небесное сияние', nameEn: 'Celestial Halo', unlockHintRu: 'Ур. 17 или 150 Талантов', unlockLevel: 17, talentCost: 150, rarity: 'mythic', colorPrimary: '#F3C86B', colorSecondary: '#238D7E'},

  // === ACCESSORIES / SACRED RELICS (10 total — 7 unlocked at Level 1!) ===
  {id: 'acc_none', category: 'accessory', nameRu: 'Без реликвии', nameEn: 'None', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#8E9794', colorSecondary: '#66706D'},
  {id: 'acc_lamp', category: 'accessory', nameRu: 'Светильник', nameEn: 'Oil Lamp', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#E3AD54', colorSecondary: '#FF8C42'},
  {id: 'acc_staff', category: 'accessory', nameRu: 'Посох пастуха', nameEn: 'Staff', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#7C5335', colorSecondary: '#54351F'},
  {id: 'acc_scroll', category: 'accessory', nameRu: 'Свиток Писания', nameEn: 'Scripture Scroll', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#F2E5C7', colorSecondary: '#9E743D'},
  {id: 'acc_lyre', category: 'accessory', nameRu: 'Лира Давида', nameEn: 'David Lyre', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#D9A14A', colorSecondary: '#8B5D1C'},
  {id: 'acc_quill', category: 'accessory', nameRu: 'Перо книжника', nameEn: 'Scribe Quill', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#F8F7F4', colorSecondary: '#145F57'},
  {id: 'acc_anchor', category: 'accessory', nameRu: 'Якорь надежды', nameEn: 'Anchor of Hope', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#256787', colorSecondary: '#D98A2B'},
  {id: 'acc_crown', category: 'accessory', nameRu: 'Золотой венец', nameEn: 'Golden Crown', unlockHintRu: 'Ур. 5 или 50 Талантов', unlockLevel: 5, talentCost: 50, rarity: 'epic', colorPrimary: '#F3C86B', colorSecondary: '#C7791C'},
  {id: 'acc_menorah', category: 'accessory', nameRu: 'Светильник Менора', nameEn: 'Golden Menorah', unlockHintRu: 'Ур. 9 или 85 Талантов', unlockLevel: 9, talentCost: 85, rarity: 'epic', colorPrimary: '#E7AD46', colorSecondary: '#FFF3C4'},
  {id: 'acc_dove', category: 'accessory', nameRu: 'Голубь мира', nameEn: 'Dove of Peace', unlockHintRu: 'Ур. 12 или 110 Талантов', unlockLevel: 12, talentCost: 110, rarity: 'mythic', colorPrimary: '#FFFFFF', colorSecondary: '#5E8C61'},

  // === AURAS (7 total — 5 unlocked at Level 1!) ===
  {id: 'aura_none', category: 'aura', nameRu: 'Спокойный фон', nameEn: 'Calm Backdrop', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#E7DEC9', colorSecondary: '#FCF9F2'},
  {id: 'aura_sunlight', category: 'aura', nameRu: 'Солнечный нимб', nameEn: 'Sunlit Halo', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#F6D17A', colorSecondary: '#FFF4D1'},
  {id: 'aura_emerald', category: 'aura', nameRu: 'Изумрудный сад', nameEn: 'Emerald Garden', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#49A078', colorSecondary: '#D7EFE2'},
  {id: 'aura_starlight', category: 'aura', nameRu: 'Звёзды Вифлеема', nameEn: 'Bethlehem Stars', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#525A96', colorSecondary: '#F8DDA6'},
  {id: 'aura_embers', category: 'aura', nameRu: 'Тёплые искры', nameEn: 'Warm Embers', unlockHintRu: 'Открыта с начала', unlockLevel: 1, rarity: 'epic', colorPrimary: '#E06D3B', colorSecondary: '#FFE08A'},
  {id: 'aura_prism', category: 'aura', nameRu: 'Радуга Завета', nameEn: 'Covenant Prism', unlockHintRu: 'Ур. 8 или 75 Талантов', unlockLevel: 8, talentCost: 75, rarity: 'epic', colorPrimary: '#52B788', colorSecondary: '#F3C86B'},
  {id: 'aura_seraphic', category: 'aura', nameRu: 'Небесная слава', nameEn: 'Seraphic Glory', unlockHintRu: 'Ур. 16 или 140 Талантов', unlockLevel: 16, talentCost: 140, rarity: 'mythic', colorPrimary: '#FFE89E', colorSecondary: '#3A8A67'},

  // === COMPANION PETS (7 total — 5 unlocked at Level 1!) ===
  {id: 'pet_none', category: 'pet', nameRu: 'Без спутника', nameEn: 'No Companion', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#98A69C', colorSecondary: '#6B766C'},
  {id: 'pet_lamb', category: 'pet', nameRu: 'Ягнёнок', nameEn: 'Little Lamb', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'common', colorPrimary: '#FFFDF8', colorSecondary: '#D8C7A6'},
  {id: 'pet_dove', category: 'pet', nameRu: 'Белый голубь', nameEn: 'White Dove', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#FFFFFF', colorSecondary: '#A8DADC'},
  {id: 'pet_butterfly', category: 'pet', nameRu: 'Золотая бабочка', nameEn: 'Golden Butterfly', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#F3C86B', colorSecondary: '#D98A2B'},
  {id: 'pet_owl', category: 'pet', nameRu: 'Мудрая сова', nameEn: 'Wise Owl', unlockHintRu: 'Открыт с начала', unlockLevel: 1, rarity: 'rare', colorPrimary: '#8A6F4D', colorSecondary: '#F2E5C7'},
  {id: 'pet_fox', category: 'pet', nameRu: 'Степной лисёнок', nameEn: 'Desert Fox', unlockHintRu: 'Ур. 6 или 55 Талантов', unlockLevel: 6, talentCost: 55, rarity: 'epic', colorPrimary: '#D97736', colorSecondary: '#FFF4E2'},
  {id: 'pet_lion', category: 'pet', nameRu: 'Львёнок Иуды', nameEn: 'Golden Lion Cub', unlockHintRu: 'Ур. 12 или 120 Талантов', unlockLevel: 12, talentCost: 120, rarity: 'mythic', colorPrimary: '#E3AD54', colorSecondary: '#9B5A1A'},
];

export const FREE_STARTER_AVATAR_IDS = AVATAR_CATALOG.filter((i) => (i.unlockLevel ?? 1) <= 1).map((i) => i.id);

export interface AchievementContext {
  profile: UserProfile;
  srsCards: SrsCard[];
  gameStats: Record<MiniGameId, GameStat>;
  annotations: Record<string, VerseAnnotation>;
  friendsCount: number;
}

export interface AchievementDef {
  id: string;
  category: 'learning' | 'voice' | 'games' | 'memory' | 'streak';
  titleRu: string;
  titleEn: string;
  descRu: string;
  rarity: 'bronze' | 'silver' | 'gold' | 'mythic';
  icon: string;
  target: number;
  xpReward: number;
  talentReward: number;
  getProgress: (ctx: AchievementContext) => number;
}

function countLessons(profile: UserProfile): number {
  const fromRounds = Object.values(profile.completedRounds).reduce((s, arr) => s + arr.length, 0);
  return Math.max(fromRounds, profile.stats?.lessonsCompleted ?? 0);
}

function countTotalGames(gameStats: Record<MiniGameId, GameStat>, profile: UserProfile): number {
  const fromStats = Object.values(gameStats).reduce((s, g) => s + (g.plays ?? 0), 0);
  return Math.max(fromStats, profile.stats?.gamesPlayed ?? 0);
}

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  // === LEARNING & PATH ===
  {
    id: 'ach_first_step',
    category: 'learning',
    titleRu: 'Первый шаг',
    titleEn: 'First Footstep',
    descRu: 'Завершите первый урок на пути Писания',
    rarity: 'bronze',
    icon: 'Footprints',
    target: 1,
    xpReward: 30,
    talentReward: 20,
    getProgress: ({profile}) => countLessons(profile),
  },
  {
    id: 'ach_ten_lessons',
    category: 'learning',
    titleRu: 'Усердный ученик',
    titleEn: 'Faithful Student',
    descRu: 'Пройдите 10 уроков курса',
    rarity: 'silver',
    icon: 'BookOpen',
    target: 10,
    xpReward: 75,
    talentReward: 40,
    getProgress: ({profile}) => countLessons(profile),
  },
  {
    id: 'ach_thirty_lessons',
    category: 'learning',
    titleRu: 'Странник Ветхих и Новых Путей',
    titleEn: 'Path Veteran',
    descRu: 'Пройдите 30 уроков курса',
    rarity: 'gold',
    icon: 'Compass',
    target: 30,
    xpReward: 150,
    talentReward: 80,
    getProgress: ({profile}) => countLessons(profile),
  },
  {
    id: 'ach_perfect_lesson',
    category: 'learning',
    titleRu: 'Безупречная точность',
    titleEn: 'Flawless Lesson',
    descRu: 'Пройдите 3 урока без единой ошибки',
    rarity: 'gold',
    icon: 'Sparkles',
    target: 3,
    xpReward: 100,
    talentReward: 55,
    getProgress: ({profile}) => profile.stats?.perfectLessons ?? 0,
  },
  {
    id: 'ach_treasure_hunter',
    category: 'learning',
    titleRu: 'Искатель сокровищ',
    titleEn: 'Chest Hunter',
    descRu: 'Откройте 5 сундуков благословения на карте',
    rarity: 'silver',
    icon: 'Gift',
    target: 5,
    xpReward: 80,
    talentReward: 50,
    getProgress: ({profile}) => profile.claimedChests.length,
  },
  {
    id: 'ach_xp_500',
    category: 'learning',
    titleRu: 'Искра познания',
    titleEn: '500 XP Club',
    descRu: 'Наберите 500 очков опыта (XP)',
    rarity: 'bronze',
    icon: 'Zap',
    target: 500,
    xpReward: 50,
    talentReward: 30,
    getProgress: ({profile}) => profile.xp,
  },
  {
    id: 'ach_xp_2500',
    category: 'learning',
    titleRu: 'Мастер мудрости',
    titleEn: '2,500 XP Sage',
    descRu: 'Наберите 2,500 очков опыта (XP)',
    rarity: 'gold',
    icon: 'Crown',
    target: 2500,
    xpReward: 180,
    talentReward: 100,
    getProgress: ({profile}) => profile.xp,
  },
  {
    id: 'ach_xp_10000',
    category: 'learning',
    titleRu: 'Светильник Писания',
    titleEn: '10,000 XP Legend',
    descRu: 'Наберите 10,000 XP на пути SLOVO',
    rarity: 'mythic',
    icon: 'Sun',
    target: 10000,
    xpReward: 400,
    talentReward: 200,
    getProgress: ({profile}) => profile.xp,
  },

  // === VOICE & AUDIO ===
  {
    id: 'ach_voice_10',
    category: 'voice',
    titleRu: 'Живое слово',
    titleEn: 'Living Voice',
    descRu: 'Прослушайте 10 стихов и фраз с озвучкой',
    rarity: 'bronze',
    icon: 'Volume2',
    target: 10,
    xpReward: 35,
    talentReward: 20,
    getProgress: ({profile}) => profile.stats?.audioPlayed ?? 0,
  },
  {
    id: 'ach_voice_50',
    category: 'voice',
    titleRu: 'Тонкий слух',
    titleEn: 'Attentive Ear',
    descRu: 'Прослушайте 50 озвученных фрагментов',
    rarity: 'silver',
    icon: 'Headphones',
    target: 50,
    xpReward: 85,
    talentReward: 45,
    getProgress: ({profile}) => profile.stats?.audioPlayed ?? 0,
  },
  {
    id: 'ach_voice_200',
    category: 'voice',
    titleRu: 'Чтец собрания',
    titleEn: 'Sanctuary Narrator',
    descRu: 'Прослушайте 200 стихов и слов через Neural TTS',
    rarity: 'mythic',
    icon: 'Mic',
    target: 200,
    xpReward: 200,
    talentReward: 110,
    getProgress: ({profile}) => profile.stats?.audioPlayed ?? 0,
  },

  // === GAMES / BRAIN GYM ===
  {
    id: 'ach_game_first',
    category: 'games',
    titleRu: 'Разминка ума',
    titleEn: 'Brain Gym Starter',
    descRu: 'Сыграйте 3 раунда в любых мини-играх',
    rarity: 'bronze',
    icon: 'Gamepad2',
    target: 3,
    xpReward: 40,
    talentReward: 25,
    getProgress: ({gameStats, profile}) => countTotalGames(gameStats, profile),
  },
  {
    id: 'ach_game_variety',
    category: 'games',
    titleRu: 'Универсал',
    titleEn: 'All-Round Scholar',
    descRu: 'Попробуйте 5 разных мини-игр',
    rarity: 'silver',
    icon: 'Grid',
    target: 5,
    xpReward: 90,
    talentReward: 50,
    getProgress: ({gameStats}) => Object.values(gameStats).filter((g) => g.plays > 0).length,
  },
  {
    id: 'ach_game_master',
    category: 'games',
    titleRu: 'Мастер арены',
    titleEn: 'Gym Champion',
    descRu: 'Сыграйте 25 мини-игр и наберите форму',
    rarity: 'gold',
    icon: 'Trophy',
    target: 25,
    xpReward: 160,
    talentReward: 90,
    getProgress: ({gameStats, profile}) => countTotalGames(gameStats, profile),
  },
  {
    id: 'ach_combo_8',
    category: 'games',
    titleRu: 'Серия без промаха',
    titleEn: 'Unbroken Combo',
    descRu: 'Сделайте комбо из 8 верных ответов подряд',
    rarity: 'gold',
    icon: 'Flame',
    target: 8,
    xpReward: 110,
    talentReward: 60,
    getProgress: ({profile}) => profile.stats?.maxCombo ?? 0,
  },

  // === MEMORY, SRS & NOTES ===
  {
    id: 'ach_srs_15',
    category: 'memory',
    titleRu: 'Копилка слов',
    titleEn: 'Word Collector',
    descRu: 'Соберите 15 карточек в колоде повторения (SRS)',
    rarity: 'bronze',
    icon: 'Layers',
    target: 15,
    xpReward: 45,
    talentReward: 25,
    getProgress: ({srsCards}) => srsCards.length,
  },
  {
    id: 'ach_srs_60',
    category: 'memory',
    titleRu: 'Живой лексикон',
    titleEn: 'Living Lexicon',
    descRu: 'Соберите 60 карточек в колоде SRS',
    rarity: 'gold',
    icon: 'Library',
    target: 60,
    xpReward: 140,
    talentReward: 75,
    getProgress: ({srsCards}) => srsCards.length,
  },
  {
    id: 'ach_notes_5',
    category: 'memory',
    titleRu: 'Заметки на полях',
    titleEn: 'Margin Scribe',
    descRu: 'Выделите или прокомментируйте 5 стихов в Библии',
    rarity: 'silver',
    icon: 'Highlighter',
    target: 5,
    xpReward: 60,
    talentReward: 35,
    getProgress: ({annotations}) => Object.keys(annotations).length,
  },
  {
    id: 'ach_avatar_collector',
    category: 'memory',
    titleRu: 'Гардероб паломника',
    titleEn: 'Hero Wardrobe',
    descRu: 'Откройте 35 предметов кастомизации героя',
    rarity: 'silver',
    icon: 'Palette',
    target: 35,
    xpReward: 70,
    talentReward: 45,
    getProgress: ({profile}) => profile.unlockedAvatarItems.length,
  },

  // === STREAK & FELLOWSHIP ===
  {
    id: 'ach_streak_3',
    category: 'streak',
    titleRu: 'Трёхдневный огонёк',
    titleEn: '3-Day Spark',
    descRu: 'Занимайтесь 3 дня подряд',
    rarity: 'bronze',
    icon: 'Flame',
    target: 3,
    xpReward: 50,
    talentReward: 30,
    getProgress: ({profile}) => Math.max(profile.streak, profile.bestStreak),
  },
  {
    id: 'ach_streak_7',
    category: 'streak',
    titleRu: 'Неделя верности',
    titleEn: '7-Day Covenant',
    descRu: 'Удерживайте серию 7 дней подряд',
    rarity: 'silver',
    icon: 'CalendarCheck',
    target: 7,
    xpReward: 120,
    talentReward: 65,
    getProgress: ({profile}) => Math.max(profile.streak, profile.bestStreak),
  },
  {
    id: 'ach_streak_30',
    category: 'streak',
    titleRu: 'Месяц благодати',
    titleEn: '30-Day Devotion',
    descRu: 'Достигните серии в 30 дней',
    rarity: 'mythic',
    icon: 'Award',
    target: 30,
    xpReward: 350,
    talentReward: 180,
    getProgress: ({profile}) => Math.max(profile.streak, profile.bestStreak),
  },
  {
    id: 'ach_fellowship',
    category: 'streak',
    titleRu: 'Братский круг',
    titleEn: 'Circle of Friends',
    descRu: 'Имейте 2 или более друзей в Сообществе',
    rarity: 'bronze',
    icon: 'Users',
    target: 2,
    xpReward: 40,
    talentReward: 25,
    getProgress: ({friendsCount}) => friendsCount,
  },
  {
    id: 'ach_manna_daily',
    category: 'streak',
    titleRu: 'Утренняя манна',
    titleEn: 'Morning Manna',
    descRu: 'Завершите ежедневную Манну дня',
    rarity: 'bronze',
    icon: 'Sunrise',
    target: 1,
    xpReward: 35,
    talentReward: 20,
    getProgress: ({profile}) => (profile.dailyMannaCompletedDate ? 1 : 0),
  },
];

export interface DailyQuestDef {
  id: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  target: number;
  xpReward: number;
  talentReward: number;
  getProgress: (ctx: AchievementContext) => number;
}

const QUEST_POOL: DailyQuestDef[] = [
  {
    id: 'q_daily_xp_30',
    titleRu: 'Искатель дня',
    titleEn: 'Daily Spark',
    descRu: 'Заработайте 30 XP сегодня',
    target: 30,
    xpReward: 25,
    talentReward: 20,
    getProgress: ({profile}) => profile.todayXp,
  },
  {
    id: 'q_daily_xp_80',
    titleRu: 'Глубокое чтение',
    titleEn: 'Deep Study',
    descRu: 'Наберите 80 XP за сегодня',
    target: 80,
    xpReward: 45,
    talentReward: 35,
    getProgress: ({profile}) => profile.todayXp,
  },
  {
    id: 'q_daily_manna',
    titleRu: 'Утренний стих',
    titleEn: 'Morning Manna',
    descRu: 'Откройте и пройдите Манну дня',
    target: 1,
    xpReward: 25,
    talentReward: 20,
    getProgress: ({profile}) => (profile.dailyMannaCompletedDate === profile.todayDate ? 1 : 0),
  },
  {
    id: 'q_daily_audio',
    titleRu: 'Живое звучание',
    titleEn: 'Living Voice Listener',
    descRu: 'Послушайте озвучку стихов 3 раза',
    target: 3,
    xpReward: 25,
    talentReward: 20,
    getProgress: ({profile}) => Math.min(3, profile.stats?.audioPlayed ?? 0),
  },
  {
    id: 'q_daily_mix',
    titleRu: 'Тренажёр мозга',
    titleEn: 'Brain Gym Run',
    descRu: 'Сыграйте минимум 1 мини-игру или Daily Mix',
    target: 1,
    xpReward: 30,
    talentReward: 25,
    getProgress: ({profile, gameStats}) => {
      if (profile.dailyMixCompletedDate === profile.todayDate) return 1;
      const todayMs = new Date(profile.todayDate).getTime();
      const playedToday = Object.values(gameStats).some((g) => g.lastPlayedAt >= todayMs);
      return playedToday ? 1 : 0;
    },
  },
];

export function getDailyQuestsForDate(dateKey: string): DailyQuestDef[] {
  const hash = dateKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const picked: DailyQuestDef[] = [QUEST_POOL[0]];
  const rest = QUEST_POOL.slice(1);
  picked.push(rest[hash % rest.length]);
  picked.push(rest[(hash + 2) % rest.length]);
  return picked;
}

export interface LeagueTierDef {
  id: string;
  nameRu: string;
  nameEn: string;
  minXp: number;
  color: string;
  bg: string;
}

export const LEAGUE_TIERS: LeagueTierDef[] = [
  {id: 'bronze', nameRu: 'Бронзовый Свиток', nameEn: 'Bronze Scroll', minXp: 0, color: '#A65F43', bg: '#F7ECE5'},
  {id: 'silver', nameRu: 'Серебряная Олива', nameEn: 'Silver Olive', minXp: 250, color: '#5D7069', bg: '#ECF2EF'},
  {id: 'gold', nameRu: 'Золотая Менора', nameEn: 'Golden Menorah', minXp: 800, color: '#B87A24', bg: '#FDF4E2'},
  {id: 'sapphire', nameRu: 'Сапфировый Храм', nameEn: 'Sapphire Sanctuary', minXp: 1800, color: '#256787', bg: '#E7F3F8'},
  {id: 'emerald', nameRu: 'Изумрудный Венец', nameEn: 'Emerald Crown', minXp: 3500, color: '#2D6A4F', bg: '#E9F5EE'},
];

export function getLeagueForXp(xp: number): LeagueTierDef {
  let tier = LEAGUE_TIERS[0];
  for (const t of LEAGUE_TIERS) {
    if (xp >= t.minXp) tier = t;
  }
  return tier;
}

const RANK_ZH: Record<number, string> = {
  0: '行旅者',
  1: '寻求者',
  2: '诵读者',
  3: '门徒',
  4: '文士',
  5: '译者',
  6: '圣言守护者',
  7: '诗篇吟诵者',
  8: '导师',
  9: '智者',
  10: '启迪者',
  11: '圣言大师',
};

const LEAGUE_ZH: Record<string, string> = {
  bronze: '青铜卷轴',
  silver: '银色橄榄',
  gold: '金色灯台',
  sapphire: '蓝宝石圣所',
  emerald: '翡翠冠冕',
};

const ACH_ZH: Record<string, {title: string; desc: string}> = {
  ach_first_step: {title: '第一步', desc: '完成你的第一节经文课程'},
  ach_ten_lessons: {title: '勤勉门徒', desc: '完成 10 节课程'},
  ach_thirty_lessons: {title: '圣道行者', desc: '完成 30 节课程'},
  ach_perfect_lesson: {title: '完美无瑕', desc: '零失误完成 3 节课程'},
  ach_treasure_hunter: {title: '寻宝者', desc: '打开 5 个路径宝箱'},
  ach_xp_500: {title: '初露锋芒', desc: '累计获得 500 XP'},
  ach_xp_2500: {title: '智慧行者', desc: '累计获得 2,500 XP'},
  ach_xp_10000: {title: '圣言明灯', desc: '累计获得 10,000 XP'},
  ach_voice_10: {title: '聆听圣言', desc: '收听 10 次俄语经文朗读'},
  ach_voice_50: {title: '敏锐之耳', desc: '收听 50 次经文或单词朗读'},
  ach_voice_200: {title: '会众诵读者', desc: '收听 200 次朗读'},
  ach_game_first: {title: '脑力热身', desc: '完成 3 局经文小游戏'},
  ach_game_variety: {title: '全能学者', desc: '体验 5 种不同的小游戏'},
  ach_game_master: {title: '竞技大师', desc: '累计游玩 25 局小游戏'},
  ach_combo_8: {title: '连击不息', desc: '连续答对 8 题'},
  ach_srs_15: {title: '词汇宝库', desc: '收集 15 张 SRS 记忆卡'},
  ach_srs_60: {title: '活水词库', desc: '收集 60 张 SRS 记忆卡'},
  ach_notes_5: {title: '书页批注', desc: '高亮或批注 5 节经文'},
  ach_avatar_collector: {title: '行者衣橱', desc: '解锁 35 件角色装扮'},
  ach_streak_3: {title: '三日火花', desc: '连续学习 3 天'},
  ach_streak_7: {title: '七日之约', desc: '连续学习 7 天'},
  ach_streak_30: {title: '恩典之月', desc: '连续学习 30 天'},
  ach_fellowship: {title: '弟兄同心', desc: '拥有至少 2 位学习好友'},
  ach_manna_daily: {title: '清晨吗哪', desc: '完成每日吗哪阅读'},
};

const ACH_EN_DESC: Record<string, string> = {
  ach_first_step: 'Complete your first course lesson',
  ach_ten_lessons: 'Complete 10 course lessons',
  ach_thirty_lessons: 'Complete 30 course lessons',
  ach_perfect_lesson: 'Complete 3 lessons with zero mistakes',
  ach_treasure_hunter: 'Open 5 Blessing Chests on the path',
  ach_xp_500: 'Reach 500 total XP',
  ach_xp_2500: 'Reach 2,500 total XP',
  ach_xp_10000: 'Reach 10,000 total XP',
  ach_voice_10: 'Listen to 10 Russian verses or words',
  ach_voice_50: 'Listen to 50 spoken verses or phrases',
  ach_voice_200: 'Listen to 200 spoken verses or words',
  ach_game_first: 'Play 3 mini-game rounds',
  ach_game_variety: 'Try 5 different mini-games',
  ach_game_master: 'Play 25 mini-games',
  ach_combo_8: 'Reach an 8-answer combo streak',
  ach_srs_15: 'Collect 15 cards in your SRS deck',
  ach_srs_60: 'Collect 60 cards in your SRS deck',
  ach_notes_5: 'Highlight or annotate 5 Bible verses',
  ach_avatar_collector: 'Unlock 35 Hero Studio items',
  ach_streak_3: 'Maintain a 3-day study streak',
  ach_streak_7: 'Maintain a 7-day study streak',
  ach_streak_30: 'Reach a 30-day study streak',
  ach_fellowship: 'Have 2 or more friends in Fellowship',
  ach_manna_daily: 'Complete a Daily Manna card',
};

const QUEST_ZH: Record<string, {title: string; desc: string}> = {
  q_daily_xp_30: {title: '每日火花', desc: '今日获得 30 XP'},
  q_daily_xp_80: {title: '深度研读', desc: '今日获得 80 XP'},
  q_daily_manna: {title: '清晨经文', desc: '完成今日吗哪灵修'},
  q_daily_audio: {title: '聆听发音', desc: '收听 3 次经文朗读'},
  q_daily_mix: {title: '脑力训练', desc: '完成至少 1 局小游戏或每日挑战'},
};

const QUEST_EN_DESC: Record<string, string> = {
  q_daily_xp_30: 'Earn 30 XP today',
  q_daily_xp_80: 'Earn 80 XP today',
  q_daily_manna: 'Open and complete Daily Manna',
  q_daily_audio: 'Listen to verse audio 3 times',
  q_daily_mix: 'Play at least 1 mini-game or Daily Mix',
};

export function getRankTitle(r: RankDef, lang: 'en' | 'ru' | 'zh'): string {
  if (lang === 'ru') return r.titleRu;
  if (lang === 'zh') return RANK_ZH[r.index] ?? r.titleEn;
  return r.titleEn;
}

export function getLeagueName(tier: LeagueTierDef, lang: 'en' | 'ru' | 'zh'): string {
  if (lang === 'ru') return tier.nameRu;
  if (lang === 'zh') return LEAGUE_ZH[tier.id] ?? tier.nameEn;
  return tier.nameEn;
}

const AVATAR_STYLE_ZH: Record<AvatarStyleId, string> = {
  classic: '圣经手绘风',
  adventurer: 'RPG 探险者',
  lorelei: '艺术肖像',
  avataaars: '专业头像',
  personas: '现代极简',
  toonHead: '卡通英雄',
  pixelArt: '16位像素风',
};

const HERO_TITLE_ZH: Record<string, string> = {
  title_wayfarer: '圣言行者',
  title_dawn: '晨光寻道者',
  title_psalm: '诗篇歌者',
  title_scribe: '经卷守护人',
  title_olive: '使人和睦者',
  title_echo: '敏锐听道者',
  title_gold: '金口圣言师',
  title_star: '引路晨星',
  title_sage: '圣经贤者',
  title_crown: '智慧冠冕',
};

const AVATAR_ITEM_ZH: Record<string, string> = {
  char_shepherd: '牧羊人',
  char_pilgrim: '女朝圣者',
  char_scribe: '经卷文士',
  char_fisherman: '渔夫',
  char_prophetess: '女先知',
  char_david: '诗人王大卫',
  char_esther: '以斯帖王后',
  char_lydia: '吕底亚',
  char_illuminator: '抄经师',
  char_paul: '使徒旅者',
  char_watchman: '守望者',
  char_seraph: '光明使者',
  robe_sand: '沙色长袍',
  robe_linen: '细麻短袍',
  robe_shepherd: '牧人斗篷',
  robe_crimson: '朱红礼袍',
  robe_sapphire: '蓝宝石披风',
  robe_emerald: '翠绿长衫',
  robe_ivory: '节庆白麻衫',
  robe_sage: '智者深袍',
  robe_royal: '王室紫袍',
  robe_starlight: '星辉圣袍',
  frame_parchment: '羊皮纸边框',
  frame_olive: '橄榄枝花环',
  frame_scroll: '古卷边框',
  frame_emerald: '翡翠盾纹',
  frame_sapphire: '天蓝印记',
  frame_gold: '金丝镶边',
  frame_stained_glass: '圣堂彩窗',
  frame_laurel: '凯旋桂冠',
  frame_phoenix: '火焰光环',
  frame_celestial: '天国荣光框',
  acc_none: '无圣物',
  acc_lamp: '铜油灯',
  acc_staff: '牧羊杖',
  acc_scroll: '圣言古卷',
  acc_lyre: '大卫竖琴',
  acc_quill: '文士鹅毛笔',
  acc_anchor: '盼望之锚',
  acc_crown: '金冠冕',
  acc_menorah: '七枝金灯台',
  acc_dove: '和平之鸽',
  aura_none: '宁静背景',
  aura_sunlight: '晨曦光环',
  aura_emerald: '翡翠花园',
  aura_starlight: '伯利恒星光',
  aura_embers: '温暖星火',
  aura_prism: '圣约彩虹',
  aura_seraphic: '天上荣光',
  pet_none: '无伙伴',
  pet_lamb: '小羊羔',
  pet_dove: '白鸽',
  pet_butterfly: '金蝶',
  pet_owl: '智慧猫头鹰',
  pet_fox: '旷野小狐狸',
  pet_lion: '小狮子',
};

export function getAvatarStyleName(st: AvatarStyleMeta, lang: 'en' | 'ru' | 'zh'): string {
  if (lang === 'ru') return st.nameRu;
  if (lang === 'zh') return AVATAR_STYLE_ZH[st.id] ?? st.nameEn;
  return st.nameEn;
}

export function getHeroTitleName(title: HeroTitleDef, lang: 'en' | 'ru' | 'zh'): string {
  if (lang === 'ru') return title.titleRu;
  if (lang === 'zh') return HERO_TITLE_ZH[title.id] ?? title.titleEn;
  return title.titleEn;
}

export function getAvatarItemName(item: AvatarItem, lang: 'en' | 'ru' | 'zh'): string {
  if (lang === 'ru') return item.nameRu;
  if (lang === 'zh') return AVATAR_ITEM_ZH[item.id] ?? item.nameEn;
  return item.nameEn;
}

export function getAchievementCopy(ach: AchievementDef, lang: 'en' | 'ru' | 'zh'): {title: string; desc: string} {
  if (lang === 'ru') return {title: ach.titleRu, desc: ach.descRu};
  if (lang === 'zh') return ACH_ZH[ach.id] ?? {title: ach.titleEn, desc: ACH_EN_DESC[ach.id] ?? ach.descRu};
  return {title: ach.titleEn, desc: ACH_EN_DESC[ach.id] ?? ach.descRu};
}

export function getQuestCopy(q: DailyQuestDef, lang: 'en' | 'ru' | 'zh'): {title: string; desc: string} {
  if (lang === 'ru') return {title: q.titleRu, desc: q.descRu};
  if (lang === 'zh') return QUEST_ZH[q.id] ?? {title: q.titleEn, desc: QUEST_EN_DESC[q.id] ?? q.descRu};
  return {title: q.titleEn, desc: QUEST_EN_DESC[q.id] ?? q.descRu};
}
