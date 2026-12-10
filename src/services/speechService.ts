import {stripStress, evaluatePronunciation, PronunciationWordEval} from '../utils/russianLinguistics';
import {computeKaraokeWordEndFractions, getActiveKaraokeWordIndex} from '../utils/studyEnhancements';

export interface TtsSpeakOptions {
  rate?: number;
  voiceName?: string;
  slow?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onWordIndex?: (wordIndex: number) => void;
}

let audioPlayedListener: (() => void) | null = null;
export function setAudioPlayedListener(fn: (() => void) | null): void {
  audioPlayedListener = fn;
}

export type SpeechIssueReason = 'muted' | 'no-voice' | 'playback-blocked';
let speechIssueListener: ((reason: SpeechIssueReason) => void) | null = null;
let lastIssueNotifiedAt = 0;

export function setSpeechIssueListener(fn: ((reason: SpeechIssueReason) => void) | null): void {
  speechIssueListener = fn;
}

function emitSpeechIssue(reason: SpeechIssueReason) {
  if (!speechIssueListener) return;
  const now = Date.now();
  if (now - lastIssueNotifiedAt < 25_000) return;
  lastIssueNotifiedAt = now;
  speechIssueListener(reason);
}

const isMobileTouchDevice = (): boolean => {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches ||
      /iPhone|iPad|iPod|Android|HarmonyOS|HMSCore|HUAWEI|HONOR|ArkWeb/i.test(navigator.userAgent)
  );
};

// Huawei / Honor / HarmonyOS / China-ROM Android devices frequently lack Google TTS Russian voices
const isHuaweiOrHarmonyOS = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /huawei|honor|harmonyos|hmscore|arkweb|hmos|ohos|hisilicon/i.test(navigator.userAgent);
};

// Safari / WebKit detection for speechSynthesis & MediaRecorder quirks
const isWebKitSafari = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /AppleWebKit/i.test(ua) && !/Chrome|CriOS|Android|Edg|HarmonyOS/i.test(ua);
};

// Module reference prevents Safari/WebKit GC bug from dropping onend callbacks
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeFallbackTimer: number | null = null;
let activeWatchdogTimer: number | null = null;
let activeStartProbeTimer: number | null = null;
let activeSpeakToken = 0;
let sharedAudioEl: HTMLAudioElement | null = null;
let preferServerTts = false;
let voicesHavePopulated = false;
// Self-calibrating ms/char pace (default 76ms matches natural Russian TTS cadence without outrunning audio)
let adaptiveMsPerChar = 76;
const SPEECH_ONSET_LATENCY_MS = 105;

function getSharedAudioEl(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
    (sharedAudioEl as HTMLAudioElement & {playsInline?: boolean}).playsInline = true;
  }
  return sharedAudioEl;
}

function clearPlaybackTimers() {
  if (activeFallbackTimer !== null) {
    window.clearInterval(activeFallbackTimer);
    activeFallbackTimer = null;
  }
  if (activeWatchdogTimer !== null) {
    window.clearTimeout(activeWatchdogTimer);
    activeWatchdogTimer = null;
  }
  if (activeStartProbeTimer !== null) {
    window.clearTimeout(activeStartProbeTimer);
    activeStartProbeTimer = null;
  }
}

export function stopSpeech() {
  activeSpeakToken += 1;
  clearPlaybackTimers();
  if (sharedAudioEl) {
    sharedAudioEl.onplaying = null;
    sharedAudioEl.onended = null;
    sharedAudioEl.onerror = null;
    try {
      if (!sharedAudioEl.paused) sharedAudioEl.pause();
      sharedAudioEl.currentTime = 0;
    } catch {
      // Ignore audio reset error
    }
  }
  if (activeUtterance) {
    activeUtterance.onstart = null;
    activeUtterance.onboundary = null;
    activeUtterance.onend = null;
    activeUtterance.onerror = null;
    activeUtterance = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
  }
}

let cachedVoices: SpeechSynthesisVoice[] = [];

function refreshCachedVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const all = window.speechSynthesis.getVoices();
  if (all.length > 0) {
    cachedVoices = all;
    voicesHavePopulated = true;
  }
  return cachedVoices.length > 0 ? cachedVoices : all;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshCachedVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshCachedVoices);
}

export function getRussianVoices(): SpeechSynthesisVoice[] {
  return refreshCachedVoices().filter((v) => v.lang.toLowerCase().startsWith('ru'));
}

function shouldPreferServerTts(opts?: TtsSpeakOptions): boolean {
  if (typeof window === 'undefined') return true;
  if (!('speechSynthesis' in window)) return true;
  if (preferServerTts) return true;
  const ruVoices = getRussianVoices();
  if (opts?.voiceName && cachedVoices.some((v) => v.name === opts.voiceName)) {
    return false;
  }
  // Huawei HarmonyOS / Honor devices without explicit Russian voice need MP3 TTS immediately
  if (isHuaweiOrHarmonyOS() && ruVoices.length === 0) {
    return true;
  }
  // Once device voice list is known and contains zero Russian voices, use MP3 TTS directly
  if (voicesHavePopulated && ruVoices.length === 0) {
    return true;
  }
  return false;
}

function speakWithServerTts(clean: string, opts: TtsSpeakOptions | undefined, token: number): boolean {
  const audio = getSharedAudioEl();
  if (!audio) {
    emitSpeechIssue('playback-blocked');
    opts?.onWordIndex?.(-1);
    opts?.onEnd?.();
    return false;
  }

  const words = clean.split(/\s+/).filter(Boolean);
  const endFractions = computeKaraokeWordEndFractions(words);
  const rate = opts?.slow ? 0.72 : Math.max(0.6, Math.min(1.5, opts?.rate ?? 0.96));
  const src = `/api/tts?q=${encodeURIComponent(clean)}`;

  let started = false;
  let finished = false;

  const finish = (errored = false) => {
    if (finished || token !== activeSpeakToken) return;
    finished = true;
    clearPlaybackTimers();
    audio.onplaying = null;
    audio.onended = null;
    audio.onerror = null;
    if (errored) emitSpeechIssue('playback-blocked');
    opts?.onWordIndex?.(-1);
    opts?.onEnd?.();
  };

  audio.src = src;
  audio.playbackRate = rate;
  if ('preservesPitch' in audio) {
    (audio as HTMLAudioElement & {preservesPitch: boolean}).preservesPitch = true;
  }

  audio.onplaying = () => {
    if (token !== activeSpeakToken) return;
    if (!started) {
      started = true;
      opts?.onStart?.();
      if (words.length > 0) opts?.onWordIndex?.(0);
    }
    if (opts?.onWordIndex && words.length > 1) {
      let lastIdx = 0;
      const lettersLen = Math.max(3, clean.replace(/[^а-яА-ЯёЁa-zA-Z0-9]/g, '').length);
      const fallbackEstSec = Math.max(0.75, (lettersLen * adaptiveMsPerChar) / (1000 * rate));
      if (activeFallbackTimer !== null) window.clearInterval(activeFallbackTimer);
      activeFallbackTimer = window.setInterval(() => {
        if (token !== activeSpeakToken || audio.paused) return;
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackEstSec;
        const progress = Math.min(0.995, Math.max(0, audio.currentTime / dur));
        const idx = getActiveKaraokeWordIndex(progress, endFractions);
        if (idx !== lastIdx) {
          lastIdx = idx;
          opts.onWordIndex?.(idx);
        }
      }, 40);
    }
  };

  audio.onended = () => finish(false);
  audio.onerror = () => finish(true);

  const estMaxMs = Math.max(6000, Math.round((clean.length * 140) / rate) + 6000);
  activeWatchdogTimer = window.setTimeout(() => finish(false), estMaxMs);

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      finish(true);
    });
  }
  return true;
}

function speakWithWebSpeech(text: string, opts: TtsSpeakOptions | undefined, token: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    speakWithServerTts(stripStress(text).trim(), opts, token);
    return;
  }

  const synth = window.speechSynthesis;
  const wasSpeaking = synth.speaking || synth.pending;
  if (wasSpeaking) synth.cancel();

  const clean = stripStress(text).trim();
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

    const voices = refreshCachedVoices();
    const preferred =
      (opts?.voiceName && voices.find((v) => v.name === opts.voiceName)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru') && /google/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru') && /milena|yuri|katya|siri|irina/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
    if (preferred) {
      utterance.voice = preferred;
    }

    activeUtterance = utterance;

    let sawBoundary = false;
    let startedAt = 0;
    let finished = false;

    const triggerServerFallback = () => {
      if (finished || token !== activeSpeakToken) return;
      finished = true;
      preferServerTts = true;
      clearPlaybackTimers();
      activeUtterance = null;
      try {
        if (synth.speaking || synth.pending) synth.cancel();
      } catch {
        // Ignore cancel error
      }
      speakWithServerTts(clean, opts, token);
    };

    const lettersLen = Math.max(3, clean.replace(/[^а-яА-ЯёЁa-zA-Z0-9]/g, '').length);
    const commasCount = (clean.match(/[,;:—–]/g) || []).length;
    const stopsCount = (clean.match(/[.!?]/g) || []).length;
    const pauseMs = (commasCount * 160 + stopsCount * 260) / rate;

    // Detect Huawei/Android/WebKit engines that stall or ignore ru-RU silently -> seamlessly switch to MP3 audio
    activeStartProbeTimer = window.setTimeout(() => {
      if (token !== activeSpeakToken || startedAt > 0 || finished) return;
      triggerServerFallback();
    }, 650);

    utterance.onstart = () => {
      if (token !== activeSpeakToken || finished) return;
      if (activeStartProbeTimer !== null) {
        window.clearTimeout(activeStartProbeTimer);
        activeStartProbeTimer = null;
      }
      startedAt = performance.now();
      opts?.onStart?.();
      if (words.length > 0) opts?.onWordIndex?.(0);

      // Google Russian & iOS WebKit often omit onboundary; sync evenly with onset latency + punctuation pauses
      if (opts?.onWordIndex && words.length > 1) {
        const estDurationMs = Math.max(750, (lettersLen * adaptiveMsPerChar) / rate + pauseMs);
        let lastIdx = 0;
        activeFallbackTimer = window.setInterval(() => {
          if (token !== activeSpeakToken || sawBoundary || finished) {
            if (activeFallbackTimer !== null) {
              window.clearInterval(activeFallbackTimer);
              activeFallbackTimer = null;
            }
            return;
          }
          const elapsed = Math.max(0, performance.now() - startedAt - SPEECH_ONSET_LATENCY_MS);
          const progress = Math.min(0.995, elapsed / estDurationMs);
          const idx = getActiveKaraokeWordIndex(progress, endFractions);
          if (idx !== lastIdx) {
            lastIdx = idx;
            opts.onWordIndex?.(idx);
          }
        }, 40);
      }
    };

    utterance.onboundary = (event) => {
      if (token !== activeSpeakToken || finished || !opts?.onWordIndex || typeof event.charIndex !== 'number') return;
      sawBoundary = true;
      let idx = 0;
      for (let i = 0; i < wordStarts.length; i++) {
        if (wordStarts[i] <= event.charIndex) idx = i;
        else break;
      }
      opts.onWordIndex(idx);
    };

    const finish = (errored = false, errorCode = '') => {
      if (finished || token !== activeSpeakToken) return;
      if (errored && (errorCode === 'canceled' || errorCode === 'interrupted')) {
        finished = true;
        clearPlaybackTimers();
        activeUtterance = null;
        return;
      }
      const actualMs = startedAt > 0 ? performance.now() - startedAt : 0;
      // Silent immediate completion (<140ms) or synthesis error -> automatic MP3 fallback
      if (errored || (startedAt > 0 && !sawBoundary && actualMs < 140 && clean.length >= 4) || (startedAt === 0 && clean.length >= 2)) {
        triggerServerFallback();
        return;
      }

      finished = true;
      if (startedAt > 0 && !sawBoundary) {
        const netSpeechMs = actualMs - SPEECH_ONSET_LATENCY_MS - pauseMs;
        if (netSpeechMs > 550 && lettersLen >= 8) {
          const measured = (netSpeechMs * rate) / lettersLen;
          if (measured >= 54 && measured <= 125) {
            adaptiveMsPerChar = Math.round(adaptiveMsPerChar * 0.55 + measured * 0.45);
          }
        }
      }
      clearPlaybackTimers();
      activeUtterance = null;
      opts?.onWordIndex?.(-1);
      opts?.onEnd?.();
    };

    utterance.onend = () => finish(false);
    utterance.onerror = (ev) => finish(true, (ev as SpeechSynthesisErrorEvent)?.error ?? '');

    // Safety watchdog: guarantees UI never stays stuck on "Speaking..." if WebKit/Android drops onend
    const estMaxMs = Math.max(4500, Math.round((clean.length * 115) / rate) + 4500);
    activeWatchdogTimer = window.setTimeout(() => finish(false), estMaxMs);

    if (synth.paused) {
      try {
        synth.resume();
      } catch {
        // Ignore resume failure
      }
    }
    try {
      synth.speak(utterance);
    } catch {
      triggerServerFallback();
    }
  };

  // WebKit / Android / HarmonyOS WebView can drop speak() if called synchronously right after cancel()
  if (wasSpeaking && (isWebKitSafari() || isMobileTouchDevice())) {
    window.setTimeout(launch, 40);
  } else {
    launch();
  }
}

/**
 * Primary Russian TTS speaker using native Russian Web Speech where supported,
 * with automatic seamless fallback to /api/tts MP3 audio for Huawei HarmonyOS,
 * China-ROM Android, missing system voices, or stalled speech engines.
 */
export async function speakRussian(text: string, opts?: TtsSpeakOptions): Promise<'web-speech' | 'server-tts'> {
  stopSpeech();
  const token = activeSpeakToken;

  const clean = stripStress(text).trim();
  if (!clean) {
    opts?.onEnd?.();
    return 'web-speech';
  }

  audioPlayedListener?.();

  if (shouldPreferServerTts(opts)) {
    speakWithServerTts(clean, opts, token);
    return 'server-tts';
  }

  // Prime/retain single HTMLAudioElement reference inside user gesture so fallback play() remains allowed
  getSharedAudioEl();
  speakWithWebSpeech(clean, opts, token);
  return 'web-speech';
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
