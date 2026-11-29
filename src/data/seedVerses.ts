export interface SeedVerse {
  book: number;
  chapter: number;
  verse: number;
  ru: string; // BTI-style clear modern Russian fallback
  en: string; // BSB-style clear English fallback
}

export const SEED_VERSES: SeedVerse[] = [
  {book: 43, chapter: 11, verse: 35, ru: 'Иисус заплакал.', en: 'Jesus wept.'},
  {book: 52, chapter: 5, verse: 16, ru: 'Всегда радуйтесь.', en: 'Rejoice at all times.'},
  {book: 52, chapter: 5, verse: 17, ru: 'Непрестанно молитесь.', en: 'Pray without ceasing.'},
  {book: 52, chapter: 5, verse: 19, ru: 'Не угашайте Духа.', en: 'Do not extinguish the Spirit.'},
  {book: 52, chapter: 5, verse: 20, ru: 'Не пренебрегайте пророчествами.', en: 'Do not treat prophecies with contempt.'},
  {book: 1, chapter: 1, verse: 1, ru: 'В начале сотворил Бог небо и землю.', en: 'In the beginning God created the heavens and the earth.'},
  {book: 1, chapter: 1, verse: 3, ru: 'И сказал Бог: «Да будет свет!» И появился свет.', en: 'And God said, "Let there be light," and there was light.'},
  {book: 43, chapter: 1, verse: 1, ru: 'В начале было Слово, и Слово было с Богом, и Слово было Бог.', en: 'In the beginning was the Word, and the Word was with God, and the Word was God.'},
  {book: 43, chapter: 1, verse: 4, ru: 'В Нём была жизнь, и эта жизнь была светом для людей.', en: 'In Him was life, and that life was the light of men.'},
  {book: 43, chapter: 1, verse: 5, ru: 'Свет сияет во тьме, и тьма не поглотила его.', en: 'The Light shines in the darkness, and the darkness has not overcome it.'},
  {book: 62, chapter: 4, verse: 8, ru: 'Кто не любит, тот не познал Бога, потому что Бог есть любовь.', en: 'Whoever does not love does not know God, because God is love.'},
  {book: 62, chapter: 1, verse: 5, ru: 'Бог есть свет, и нет в Нём никакой тьмы.', en: 'God is light, and in Him there is no darkness at all.'},
  {book: 2, chapter: 20, verse: 13, ru: 'Не убивай.', en: 'You shall not murder.'},
  {book: 2, chapter: 20, verse: 14, ru: 'Не прелюбодействуй.', en: 'You shall not commit adultery.'},
  {book: 2, chapter: 20, verse: 15, ru: 'Не кради.', en: 'You shall not steal.'},
  {book: 43, chapter: 14, verse: 6, ru: 'Я есмь путь, истина и жизнь.', en: 'I am the way and the truth and the life.'},
  {book: 40, chapter: 5, verse: 14, ru: 'Вы — свет мира.', en: 'You are the light of the world.'},
  {book: 40, chapter: 5, verse: 13, ru: 'Вы — соль земли.', en: 'You are the salt of the earth.'},
  {book: 46, chapter: 16, verse: 14, ru: 'Всё, что вы делаете, делайте с любовью.', en: 'Do everything in love.'},
  {book: 4, chapter: 6, verse: 24, ru: 'Да благословит тебя Господь и сохранит тебя!', en: 'May the LORD bless you and keep you!'},
  {book: 4, chapter: 6, verse: 25, ru: 'Да озарит тебя Господь лицом Своим и будет милостив к тебе!', en: 'May the LORD cause His face to shine upon you and be gracious to you!'},
  {book: 4, chapter: 6, verse: 26, ru: 'Да обратит Господь лицо Своё к тебе и дарует тебе мир!', en: 'May the LORD lift up His countenance toward you and give you peace!'},
];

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
];

// Curated word glossary pairs for instant vocabulary mini-games (Meaning Flash, Memory Pairs, Scribe Spelling)
export const CORE_WORD_PAIRS: Array<{ru: string; en: string; level: 'A0' | 'A1' | 'A2' | 'B1'}> = [
  {ru: 'свет', en: 'light', level: 'A0'},
  {ru: 'мир', en: 'peace / world', level: 'A0'},
  {ru: 'слово', en: 'word', level: 'A0'},
  {ru: 'жизнь', en: 'life', level: 'A0'},
  {ru: 'любовь', en: 'love', level: 'A0'},
  {ru: 'небо', en: 'heaven / sky', level: 'A0'},
  {ru: 'земля', en: 'earth', level: 'A0'},
  {ru: 'путь', en: 'way / path', level: 'A0'},
  {ru: 'истина', en: 'truth', level: 'A1'},
  {ru: 'сердце', en: 'heart', level: 'A1'},
  {ru: 'вера', en: 'faith', level: 'A1'},
  {ru: 'надежда', en: 'hope', level: 'A1'},
  {ru: 'радость', en: 'joy', level: 'A1'},
  {ru: 'благодать', en: 'grace', level: 'A1'},
  {ru: 'мудрость', en: 'wisdom', level: 'A2'},
  {ru: 'пастырь', en: 'shepherd', level: 'A2'},
  {ru: 'прощение', en: 'forgiveness', level: 'A2'},
  {ru: 'милость', en: 'mercy', level: 'A2'},
  {ru: 'творение', en: 'creation', level: 'B1'},
  {ru: 'спасение', en: 'salvation', level: 'B1'},
];
