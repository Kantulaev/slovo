import {BIBLE_BOOKS, BibleBookMeta, BOOK_MAP} from '../data/books';
import {stripStress} from './russianLinguistics';

export interface ParsedBibleRef {
  book: BibleBookMeta;
  chapter: number;
  verse?: number;
}

const ZH_BOOK_SHORT: Record<string, number> = {
  创: 1, 创世: 1, 创世记: 1,
  出: 2, 出埃及: 2, 出埃及记: 2,
  利: 3, 利未: 3, 利未记: 3,
  民: 4, 民数: 4, 民数记: 4,
  申: 5, 申命: 5, 申命记: 5,
  书: 6, 约书亚: 6, 约书亚记: 6,
  士: 7, 士师: 7, 士师记: 7,
  得: 8, 路得: 8, 路得记: 8,
  撒上: 9, 撒母耳上: 9, 撒母耳记上: 9,
  撒下: 10, 撒母耳下: 10, 撒母耳记下: 10,
  王上: 11, 列王上: 11, 列王纪上: 11,
  王下: 12, 列王下: 12, 列王纪下: 12,
  代上: 13, 历代上: 13, 历代志上: 13,
  代下: 14, 历代下: 14, 历代志下: 14,
  拉: 15, 以斯拉: 15, 以斯拉记: 15,
  尼: 16, 尼希米: 16, 尼希米记: 16,
  斯: 17, 以斯帖: 17, 以斯帖记: 17,
  伯: 18, 约伯: 18, 约伯记: 18,
  诗: 19, 诗篇: 19, 詩: 19, 詩篇: 19,
  箴: 20, 箴言: 20,
  传: 21, 传道: 21, 传道书: 21,
  歌: 22, 雅歌: 22,
  赛: 23, 以赛亚: 23, 以赛亚书: 23,
  耶: 24, 耶利米: 24, 耶利米书: 24,
  哀: 25, 耶利米哀歌: 25,
  结: 26, 以西结: 26, 以西结书: 26,
  但: 27, 但以理: 27, 但以理书: 27,
  何: 28, 何西阿: 28, 何西阿书: 28,
  珥: 29, 约珥: 29, 约珥书: 29,
  摩: 30, 阿摩司: 30, 阿摩司书: 30,
  俄: 31, 俄巴底亚: 31, 俄巴底亚书: 31,
  拿: 32, 约拿: 32, 约拿书: 32,
  弥: 33, 弥迦: 33, 弥迦书: 33,
  鸿: 34, 那鸿: 34, 那鸿书: 34,
  哈: 35, 哈巴谷: 35, 哈巴谷书: 35,
  番: 36, 西番雅: 36, 西番雅书: 36,
  该: 37, 哈该: 37, 哈该书: 37,
  亚: 38, 撒迦利亚: 38, 撒迦利亚书: 38,
  玛: 39, 玛拉基: 39, 玛拉基书: 39,
  太: 40, 马太: 40, 马太福音: 40,
  可: 41, 马可: 41, 马可福音: 41,
  路: 42, 路加: 42, 路加福音: 42,
  约: 43, 约翰: 43, 约翰福音: 43,
  徒: 44, 使徒: 44, 使徒行传: 44,
  罗: 45, 罗马: 45, 罗马书: 45,
  林前: 46, 哥林多前书: 46,
  林后: 47, 哥林多后书: 47,
  加: 48, 加拉太: 48, 加拉太书: 48,
  弗: 49, 以弗所: 49, 以弗所书: 49,
  腓: 50, 腓立比: 50, 腓立比书: 50,
  西: 51, 歌罗西: 51, 歌罗西书: 51,
  帖前: 52, 帖撒罗尼迦前书: 52,
  帖后: 53, 帖撒罗尼迦后书: 53,
  提前: 54, 提摩太前书: 54,
  提后: 55, 提摩太后书: 55,
  多: 56, 提多: 56, 提多书: 56,
  门: 57, 腓利门: 57, 腓利门书: 57,
  来: 58, 希伯来: 58, 希伯来书: 58,
  雅: 59, 雅各: 59, 雅各书: 59,
  彼前: 60, 彼得前书: 60,
  彼后: 61, 彼得后书: 61,
  约一: 62, 约翰一书: 62,
  约二: 63, 约翰二书: 63,
  约三: 64, 约翰三书: 64,
  犹: 65, 犹大: 65, 犹大书: 65,
  启: 66, 启示: 66, 启示录: 66,
};

function findBookByQueryTerm(rawTerm: string): BibleBookMeta | undefined {
  const clean = rawTerm
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return undefined;
  const low = clean.toLowerCase();
  const compact = low.replace(/\s+/g, '');

  const zhId = ZH_BOOK_SHORT[clean];
  if (zhId) return BOOK_MAP.get(zhId);

  // Exact match on shortRu, nameEn, nameRu, nameZh
  const exact = BIBLE_BOOKS.find(
    (b) =>
      b.shortRu.toLowerCase() === low ||
      b.shortRu.toLowerCase() === compact ||
      b.nameEn.toLowerCase() === low ||
      b.nameRu.toLowerCase() === low ||
      b.nameZh === clean
  );
  if (exact) return exact;

  // Prefix match (requires at least 2 Latin/Cyrillic chars or 1 CJK char)
  if (/[\u4e00-\u9fff]/.test(clean) || low.length >= 2) {
    return BIBLE_BOOKS.find(
      (b) =>
        b.nameEn.toLowerCase().startsWith(low) ||
        b.nameRu.toLowerCase().startsWith(low) ||
        b.nameEn.toLowerCase().replace(/\s+/g, '').startsWith(compact) ||
        b.nameRu.toLowerCase().replace(/\s+/g, '').startsWith(compact) ||
        b.shortRu.toLowerCase().startsWith(compact) ||
        b.nameZh.includes(clean)
    );
  }
  return undefined;
}

/**
 * Parses Bible references across EN, RU, and ZH:
 * - "John 3:16", "Jn 3", "Song of Solomon 2:1", "1 Cor 13:4"
 * - "Ин 3:16", "От Иоанна 3:16", "1 Кор 13", "Пс 23"
 * - "约3:16", "约翰福音 3:16", "诗篇 23"
 */
export function parseQuickBibleReference(query: string): ParsedBibleRef | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // Support optional colon/dot/comma between chapter and verse, and optional spaces after Chinese book name
  const match = trimmed.match(/^(.+?)\s*(\d{1,3})(?:[:.,](\d{1,3}))?$/);
  if (!match) return null;

  const bookTerm = match[1].trim();
  // Require at least one letter or CJK char in book name (reject pure numbers like "123 45")
  if (!/[a-zA-Zа-яА-ЯёЁ\u4e00-\u9fff]/.test(bookTerm)) return null;

  const book = findBookByQueryTerm(bookTerm);
  if (!book) return null;

  const chapterNum = Math.max(1, parseInt(match[2], 10));
  const verseNum = match[3] ? Math.max(1, parseInt(match[3], 10)) : undefined;
  return {
    book,
    chapter: Math.min(book.chapters, chapterNum),
    verse: verseNum,
  };
}

/**
 * Matches a Bible book directly by query (supports EN, RU, ZH names & abbreviations).
 */
export function matchesBibleBookQuery(book: BibleBookMeta, query: string): boolean {
  const clean = query.trim();
  if (!clean) return false;
  const low = clean.toLowerCase().replace(/\./g, '');
  const zhId = ZH_BOOK_SHORT[clean];
  if (zhId && zhId === book.id) return true;
  return (
    book.nameEn.toLowerCase().includes(low) ||
    book.nameRu.toLowerCase().includes(low) ||
    book.shortRu.toLowerCase().includes(low) ||
    book.nameZh.includes(clean)
  );
}

/**
 * Selects which Bible translation codes to search full-text first based on the query script
 * and the user's currently active Bible translations.
 */
export function pickSearchTranslationOrder(
  query: string,
  ruTranslation: string,
  parallelTranslation: string,
  thirdTranslation: string
): string[] {
  const clean = query.trim();
  const activeEn =
    ['BSB', 'NIV', 'ESV', 'NJB1985'].find(
      (c) => c === parallelTranslation || c === thirdTranslation
    ) ?? 'BSB';
  const activeZh =
    ['CUV', 'CNV'].find(
      (c) => c === parallelTranslation || c === thirdTranslation
    ) ?? 'CUV';
  const activeRu = ['BTI', 'SYNOD', 'NRT'].includes(ruTranslation) ? ruTranslation : 'BTI';

  if (/[\u4e00-\u9fff]/.test(clean)) {
    return Array.from(new Set([activeZh, activeZh === 'CUV' ? 'CNV' : 'CUV']));
  }
  if (/[а-яА-ЯёЁ]/.test(clean)) {
    return Array.from(new Set([activeRu, activeRu === 'BTI' ? 'SYNOD' : 'BTI']));
  }
  return Array.from(new Set([activeEn, activeEn === 'BSB' ? 'NIV' : 'BSB']));
}

export function normalizeSearchField(text: string): string {
  return stripStress(text).toLowerCase().replace(/ё/g, 'е');
}
