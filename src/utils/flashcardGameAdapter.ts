import {BibleVerseItem, CustomFlashcard, UILanguage} from '../types';
import {applyOfflineRussianStress} from './flashcardEnricher';
import {hasRussianText} from './flashcardParser';
import {getCardMemoryState} from './flashcardAnkiEngine';
import {countVowels, getStressedVowelIndex, stripStress} from './russianLinguistics';

export interface FlashcardGameItem {
  cardId: string;
  ru: string; // plain primary target word/phrase (no combining stress)
  ruDisplay: string; // stressed Russian display (or primary text if non-Russian)
  meaning: string; // translation/prompt meaning shown to user
  altMeaning?: string;
  note?: string;
  isRussian: boolean;
}

export function resolveCardGameSides(
  card: CustomFlashcard,
  uiLang: UILanguage = 'ru'
): FlashcardGameItem {
  const f = card.front.trim();
  const b = card.back.trim();
  const t = card.thirdLang?.trim() ?? '';

  const fRu = hasRussianText(f);
  const bRu = hasRussianText(b);
  const tRu = hasRussianText(t);

  let rawTarget = f;
  let primaryMeaning = b || t || f;
  let altMeaning: string | undefined = t && t !== primaryMeaning ? t : undefined;

  if (fRu) {
    rawTarget = f;
    if (uiLang === 'zh') {
      if (t && /[\u4e00-\u9fff]/.test(t)) {
        primaryMeaning = t;
        altMeaning = b;
      } else {
        primaryMeaning = b || t;
        altMeaning = t;
      }
    } else if (uiLang === 'en') {
      if (t && /[a-zA-Z]/.test(t) && !/[\u4e00-\u9fff]/.test(b)) {
        primaryMeaning = b || t;
      } else if (t && /[a-zA-Z]/.test(t)) {
        primaryMeaning = t;
        altMeaning = b;
      } else {
        primaryMeaning = b || t;
      }
    } else {
      primaryMeaning = b && t && b !== t ? `${b} · ${t}` : b || t;
      altMeaning = undefined;
    }
  } else if (bRu) {
    rawTarget = b;
    primaryMeaning = t && f && t !== f ? `${f} · ${t}` : f || t;
    altMeaning = undefined;
  } else if (tRu) {
    rawTarget = t;
    primaryMeaning = b && f ? `${f} · ${b}` : f || b;
    altMeaning = undefined;
  }

  const plainTarget = stripStress(rawTarget).trim();
  const isRu = hasRussianText(plainTarget);
  const ruDisplay = isRu ? applyOfflineRussianStress(rawTarget) : rawTarget;

  return {
    cardId: card.id,
    ru: plainTarget || rawTarget,
    ruDisplay,
    meaning: primaryMeaning || rawTarget,
    altMeaning,
    note: card.note,
    isRussian: isRu,
  };
}

/**
 * Prioritizes weaker (<100% memory) cards with light randomization so games
 * focus on words the user still needs to master, and pads/cycles cleanly to `needed`.
 */
export function selectCardsForGame(
  cards: CustomFlashcard[],
  needed: number,
  options?: {requireSingleWord?: boolean; requireMultiSyllable?: boolean}
): CustomFlashcard[] {
  if (cards.length === 0) return [];

  let pool = cards.filter((c) => {
    const resolved = resolveCardGameSides(c);
    if (!resolved.ru || !resolved.meaning) return false;
    if (options?.requireSingleWord) {
      const cleanWord = resolved.ru.replace(/[^а-яА-ЯёЁa-zA-Z-]/g, '');
      if (!cleanWord || cleanWord.length < 2) return false;
    }
    if (options?.requireMultiSyllable) {
      const firstWord = resolved.ru.split(/\s+/)[0]?.replace(/[^а-яА-ЯёЁ]/g, '') ?? '';
      const stressed = applyOfflineRussianStress(firstWord);
      if (countVowels(firstWord) < 2 || getStressedVowelIndex(stressed) < 0) return false;
    }
    return true;
  });

  if (pool.length === 0) {
    pool = [...cards];
  }

  // Group into learning (<85%) vs mastered (>=85%), shuffle within buckets
  const weak = pool
    .filter((c) => getCardMemoryState(c).memoryPct < 85)
    .sort(() => Math.random() - 0.5)
    .sort((a, b) => {
      const diff = getCardMemoryState(a).memoryPct - getCardMemoryState(b).memoryPct;
      return Math.abs(diff) <= 15 ? 0 : diff;
    });

  const strong = pool
    .filter((c) => getCardMemoryState(c).memoryPct >= 85)
    .sort(() => Math.random() - 0.5);

  const ordered = [...weak, ...strong];
  const out: CustomFlashcard[] = [];
  let idx = 0;
  while (out.length < needed && ordered.length > 0) {
    out.push(ordered[idx % ordered.length]);
    idx++;
  }
  return out;
}

export function buildFlashcardWordItems(
  cards: CustomFlashcard[],
  needed: number,
  uiLang: UILanguage = 'ru',
  options?: {requireSingleWord?: boolean; requireMultiSyllable?: boolean}
): FlashcardGameItem[] {
  return selectCardsForGame(cards, needed, options).map((c) => resolveCardGameSides(c, uiLang));
}

export function extractSpellableWord(text: string): string {
  const words = stripStress(text)
    .split(/\s+/)
    .map((w) => w.replace(/[^а-яА-ЯёЁ]/g, ''))
    .filter((w) => w.length >= 2);
  if (words.length === 0) return stripStress(text).replace(/[^а-яА-ЯёЁa-zA-Z]/g, '');
  // Pick the most substantial Russian word in the card
  return words.sort((a, b) => b.length - a.length)[0];
}

export function extractDecoyWordsFromCards(
  cards: CustomFlashcard[],
  excludeLower: string,
  count: number
): string[] {
  const bag = new Set<string>();
  for (const c of cards) {
    const side = resolveCardGameSides(c);
    const word = extractSpellableWord(side.ru);
    if (word && word.length >= 2 && word.toLowerCase() !== excludeLower) {
      bag.add(word);
    }
  }
  return Array.from(bag).sort(() => Math.random() - 0.5).slice(0, count);
}

export interface FlashcardVerseStub extends BibleVerseItem {
  cardId: string;
}

export function flashcardsToVerseStubs(
  cards: CustomFlashcard[],
  needed: number,
  uiLang: UILanguage = 'ru'
): FlashcardVerseStub[] {
  const items = buildFlashcardWordItems(cards, needed, uiLang);
  return items.map((item, i) => ({
    cardId: item.cardId,
    book: 0,
    chapter: 1,
    verse: i + 1,
    ruText: item.ruDisplay,
    ruTokens: item.ru
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => ({
        raw: w,
        clean: w.replace(/[^а-яА-ЯёЁa-zA-Z]/g, ''),
        leadingPunct: '',
        trailingPunct: '',
      })),
    parallelText: item.meaning,
    parallelDir: 'ltr',
  }));
}
