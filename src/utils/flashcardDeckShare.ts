import {deflateSync, inflateSync, strFromU8, strToU8} from 'fflate';
import {CustomFlashcard} from '../types';
import {joinDeckPath, splitDeckPath} from './flashcardFolders';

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

export interface PortableDeckBundleSubdeck {
  name: string;
  cards: PortableFlashcardItem[];
}

export interface PortableDeckBundle {
  slovoBundle: 2;
  name: string;
  exportedAt: string;
  decks: PortableDeckBundleSubdeck[];
}

export type AnyPortableSharePayload = PortableDeckFile | PortableDeckBundle;

export const DEFAULT_DECK_KEY = '__DEFAULT__';

export function isPortableDeckBundle(p: AnyPortableSharePayload): p is PortableDeckBundle {
  return (p as PortableDeckBundle).slovoBundle === 2 && Array.isArray((p as PortableDeckBundle).decks);
}

export function countPortableCards(p: AnyPortableSharePayload): number {
  if (isPortableDeckBundle(p)) {
    return p.decks.reduce((sum, d) => sum + d.cards.length, 0);
  }
  return p.cards.length;
}

export function flattenPortableToCardDrafts(
  payload: AnyPortableSharePayload,
  overrideFolderName?: string
): Array<{front: string; back: string; thirdLang?: string; note?: string; deckName?: string}> {
  if (isPortableDeckBundle(payload)) {
    const parent = (overrideFolderName?.trim() || payload.name).slice(0, 64);
    const out: Array<{
      front: string;
      back: string;
      thirdLang?: string;
      note?: string;
      deckName?: string;
    }> = [];
    for (const sub of payload.decks) {
      const deckName =
        payload.decks.length === 1 && !overrideFolderName
          ? sub.name.slice(0, 140)
          : joinDeckPath(parent, sub.name);
      for (const c of sub.cards) {
        out.push({
          front: c.front,
          back: c.back,
          thirdLang: c.thirdLang,
          note: c.note,
          deckName,
        });
      }
    }
    return out;
  }

  const cleanDeck = (overrideFolderName?.trim() || payload.name).slice(0, 140);
  return payload.cards.map((c) => ({
    front: c.front,
    back: c.back,
    thirdLang: c.thirdLang,
    note: c.note,
    deckName: cleanDeck,
  }));
}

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

function mapPortableCards(
  cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>
): PortableFlashcardItem[] {
  return cards
    .filter((c) => c.front.trim() && c.back.trim())
    .map((c) => {
      const item: PortableFlashcardItem = {
        front: c.front.trim(),
        back: c.back.trim(),
      };
      if (c.thirdLang?.trim()) item.thirdLang = c.thirdLang.trim();
      if (c.note?.trim()) item.note = c.note.trim();
      return item;
    });
}

export function buildPortableDeckPayload(
  deckName: string,
  cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>
): PortableDeckFile {
  return {
    slovoDeck: 1,
    name: deckName.trim() || 'SLOVO Deck',
    exportedAt: new Date().toISOString(),
    cards: mapPortableCards(cards),
  };
}

export function buildPortableFolderBundlePayload(
  folderName: string,
  subdecks: Array<{
    name: string;
    cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>;
  }>
): PortableDeckBundle {
  return {
    slovoBundle: 2,
    name: folderName.trim() || 'SLOVO Folder',
    exportedAt: new Date().toISOString(),
    decks: subdecks
      .map((s) => ({
        name: splitDeckPath(s.name).child || s.name.trim() || 'Lesson',
        cards: mapPortableCards(s.cards),
      }))
      .filter((s) => s.cards.length > 0),
  };
}

/**
 * Encodes a single deck (`SLOVO1:...`) or multi-subfolder bundle (`SLOVO2:...`) into compressed text.
 */
export function encodeSharePayloadToken(payload: AnyPortableSharePayload): string {
  const jsonBytes = strToU8(JSON.stringify(payload));
  const compressed = deflateSync(jsonBytes, {level: 9});
  const prefix = isPortableDeckBundle(payload) ? 'SLOVO2:' : 'SLOVO1:';
  return `${prefix}${bytesToBase64Url(compressed)}`;
}

export function encodeDeckShareCode(
  deckName: string,
  cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>
): string {
  return encodeSharePayloadToken(buildPortableDeckPayload(deckName, cards));
}

export function buildShortShareUrl(shortCode: string, origin?: string): string {
  const base =
    origin || (typeof window !== 'undefined' ? window.location.origin : 'https://slovo.app');
  return `${base}/?s=${shortCode.trim().toUpperCase()}`;
}

export function buildShortShareCode(shortCode: string): string {
  return `SLOVO-${shortCode.trim().toUpperCase()}`;
}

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
 * Extracts a short 5-12 char Firestore share code from:
 * - `https://.../?s=K7M3P9`
 * - `SLOVO-K7M3P9`
 * - `K7M3P9`
 */
export function extractShortDeckCode(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed) || /(?:^|[?&])s=/i.test(trimmed)) {
    const m = /(?:^|[?&])s=([A-Za-z0-9]{5,12})(?:[&#\s]|$)/.exec(trimmed);
    if (m) return m[1].toUpperCase();
  }

  const slovoCodeMatch = /^SLOVO-([A-Za-z0-9]{5,12})$/i.exec(trimmed);
  if (slovoCodeMatch) return slovoCodeMatch[1].toUpperCase();

  if (/^[A-Za-z0-9]{5,10}$/.test(trimmed) && !trimmed.startsWith('SLOVO')) {
    return trimmed.toUpperCase();
  }

  return null;
}

/**
 * Decodes compressed string (`payloadZ` from Firestore or local `SLOVO1:` / `SLOVO2:` / JSON).
 */
export function decodeSharedDeckInput(rawInput: string): AnyPortableSharePayload | null {
  let trimmed = rawInput.trim();
  if (!trimmed) return null;

  // 1. Extract ?deck= param if user pasted a legacy URL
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
      return normalizeParsedPayload(parsed);
    } catch {
      return null;
    }
  }

  // 3. Try compressed SLOVO2:... or SLOVO1:... token or raw compressed base64url
  let token = trimmed;
  if (token.startsWith('SLOVO2:')) token = token.slice('SLOVO2:'.length).trim();
  else if (token.startsWith('SLOVO1:')) token = token.slice('SLOVO1:'.length).trim();

  try {
    const bytes = base64UrlToBytes(token);
    let jsonStr: string;
    try {
      jsonStr = strFromU8(inflateSync(bytes));
    } catch {
      jsonStr = strFromU8(bytes);
    }
    const parsed = JSON.parse(jsonStr);
    return normalizeParsedPayload(parsed);
  } catch {
    return null;
  }
}

export function encodePayloadToBase64Z(payload: AnyPortableSharePayload): string {
  const jsonBytes = strToU8(JSON.stringify(payload));
  const compressed = deflateSync(jsonBytes, {level: 9});
  return bytesToBase64Url(compressed);
}

export function decodeBase64ZPayload(base64Z: string): AnyPortableSharePayload | null {
  try {
    const bytes = base64UrlToBytes(base64Z);
    const jsonStr = strFromU8(inflateSync(bytes));
    return normalizeParsedPayload(JSON.parse(jsonStr));
  } catch {
    return null;
  }
}

function normalizeParsedPayload(parsed: unknown): AnyPortableSharePayload | null {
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

  // Multi-subfolder bundle (slovoBundle === 2 or parentFolder + decks)
  if (Array.isArray(obj.decks)) {
    const rawDecks = obj.decks as Array<Record<string, unknown>>;
    const decks: PortableDeckBundleSubdeck[] = [];
    for (const d of rawDecks) {
      if (!d || typeof d !== 'object') continue;
      const dName = typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 68) : 'Lesson';
      const rawCards = Array.isArray(d.cards) ? d.cards : [];
      const cards = rawCards
        .map(normalizeCardItem)
        .filter((c): c is PortableFlashcardItem => c !== null);
      if (cards.length > 0) decks.push({name: dName, cards});
    }
    if (decks.length === 0) return null;
    const rawName =
      (typeof obj.name === 'string' && obj.name.trim()) ||
      (typeof obj.parentFolder === 'string' && obj.parentFolder.trim()) ||
      'Shared Folder';
    return {
      slovoBundle: 2,
      name: rawName.slice(0, 68),
      exportedAt:
        typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      decks,
    };
  }

  // Single deck (slovoDeck === 1)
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
  triggerPayloadJsonDownload(deckName, buildPortableDeckPayload(deckName, cards));
}

export function triggerBundleJsonDownload(
  folderName: string,
  subdecks: Array<{
    name: string;
    cards: Array<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note'>>;
  }>
): void {
  triggerPayloadJsonDownload(folderName, buildPortableFolderBundlePayload(folderName, subdecks));
}

function triggerPayloadJsonDownload(fileTitle: string, payload: AnyPortableSharePayload): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const safeSlug =
    fileTitle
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
