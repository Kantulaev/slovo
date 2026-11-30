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
export const CORE_WORD_PAIRS: Array<{ru: string; en: string; level: 'A0' | 'A1' | 'A2' | 'B1'}> = [
  {ru: 'свет', en: 'light', level: 'A0'},
  {ru: 'мир', en: 'peace / world', level: 'A0'},
  {ru: 'слово', en: 'word', level: 'A0'},
  {ru: 'жизнь', en: 'life', level: 'A0'},
  {ru: 'любовь', en: 'love', level: 'A0'},
  {ru: 'небо', en: 'heaven / sky', level: 'A0'},
  {ru: 'земля', en: 'earth', level: 'A0'},
  {ru: 'путь', en: 'way / path', level: 'A0'},
  {ru: 'вода', en: 'water', level: 'A0'},
  {ru: 'хлеб', en: 'bread', level: 'A0'},
  {ru: 'дом', en: 'house / home', level: 'A0'},
  {ru: 'день', en: 'day', level: 'A0'},
  {ru: 'истина', en: 'truth', level: 'A1'},
  {ru: 'сердце', en: 'heart', level: 'A1'},
  {ru: 'вера', en: 'faith', level: 'A1'},
  {ru: 'надежда', en: 'hope', level: 'A1'},
  {ru: 'радость', en: 'joy', level: 'A1'},
  {ru: 'благодать', en: 'grace', level: 'A1'},
  {ru: 'молитва', en: 'prayer', level: 'A1'},
  {ru: 'слава', en: 'glory', level: 'A1'},
  {ru: 'мудрость', en: 'wisdom', level: 'A2'},
  {ru: 'пастырь', en: 'shepherd', level: 'A2'},
  {ru: 'прощение', en: 'forgiveness', level: 'A2'},
  {ru: 'милость', en: 'mercy', level: 'A2'},
  {ru: 'спасение', en: 'salvation', level: 'A2'},
  {ru: 'царство', en: 'kingdom', level: 'A2'},
  {ru: 'творение', en: 'creation', level: 'B1'},
  {ru: 'завет', en: 'covenant', level: 'B1'},
  {ru: 'праведность', en: 'righteousness', level: 'B1'},
  {ru: 'смирение', en: 'humility', level: 'B1'},
  {ru: 'терпение', en: 'patience / endurance', level: 'B1'},
  {ru: 'источник', en: 'spring / fountain', level: 'B1'},
];
