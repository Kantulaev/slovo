import {gunzipSync, strFromU8} from 'fflate';
import {packCoord} from '../services/offlineBibleEngine';

export type ChinesePinyinCode = 'CUV' | 'CNV';

interface PinyinAssetPayload {
  v: number;
  code: ChinesePinyinCode;
  verses: Record<string, string>;
}

const HANZI_CHAR_RE = /^[\u4e00-\u9fff]$/;

const pinyinCache = new Map<ChinesePinyinCode, Record<string, string>>();
const inflightPinyinLoads = new Map<ChinesePinyinCode, Promise<Record<string, string> | null>>();

export function isChineseTranslationCode(code: string): code is ChinesePinyinCode {
  const upper = code.toUpperCase();
  return upper === 'CUV' || upper === 'CNV';
}

export function setChinesePinyinData(code: ChinesePinyinCode, verses: Record<string, string>): void {
  pinyinCache.set(code, verses);
}

export async function preloadChinesePinyin(
  code: string,
  versionHash?: string
): Promise<Record<string, string> | null> {
  if (!isChineseTranslationCode(code)) return null;
  const upper = code.toUpperCase() as ChinesePinyinCode;
  const cached = pinyinCache.get(upper);
  if (cached) return cached;

  const inflight = inflightPinyinLoads.get(upper);
  if (inflight) return inflight;

  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;

  const req = (async () => {
    try {
      const baseUrl = `/data/pinyin-${upper}.json.gz`;
      const reqUrl = versionHash ? `${baseUrl}?v=${encodeURIComponent(versionHash)}` : baseUrl;
      const res = await fetch(reqUrl);
      if (!res.ok) return null;
      const buf = new Uint8Array(await res.arrayBuffer());
      let jsonText: string;
      if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
        if (typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('gzip');
          const stream = new Blob([buf]).stream().pipeThrough(ds);
          jsonText = await new Response(stream).text();
        } else {
          jsonText = strFromU8(gunzipSync(buf));
        }
      } else {
        jsonText = new TextDecoder('utf-8').decode(buf);
      }
      const parsed = JSON.parse(jsonText) as PinyinAssetPayload;
      if (parsed && parsed.verses) {
        pinyinCache.set(upper, parsed.verses);
        return parsed.verses;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightPinyinLoads.delete(upper);
    }
  })();

  inflightPinyinLoads.set(upper, req);
  return req;
}

export function getVersePinyinString(
  code: string,
  book: number,
  chapter: number,
  verse: number
): string | null {
  if (!isChineseTranslationCode(code)) return null;
  const upper = code.toUpperCase() as ChinesePinyinCode;
  const map = pinyinCache.get(upper);
  if (!map) return null;
  return map[String(packCoord(book, chapter, verse))] ?? null;
}

export interface ChineseRubySegment {
  char: string;
  pinyin?: string;
  isHanzi: boolean;
}

/**
 * Aligns every Hanzi character in `text` 1-to-1 with its contextual tone-marked Pinyin syllable.
 */
export function segmentChineseWithPinyin(
  text: string,
  pinyinStr: string | null | undefined
): ChineseRubySegment[] {
  if (!text) return [];
  const syllables = pinyinStr ? pinyinStr.trim().split(/\s+/).filter(Boolean) : [];
  let sIdx = 0;
  const out: ChineseRubySegment[] = [];
  for (const ch of text) {
    if (HANZI_CHAR_RE.test(ch)) {
      const py = sIdx < syllables.length ? syllables[sIdx] : undefined;
      sIdx += 1;
      out.push({char: ch, pinyin: py, isHanzi: true});
    } else {
      out.push({char: ch, isHanzi: false});
    }
  }
  return out;
}

/**
 * Builds clean plain-text Pinyin sentence from segments.
 */
export function formatPinyinSentenceFromSegments(segs: ChineseRubySegment[]): string {
  const parts: string[] = [];
  for (const seg of segs) {
    if (seg.isHanzi && seg.pinyin) {
      parts.push(seg.pinyin);
    } else if (!seg.isHanzi && seg.char.trim()) {
      const mapped =
        seg.char === '，'
          ? ','
          : seg.char === '。'
            ? '.'
            : seg.char === '；'
              ? ';'
              : seg.char === '：'
                ? ':'
                : seg.char === '！'
                  ? '!'
                  : seg.char === '？'
                    ? '?'
                    : seg.char === '、'
                      ? ','
                      : seg.char === '“' || seg.char === '「'
                        ? '“'
                        : seg.char === '”' || seg.char === '」'
                          ? '”'
                          : seg.char;
      if (parts.length > 0 && ',.;:!?'.includes(mapped)) {
        parts[parts.length - 1] = `${parts[parts.length - 1]}${mapped}`;
      } else {
        parts.push(mapped);
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Builds clean plain-text Pinyin line with natural punctuation for clipboard copying.
 */
export function formatPinyinSentence(
  text: string,
  pinyinStr: string | null | undefined
): string {
  if (!pinyinStr) return '';
  const segs = segmentChineseWithPinyin(text, pinyinStr);
  return formatPinyinSentenceFromSegments(segs);
}

/**
 * Formats Chinese verse text with tone-marked Pinyin as plain text on the next line after characters
 * for plain-text clipboard targets.
 */
export function formatChineseWithPinyinForCopy(
  text: string,
  pinyinStr: string | null | undefined
): string {
  const cleanText = text.trim();
  if (!cleanText || !pinyinStr) return cleanText;
  const segs = segmentChineseWithPinyin(cleanText, pinyinStr);
  const pySentence = formatPinyinSentenceFromSegments(segs) || pinyinStr;
  return `${cleanText}\n${pySentence}`;
}

/**
 * Aligns Pinyin syllables on the line directly above their Hanzi characters.
 */
export function formatChineseSegmentsTopAligned(segs: ChineseRubySegment[]): string {
  if (segs.length === 0) return '';
  let pyLine = '';
  let hzLine = '';

  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (seg.isHanzi && seg.pinyin) {
      const py = seg.pinyin;
      const pyWidth = py.length + 1;
      const hanziDisplayWidth = 2; // CJK fullwidth glyph ≈ 2 ASCII columns
      const colWidth = Math.max(pyWidth, hanziDisplayWidth + 1);
      pyLine += py.padEnd(colWidth, ' ');
      hzLine += seg.char + ' '.repeat(Math.max(1, colWidth - hanziDisplayWidth));
    } else {
      const ch = seg.char;
      if (!ch) continue;
      // Fullwidth punctuation counts as 2 visual columns, ASCII punctuation/space as 1
      const isFullWidth = /[\u3000-\u303f\uff00-\uffef]/.test(ch);
      const colWidth = isFullWidth ? 2 : ch.length;
      pyLine += ' '.repeat(colWidth);
      hzLine += ch;
    }
  }

  const pyTrimmed = pyLine.trimEnd();
  const hzTrimmed = hzLine.trimEnd();
  if (!pyTrimmed) return hzTrimmed;
  return `${pyTrimmed}\n${hzTrimmed}`;
}

/**
 * Builds semantic inline-styled `<ruby>` HTML without `<rp>` fallback parentheses,
 * so rich-text editors (Word, Docs, Apple Notes, Notion) keep Pinyin directly above each Hanzi.
 */
export function buildChineseRubyHtml(
  text: string,
  pinyinStr: string | null | undefined
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  if (!pinyinStr) return esc(text);
  return segmentChineseWithPinyin(text, pinyinStr)
    .map((seg) =>
      seg.isHanzi && seg.pinyin
        ? `<ruby style="ruby-position:over;-webkit-ruby-position:before;ruby-align:center;">${esc(seg.char)}<rt style="font-size:0.58em;line-height:1.1;text-align:center;color:#2D6A4F;font-weight:500;">${esc(seg.pinyin)}</rt></ruby>`
        : esc(seg.char)
    )
    .join('');
}

