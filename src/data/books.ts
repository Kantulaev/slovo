export interface BibleBookMeta {
  id: number;
  nameRu: string;
  shortRu: string;
  nameEn: string;
  nameZh: string;
  chapters: number;
  testament: 'OT' | 'NT';
}

type BookTuple = [number, string, string, string, string, number, 'OT' | 'NT'];

const RAW_BOOKS: BookTuple[] = [
  [1,'Бытие','Быт','Genesis','创世记',50,'OT'],
  [2,'Исход','Исх','Exodus','出埃及记',40,'OT'],
  [3,'Левит','Лев','Leviticus','利未记',27,'OT'],
  [4,'Числа','Чис','Numbers','民数记',36,'OT'],
  [5,'Второзаконие','Втор','Deuteronomy','申命记',34,'OT'],
  [6,'Иисус Навин','Нав','Joshua','约书亚记',24,'OT'],
  [7,'Судьи','Суд','Judges','士师记',21,'OT'],
  [8,'Руфь','Руф','Ruth','路得记',4,'OT'],
  [9,'1 Царств','1Цар','1 Samuel','撒母耳记上',31,'OT'],
  [10,'2 Царств','2Цар','2 Samuel','撒母耳记下',24,'OT'],
  [11,'3 Царств','3Цар','1 Kings','列王纪上',22,'OT'],
  [12,'4 Царств','4Цар','2 Kings','列王纪下',25,'OT'],
  [13,'1 Паралипоменон','1Пар','1 Chronicles','历代志上',29,'OT'],
  [14,'2 Паралипоменон','2Пар','2 Chronicles','历代志下',36,'OT'],
  [15,'Ездра','Езд','Ezra','以斯拉记',10,'OT'],
  [16,'Неемия','Неем','Nehemiah','尼希米记',13,'OT'],
  [17,'Есфирь','Есф','Esther','以斯帖记',10,'OT'],
  [18,'Иов','Иов','Job','约伯记',42,'OT'],
  [19,'Псалтирь','Пс','Psalms','诗篇',150,'OT'],
  [20,'Притчи','Прит','Proverbs','箴言',31,'OT'],
  [21,'Екклесиаст','Еккл','Ecclesiastes','传道书',12,'OT'],
  [22,'Песнь Песней','Песн','Song of Solomon','雅歌',8,'OT'],
  [23,'Исаия','Ис','Isaiah','以赛亚书',66,'OT'],
  [24,'Иеремия','Иер','Jeremiah','耶利米书',52,'OT'],
  [25,'Плач Иеремии','Плач','Lamentations','耶利米哀歌',5,'OT'],
  [26,'Иезекииль','Иез','Ezekiel','以西结书',48,'OT'],
  [27,'Даниил','Дан','Daniel','但以理书',12,'OT'],
  [28,'Осия','Ос','Hosea','何西阿书',14,'OT'],
  [29,'Иоиль','Иоил','Joel','约珥书',3,'OT'],
  [30,'Амос','Ам','Amos','阿摩司书',9,'OT'],
  [31,'Авдий','Авд','Obadiah','俄巴底亚书',1,'OT'],
  [32,'Иона','Ион','Jonah','约拿书',4,'OT'],
  [33,'Михей','Мих','Micah','弥迦书',7,'OT'],
  [34,'Наум','Наум','Nahum','那鸿书',3,'OT'],
  [35,'Аввакум','Авв','Habakkuk','哈巴谷书',3,'OT'],
  [36,'Софония','Соф','Zephaniah','西番雅书',3,'OT'],
  [37,'Аггей','Агг','Haggai','哈该书',2,'OT'],
  [38,'Захария','Зах','Zechariah','撒迦利亚书',14,'OT'],
  [39,'Малахия','Мал','Malachi','玛拉基书',4,'OT'],
  [40,'От Матфея','Мф','Matthew','马太福音',28,'NT'],
  [41,'От Марка','Мк','Mark','马可福音',16,'NT'],
  [42,'От Луки','Лк','Luke','路加福音',24,'NT'],
  [43,'От Иоанна','Ин','John','约翰福音',21,'NT'],
  [44,'Деяния','Деян','Acts','使徒行传',28,'NT'],
  [45,'К Римлянам','Рим','Romans','罗马书',16,'NT'],
  [46,'1 Коринфянам','1Кор','1 Corinthians','哥林多前书',16,'NT'],
  [47,'2 Коринфянам','2Кор','2 Corinthians','哥林多后书',13,'NT'],
  [48,'К Галатам','Гал','Galatians','加拉太书',6,'NT'],
  [49,'К Ефесянам','Еф','Ephesians','以弗所书',6,'NT'],
  [50,'К Филиппийцам','Флп','Philippians','腓立比书',4,'NT'],
  [51,'К Колоссянам','Кол','Colossians','歌罗西书',4,'NT'],
  [52,'1 Фессалоникийцам','1Фес','1 Thessalonians','帖撒罗尼迦前书',5,'NT'],
  [53,'2 Фессалоникийцам','2Фес','2 Thessalonians','帖撒罗尼迦后书',3,'NT'],
  [54,'1 Тимофею','1Тим','1 Timothy','提摩太前书',6,'NT'],
  [55,'2 Тимофею','2Тим','2 Timothy','提摩太后书',4,'NT'],
  [56,'К Титу','Тит','Titus','提多书',3,'NT'],
  [57,'К Филимону','Флм','Philemon','腓利门书',1,'NT'],
  [58,'К Евреям','Евр','Hebrews','希伯来书',13,'NT'],
  [59,'Иакова','Иак','James','雅各书',5,'NT'],
  [60,'1 Петра','1Пет','1 Peter','彼得前书',5,'NT'],
  [61,'2 Петра','2Пет','2 Peter','彼得后书',3,'NT'],
  [62,'1 Иоанна','1Ин','1 John','约翰一书',5,'NT'],
  [63,'2 Иоанна','2Ин','2 John','约翰二书',1,'NT'],
  [64,'3 Иоанна','3Ин','3 John','约翰三书',1,'NT'],
  [65,'Иуды','Иуд','Jude','犹大书',1,'NT'],
  [66,'Откровение','Откр','Revelation','启示录',22,'NT'],
];

export const BIBLE_BOOKS: BibleBookMeta[] = RAW_BOOKS.map(
  ([id, nameRu, shortRu, nameEn, nameZh, chapters, testament]) => ({
    id,
    nameRu,
    shortRu,
    nameEn,
    nameZh,
    chapters,
    testament,
  })
);

export const BOOK_MAP = new Map<number, BibleBookMeta>(BIBLE_BOOKS.map((b) => [b.id, b]));

export function formatVerseRef(book: number, chapter: number, verse: number, lang: string = 'en'): string {
  const b = BOOK_MAP.get(book);
  if (lang === 'zh') {
    return `${b?.nameZh ?? `第${book}卷`} ${chapter}:${verse}`;
  }
  if (lang === 'ruFull') {
    return `${b?.nameRu ?? `Книга ${book}`} ${chapter}:${verse}`;
  }
  const name = lang === 'ru' ? (b?.shortRu ?? `Кн.${book}`) : (b?.nameEn ?? `Book ${book}`);
  return `${name} ${chapter}:${verse}`;
}

export function getBookLangForTranslation(translationCode: string): 'ruFull' | 'zh' | 'en' {
  const upper = translationCode.toUpperCase();
  if (upper === 'BTI' || upper === 'SYNOD' || upper === 'NRT') return 'ruFull';
  if (upper === 'CUV' || upper === 'CNV') return 'zh';
  return 'en';
}

export function buildVerseDeepLink(
  book: number,
  chapter: number,
  verse: number,
  origin?: string
): string {
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'https://thewordslovo.web.app');
  return `${base.replace(/\/+$/, '')}/?tab=reader&book=${book}&chapter=${chapter}&verse=${verse}`;
}

const BOOK_ALIASES: Record<string, number> = {
  gen: 1, genesis: 1, быт: 1, бытие: 1,
  ex: 2, exod: 2, exodus: 2, исх: 2, исход: 2,
  lev: 3, leviticus: 3, лев: 3, левит: 3,
  num: 4, numbers: 4, чис: 4, числа: 4,
  deut: 5, deuteronomy: 5, втор: 5, второзаконие: 5,
  josh: 6, joshua: 6, нав: 6,
  judg: 7, judges: 7, суд: 7, судьи: 7,
  ruth: 8, руф: 8, руфь: 8,
  '1 sam': 9, '1sam': 9, '1 цар': 9, '1цар': 9,
  '2 sam': 10, '2sam': 10, '2 цар': 10, '2цар': 10,
  '1 kgs': 11, '1kgs': 11, '1 kings': 11, '3 цар': 11, '3цар': 11,
  '2 kgs': 12, '2kgs': 12, '2 kings': 12, '4 цар': 12, '4цар': 12,
  '1 chr': 13, '1chr': 13, '1 пар': 13, '1пар': 13,
  '2 chr': 14, '2chr': 14, '2 пар': 14, '2пар': 14,
  ezra: 15, езд: 15, ездра: 15,
  neh: 16, nehemiah: 16, неем: 16, неемия: 16,
  esth: 17, esther: 17, есф: 17, есфирь: 17,
  job: 18, иов: 18, иова: 18,
  ps: 19, psa: 19, psalm: 19, psalms: 19, пс: 19, псалом: 19, псалтирь: 19,
  prov: 20, proverbs: 20, прит: 20, притчи: 20,
  eccl: 21, ecclesiastes: 21, еккл: 21, екклесиаст: 21,
  song: 22, sos: 22, песн: 22, 'песнь песней': 22,
  isa: 23, isaiah: 23, ис: 23, исаия: 23, исаии: 23,
  jer: 24, jeremiah: 24, иер: 24, иеремия: 24, иеремии: 24,
  lam: 25, lamentations: 25, плач: 25,
  ezek: 26, ezekiel: 26, иез: 26, иезекииль: 26,
  dan: 27, daniel: 27, дан: 27, даниил: 27, даниила: 27,
  hos: 28, hosea: 28, ос: 28, осия: 28, осии: 28,
  joel: 29, иоил: 29, иоиль: 29,
  amos: 30, ам: 30, амос: 30,
  obad: 31, авд: 31, авдий: 31,
  jonah: 32, ион: 32, иона: 32,
  mic: 33, micah: 33, мих: 33, михей: 33,
  nah: 34, наум: 34,
  hab: 35, habakkuk: 35, авв: 35, аввакум: 35,
  zeph: 36, соф: 36, софония: 36,
  hag: 37, агг: 37, аггей: 37,
  zech: 38, zechariah: 38, зах: 38, захария: 38,
  mal: 39, malachi: 39, мал: 39, малахия: 39,
  mt: 40, matt: 40, matthew: 40, мф: 40, матф: 40, матфея: 40, 'от матфея': 40,
  mk: 41, mark: 41, мк: 41, марка: 41, 'от марка': 41,
  lk: 42, luke: 42, лк: 42, луки: 42, 'от луки': 42,
  jn: 43, john: 43, ин: 43, иоанна: 43, 'от иоанна': 43,
  acts: 44, деян: 44, деяния: 44,
  rom: 45, romans: 45, рим: 45, римлянам: 45, 'к римлянам': 45,
  '1 cor': 46, '1cor': 46, '1 corinthians': 46, '1 кор': 46, '1кор': 46, '1 коринфянам': 46,
  '2 cor': 47, '2cor': 47, '2 corinthians': 47, '2 кор': 47, '2кор': 47, '2 коринфянам': 47,
  gal: 48, galatians: 48, гал: 48, галатам: 48, 'к галатам': 48,
  eph: 49, ephesians: 49, еф: 49, ефесянам: 49, 'к ефесянам': 49,
  phil: 50, philippians: 50, флп: 50, филиппийцам: 50, 'к филиппийцам': 50,
  col: 51, colossians: 51, кол: 51, колоссянам: 51, 'к колоссянам': 51,
  '1 thess': 52, '1thess': 52, '1 thessalonians': 52, '1 фес': 52, '1фес': 52, '1 фессалоникийцам': 52,
  '2 thess': 53, '2thess': 53, '2 thessalonians': 53, '2 фес': 53, '2фес': 53, '2 фессалоникийцам': 53,
  '1 tim': 54, '1tim': 54, '1 timothy': 54, '1 тим': 54, '1тим': 54, '1 тимофею': 54,
  '2 tim': 55, '2tim': 55, '2 timothy': 55, '2 тим': 55, '2тим': 55, '2 тимофею': 55,
  tit: 56, titus: 56, тит: 56, тита: 56, 'к титу': 56,
  phlm: 57, philemon: 57, флм: 57, филимону: 57, 'к филимону': 57,
  heb: 58, hebrews: 58, евр: 58, евреям: 58, 'к евреям': 58,
  jas: 59, james: 59, иак: 59, иакова: 59,
  '1 pet': 60, '1pet': 60, '1 peter': 60, '1 пет': 60, '1пет': 60, '1 петра': 60,
  '2 pet': 61, '2pet': 61, '2 peter': 61, '2 пет': 61, '2пет': 61, '2 петра': 61,
  '1 jn': 62, '1jn': 62, '1 john': 62, '1 ин': 62, '1ин': 62, '1 иоанна': 62,
  '2 jn': 63, '2jn': 63, '2 john': 63, '2 ин': 63, '2ин': 63, '2 иоанна': 63,
  '3 jn': 64, '3jn': 64, '3 john': 64, '3 ин': 64, '3ин': 64, '3 иоанна': 64,
  jude: 65, иуд: 65, иуды: 65,
  rev: 66, revelation: 66, откр: 66, откровение: 66,
};

export function parseVerseRefToCoord(
  refLabel: string
): {book: number; chapter: number; verse: number} | null {
  const m = /^(.*?)\s+(\d{1,3}):(\d{1,3})(?:[–—-]\d{1,3})?$/.exec(refLabel.trim());
  if (!m) return null;
  const rawBook = m[1].trim();
  const rawName = rawBook.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
  const chapter = Number(m[2]);
  const verse = Number(m[3]);
  if (!Number.isInteger(chapter) || !Number.isInteger(verse) || chapter < 1 || verse < 1) {
    return null;
  }
  const aliasId = BOOK_ALIASES[rawName];
  if (aliasId) return {book: aliasId, chapter, verse};

  for (const b of BIBLE_BOOKS) {
    if (
      b.nameEn.toLowerCase() === rawName ||
      b.nameRu.toLowerCase() === rawName ||
      b.shortRu.toLowerCase() === rawName ||
      b.nameZh === rawBook
    ) {
      return {book: b.id, chapter, verse};
    }
  }
  return null;
}

