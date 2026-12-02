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

export function parseVerseRefToCoord(
  refLabel: string
): {book: number; chapter: number; verse: number} | null {
  const m = /^(.*?)\s+(\d{1,3}):(\d{1,3})$/.exec(refLabel.trim());
  if (!m) return null;
  const rawName = m[1].trim().toLowerCase();
  const chapter = Number(m[2]);
  const verse = Number(m[3]);
  if (!Number.isInteger(chapter) || !Number.isInteger(verse) || chapter < 1 || verse < 1) {
    return null;
  }
  const normalizedAlias = rawName === 'psalm' ? 'psalms' : rawName;
  for (const b of BIBLE_BOOKS) {
    if (
      b.nameEn.toLowerCase() === normalizedAlias ||
      b.nameRu.toLowerCase() === normalizedAlias ||
      b.shortRu.toLowerCase() === normalizedAlias ||
      b.nameZh === m[1].trim()
    ) {
      return {book: b.id, chapter, verse};
    }
  }
  return null;
}
