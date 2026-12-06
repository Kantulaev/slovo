import {gunzipSync} from 'fflate';

const ACUTE = '\u0301';
const LOCAL_LEARNED_STRESS_KEY = 'slovo_learned_ru_stress_v1';
const MAX_LEARNED_STRESS = 3000;

let runtimeStressMap: Record<string, number> | null = null;
let loadPromise: Promise<Record<string, number>> | null = null;
let learnedStressMap: Record<string, number> | null = null;
const onLoadedListeners = new Set<() => void>();

function loadLearnedStressMap(): Record<string, number> {
  if (learnedStressMap) return learnedStressMap;
  learnedStressMap = {};
  if (typeof localStorage === 'undefined') return learnedStressMap;
  try {
    const raw = localStorage.getItem(LOCAL_LEARNED_STRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= k.length) {
            learnedStressMap[k] = v;
          }
        }
      }
    }
  } catch {
    // Ignore storage read error
  }
  return learnedStressMap;
}

function persistLearnedStressMap(): void {
  if (!learnedStressMap || typeof localStorage === 'undefined') return;
  try {
    const entries = Object.entries(learnedStressMap);
    if (entries.length > MAX_LEARNED_STRESS) {
      const trimmed: Record<string, number> = {};
      for (const [k, v] of entries.slice(entries.length - MAX_LEARNED_STRESS)) {
        trimmed[k] = v;
      }
      learnedStressMap = trimmed;
    }
    localStorage.setItem(LOCAL_LEARNED_STRESS_KEY, JSON.stringify(learnedStressMap));
  } catch {
    // Ignore storage quota error
  }
}

export function onRuntimeStressDictLoaded(cb: () => void): () => void {
  onLoadedListeners.add(cb);
  return () => {
    onLoadedListeners.delete(cb);
  };
}

/**
 * Looks up a plain lowercase Russian word (no acute mark) in the runtime
 * 78k+ offline dictionary or locally learned Wiktionary/AI stress cache.
 * Returns 1-based char index where U+0301 belongs, or 0 if not present.
 */
export function lookupRuntimeStressIndex(plainLower: string): number {
  const learned = loadLearnedStressMap();
  const lIdx = learned[plainLower];
  if (typeof lIdx === 'number' && lIdx > 0) return lIdx;
  if (runtimeStressMap) {
    const rIdx = runtimeStressMap[plainLower];
    if (typeof rIdx === 'number' && rIdx > 0) return rIdx;
  }
  return 0;
}

/**
 * Persists a newly discovered stressed Russian word (e.g. from Wiktionary or Gemini)
 * into the local offline stress cache so future lookups are 0ms and 100% offline.
 */
export function recordLearnedRussianStressWord(stressedWord: string): void {
  const low = stressedWord.toLowerCase();
  const acuteIdx = low.indexOf(ACUTE);
  if (acuteIdx <= 0 || low.lastIndexOf(ACUTE) !== acuteIdx) return;
  const plain = low.replace(/\u0301/g, '');
  if (!plain || plain.includes('ё') || acuteIdx > plain.length) return;
  const map = loadLearnedStressMap();
  if (map[plain] === acuteIdx) return;
  map[plain] = acuteIdx;
  persistLearnedStressMap();
}

/**
 * Lazily fetches & decompresses `/data/ru-stress-dict.json.gz` (~280 KB, 78k+ Russian wordforms)
 * using Safari-safe `fflate.gunzipSync`. Safe to call multiple times (single flight).
 */
export async function loadRussianStressDictionary(): Promise<Record<string, number>> {
  if (runtimeStressMap) return runtimeStressMap;
  if (typeof fetch === 'undefined') return {};
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const resp = await fetch('/data/ru-stress-dict.json.gz');
      if (!resp.ok) return {};
      const buf = new Uint8Array(await resp.arrayBuffer());
      // Support servers that transparently serve uncompressed JSON or raw gzipped bytes
      let jsonText: string;
      if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
        const inflated = gunzipSync(buf);
        jsonText = new TextDecoder().decode(inflated);
      } else {
        jsonText = new TextDecoder().decode(buf);
      }
      const parsed = JSON.parse(jsonText) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        runtimeStressMap = parsed as Record<string, number>;
        for (const cb of onLoadedListeners) {
          try {
            cb();
          } catch {
            // Ignore listener errors
          }
        }
        return runtimeStressMap;
      }
    } catch {
      // Allow retry if network failed transiently
      loadPromise = null;
    }
    return {};
  })();

  return loadPromise;
}
