import {deflateSync, inflateSync, strFromU8, strToU8} from 'fflate';
import {CustomFlashcard} from '../types';

export interface PortableFlashcardItem {
  front: string;
  back: string;
  thirdLang?: string;
  note?: string;
}

export interface PortableDeckFile {
  slovoDeck: 1;
  name: string;
  exportedAt: string;
  cards: PortableFlashcardItem[];
}

export const DEFAULT_DECK_KEY = '__DEFAULT__';

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const clean = b64u.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function buildPortableDeckPayload(
  deckName: string,
  cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>
): PortableDeckFile {
  return {
    slovoDeck: 1,
    name: deckName.trim() || 'SLOVO Deck',
    exportedAt: new Date().toISOString(),
    cards: cards
      .filter((c) => c.front.trim() && c.back.trim())
      .map((c) => {
        const item: PortableFlashcardItem = {
          front: c.front.trim(),
          back: c.back.trim(),
        };
        if (c.thirdLang?.trim()) item.thirdLang = c.thirdLang.trim();
        if (c.note?.trim()) item.note = c.note.trim();
        return item;
      }),
  };
}

/**
 * Encodes a deck into a compact compressed share code (`SLOVO1:<base64url>`).
 */
export function encodeDeckShareCode(
  deckName: string,
  cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>
): string {
  const payload = buildPortableDeckPayload(deckName, cards);
  const jsonBytes = strToU8(JSON.stringify(payload));
  const compressed = deflateSync(jsonBytes, {level: 6});
  return `SLOVO1:${bytesToBase64Url(compressed)}`;
}

/**
 * Builds a shareable URL that recipients can open directly in SLOVO to add the deck.
 */
export function buildDeckShareUrl(
  deckName: string,
  cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>,
  origin?: string
): string {
  const code = encodeDeckShareCode(deckName, cards);
  const base =
    origin || (typeof window !== 'undefined' ? window.location.origin : 'https://slovo.app');
  return `${base}/?tab=cards&deck=${encodeURIComponent(code)}`;
}

/**
 * Decodes a shared deck from:
 * - Full share URL (`https://.../?tab=cards&deck=SLOVO1:...`)
 * - Compact share code (`SLOVO1:<base64url>` or raw `<base64url>`)
 * - Raw `.json` deck file contents (`{ slovoDeck: 1, name, cards: [...] }`)
 */
export function decodeSharedDeckInput(rawInput: string): PortableDeckFile | null {
  let trimmed = rawInput.trim();
  if (!trimmed) return null;

  // 1. Extract ?deck= param if user pasted a full URL
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('deck=')) {
    try {
      const urlObj = /^https?:\/\//i.test(trimmed)
        ? new URL(trimmed)
        : new URL(`https://slovo.local/?${trimmed.replace(/^\?/, '')}`);
      const deckParam = urlObj.searchParams.get('deck');
      if (deckParam) trimmed = deckParam.trim();
    } catch {
      const m = /[?&]deck=([^&#]+)/i.exec(trimmed);
      if (m) trimmed = decodeURIComponent(m[1]).trim();
    }
  }

  // 2. Try JSON file directly
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return normalizeParsedDeck(parsed);
    } catch {
      return null;
    }
  }

  // 3. Try compressed SLOVO1:... token or raw compressed base64url
  const token = trimmed.startsWith('SLOVO1:') ? trimmed.slice('SLOVO1:'.length).trim() : trimmed;
  try {
    const bytes = base64UrlToBytes(token);
    let jsonStr: string;
    try {
      jsonStr = strFromU8(inflateSync(bytes));
    } catch {
      jsonStr = strFromU8(bytes);
    }
    const parsed = JSON.parse(jsonStr);
    return normalizeParsedDeck(parsed);
  } catch {
    return null;
  }
}

function normalizeParsedDeck(parsed: unknown): PortableDeckFile | null {
  if (Array.isArray(parsed)) {
    const cards = parsed
      .map(normalizeCardItem)
      .filter((c): c is PortableFlashcardItem => c !== null);
    if (cards.length === 0) return null;
    return {
      slovoDeck: 1,
      name: 'Shared Deck',
      exportedAt: new Date().toISOString(),
      cards,
    };
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;
  const rawCards = Array.isArray(obj.cards) ? obj.cards : [];
  const cards = rawCards
    .map(normalizeCardItem)
    .filter((c): c is PortableFlashcardItem => c !== null);
  if (cards.length === 0) return null;
  const name =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 80) : 'Shared Deck';
  return {
    slovoDeck: 1,
    name,
    exportedAt:
      typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    cards,
  };
}

function normalizeCardItem(item: unknown): PortableFlashcardItem | null {
  if (!item || typeof item !== 'object') return null;
  const o = item as Record<string, unknown>;
  const front = typeof o.front === 'string' ? o.front.trim().slice(0, 300) : '';
  const back = typeof o.back === 'string' ? o.back.trim().slice(0, 300) : '';
  if (!front || !back) return null;
  const out: PortableFlashcardItem = {front, back};
  if (typeof o.thirdLang === 'string' && o.thirdLang.trim()) {
    out.thirdLang = o.thirdLang.trim().slice(0, 300);
  }
  if (typeof o.note === 'string' && o.note.trim()) {
    out.note = o.note.trim().slice(0, 300);
  }
  return out;
}

export function triggerDeckJsonDownload(
  deckName: string,
  cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>
): void {
  if (typeof document === 'undefined') return;
  const payload = buildPortableDeckPayload(deckName, cards);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const safeSlug =
    deckName
      .toLowerCase()
      .replace(/[^a-z0-9а-яё\u4e00-\u9fff_-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'deck';
  const a = document.createElement('a');
  a.href = url;
  a.download = `slovo-${safeSlug}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
