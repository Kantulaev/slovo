import {ParsedWordToken} from '../types';

const ENTITY_MAP: Record<string, string> = {
  '&nbsp;': ' ',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&mdash;': '—',
  '&ndash;': '–',
  '&laquo;': '«',
  '&raquo;': '»',
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&[a-zA-Z#0-9]+;/g, (m) => ENTITY_MAP[m] ?? m);
}

/**
 * Parses Bolls Bible API HTML strings.
 * Preserves Strong's tags <S>H7225</S> / <S>G3056</S> by attaching them to the immediately preceding word token,
 * strips footnotes <sup>...</sup> and HTML markup cleanly.
 */
export function parseBollsVerseHtml(html: string): {plainText: string; tokens: ParsedWordToken[]} {
  if (!html) return {plainText: '', tokens: []};

  let working = html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
    .replace(/\s*<S>([^<]+)<\/S>/gi, '§STRONG:$1§')
    .replace(/<[^>]+>/g, '');

  working = decodeHtmlEntities(working).replace(/\s+/g, ' ').trim();

  const rawChunks = working.split(' ').filter(Boolean);
  const tokens: ParsedWordToken[] = [];

  for (const chunk of rawChunks) {
    let strongs: string | undefined;
    const cleanedChunk = chunk.replace(/§STRONG:([^§]+)§/g, (_, code: string) => {
      const normalized = code.trim();
      if (!strongs) strongs = normalized;
      return '';
    });

    if (!cleanedChunk) {
      if (strongs && tokens.length > 0 && !tokens[tokens.length - 1].strongs) {
        tokens[tokens.length - 1].strongs = strongs;
      }
      continue;
    }

    const match = cleanedChunk.match(/^([^\p{L}\p{N}\p{M}]*)([\p{L}\p{N}\p{M}\-']+?)([^\p{L}\p{N}\p{M}]*)$/u);
    if (match) {
      tokens.push({
        raw: cleanedChunk,
        leadingPunct: match[1],
        clean: match[2],
        trailingPunct: match[3],
        strongs,
      });
    } else {
      tokens.push({raw: cleanedChunk, leadingPunct: '', clean: cleanedChunk, trailingPunct: '', strongs});
    }
  }

  const plainText = tokens.map((t) => t.raw).join(' ').replace(/\s+/g, ' ').trim();
  return {plainText, tokens};
}

export function stripHtmlToPlain(html: string): string {
  return parseBollsVerseHtml(html).plainText;
}

export function detectTextDirection(text: string, declaredDir?: 'rtl' | 'ltr'): 'rtl' | 'ltr' {
  if (declaredDir === 'rtl' || declaredDir === 'ltr') return declaredDir;
  return /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text) ? 'rtl' : 'ltr';
}
