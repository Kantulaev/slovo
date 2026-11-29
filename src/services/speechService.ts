import {stripStress, evaluatePronunciation, PronunciationWordEval} from '../utils/russianLinguistics';

export interface TtsSpeakOptions {
  rate?: number;
  voiceName?: string;
  engine?: 'gemini-auto' | 'web-speech';
  geminiVoice?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  slow?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

let activeAudio: HTMLAudioElement | null = null;
const clientAudioCache = new Map<string, string>();

export function stopSpeech() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function getRussianVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('ru'));
}

function speakWithWebSpeech(text: string, opts?: TtsSpeakOptions) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts?.onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(stripStress(text));
  utterance.lang = 'ru-RU';
  utterance.rate = opts?.slow ? 0.68 : (opts?.rate ?? 0.92);

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    (opts?.voiceName && voices.find((v) => v.name === opts.voiceName)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ru') && /google|milena|yuri|katya|irina/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ru'));

  if (preferred) utterance.voice = preferred;
  utterance.onstart = () => opts?.onStart?.();
  utterance.onend = () => opts?.onEnd?.();
  utterance.onerror = () => opts?.onEnd?.();
  window.speechSynthesis.speak(utterance);
}

/**
 * Primary Russian TTS orchestrator:
 * Uses free-tier Gemini 3.8 Flash Lite TTS (/api/gemini/tts) when engine === 'gemini-auto' and online,
 * with automatic client caching and transparent fallback to Web Speech API.
 */
export async function speakRussian(text: string, opts?: TtsSpeakOptions): Promise<'gemini' | 'web-speech'> {
  stopSpeech();
  const clean = stripStress(text).trim();
  if (!clean) {
    opts?.onEnd?.();
    return 'web-speech';
  }

  const useGemini = (opts?.engine ?? 'gemini-auto') === 'gemini-auto' && typeof navigator !== 'undefined' && navigator.onLine;
  const gVoice = opts?.geminiVoice ?? 'Kore';
  const slow = Boolean(opts?.slow || (opts?.rate !== undefined && opts.rate <= 0.72));

  if (useGemini) {
    const cacheKey = `${gVoice}:${slow ? 'slow' : 'norm'}:${clean}`;
    try {
      let dataUrl = clientAudioCache.get(cacheKey);
      if (!dataUrl) {
        const res = await fetch('/api/gemini/tts', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({text: clean, slow, voiceName: gVoice}),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!json.audioBase64) throw new Error('No audio returned');
        dataUrl = `data:${json.mimeType || 'audio/wav'};base64,${json.audioBase64}`;
        if (clientAudioCache.size > 60) {
          const firstKey = clientAudioCache.keys().next().value;
          if (firstKey) clientAudioCache.delete(firstKey);
        }
        clientAudioCache.set(cacheKey, dataUrl);
      }

      const audio = new Audio(dataUrl);
      if (!slow && opts?.rate && opts.rate !== 0.92) {
        audio.playbackRate = Math.max(0.65, Math.min(1.3, opts.rate));
      }
      activeAudio = audio;
      opts?.onStart?.();
      audio.onended = () => {
        if (activeAudio === audio) activeAudio = null;
        opts?.onEnd?.();
      };
      audio.onerror = () => {
        if (activeAudio === audio) activeAudio = null;
        speakWithWebSpeech(clean, opts);
      };
      await audio.play();
      return 'gemini';
    } catch {
      // Seamless fallback to Web Speech API when offline or Gemini unavailable
      speakWithWebSpeech(clean, opts);
      return 'web-speech';
    }
  }

  speakWithWebSpeech(clean, opts);
  return 'web-speech';
}

// ==================== Speech Recognition & Gemini Audio Pronunciation Check ====================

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
  return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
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
      feedbackRu: data.feedbackRu || 'Отличная практика! Продолжайте в удобном ритме.',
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
          ? 'Прекрасное произношение! Слова звучат ясно и уверенно.'
          : 'Хорошая попытка! Прослушайте образец ещё раз и обратите внимание на ударные гласные.',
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
