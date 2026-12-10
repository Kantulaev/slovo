import offlineVersesJson from './offlineVersesPack.json';

export interface SeedVerse {
  book: number;
  chapter: number;
  verse: number;
  ru: string; // BTI-style clear modern Russian
  en: string; // BSB-style clear English
}

export const SEED_VERSES: SeedVerse[] = offlineVersesJson as SeedVerse[];

export const SEED_MAP = new Map<string, SeedVerse>(
  SEED_VERSES.map((v) => [`${v.book}:${v.chapter}:${v.verse}`, v])
);

export interface RootFamily {
  root: string;
  meaningRu: string;
  meaningEn: string;
  related: string[];
  intruder: string;
  insightRu: string;
}

export const BIBLICAL_ROOT_FAMILIES: RootFamily[] = [
  {root: '-свет-', meaningRu: 'сияние, озарение', meaningEn: 'light, radiance', related: ['свет', 'светить', 'светильник', 'просветить'], intruder: 'совет', insightRu: '«Совет» восходит к корню -вет- (речь/завет), а не -свет-.'},
  {root: '-мир-', meaningRu: 'покой, согласие, вселенная', meaningEn: 'peace, world', related: ['мир', 'миротворец', 'смирение', 'примирить'], intruder: 'мера', insightRu: '«Смирение» и «миротворец» объединены корнем -мир-, а «мера» — от корня измерения.'},
  {root: '-люб-', meaningRu: 'любовь, милость', meaningEn: 'love, affection', related: ['любовь', 'любить', 'возлюбленный', 'миролюбивый'], intruder: 'любой', insightRu: 'Исторически «любой» разошёлся по значению, тогда как «возлюбленный» напрямую выражает любовь.'},
  {root: '-слов-', meaningRu: 'речь, Логос', meaningEn: 'word, Logos', related: ['слово', 'благословить', 'словесный', 'славословие'], intruder: 'слава', insightRu: '«Слава» (-слав-) и «слово» (-слов-) — разные корни в современном русском языке.'},
  {root: '-жив-/-жизн-', meaningRu: 'жизнь, бытие', meaningEn: 'life, living', related: ['жизнь', 'живой', 'оживить', 'жилище'], intruder: 'жатва', insightRu: '«Жатва» образована от глагола «жать» (собирать урожай).'},
  {root: '-правд-', meaningRu: 'истина, праведность', meaningEn: 'truth, righteousness', related: ['правда', 'праведник', 'оправдать', 'справедливость'], intruder: 'правило', insightRu: 'В библейском русском «правда» тесно связана с «праведностью» и «оправданием».'},
  {root: '-дар-', meaningRu: 'подарок, благодать', meaningEn: 'gift, grace', related: ['дар', 'дарить', 'благодарность', 'дарование'], intruder: 'дорога', insightRu: '«Благодарность» буквально означает «приносить благой дар».'},
  {root: '-вер-', meaningRu: 'доверие, верность', meaningEn: 'faith, faithfulness', related: ['вера', 'верный', 'доверять', 'уверовать'], intruder: 'вершина', insightRu: '«Вершина» восходит к слову «верх», а не к «вере».'},
  {root: '-благо-', meaningRu: 'добро, милость', meaningEn: 'good, blessing', related: ['благодать', 'благословить', 'благовестие', 'благой'], intruder: 'близкий', insightRu: 'Церковнославянский корень «благо-» соответствует русскому «добро-».'},
  {root: '-хран-', meaningRu: 'защита, сбережение', meaningEn: 'guard, keep', related: ['хранить', 'сохранить', 'хранитель', 'охрана'], intruder: 'хромой', insightRu: 'Корень -хран- означает бережно стеречь и защищать.'},
  {root: '-свят-', meaningRu: 'святость, посвящение', meaningEn: 'holy, consecrated', related: ['святой', 'святыня', 'освятить', 'священник'], intruder: 'свеча', insightRu: '«Свеча» восходит к корню -свет-, а «святой» — к особому корню святости -свят-.'},
  {root: '-рад-', meaningRu: 'радость, отрада', meaningEn: 'joy, gladness', related: ['радость', 'радоваться', 'отрада', 'обрадовать'], intruder: 'родной', insightRu: '«Родной» происходит от корня -род- (семья/рождение), а не -рад- (радость).'},
];

// Curated word glossary pairs for instant vocabulary mini-games (32 biblical terms for rich 8-10 round sessions)
export const CORE_WORD_PAIRS: Array<{ru: string; en: string; zh: string; level: 'A0' | 'A1' | 'A2' | 'B1'}> = [
  {ru: 'свет', en: 'light', zh: '光', level: 'A0'},
  {ru: 'мир', en: 'peace / world', zh: '平安 / 世界', level: 'A0'},
  {ru: 'слово', en: 'word', zh: '道 / 话语', level: 'A0'},
  {ru: 'жизнь', en: 'life', zh: '生命', level: 'A0'},
  {ru: 'любовь', en: 'love', zh: '爱', level: 'A0'},
  {ru: 'небо', en: 'heaven / sky', zh: '天 / 天空', level: 'A0'},
  {ru: 'земля', en: 'earth', zh: '大地', level: 'A0'},
  {ru: 'путь', en: 'way / path', zh: '道路', level: 'A0'},
  {ru: 'вода', en: 'water', zh: '水', level: 'A0'},
  {ru: 'хлеб', en: 'bread', zh: '饼 / 粮食', level: 'A0'},
  {ru: 'дом', en: 'house / home', zh: '家 / 殿', level: 'A0'},
  {ru: 'день', en: 'day', zh: '白昼 / 日', level: 'A0'},
  {ru: 'истина', en: 'truth', zh: '真理', level: 'A1'},
  {ru: 'сердце', en: 'heart', zh: '心', level: 'A1'},
  {ru: 'вера', en: 'faith', zh: '信心', level: 'A1'},
  {ru: 'надежда', en: 'hope', zh: '盼望', level: 'A1'},
  {ru: 'радость', en: 'joy', zh: '喜乐', level: 'A1'},
  {ru: 'благодать', en: 'grace', zh: '恩典', level: 'A1'},
  {ru: 'молитва', en: 'prayer', zh: '祷告', level: 'A1'},
  {ru: 'слава', en: 'glory', zh: '荣耀', level: 'A1'},
  {ru: 'мудрость', en: 'wisdom', zh: '智慧', level: 'A2'},
  {ru: 'пастырь', en: 'shepherd', zh: '牧人', level: 'A2'},
  {ru: 'прощение', en: 'forgiveness', zh: '饶恕', level: 'A2'},
  {ru: 'милость', en: 'mercy', zh: '怜悯', level: 'A2'},
  {ru: 'спасение', en: 'salvation', zh: '救恩', level: 'A2'},
  {ru: 'царство', en: 'kingdom', zh: '国度', level: 'A2'},
  {ru: 'творение', en: 'creation', zh: '创造', level: 'B1'},
  {ru: 'завет', en: 'covenant', zh: '圣约', level: 'B1'},
  {ru: 'праведность', en: 'righteousness', zh: '公义', level: 'B1'},
  {ru: 'смирение', en: 'humility', zh: '谦卑', level: 'B1'},
  {ru: 'терпение', en: 'patience / endurance', zh: '忍耐', level: 'B1'},
  {ru: 'источник', en: 'spring / fountain', zh: '泉源', level: 'B1'},
];
