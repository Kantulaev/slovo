import {gunzipSync, strFromU8} from 'fflate';
import {CustomFlashcard} from '../types';
import {DEFAULT_COLLECTION_NAME, joinDeckPath} from './flashcardFolders';

const DEFAULT_BUNDLE_STORAGE_KEY = 'slovo_default_flashcard_bundle_v2';
const BASE_TS = 1700000000000;

interface DefaultBundleJson {
  parentFolder: string;
  decks: Array<{
    name: string;
    cards: Array<{
      front: string;
      back: string;
      thirdLang?: string;
      note?: string;
    }>;
  }>;
}

export function isBuiltInDefaultCard(card: Pick<CustomFlashcard, 'id'>): boolean {
  return card.id.startsWith('def_xp_');
}

export function isUntouchedBuiltInCard(card: CustomFlashcard): boolean {
  return isBuiltInDefaultCard(card) && card.reviewCount === 0 && card.updatedAt === card.createdAt;
}

export function buildCardsFromDefaultBundle(bundle: DefaultBundleJson): CustomFlashcard[] {
  const parent = bundle.parentFolder?.trim() || DEFAULT_COLLECTION_NAME;
  const out: CustomFlashcard[] = [];
  bundle.decks.forEach((deck, dIdx) => {
    const deckPath = joinDeckPath(parent, deck.name) || `${parent} / ${deck.name}`;
    deck.cards.forEach((c, cIdx) => {
      const front = c.front?.trim();
      const back = c.back?.trim();
      if (!front || !back) return;
      const ts = BASE_TS + dIdx * 10000 + cIdx;
      out.push({
        id: `def_xp_${dIdx}_${cIdx}`,
        front: front.slice(0, 300),
        back: back.slice(0, 300),
        thirdLang: c.thirdLang?.trim() ? c.thirdLang.trim().slice(0, 300) : undefined,
        note: c.note?.trim() ? c.note.trim().slice(0, 300) : undefined,
        deckName: deckPath.slice(0, 140),
        correctCount: 0,
        reviewCount: 0,
        mastered: false,
        createdAt: ts,
        updatedAt: ts,
      });
    });
  });
  return out;
}

export async function ensureDefaultFlashcardBundleSeeded(
  existingCards: CustomFlashcard[],
  persistFn: (cards: CustomFlashcard[]) => Promise<void>
): Promise<CustomFlashcard[] | null> {
  if (typeof window === 'undefined') return null;
  try {
    if (localStorage.getItem(DEFAULT_BUNDLE_STORAGE_KEY) === 'seeded') {
      return null;
    }
  } catch {
    // Ignore storage error
  }

  try {
    const res = await fetch('/data/default-flashcard-bundle.json.gz', {cache: 'force-cache'});
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    const jsonText =
      buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b
        ? strFromU8(gunzipSync(buf))
        : new TextDecoder().decode(buf);
    if (!jsonText.trimStart().startsWith('{')) return null;
    const parsed = JSON.parse(jsonText) as DefaultBundleJson;
    if (!parsed || !Array.isArray(parsed.decks)) return null;

    const seededCards = buildCardsFromDefaultBundle(parsed);
    const byId = new Map<string, CustomFlashcard>();
    for (const c of existingCards) {
      byId.set(c.id, c);
    }

    const toPersist: CustomFlashcard[] = [];
    for (const sc of seededCards) {
      const existing = byId.get(sc.id);
      if (!existing) {
        byId.set(sc.id, sc);
        toPersist.push(sc);
      } else if (
        isUntouchedBuiltInCard(existing) &&
        (existing.front !== sc.front ||
          existing.back !== sc.back ||
          (existing.thirdLang ?? '') !== (sc.thirdLang ?? '') ||
          (existing.note ?? '') !== (sc.note ?? '') ||
          existing.deckName !== sc.deckName)
      ) {
        byId.set(sc.id, sc);
        toPersist.push(sc);
      }
    }

    if (toPersist.length > 0) {
      await persistFn(toPersist);
    }

    try {
      localStorage.setItem(DEFAULT_BUNDLE_STORAGE_KEY, 'seeded');
    } catch {
      // Ignore storage error
    }

    return Array.from(byId.values());
  } catch (err) {
    console.warn('Could not load default flashcard bundle:', err);
    return null;
  }
}
