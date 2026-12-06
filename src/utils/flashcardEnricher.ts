import {detectDominantScript, hasRussianText, ParsedFlashcardDraft} from './flashcardParser';
import {applyStressToSentence, stripStress} from './russianLinguistics';

export interface FlashcardEnrichInput {
  front: string;
  back: string;
  thirdLang?: string;
  note?: string;
}

const RU_VOWEL_RE = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/g;

function countRuVowels(word: string): number {
  const m = word.match(RU_VOWEL_RE);
  return m ? m.length : 0;
}

/**
 * Normalizes multi-syllable Russian stress locally using the verified offline lexicon &
 * morphological rules without fabricating guesses on unknown words.
 */
export function applyOfflineRussianStress(text: string): string {
  if (!hasRussianText(text)) return text;
  return applyStressToSentence(text);
}

/**
 * Checks whether any multi-syllable, non-`ё` Russian word in `text` is still missing an acute stress mark.
 */
export function hasUnstressedRussianWord(text: string): boolean {
  if (!hasRussianText(text)) return false;
  const words = text.match(/[а-яА-ЯёЁ\u0301]+/g) ?? [];
  for (const w of words) {
    if (w.includes('\u0301')) continue;
    if (/[ёЁ]/.test(w)) continue;
    if (countRuVowels(w) >= 2) return true;
  }
  return false;
}

/**
 * Returns true if card pairs Russian + Chinese or Russian + English and lacks `thirdLang`.
 */
export function needsBridgeThirdLang(card: FlashcardEnrichInput): boolean {
  if (card.thirdLang?.trim()) return false;
  const sFront = detectDominantScript(card.front);
  const sBack = detectDominantScript(card.back);
  const isRuZh =
    (sFront === 'cyrillic' && sBack === 'cjk') || (sFront === 'cjk' && sBack === 'cyrillic');
  const isRuEn =
    (sFront === 'cyrillic' && sBack === 'latin') || (sFront === 'latin' && sBack === 'cyrillic');
  return isRuZh || isRuEn;
}

/**
 * Returns true if a standalone Russian word/phrase has no translation yet (`back` is empty).
 */
export function needsFullTranslation(card: FlashcardEnrichInput): boolean {
  return !card.back.trim() && hasRussianText(card.front);
}

/**
 * Enriches flashcard drafts in chunks:
 * 1) Applies verified local Russian stress marks immediately.
 * 2) Sends any cards needing Russian orthoepic stress, lone Russian auto-translation (ZH + EN),
 *    or RU+ZH -> EN / RU+EN -> ZH bridge translation to `/api/gemini/flashcard-enrich`.
 */
export async function enrichFlashcardDrafts<T extends FlashcardEnrichInput>(
  drafts: T[]
): Promise<{items: T[]; enrichedWithAi: boolean}> {
  // Step 1: instant local baseline stress
  const baseline = drafts.map((d) => ({
    ...d,
    front: applyOfflineRussianStress(d.front),
    back: applyOfflineRussianStress(d.back),
  }));

  const targetIndices: number[] = [];
  for (let i = 0; i < baseline.length; i++) {
    const item = baseline[i];
    if (
      hasUnstressedRussianWord(item.front) ||
      hasUnstressedRussianWord(item.back) ||
      needsBridgeThirdLang(item) ||
      needsFullTranslation(item)
    ) {
      targetIndices.push(i);
    }
  }

  if (targetIndices.length === 0 || typeof fetch === 'undefined') {
    return {items: baseline, enrichedWithAi: false};
  }

  const CHUNK_SIZE = 35;
  let enrichedWithAi = false;

  for (let start = 0; start < targetIndices.length; start += CHUNK_SIZE) {
    const sliceIndices = targetIndices.slice(start, start + CHUNK_SIZE);
    const payload = sliceIndices.map((idx) => ({
      front: baseline[idx].front,
      back: baseline[idx].back,
      thirdLang: baseline[idx].thirdLang ?? '',
      note: baseline[idx].note ?? '',
    }));

    try {
      const resp = await fetch('/api/gemini/flashcard-enrich', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({items: payload}),
      });
      if (!resp.ok) continue;
      const data = (await resp.json()) as {items?: Array<Partial<ParsedFlashcardDraft>>};
      if (!Array.isArray(data.items)) continue;

      enrichedWithAi = true;
      for (let j = 0; j < sliceIndices.length; j++) {
        const origIdx = sliceIndices[j];
        const aiItem = data.items[j];
        if (!aiItem) continue;
        const current = baseline[origIdx];

        const nextFront =
          typeof aiItem.front === 'string' &&
          stripStress(aiItem.front).toLowerCase() === stripStress(current.front).toLowerCase()
            ? aiItem.front.trim()
            : current.front;

        const nextBack =
          !current.back.trim() && typeof aiItem.back === 'string' && aiItem.back.trim()
            ? aiItem.back.trim()
            : typeof aiItem.back === 'string' &&
                stripStress(aiItem.back).toLowerCase() === stripStress(current.back).toLowerCase()
              ? aiItem.back.trim()
              : current.back;

        const nextThird =
          current.thirdLang?.trim() ||
          (typeof aiItem.thirdLang === 'string' && aiItem.thirdLang.trim()
            ? aiItem.thirdLang.trim()
            : undefined);

        const nextNote =
          current.note?.trim() ||
          (typeof aiItem.note === 'string' && aiItem.note.trim() ? aiItem.note.trim() : undefined);

        baseline[origIdx] = {
          ...current,
          front: nextFront,
          back: nextBack,
          thirdLang: nextThird,
          note: nextNote,
        };
      }
    } catch {
      // Fall back gracefully to offline baseline stress without failing card creation
    }
  }

  return {items: baseline, enrichedWithAi};
}
