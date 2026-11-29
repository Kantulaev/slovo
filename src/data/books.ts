export interface BibleBookMeta {
  id: number;
  nameRu: string;
  shortRu: string;
  nameEn: string;
  chapters: number;
  testament: 'OT' | 'NT';
}

type BookTuple = [number, string, string, string, number, 'OT' | 'NT'];

const RAW_BOOKS: BookTuple[] = [
  [1,'Бытие','Быт','Genesis',50,'OT'],[2,'Исход','Исх','Exodus',40,'OT'],[3,'Левит','Лев','Leviticus',27,'OT'],
  [4,'Числа','Чис','Numbers',36,'OT'],[5,'Второзаконие','Втор','Deuteronomy',34,'OT'],[6,'Иисус Навин','Нав','Joshua',24,'OT'],
  [7,'Судьи','Суд','Judges',21,'OT'],[8,'Руфь','Руф','Ruth',4,'OT'],[9,'1 Царств','1Цар','1 Samuel',31,'OT'],
  [10,'2 Царств','2Цар','2 Samuel',24,'OT'],[11,'3 Царств','3Цар','1 Kings',22,'OT'],[12,'4 Царств','4Цар','2 Kings',25,'OT'],
  [13,'1 Паралипоменон','1Пар','1 Chronicles',29,'OT'],[14,'2 Паралипоменон','2Пар','2 Chronicles',36,'OT'],[15,'Ездра','Езд','Ezra',10,'OT'],
  [16,'Неемия','Неем','Nehemiah',13,'OT'],[17,'Есфирь','Есф','Esther',10,'OT'],[18,'Иов','Иов','Job',42,'OT'],
  [19,'Псалтирь','Пс','Psalms',150,'OT'],[20,'Притчи','Прит','Proverbs',31,'OT'],[21,'Екклесиаст','Еккл','Ecclesiastes',12,'OT'],
  [22,'Песнь Песней','Песн','Song of Solomon',8,'OT'],[23,'Исаия','Ис','Isaiah',66,'OT'],[24,'Иеремия','Иер','Jeremiah',52,'OT'],
  [25,'Плач Иеремии','Плач','Lamentations',5,'OT'],[26,'Иезекииль','Иез','Ezekiel',48,'OT'],[27,'Даниил','Дан','Daniel',12,'OT'],
  [28,'Осия','Ос','Hosea',14,'OT'],[29,'Иоиль','Иоил','Joel',3,'OT'],[30,'Амос','Ам','Amos',9,'OT'],
  [31,'Авдий','Авд','Obadiah',1,'OT'],[32,'Иона','Ион','Jonah',4,'OT'],[33,'Михей','Мих','Micah',7,'OT'],
  [34,'Наум','Наум','Nahum',3,'OT'],[35,'Аввакум','Авв','Habakkuk',3,'OT'],[36,'Софония','Соф','Zephaniah',3,'OT'],
  [37,'Аггей','Агг','Haggai',2,'OT'],[38,'Захария','Зах','Zechariah',14,'OT'],[39,'Малахия','Мал','Malachi',4,'OT'],
  [40,'От Матфея','Мф','Matthew',28,'NT'],[41,'От Марка','Мк','Mark',16,'NT'],[42,'От Луки','Лк','Luke',24,'NT'],
  [43,'От Иоанна','Ин','John',21,'NT'],[44,'Деяния','Деян','Acts',28,'NT'],[45,'К Римлянам','Рим','Romans',16,'NT'],
  [46,'1 Коринфянам','1Кор','1 Corinthians',16,'NT'],[47,'2 Коринфянам','2Кор','2 Corinthians',13,'NT'],[48,'К Галатам','Гал','Galatians',6,'NT'],
  [49,'К Ефесянам','Еф','Ephesians',6,'NT'],[50,'К Филиппийцам','Флп','Philippians',4,'NT'],[51,'К Колоссянам','Кол','Colossians',4,'NT'],
  [52,'1 Фессалоникийцам','1Фес','1 Thessalonians',5,'NT'],[53,'2 Фессалоникийцам','2Фес','2 Thessalonians',3,'NT'],[54,'1 Тимофею','1Тим','1 Timothy',6,'NT'],
  [55,'2 Тимофею','2Тим','2 Timothy',4,'NT'],[56,'К Титу','Тит','Titus',3,'NT'],[57,'К Филимону','Флм','Philemon',1,'NT'],
  [58,'К Евреям','Евр','Hebrews',13,'NT'],[59,'Иакова','Иак','James',5,'NT'],[60,'1 Петра','1Пет','1 Peter',5,'NT'],
  [61,'2 Петра','2Пет','2 Peter',3,'NT'],[62,'1 Иоанна','1Ин','1 John',5,'NT'],[63,'2 Иоанна','2Ин','2 John',1,'NT'],
  [64,'3 Иоанна','3Ин','3 John',1,'NT'],[65,'Иуды','Иуд','Jude',1,'NT'],[66,'Откровение','Откр','Revelation',22,'NT']
];

export const BIBLE_BOOKS: BibleBookMeta[] = RAW_BOOKS.map(([id, nameRu, shortRu, nameEn, chapters, testament]) => ({
  id, nameRu, shortRu, nameEn, chapters, testament
}));

export const BOOK_MAP = new Map<number, BibleBookMeta>(BIBLE_BOOKS.map((b) => [b.id, b]));

export function formatVerseRef(book: number, chapter: number, verse: number, lang: string = 'en'): string {
  const b = BOOK_MAP.get(book);
  const name = lang === 'ru' ? (b?.shortRu ?? `Кн.${book}`) : (b?.nameEn ?? `Book ${book}`);
  return `${name} ${chapter}:${verse}`;
}
