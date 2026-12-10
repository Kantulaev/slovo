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
let lastSpokenClean = '';
let lastSpokenAt = 0;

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
      /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  );
};

// Safari / WebKit detection for speechSynthesis & MediaRecorder quirks
const isWebKitSafari = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /AppleWebKit/i.test(ua) && !/Chrome|CriOS|Android|Edg/i.test(ua);
};

// Module reference prevents Safari/WebKit GC bug from dropping onend callbacks
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeFallbackTimer: number | null = null;
let activeWatchdogTimer: number | null = null;
let activeStartProbeTimer: number | null = null;
let activeSpeakToken = 0;
// Self-calibrating ms/char pace (default 76ms matches natural Russian TTS cadence without outrunning audio)
let adaptiveMsPerChar = 76;
const SPEECH_ONSET_LATENCY_MS = 105;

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
  if (all.length > 0) cachedVoices = all;
  return cachedVoices.length > 0 ? cachedVoices : all;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshCachedVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshCachedVoices);
}

export function getRussianVoices(): SpeechSynthesisVoice[] {
  return refreshCachedVoices().filter((v) => v.lang.toLowerCase().startsWith('ru'));
}

function speakWithWebSpeech(text: string, opts: TtsSpeakOptions | undefined, token: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    emitSpeechIssue('playback-blocked');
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
      voices.find((v) => v.lang.toLowerCase().startsWith('ru') && /google/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru') && /milena|yuri|katya|siri|irina/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
    if (preferred) {
      utterance.voice = preferred;
    } else if (voices.length > 0 && isMobileTouchDevice()) {
      emitSpeechIssue('no-voice');
    }

    activeUtterance = utterance;

    let sawBoundary = false;
    let startedAt = 0;

    const lettersLen = Math.max(3, clean.replace(/[^а-яА-ЯёЁa-zA-Z0-9]/g, '').length);
    const commasCount = (clean.match(/[,;:—–]/g) || []).length;
    const stopsCount = (clean.match(/[.!?]/g) || []).length;
    const pauseMs = (commasCount * 160 + stopsCount * 260) / rate;

    // Detect mobile/WebKit stalled speech (e.g. silent mode / blocked engine)
    activeStartProbeTimer = window.setTimeout(() => {
      if (token !== activeSpeakToken || startedAt > 0) return;
      if (!synth.speaking && !synth.pending) {
        emitSpeechIssue('playback-blocked');
      }
    }, 1150);

    utterance.onstart = () => {
      if (token !== activeSpeakToken) return;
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
          if (token !== activeSpeakToken || sawBoundary) {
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
    const finish = (errored = false, errorCode = '') => {
      if (finished || token !== activeSpeakToken) return;
      finished = true;
      if (errored && errorCode !== 'canceled' && errorCode !== 'interrupted') {
        emitSpeechIssue('playback-blocked');
      } else if (startedAt > 0 && !sawBoundary) {
        const actualMs = performance.now() - startedAt;
        if (actualMs < 150 && clean.length >= 6) {
          emitSpeechIssue('muted');
        }
        const netSpeechMs = actualMs - SPEECH_ONSET_LATENCY_MS - pauseMs;
        if (netSpeechMs > 550 && lettersLen >= 8) {
          const measured = (netSpeechMs * rate) / lettersLen;
          if (measured >= 54 && measured <= 125) {
            adaptiveMsPerChar = Math.round(adaptiveMsPerChar * 0.55 + measured * 0.45);
          }
        }
      } else if (startedAt === 0 && !errored && clean.length >= 3 && isMobileTouchDevice()) {
        emitSpeechIssue('muted');
      }
      clearPlaybackTimers();
      activeUtterance = null;
      opts?.onWordIndex?.(-1);
      opts?.onEnd?.();
    };

    utterance.onend = () => finish(false);
    utterance.onerror = (ev) => finish(true, (ev as SpeechSynthesisErrorEvent)?.error ?? '');

    // iOS Safari safety watchdog: guarantees UI never stays stuck on "Speaking..." if WebKit drops onend
    const estMaxMs = Math.max(4500, Math.round((clean.length * 115) / rate) + 4500);
    activeWatchdogTimer = window.setTimeout(() => finish(false), estMaxMs);

    if (synth.paused) {
      try {
        synth.resume();
      } catch {
        // Ignore resume failure
      }
    }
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
 * Primary Russian TTS speaker using built-in Google — Russian Web Speech synthesis
 * with word-by-word karaoke highlighting and Safari/WebKit stability guards.
 */
export async function speakRussian(text: string, opts?: TtsSpeakOptions): Promise<'web-speech'> {
  stopSpeech();
  const token = activeSpeakToken;

  const clean = stripStress(text).trim();
  if (!clean) {
    opts?.onEnd?.();
    return 'web-speech';
  }

  // On mobile phones, if the user taps Listen on the same word/verse twice rapidly (e.g. silent mode / volume 0),
  // surface a helpful silent-mode reminder banner gently.
  const now = Date.now();
  if (isMobileTouchDevice() && clean === lastSpokenClean && now - lastSpokenAt > 250 && now - lastSpokenAt < 3500) {
    emitSpeechIssue('muted');
  }
  lastSpokenClean = clean;
  lastSpokenAt = now;

  audioPlayedListener?.();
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
