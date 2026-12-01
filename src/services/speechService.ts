import {stripStress, evaluatePronunciation, PronunciationWordEval} from '../utils/russianLinguistics';
import {computeKaraokeWordEndFractions, getActiveKaraokeWordIndex} from '../utils/studyEnhancements';
import {getCachedAudio, putCachedAudio} from '../db/dexieDb';
import {EdgeVoiceId, TtsEngine} from '../types';

export interface EdgeWordBoundary {
  offsetMs: number;
  durationMs: number;
  text: string;
}

export interface TtsSpeakOptions {
  rate?: number;
  voiceName?: string;
  engine?: TtsEngine;
  edgeVoice?: EdgeVoiceId;
  geminiVoice?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  slow?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onWordIndex?: (wordIndex: number) => void;
}

let audioPlayedListener: (() => void) | null = null;
export function setAudioPlayedListener(fn: (() => void) | null): void {
  audioPlayedListener = fn;
}

let defaultEdgeVoice: EdgeVoiceId = 'ru-RU-SvetlanaNeural';
export function setDefaultEdgeVoice(v: EdgeVoiceId): void {
  defaultEdgeVoice = v;
}

let customEdgeTtsUrl = '';
export function setCustomEdgeTtsUrl(url?: string): void {
  const next = (url ?? '').trim().replace(/\/+$/, '');
  if (next !== customEdgeTtsUrl) {
    customEdgeTtsUrl = next;
    edgeBackendUnavailableUntil = 0;
  }
}

const DEFAULT_EDGE_TTS_WORKER_URL = 'https://edge-tts.kantulaev.workers.dev';

export function getEdgeTtsEndpoint(): string {
  if (customEdgeTtsUrl) return customEdgeTtsUrl;
  const envUrl = (import.meta as unknown as {env?: Record<string, string | undefined>}).env?.VITE_EDGE_TTS_URL;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');
  return DEFAULT_EDGE_TTS_WORKER_URL;
}

// Safari / WebKit detection for audio & speechSynthesis quirks
const isWebKitSafari = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /AppleWebKit/i.test(ua) && !/Chrome|CriOS|Android|Edg/i.test(ua);
};

// Shared singleton AudioContext unlocked synchronously on user gesture (critical for iOS Safari!)
let sharedAudioCtx: AudioContext | null = null;
let audioUnlocked = false;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeKaraokeRaf = 0;
let activeFallbackTimer: number | null = null;
let activeWatchdogTimer: number | null = null;
let activeSpeakToken = 0;

// In-memory LRU caches for instant replay (decoded AudioBuffers + raw base64/mime + word boundaries)
const decodedBufferCache = new Map<string, AudioBuffer>();
const rawAudioCache = new Map<string, {base64: string; mimeType: string; boundaries?: EdgeWordBoundary[]}>();
const wordBoundaryCache = new Map<string, EdgeWordBoundary[]>();
const MAX_AUDIO_CACHE = 90;
let geminiTtsCooldownUntil = 0;
let edgeBackendUnavailableUntil = 0;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

/**
 * Unlocks iOS / iPadOS / macOS Safari Web Audio synchronously inside a user gesture.
 * Calling this before async fetches guarantees Gemini TTS plays on iPhone without NotAllowedError.
 */
export function unlockSafariAudio(): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (!audioUnlocked) {
    try {
      const silent = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
      audioUnlocked = true;
    } catch {
      // Safe no-op if still locked
    }
  }
}

// Automatically prime Safari audio on the very first touch or tap anywhere in the app
if (typeof window !== 'undefined') {
  const prime = () => {
    unlockSafariAudio();
    window.removeEventListener('pointerdown', prime);
    window.removeEventListener('touchstart', prime);
    window.removeEventListener('keydown', prime);
  };
  window.addEventListener('pointerdown', prime, {passive: true});
  window.addEventListener('touchstart', prime, {passive: true});
  window.addEventListener('keydown', prime, {passive: true});
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function decodeAudioSafe(ctx: AudioContext, buf: ArrayBuffer): Promise<AudioBuffer> {
  // Older Safari versions expect callback signature on decodeAudioData
  return new Promise((resolve, reject) => {
    try {
      const maybePromise = ctx.decodeAudioData(
        buf.slice(0),
        (decoded) => resolve(decoded),
        (err) => reject(err ?? new Error('decodeAudioData failed'))
      );
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve).catch(reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

function clearPlaybackTimers() {
  if (activeKaraokeRaf) {
    cancelAnimationFrame(activeKaraokeRaf);
    activeKaraokeRaf = 0;
  }
  if (activeFallbackTimer !== null) {
    window.clearInterval(activeFallbackTimer);
    activeFallbackTimer = null;
  }
  if (activeWatchdogTimer !== null) {
    window.clearTimeout(activeWatchdogTimer);
    activeWatchdogTimer = null;
  }
}

export function stopSpeech() {
  activeSpeakToken += 1;
  clearPlaybackTimers();

  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // Already stopped
    }
    activeBufferSource = null;
  }

  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.ontimeupdate = null;
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }

  activeUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
  }
}

export function getRussianVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('ru'));
}

function speakWithWebSpeech(text: string, opts: TtsSpeakOptions | undefined, token: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts?.onWordIndex?.(-1);
    opts?.onEnd?.();
    return;
  }

  const synth = window.speechSynthesis;
  const wasSpeaking = synth.speaking || synth.pending;
  if (wasSpeaking) synth.cancel();

  const clean = stripStress(text);
  const words = clean.split(/\s+/).filter(Boolean);
  const wordStarts: number[] = [];
  const regex = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(clean)) !== null) {
    wordStarts.push(m.index);
  }
  const endFractions = computeKaraokeWordEndFractions(words);

  const launch = () => {
    if (token !== activeSpeakToken) return;

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'ru-RU';
    const rate = opts?.slow ? 0.68 : (opts?.rate ?? 0.92);
    utterance.rate = Math.max(0.5, Math.min(1.5, rate));

    const voices = synth.getVoices();
    const preferred =
      (opts?.voiceName && voices.find((v) => v.name === opts.voiceName)) ||
      voices.find(
        (v) =>
          v.lang.toLowerCase().startsWith('ru') &&
          /svetlana|dmitry|dariya|microsoft.*natural|online.*russian/i.test(v.name)
      ) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru') && /milena|yuri|katya|siri|google|irina/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
    if (preferred) utterance.voice = preferred;

    // Keep module reference to avoid Safari/WebKit GC bug cutting off onend
    activeUtterance = utterance;

    let sawBoundary = false;
    let startedAt = 0;

    utterance.onstart = () => {
      if (token !== activeSpeakToken) return;
      startedAt = performance.now();
      opts?.onStart?.();
      if (words.length > 0) opts?.onWordIndex?.(0);

      // Safari iOS often omits onboundary events; fall back to smooth estimated karaoke timing
      if (opts?.onWordIndex && words.length > 1) {
        const estDurationMs = Math.max(900, (clean.length * 78) / rate);
        let lastIdx = 0;
        activeFallbackTimer = window.setInterval(() => {
          if (token !== activeSpeakToken || sawBoundary) {
            if (activeFallbackTimer !== null) {
              window.clearInterval(activeFallbackTimer);
              activeFallbackTimer = null;
            }
            return;
          }
          const progress = Math.min(0.99, (performance.now() - startedAt) / estDurationMs);
          const idx = getActiveKaraokeWordIndex(progress, endFractions);
          if (idx !== lastIdx) {
            lastIdx = idx;
            opts.onWordIndex?.(idx);
          }
        }, 70);
      }
    };

    utterance.onboundary = (event) => {
      if (token !== activeSpeakToken || !opts?.onWordIndex || typeof event.charIndex !== 'number') return;
      sawBoundary = true;
      let idx = 0;
      for (let i = 0; i < wordStarts.length; i++) {
        if (wordStarts[i] <= event.charIndex) idx = i;
        else break;
      }
      opts.onWordIndex(idx);
    };

    let finished = false;
    const finish = () => {
      if (finished || token !== activeSpeakToken) return;
      finished = true;
      clearPlaybackTimers();
      activeUtterance = null;
      opts?.onWordIndex?.(-1);
      opts?.onEnd?.();
    };

    utterance.onend = finish;
    utterance.onerror = finish;

    // iOS Safari safety watchdog: guarantees UI never stays stuck on "Speaking..." if WebKit drops onend
    const estMaxMs = Math.max(4500, Math.round((clean.length * 115) / rate) + 4500);
    activeWatchdogTimer = window.setTimeout(finish, estMaxMs);

    synth.speak(utterance);
  };

  // Safari/WebKit drops speak() if called synchronously in the same tick right after cancel()
  if (wasSpeaking && isWebKitSafari()) {
    window.setTimeout(launch, 25);
  } else {
    launch();
  }
}

/**
 * Plays decoded PCM/WAV through the already-unlocked Web Audio API AudioContext.
 * Works 100% reliably on iPhone/iPad Safari even after an async network fetch,
 * and drives 120Hz/144Hz karaoke highlighting via requestAnimationFrame.
 */
function findWordIdxFromBoundaries(
  elapsedMs: number,
  boundaries: EdgeWordBoundary[],
  fallbackCount: number
): number {
  let idx = 0;
  for (let i = 0; i < boundaries.length; i++) {
    if (elapsedMs >= boundaries[i].offsetMs - 35) {
      idx = i;
    } else {
      break;
    }
  }
  return Math.min(idx, Math.max(0, fallbackCount - 1));
}

function playDecodedBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  clean: string,
  opts: TtsSpeakOptions | undefined,
  slow: boolean,
  token: number,
  boundaries?: EdgeWordBoundary[],
  preserveRate = false
): boolean {
  if (token !== activeSpeakToken) return false;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const playbackRate =
    preserveRate || slow || !opts?.rate || opts.rate === 0.92
      ? 1
      : Math.max(0.65, Math.min(1.3, opts.rate));
  src.playbackRate.value = playbackRate;
  src.connect(ctx.destination);
  activeBufferSource = src;

  const words = clean.split(/\s+/).filter(Boolean);
  const endFractions = computeKaraokeWordEndFractions(words);
  const hasBoundaries = Boolean(boundaries && boundaries.length > 0 && words.length > 0);
  const startTime = ctx.currentTime;
  const totalSec = buffer.duration / playbackRate;
  let lastReportedIdx = -1;

  opts?.onStart?.();
  if (words.length > 0) {
    lastReportedIdx = 0;
    opts?.onWordIndex?.(0);
  }

  if (opts?.onWordIndex && words.length > 1 && totalSec > 0) {
    const tick = () => {
      if (token !== activeSpeakToken || activeBufferSource !== src) return;
      const elapsed = Math.max(0, ctx.currentTime - startTime);
      const idx = hasBoundaries
        ? findWordIdxFromBoundaries(elapsed * 1000 * playbackRate, boundaries!, words.length)
        : getActiveKaraokeWordIndex(Math.min(0.999, elapsed / totalSec), endFractions);
      if (idx !== lastReportedIdx) {
        lastReportedIdx = idx;
        opts.onWordIndex?.(idx);
      }
      if (elapsed < totalSec) {
        activeKaraokeRaf = requestAnimationFrame(tick);
      }
    };
    activeKaraokeRaf = requestAnimationFrame(tick);
  }

  src.onended = () => {
    if (activeBufferSource === src) activeBufferSource = null;
    if (token !== activeSpeakToken) return;
    clearPlaybackTimers();
    opts?.onWordIndex?.(-1);
    opts?.onEnd?.();
  };

  src.start(0);
  return true;
}

async function fetchEdgeTtsPayload(
  clean: string,
  voice: EdgeVoiceId,
  rate: number,
  slow: boolean
): Promise<{base64: string; mimeType: string; boundaries?: EdgeWordBoundary[]} | null> {
  if (Date.now() < edgeBackendUnavailableUntil) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

  const endpoint = getEdgeTtsEndpoint();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? window.setTimeout(() => controller.abort(), 8500) : null;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({text: clean, voice, rate, slow}),
      signal: controller?.signal,
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status === 404 || res.status === 405 || !contentType.includes('application/json')) {
      edgeBackendUnavailableUntil = Date.now() + 10 * 60_000;
      return null;
    }
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.audioBase64) return null;
    return {
      base64: json.audioBase64,
      mimeType: json.mimeType || 'audio/mpeg',
      boundaries: Array.isArray(json.wordBoundaries) ? json.wordBoundaries : undefined,
    };
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
  }
}

async function playRawAudioClip(
  raw: {base64: string; mimeType: string; boundaries?: EdgeWordBoundary[]},
  cacheKey: string,
  clean: string,
  opts: TtsSpeakOptions | undefined,
  slow: boolean,
  token: number,
  preserveRate: boolean
): Promise<boolean> {
  const ctx = getSharedAudioContext();
  if (ctx) {
    try {
      const arrBuf = base64ToArrayBuffer(raw.base64);
      const decoded = await decodeAudioSafe(ctx, arrBuf);
      if (token !== activeSpeakToken) return true;
      if (decodedBufferCache.size >= MAX_AUDIO_CACHE) {
        const oldest = decodedBufferCache.keys().next().value;
        if (oldest) decodedBufferCache.delete(oldest);
      }
      decodedBufferCache.set(cacheKey, decoded);
      if (raw.boundaries) wordBoundaryCache.set(cacheKey, raw.boundaries);
      playDecodedBuffer(ctx, decoded, clean, opts, slow, token, raw.boundaries, preserveRate);
      return true;
    } catch {
      // Fall through to HTMLAudioElement
    }
  }

  const dataUrl = `data:${raw.mimeType};base64,${raw.base64}`;
  const audio = new Audio(dataUrl);
  audio.setAttribute('playsinline', '');
  (audio as unknown as {playsInline?: boolean}).playsInline = true;
  if (!preserveRate && !slow && opts?.rate && opts.rate !== 0.92) {
    audio.playbackRate = Math.max(0.65, Math.min(1.3, opts.rate));
  }
  const words = clean.split(/\s+/).filter(Boolean);
  const endFractions = computeKaraokeWordEndFractions(words);
  let lastReportedIdx = -1;

  audio.ontimeupdate = () => {
    if (token !== activeSpeakToken || !opts?.onWordIndex || !audio.duration || !Number.isFinite(audio.duration)) return;
    const idx = raw.boundaries?.length
      ? findWordIdxFromBoundaries(audio.currentTime * 1000, raw.boundaries, words.length)
      : getActiveKaraokeWordIndex(audio.currentTime / audio.duration, endFractions);
    if (idx !== lastReportedIdx) {
      lastReportedIdx = idx;
      opts.onWordIndex(idx);
    }
  };

  activeAudioEl = audio;
  opts?.onStart?.();
  if (words.length > 0) opts?.onWordIndex?.(0);

  return new Promise<boolean>((resolve) => {
    audio.onended = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (token !== activeSpeakToken) return;
      opts?.onWordIndex?.(-1);
      opts?.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      resolve(false);
    };
    audio.play().then(() => resolve(true)).catch(() => resolve(false));
  });
}

/**
 * Primary Russian TTS orchestrator:
 * - Synchronously unlocks iOS/macOS Safari AudioContext inside user gesture before any await.
 * - Uses free, crisp Microsoft Edge Neural TTS (/api/edge/tts) by default with WordBoundary karaoke sync.
 * - Supports optional Gemini TTS and falls back seamlessly to Web Speech API offline.
 */
export async function speakRussian(
  text: string,
  opts?: TtsSpeakOptions
): Promise<'edge-tts' | 'gemini' | 'web-speech'> {
  // MUST unlock Safari AudioContext synchronously inside user click/tap before any await!
  unlockSafariAudio();
  stopSpeech();
  const token = activeSpeakToken;

  const clean = stripStress(text).trim();
  if (!clean) {
    opts?.onEnd?.();
    return 'web-speech';
  }

  audioPlayedListener?.();

  const engine = opts?.engine ?? 'edge-tts';
  const eVoice: EdgeVoiceId = opts?.edgeVoice ?? defaultEdgeVoice;
  const gVoice = opts?.geminiVoice ?? 'Kore';
  const slow = Boolean(opts?.slow || (opts?.rate !== undefined && opts.rate <= 0.72));
  const effRate = slow ? 0.72 : (opts?.rate ?? 0.95);

  // 1) Primary Free Crisp Microsoft Edge Neural TTS
  if (engine === 'edge-tts') {
    const cacheKey = `edge:${eVoice}:${effRate.toFixed(2)}:${clean}`;
    try {
      const ctx = getSharedAudioContext();
      if (ctx) {
        const cachedBuf = decodedBufferCache.get(cacheKey);
        if (cachedBuf) {
          playDecodedBuffer(ctx, cachedBuf, clean, opts, slow, token, wordBoundaryCache.get(cacheKey), true);
          return 'edge-tts';
        }
      }

      let raw = rawAudioCache.get(cacheKey);
      if (!raw) {
        const idbHit = await getCachedAudio(cacheKey);
        if (token !== activeSpeakToken) return 'edge-tts';
        if (idbHit?.audioBase64) {
          raw = {base64: idbHit.audioBase64, mimeType: idbHit.mimeType || 'audio/mpeg'};
          rawAudioCache.set(cacheKey, raw);
        }
      }

      if (!raw) {
        const fetched = await fetchEdgeTtsPayload(clean, eVoice, effRate, slow);
        if (token !== activeSpeakToken) return 'edge-tts';
        if (fetched) {
          raw = fetched;
          if (rawAudioCache.size >= MAX_AUDIO_CACHE) {
            const oldest = rawAudioCache.keys().next().value;
            if (oldest) rawAudioCache.delete(oldest);
          }
          rawAudioCache.set(cacheKey, raw);
          if (raw.boundaries) wordBoundaryCache.set(cacheKey, raw.boundaries);
          putCachedAudio(cacheKey, raw.base64, raw.mimeType).catch(() => {});
        }
      }

      if (raw) {
        const played = await playRawAudioClip(raw, cacheKey, clean, opts, slow, token, true);
        if (played) return 'edge-tts';
      }
    } catch {
      // Fall through cleanly to Web Speech fallback
    }
  }

  // 2) Optional Gemini TTS
  const preferGemini = engine === 'gemini-auto' && Date.now() >= geminiTtsCooldownUntil;
  if (preferGemini) {
    const cacheKey = `${gVoice}:${slow ? 'slow' : 'norm'}:${clean}`;
    try {
      const ctx = getSharedAudioContext();
      if (ctx) {
        const cachedBuf = decodedBufferCache.get(cacheKey);
        if (cachedBuf) {
          playDecodedBuffer(ctx, cachedBuf, clean, opts, slow, token);
          return 'gemini';
        }
      }

      let raw = rawAudioCache.get(cacheKey);
      if (!raw) {
        const idbHit = await getCachedAudio(cacheKey);
        if (token !== activeSpeakToken) return 'gemini';
        if (idbHit?.audioBase64) {
          raw = {base64: idbHit.audioBase64, mimeType: idbHit.mimeType || 'audio/wav'};
          rawAudioCache.set(cacheKey, raw);
        }
      }

      if (!raw) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new Error('Offline and not in IndexedDB audio cache');
        }
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? window.setTimeout(() => controller.abort(), 7500) : null;
        let res: Response;
        try {
          res = await fetch('/api/gemini/tts', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({text: clean, slow, voiceName: gVoice}),
            signal: controller?.signal,
          });
        } finally {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
        }
        if (token !== activeSpeakToken) return 'gemini';
        if (!res.ok) {
          if (res.status === 429) geminiTtsCooldownUntil = Date.now() + 60 * 60_000;
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (json?.quotaLimited) {
          geminiTtsCooldownUntil = Date.now() + 60 * 60_000;
        }
        if (!json?.audioBase64) {
          speakWithWebSpeech(clean, opts, token);
          return 'web-speech';
        }
        raw = {base64: json.audioBase64, mimeType: json.mimeType || 'audio/wav'};
        if (rawAudioCache.size >= MAX_AUDIO_CACHE) {
          const oldest = rawAudioCache.keys().next().value;
          if (oldest) rawAudioCache.delete(oldest);
        }
        rawAudioCache.set(cacheKey, raw);
        putCachedAudio(cacheKey, raw.base64, raw.mimeType).catch(() => {});
      }

      if (token !== activeSpeakToken) return 'gemini';
      const played = await playRawAudioClip(raw, cacheKey, clean, opts, slow, token, false);
      if (played) return 'gemini';
    } catch {
      if (token !== activeSpeakToken) return 'web-speech';
    }
  }

  speakWithWebSpeech(clean, opts, token);
  return 'web-speech';
}

/**
 * Prefetches upcoming audio clips from IndexedDB or Edge TTS into RAM for instant zero-latency playback.
 */
export function prefetchRussianAudio(
  text: string,
  opts?: {
    engine?: TtsEngine;
    edgeVoice?: EdgeVoiceId;
    geminiVoice?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
    rate?: number;
    slow?: boolean;
  }
): void {
  const engine = opts?.engine ?? 'edge-tts';
  if (engine === 'web-speech') return;
  const clean = stripStress(text).trim();
  if (!clean || clean.length > 600) return;

  const slow = Boolean(opts?.slow || (opts?.rate !== undefined && opts.rate <= 0.72));
  if (engine === 'edge-tts') {
    const eVoice = opts?.edgeVoice ?? defaultEdgeVoice;
    const effRate = slow ? 0.72 : (opts?.rate ?? 0.95);
    const cacheKey = `edge:${eVoice}:${effRate.toFixed(2)}:${clean}`;
    if (rawAudioCache.has(cacheKey) || decodedBufferCache.has(cacheKey)) return;

    getCachedAudio(cacheKey)
      .then(async (existing) => {
        if (existing?.audioBase64) {
          rawAudioCache.set(cacheKey, {base64: existing.audioBase64, mimeType: existing.mimeType || 'audio/mpeg'});
          return;
        }
        const fetched = await fetchEdgeTtsPayload(clean, eVoice, effRate, slow);
        if (fetched) {
          rawAudioCache.set(cacheKey, fetched);
          if (fetched.boundaries) wordBoundaryCache.set(cacheKey, fetched.boundaries);
          putCachedAudio(cacheKey, fetched.base64, fetched.mimeType).catch(() => {});
        }
      })
      .catch(() => {});
    return;
  }

  const gVoice = opts?.geminiVoice ?? 'Kore';
  const cacheKey = `${gVoice}:${slow ? 'slow' : 'norm'}:${clean}`;
  if (rawAudioCache.has(cacheKey) || decodedBufferCache.has(cacheKey)) return;

  getCachedAudio(cacheKey)
    .then((existing) => {
      if (existing?.audioBase64) {
        rawAudioCache.set(cacheKey, {base64: existing.audioBase64, mimeType: existing.mimeType || 'audio/wav'});
      }
    })
    .catch(() => {});
}

// ==================== Speech Recognition & Safari-Safe Audio Recording ====================

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: ((e: {error: string}) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as (new () => SpeechRecognitionInstance) | null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

/**
 * Safari/iPhone-safe MediaRecorder MIME selector.
 * iOS Safari supports 'audio/mp4' (AAC) rather than 'audio/webm'.
 */
export function getSupportedRecordingMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = isWebKitSafari()
    ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
    : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore
    }
  }
  return '';
}

export function startRussianRecognition(handlers: {
  onTranscript: (transcript: string) => void;
  onError: (msg: string) => void;
  onEnd: () => void;
}): (() => void) | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    handlers.onError('unsupported');
    return null;
  }
  const rec = new Ctor();
  rec.lang = 'ru-RU';
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.continuous = false;

  rec.onresult = (event) => {
    let full = '';
    for (let i = 0; i < event.results.length; i++) {
      full += event.results[i][0].transcript + ' ';
    }
    handlers.onTranscript(full.trim());
  };
  rec.onerror = (ev) => {
    handlers.onError(ev.error || 'recognition-error');
  };
  rec.onend = () => {
    handlers.onEnd();
  };

  try {
    rec.start();
    return () => rec.stop();
  } catch {
    handlers.onError('start-failed');
    return null;
  }
}

export interface GeminiPronunciationResult {
  transcript: string;
  score: number;
  feedbackRu: string;
  stressTips: string[];
  words: PronunciationWordEval[];
  source: 'gemini' | 'local';
}

export async function evaluatePronunciationWithGemini(params: {
  targetText: string;
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
}): Promise<GeminiPronunciationResult> {
  try {
    const res = await fetch('/api/gemini/pronunciation', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const localEval = evaluatePronunciation(params.targetText, data.transcript || params.transcript || '');
    const normalizedWords: PronunciationWordEval[] =
      Array.isArray(data.words) && data.words.length > 0
        ? data.words.map((w: {word: string; status: string}) => ({
            word: w.word,
            status: w.status === 'match' || w.status === 'close' || w.status === 'miss' ? w.status : 'close',
          }))
        : localEval.words;

    return {
      transcript: data.transcript || params.transcript || '',
      score: typeof data.score === 'number' ? data.score : localEval.score,
      feedbackRu: data.feedbackRu || 'Wonderful practice! Keep reading in a calm, steady rhythm.',
      stressTips: Array.isArray(data.stressTips) ? data.stressTips : [],
      words: normalizedWords,
      source: 'gemini',
    };
  } catch {
    const transcript = params.transcript || '';
    const local = evaluatePronunciation(params.targetText, transcript);
    return {
      transcript,
      score: local.score,
      feedbackRu:
        local.score >= 80
          ? 'Clear, confident pronunciation! Your Russian words sounded crisp and natural.'
          : 'Great effort! Listen once more and emphasize the stressed vowels.',
      stressTips: [],
      words: local.words,
      source: 'local',
    };
  }
}

export interface GeminiWordInsight {
  lemma: string;
  root: string;
  grammarCase: string;
  shortExplanation: string;
  relatedWords: string[];
}

export async function fetchGeminiWordInsight(
  word: string,
  verseText: string,
  uiLang: string
): Promise<GeminiWordInsight | null> {
  try {
    const res = await fetch('/api/gemini/word-insight', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({word, verseText, uiLang}),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.shortExplanation) return null;
    return data as GeminiWordInsight;
  } catch {
    return null;
  }
}
