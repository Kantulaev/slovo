import {detectDominantScript, hasRussianText, ParsedFlashcardDraft} from './flashcardParser';
import {applyStressToSentence, stripStress} from './russianLinguistics';
import {loadRussianStressDictionary, recordLearnedRussianStressWord} from './russianStressDict';

export interface FlashcardEnrichInput {
  front: string;
  back: string;
  thirdLang?: string;
  note?: string;
}

export interface FlashcardEnrichProgress {
  done: number;
  total: number;
  stage: 'dict' | 'ai' | 'stress' | 'translate';
}

const RU_VOWEL_RE = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/g;
const ACUTE = '\u0301';
const TX_CACHE_KEY = 'slovo_fc_tx_cache_v1';
const MAX_TX_CACHE = 3000;

let txCacheMem: Record<string, string> | null = null;
let geminiEndpointDead = false;

function countRuVowels(word: string): number {
  const m = word.match(RU_VOWEL_RE);
  return m ? m.length : 0;
}

function getTxCache(): Record<string, string> {
  if (txCacheMem) return txCacheMem;
  txCacheMem = {};
  if (typeof localStorage === 'undefined') return txCacheMem;
  try {
    const raw = localStorage.getItem(TX_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof v === 'string' && v.trim()) {
            txCacheMem[k] = v;
          }
        }
      }
    }
  } catch {
    // Ignore storage read error
  }
  return txCacheMem;
}

function setTxCache(key: string, val: string): void {
  const clean = val.trim();
  if (!clean) return;
  const cache = getTxCache();
  cache[key] = clean;
  if (typeof localStorage === 'undefined') return;
  try {
    const entries = Object.entries(cache);
    if (entries.length > MAX_TX_CACHE) {
      const trimmed: Record<string, string> = {};
      for (const [k, v] of entries.slice(entries.length - MAX_TX_CACHE)) {
        trimmed[k] = v;
      }
      txCacheMem = trimmed;
    }
    localStorage.setItem(TX_CACHE_KEY, JSON.stringify(txCacheMem));
  } catch {
    // Ignore storage quota error
  }
}

/**
 * Normalizes multi-syllable Russian stress locally using the 80k+ offline lexicon,
 * learned Wiktionary cache, and strict morphological rules.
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
    if (w.includes(ACUTE)) continue;
    if (/[ёЁ]/.test(w)) continue;
    if (w.length >= 2 && w === w.toUpperCase() && !/[а-яё]/.test(w)) continue;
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

function applyWordCasePattern(origWord: string, stressedLower: string): string {
  const acutePos = stressedLower.indexOf(ACUTE);
  if (acutePos <= 0) return origWord;
  const plain = stripStress(origWord);
  const idx = acutePos - 1;
  if (idx < 0 || idx >= plain.length) return origWord;
  return plain.slice(0, idx + 1) + ACUTE + plain.slice(idx + 1);
}

/**
 * Batch-queries free CORS-enabled `ru.wiktionary.org` API (up to 40 words per call)
 * to discover exact dictionary Russian acute stress marks for any words missing locally.
 */
async function fetchWiktionaryRussianStressMap(wordsLower: string[]): Promise<Map<string, string>> {
  const resolved = new Map<string, string>();
  if (wordsLower.length === 0 || typeof fetch === 'undefined') return resolved;

  const unique = Array.from(new Set(wordsLower.map((w) => w.trim().toLowerCase()).filter(Boolean)));
  const CHUNK = 35;

  for (let i = 0; i < unique.length; i += CHUNK) {
    const batch = unique.slice(i, i + CHUNK);
    const url =
      'https://ru.wiktionary.org/w/api.php?action=query&redirects=1&prop=revisions&rvprop=content&rvslots=main&format=json&origin=*&titles=' +
      encodeURIComponent(batch.join('|'));

    try {
      const resp = await fetch(url, {signal: AbortSignal.timeout(9000)});
      if (!resp.ok) continue;
      const data = (await resp.json()) as {
        query?: {
          redirects?: Array<{from?: string; to?: string}>;
          normalized?: Array<{from?: string; to?: string}>;
          pages?: Record<
            string,
            {
              title?: string;
              revisions?: Array<{slots?: {main?: {'*'?: string}}}>;
            }
          >;
        };
      };

      const pages = Object.values(data?.query?.pages ?? {});
      const titleToTarget = new Map<string, string[]>();
      for (const w of batch) {
        titleToTarget.set(w, [w]);
      }
      for (const norm of data?.query?.normalized ?? []) {
        if (norm.from && norm.to) {
          const list = titleToTarget.get(norm.to.toLowerCase()) ?? [];
          list.push(norm.from.toLowerCase());
          titleToTarget.set(norm.to.toLowerCase(), list);
        }
      }
      for (const redir of data?.query?.redirects ?? []) {
        if (redir.from && redir.to) {
          const fromKey = redir.from.toLowerCase();
          const toKey = redir.to.toLowerCase();
          const prev = titleToTarget.get(fromKey) ?? [fromKey];
          const existing = titleToTarget.get(toKey) ?? [toKey];
          titleToTarget.set(toKey, Array.from(new Set([...existing, ...prev])));
        }
      }

      for (const page of pages) {
        const rawContent = page.revisions?.[0]?.slots?.main?.['*'] ?? '';
        if (!rawContent) continue;
        const content = rawContent.replace(/&#(?:769|x0?301);/gi, ACUTE);
        const pageTitleLower = (page.title ?? '').toLowerCase();
        const candidateKeys = new Set<string>(titleToTarget.get(pageTitleLower) ?? []);
        if (pageTitleLower) candidateKeys.add(pageTitleLower);

        // Extract all single-stressed Cyrillic tokens inside page markup
        const stressedTokens = content.match(/[а-яА-ЯёЁ]+\u0301[а-яА-ЯёЁ\u0301]*/g) ?? [];
        for (const tok of stressedTokens) {
          const low = tok.toLowerCase();
          if (low.indexOf(ACUTE) !== low.lastIndexOf(ACUTE)) continue;
          const plain = low.replace(/\u0301/g, '');
          if (candidateKeys.has(plain) && !resolved.has(plain)) {
            resolved.set(plain, low);
            recordLearnedRussianStressWord(low);
          }
          // Also cache extra inflected stressed forms seen on this Wiktionary page if requested
          if (batch.includes(plain) && !resolved.has(plain)) {
            resolved.set(plain, low);
            recordLearnedRussianStressWord(low);
          }
        }
      }
    } catch {
      // Ignore transient Wiktionary network errors
    }
  }

  return resolved;
}

function applyResolvedStressMapToText(text: string, stressMap: Map<string, string>): string {
  if (!hasRussianText(text) || stressMap.size === 0) return text;
  return text.replace(/[а-яА-ЯёЁ\u0301]+/g, (tok) => {
    if (tok.includes(ACUTE) || /[ёЁ]/.test(tok)) return tok;
    const plain = stripStress(tok);
    if (countRuVowels(plain) < 2) return tok;
    const hit = stressMap.get(plain.toLowerCase());
    return hit ? applyWordCasePattern(plain, hit) : tok;
  });
}

function cleanTranslatedOutput(raw: string): string {
  return raw
    .replace(/^[(（]\s*\d+\s*[)）]\s*/, '')
    .replace(/^[-–—•·]\s+/, '')
    .replace(/[;；]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNumberedBatchResponse(rawText: string, expectedCount: number): string[] {
  const results = new Array<string>(expectedCount).fill('');
  const markerRe = /[(（]\s*(\d+)\s*[)）]/g;
  const matches: Array<{num: number; start: number; end: number}> = [];
  let m: RegExpExecArray | null;
  while ((m = markerRe.exec(rawText)) !== null) {
    const num = Number(m[1]);
    if (Number.isInteger(num) && num >= 1 && num <= expectedCount) {
      matches.push({num, start: m.index, end: m.index + m[0].length});
    }
  }
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].start : rawText.length;
    const val = cleanTranslatedOutput(rawText.slice(cur.end, nextStart));
    if (val && !results[cur.num - 1]) {
      results[cur.num - 1] = val;
    }
  }
  return results;
}

async function fetchMyMemorySingle(text: string, sl: string, tl: string): Promise<string> {
  const clean = text.trim();
  if (!clean || typeof fetch === 'undefined') return '';
  const url =
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}` +
    `&langpair=${encodeURIComponent(`${sl}|${tl}`)}` +
    `&de=${encodeURIComponent('app@thewordslovo.web.app')}`;
  try {
    const resp = await fetch(url, {signal: AbortSignal.timeout(8000)});
    if (!resp.ok) return '';
    const json = (await resp.json()) as {
      responseStatus?: number;
      responseData?: {translatedText?: string};
    };
    const out = cleanTranslatedOutput(json?.responseData?.translatedText ?? '');
    if (!out || /MYMEMORY WARNING/i.test(out)) return '';
    return out;
  } catch {
    return '';
  }
}

async function fetchGtxSingle(text: string, sl: string, tl: string): Promise<string> {
  const clean = text.trim();
  if (!clean || typeof fetch === 'undefined') return '';
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx` +
    `&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(clean)}`;
  try {
    const resp = await fetch(url, {signal: AbortSignal.timeout(7000)});
    if (!resp.ok) return '';
    const json = (await resp.json()) as unknown[];
    if (!Array.isArray(json) || !Array.isArray(json[0])) return '';
    const parts: string[] = [];
    for (const seg of json[0] as unknown[]) {
      if (Array.isArray(seg) && typeof seg[0] === 'string') {
        parts.push(seg[0]);
      }
    }
    return cleanTranslatedOutput(parts.join(''));
  } catch {
    return '';
  }
}

/**
 * Translates an array of unique strings via MyMemory numbered batch calls
 * (`(1) w1\n(2) w2...`) with persistent localStorage caching and automatic fallback.
 */
async function translateBatchFree(
  sourceTexts: string[],
  sl: string,
  tl: string,
  onBatchDone?: (count: number) => void
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (sourceTexts.length === 0 || typeof fetch === 'undefined') return result;

  const cache = getTxCache();
  const missing: string[] = [];
  for (const raw of sourceTexts) {
    const clean = raw.trim();
    if (!clean) continue;
    const cacheKey = `${sl}|${tl}|${clean.toLowerCase()}`;
    const hit = cache[cacheKey];
    if (hit) {
      result.set(clean, hit);
    } else if (!missing.includes(clean)) {
      missing.push(clean);
    }
  }

  if (missing.length === 0) {
    onBatchDone?.(sourceTexts.length);
    return result;
  }

  // Build URL-encoded byte-safe chunks <= 1100 encoded chars (typically 12-18 items/call)
  const chunks: string[][] = [];
  let curChunk: string[] = [];
  let curLen = 0;

  for (const item of missing) {
    const line = `(${curChunk.length + 1}) ${item}`;
    const lineCost = encodeURIComponent(line).length + 4;
    if (curChunk.length > 0 && (curLen + lineCost > 1100 || curChunk.length >= 16)) {
      chunks.push(curChunk);
      curChunk = [item];
      curLen = encodeURIComponent(`(1) ${item}`).length;
    } else {
      curChunk.push(item);
      curLen += lineCost;
    }
  }
  if (curChunk.length > 0) chunks.push(curChunk);

  const CONCURRENCY = 4;
  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const wave = chunks.slice(i, i + CONCURRENCY);
    await Promise.all(
      wave.map(async (chunk) => {
        const numberedQuery = chunk.map((w, idx) => `(${idx + 1}) ${w}`).join('\n');
        const url =
          `https://api.mymemory.translated.net/get?q=${encodeURIComponent(numberedQuery)}` +
          `&langpair=${encodeURIComponent(`${sl}|${tl}`)}` +
          `&de=${encodeURIComponent('app@thewordslovo.web.app')}`;
        let parsed: string[] = new Array<string>(chunk.length).fill('');
        try {
          const resp = await fetch(url, {signal: AbortSignal.timeout(9500)});
          if (resp.ok) {
            const json = (await resp.json()) as {
              responseData?: {translatedText?: string};
            };
            const tx = json?.responseData?.translatedText ?? '';
            if (tx && !/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(tx)) {
              parsed = parseNumberedBatchResponse(tx, chunk.length);
            }
          }
        } catch {
          // Will fall back to individual misses below
        }

        for (let k = 0; k < chunk.length; k++) {
          const src = chunk[k];
          let translated = parsed[k];
          if (!translated || translated.toLowerCase() === src.toLowerCase()) {
            translated = await fetchMyMemorySingle(src, sl, tl);
          }
          if (!translated || translated.toLowerCase() === src.toLowerCase()) {
            translated = await fetchGtxSingle(src, sl, tl);
          }
          if (translated && translated.toLowerCase() !== src.toLowerCase()) {
            result.set(src, translated);
            setTxCache(`${sl}|${tl}|${src.toLowerCase()}`, translated);
          }
        }
        onBatchDone?.(chunk.length);
      })
    );
  }

  return result;
}

/**
 * Enriches flashcard drafts reliably across BOTH backend (Gemini) and static Firebase Hosting
 * (80k+ offline Russian stress dictionary + morphological rules + CORS Wiktionary + MyMemory batch translation):
 * 1) Loads the 78k+ offline Russian stress dictionary and applies instant verified stresses.
 * 2) Tries `/api/gemini/flashcard-enrich` when Express/Gemini JSON backend is active.
 * 3) Automatically runs free unlimited client-side Wiktionary stress lookup & MyMemory batch translation
 *    for every remaining unstressed Russian word, lone Russian entry, or missing 3rd-language bridge.
 */
export async function enrichFlashcardDrafts<T extends FlashcardEnrichInput>(
  drafts: T[],
  onProgress?: (info: FlashcardEnrichProgress) => void
): Promise<{items: T[]; enrichedWithAi: boolean}> {
  onProgress?.({done: 0, total: drafts.length, stage: 'dict'});

  // Step 1: Ensure 78k+ offline stress dictionary is loaded, then stress locally
  await loadRussianStressDictionary();

  const baseline: T[] = drafts.map((d) => ({
    ...d,
    front: applyOfflineRussianStress(d.front),
    back: applyOfflineRussianStress(d.back),
  }));

  const needAiOrApi = (): number[] => {
    const idxs: number[] = [];
    for (let i = 0; i < baseline.length; i++) {
      const item = baseline[i];
      if (
        hasUnstressedRussianWord(item.front) ||
        hasUnstressedRussianWord(item.back) ||
        needsBridgeThirdLang(item) ||
        needsFullTranslation(item)
      ) {
        idxs.push(i);
      }
    }
    return idxs;
  };

  let targetIndices = needAiOrApi();
  if (targetIndices.length === 0 || typeof fetch === 'undefined') {
    onProgress?.({done: drafts.length, total: drafts.length, stage: 'dict'});
    return {items: baseline, enrichedWithAi: false};
  }

  let enrichedWithRemote = false;

  // Step 2: Optional Gemini server enrichment (gracefully skips if on Firebase static hosting)
  if (!geminiEndpointDead) {
    const CHUNK_SIZE = 75;
    let processed = 0;
    onProgress?.({done: 0, total: targetIndices.length, stage: 'ai'});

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
          signal: AbortSignal.timeout(15000),
        });
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (!contentType.includes('application/json')) {
          // Running on static Firebase Hosting where /api/* serves index.html
          geminiEndpointDead = true;
          break;
        }
        if (!resp.ok) {
          if (resp.status === 404 || resp.status === 503) {
            geminiEndpointDead = true;
            break;
          }
          continue;
        }
        const data = (await resp.json()) as {items?: Array<Partial<ParsedFlashcardDraft>>};
        if (!Array.isArray(data.items)) continue;

        enrichedWithRemote = true;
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

          // Persist discovered Russian stresses locally
          for (const side of [nextFront, nextBack]) {
            const toks = side.match(/[а-яА-ЯёЁ\u0301]+/g) ?? [];
            for (const t of toks) {
              if (t.includes(ACUTE)) recordLearnedRussianStressWord(t);
            }
          }

          baseline[origIdx] = {
            ...current,
            front: nextFront,
            back: nextBack,
            thirdLang: nextThird,
            note: nextNote,
          };
        }
        processed += sliceIndices.length;
        onProgress?.({done: processed, total: targetIndices.length, stage: 'ai'});
      } catch {
        break;
      }
    }
  }

  // Step 3: Free unlimited client-side Wiktionary stress lookup for any still-unstressed Russian words
  targetIndices = needAiOrApi();
  if (targetIndices.length > 0) {
    const missingRuWords: string[] = [];
    for (const idx of targetIndices) {
      const card = baseline[idx];
      for (const side of [card.front, card.back]) {
        if (!hasRussianText(side)) continue;
        const toks = side.match(/[а-яА-ЯёЁ\u0301]+/g) ?? [];
        for (const t of toks) {
          if (t.includes(ACUTE) || /[ёЁ]/.test(t)) continue;
          if (t.length >= 2 && t === t.toUpperCase() && !/[а-яё]/.test(t)) continue;
          const plain = stripStress(t).toLowerCase();
          if (countRuVowels(plain) >= 2) missingRuWords.push(plain);
        }
      }
    }

    if (missingRuWords.length > 0) {
      onProgress?.({done: 0, total: missingRuWords.length, stage: 'stress'});
      const wikiMap = await fetchWiktionaryRussianStressMap(missingRuWords);
      if (wikiMap.size > 0) {
        enrichedWithRemote = true;
        for (const idx of targetIndices) {
          baseline[idx] = {
            ...baseline[idx],
            front: applyResolvedStressMapToText(baseline[idx].front, wikiMap),
            back: applyResolvedStressMapToText(baseline[idx].back, wikiMap),
          };
        }
      }
    }
  }

  // Step 4: Free unlimited MyMemory batch translation for lone Russian words + RU+ZH->EN / RU+EN->ZH bridges
  targetIndices = needAiOrApi();
  const toRuEn: Array<{idx: number; source: string; targetField: 'thirdLang'}> = [];
  const toRuZh: Array<{idx: number; source: string; targetField: 'back' | 'thirdLang'}> = [];

  for (const idx of targetIndices) {
    const card = baseline[idx];
    if (needsFullTranslation(card)) {
      const src = stripStress(card.front).trim();
      toRuZh.push({idx, source: src, targetField: 'back'});
      if (!card.thirdLang?.trim()) {
        toRuEn.push({idx, source: src, targetField: 'thirdLang'});
      }
      continue;
    }
    if (needsBridgeThirdLang(card)) {
      const sFront = detectDominantScript(card.front);
      const sBack = detectDominantScript(card.back);
      const ruSide = stripStress(sFront === 'cyrillic' ? card.front : card.back).trim();
      const isRuZh =
        (sFront === 'cyrillic' && sBack === 'cjk') || (sFront === 'cjk' && sBack === 'cyrillic');
      if (isRuZh) {
        toRuEn.push({idx, source: ruSide, targetField: 'thirdLang'});
      } else {
        toRuZh.push({idx, source: ruSide, targetField: 'thirdLang'});
      }
    }
  }

  const totalTxTasks = toRuEn.length + toRuZh.length;
  if (totalTxTasks > 0) {
    let txDone = 0;
    onProgress?.({done: 0, total: totalTxTasks, stage: 'translate'});

    const bumpProgress = (n: number) => {
      txDone = Math.min(totalTxTasks, txDone + n);
      onProgress?.({done: txDone, total: totalTxTasks, stage: 'translate'});
    };

    const [enMap, zhMap] = await Promise.all([
      translateBatchFree(
        toRuEn.map((t) => t.source),
        'ru',
        'en',
        bumpProgress
      ),
      translateBatchFree(
        toRuZh.map((t) => t.source),
        'ru',
        'zh-CN',
        bumpProgress
      ),
    ]);

    for (const task of toRuZh) {
      const tx = zhMap.get(task.source);
      if (!tx) continue;
      enrichedWithRemote = true;
      if (task.targetField === 'back' && !baseline[task.idx].back.trim()) {
        baseline[task.idx] = {...baseline[task.idx], back: tx};
      } else if (task.targetField === 'thirdLang' && !baseline[task.idx].thirdLang?.trim()) {
        baseline[task.idx] = {...baseline[task.idx], thirdLang: tx};
      }
    }

    for (const task of toRuEn) {
      const tx = enMap.get(task.source);
      if (!tx) continue;
      enrichedWithRemote = true;
      if (!baseline[task.idx].thirdLang?.trim()) {
        baseline[task.idx] = {...baseline[task.idx], thirdLang: tx};
      }
    }
  }

  onProgress?.({done: drafts.length, total: drafts.length, stage: 'translate'});
  return {items: baseline, enrichedWithAi: enrichedWithRemote};
}
