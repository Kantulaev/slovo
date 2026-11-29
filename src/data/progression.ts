import {AvatarConfig, AvatarItem} from '../types';

export interface RankDef {
  index: number;
  titleRu: string;
  titleEn: string;
  badgeColor: string;
  minLevel: number;
}

export const RANKS: RankDef[] = [
  {index: 0, titleRu: 'Странник', titleEn: 'Wayfarer', badgeColor: '#6C7D77', minLevel: 1},
  {index: 1, titleRu: 'Искатель', titleEn: 'Seeker', badgeColor: '#3C7C6E', minLevel: 3},
  {index: 2, titleRu: 'Чтец', titleEn: 'Reader', badgeColor: '#1E7469', minLevel: 5},
  {index: 3, titleRu: 'Ученик', titleEn: 'Disciple', badgeColor: '#256787', minLevel: 7},
  {index: 4, titleRu: 'Книжник', titleEn: 'Scribe', badgeColor: '#525A96', minLevel: 9},
  {index: 5, titleRu: 'Переводчик', titleEn: 'Translator', badgeColor: '#81527A', minLevel: 11},
  {index: 6, titleRu: 'Хранитель Слова', titleEn: 'Keeper of the Word', badgeColor: '#A65F43', minLevel: 13},
  {index: 7, titleRu: 'Наставник', titleEn: 'Mentor', badgeColor: '#B87A24', minLevel: 15},
  {index: 8, titleRu: 'Мудрец', titleEn: 'Sage', badgeColor: '#9F6E17', minLevel: 17},
  {index: 9, titleRu: 'Просветитель', titleEn: 'Illuminator', badgeColor: '#C88D22', minLevel: 19},
];

export const LEVEL_THRESHOLDS: number[] = Array.from({length: 20}, (_, idx) => {
  const lvl = idx + 1;
  return lvl === 1 ? 0 : Math.round((60 * Math.pow(lvl - 1, 1.65)) / 10) * 10;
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
  const nextThreshold = level < 20 ? LEVEL_THRESHOLDS[level] : LEVEL_THRESHOLDS[19];
  const progressPct =
    level >= 20
      ? 100
      : Math.min(100, Math.round(((xp - currentThreshold) / Math.max(1, nextThreshold - currentThreshold)) * 100));
  const rank = RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 2))];
  return {level, rank, currentThreshold, nextThreshold, progressPct};
}

export const DEFAULT_AVATAR: AvatarConfig = {
  character: 'char_shepherd',
  robe: 'robe_sand',
  frame: 'frame_parchment',
  accessory: 'acc_none',
};

export const AVATAR_CATALOG: AvatarItem[] = [
  {id: 'char_shepherd', category: 'character', nameRu: 'Пастух', nameEn: 'Shepherd', unlockHintRu: 'Открыт с начала', unlockLevel: 1, colorPrimary: '#E4B894', colorSecondary: '#4A3426'},
  {id: 'char_pilgrim', category: 'character', nameRu: 'Странница', nameEn: 'Pilgrim', unlockHintRu: 'Уровень 2', unlockLevel: 2, colorPrimary: '#EBC6A6', colorSecondary: '#5D3A29'},
  {id: 'char_scribe', category: 'character', nameRu: 'Книжник', nameEn: 'Scribe', unlockHintRu: 'Сундук A1-4 или Ур. 5', unlockLevel: 5, colorPrimary: '#D8A47F', colorSecondary: '#312A27'},
  {id: 'char_fisherman', category: 'character', nameRu: 'Рыбак', nameEn: 'Fisherman', unlockHintRu: 'Сундук B1-1 или Ур. 8', unlockLevel: 8, colorPrimary: '#C68E68', colorSecondary: '#2C2523'},
  {id: 'char_prophetess', category: 'character', nameRu: 'Пророчица', nameEn: 'Prophetess', unlockHintRu: 'Сундук B2-1 или Ур. 12', unlockLevel: 12, colorPrimary: '#DFB08C', colorSecondary: '#1E1B1A'},
  {id: 'char_illuminator', category: 'character', nameRu: 'Переписчик', nameEn: 'Illuminator', unlockHintRu: 'Сундук C1-1 или Ур. 16', unlockLevel: 16, colorPrimary: '#F0CFAF', colorSecondary: '#6F5849'},

  {id: 'robe_sand', category: 'robe', nameRu: 'Песчаный хитон', nameEn: 'Sand Tunic', unlockHintRu: 'Открыт с начала', unlockLevel: 1, colorPrimary: '#B89B72', colorSecondary: '#8A6F4D'},
  {id: 'robe_linen', category: 'robe', nameRu: 'Льняная туника', nameEn: 'Linen Tunic', unlockHintRu: 'Сундук A1-1 или Ур. 3', unlockLevel: 3, colorPrimary: '#145F57', colorSecondary: '#0E453F'},
  {id: 'robe_shepherd', category: 'robe', nameRu: 'Плащ пастуха', nameEn: 'Shepherd Cloak', unlockHintRu: 'Сундук A2-1 или Ур. 6', unlockLevel: 6, colorPrimary: '#5D6E52', colorSecondary: '#3E4B36'},
  {id: 'robe_crimson', category: 'robe', nameRu: 'Багряная мантия', nameEn: 'Crimson Mantle', unlockHintRu: 'Сундук B1-4 или Ур. 10', unlockLevel: 10, colorPrimary: '#8E353A', colorSecondary: '#632226'},
  {id: 'robe_sage', category: 'robe', nameRu: 'Одеяние мудреца', nameEn: 'Sage Robe', unlockHintRu: 'Сундук B2-4 или Ур. 14', unlockLevel: 14, colorPrimary: '#364A72', colorSecondary: '#B87A24'},
  {id: 'robe_starlight', category: 'robe', nameRu: 'Звёздная риза', nameEn: 'Starlight Vestment', unlockHintRu: 'Сундук C1-3 или Ур. 18', unlockLevel: 18, colorPrimary: '#242A48', colorSecondary: '#E3AD54'},

  {id: 'frame_parchment', category: 'frame', nameRu: 'Пергамент', nameEn: 'Parchment', unlockHintRu: 'Открыта с начала', unlockLevel: 1, colorPrimary: '#D8C7A6', colorSecondary: '#A8936D'},
  {id: 'frame_olive', category: 'frame', nameRu: 'Оливковый венок', nameEn: 'Olive Wreath', unlockHintRu: 'Сундук A0-3 или Ур. 4', unlockLevel: 4, colorPrimary: '#5E8C61', colorSecondary: '#3F6342'},
  {id: 'frame_scroll', category: 'frame', nameRu: 'Древний свиток', nameEn: 'Ancient Scroll', unlockHintRu: 'Сундук A2-3 или Ур. 7', unlockLevel: 7, colorPrimary: '#C59A5B', colorSecondary: '#8A6432'},
  {id: 'frame_gold', category: 'frame', nameRu: 'Золотой орнамент', nameEn: 'Gold Filigree', unlockHintRu: 'Сундук B1-5 или Ур. 11', unlockLevel: 11, colorPrimary: '#E3AD54', colorSecondary: '#9B651A'},
  {id: 'frame_stained_glass', category: 'frame', nameRu: 'Витраж', nameEn: 'Stained Glass', unlockHintRu: 'Сундук B2-5 или Ур. 15', unlockLevel: 15, colorPrimary: '#256787', colorSecondary: '#D49A2A'},
  {id: 'frame_celestial', category: 'frame', nameRu: 'Небесное сияние', nameEn: 'Celestial Halo', unlockHintRu: 'Сундук C1-5 или Ур. 19', unlockLevel: 19, colorPrimary: '#F3C86B', colorSecondary: '#238D7E'},

  {id: 'acc_none', category: 'accessory', nameRu: 'Без предмета', nameEn: 'None', unlockHintRu: 'Открыт с начала', unlockLevel: 1, colorPrimary: '#8E9794', colorSecondary: '#66706D'},
  {id: 'acc_lamp', category: 'accessory', nameRu: 'Светильник', nameEn: 'Oil Lamp', unlockHintRu: 'Сундук A0-1 или Ур. 2', unlockLevel: 2, colorPrimary: '#E3AD54', colorSecondary: '#FF8C42'},
  {id: 'acc_staff', category: 'accessory', nameRu: 'Посох', nameEn: 'Staff', unlockHintRu: 'Сундук A1-3 или Ур. 5', unlockLevel: 5, colorPrimary: '#7C5335', colorSecondary: '#54351F'},
  {id: 'acc_scroll', category: 'accessory', nameRu: 'Свиток Торы', nameEn: 'Scroll', unlockHintRu: 'Сундук A2-4 или Ур. 8', unlockLevel: 8, colorPrimary: '#F2E5C7', colorSecondary: '#9E743D'},
  {id: 'acc_lyre', category: 'accessory', nameRu: 'Лира Давида', nameEn: 'Lyre', unlockHintRu: 'Сундук B1-3 или Ур. 11', unlockLevel: 11, colorPrimary: '#D9A14A', colorSecondary: '#8B5D1C'},
  {id: 'acc_quill', category: 'accessory', nameRu: 'Перо книжника', nameEn: 'Scribe Quill', unlockHintRu: 'Сундук B2-2 или Ур. 14', unlockLevel: 14, colorPrimary: '#F8F7F4', colorSecondary: '#145F57'},
  {id: 'acc_dove', category: 'accessory', nameRu: 'Голубь мира', nameEn: 'Dove of Peace', unlockHintRu: 'Сундук C1-2 или Ур. 17', unlockLevel: 17, colorPrimary: '#FFFFFF', colorSecondary: '#5E8C61'},
];
