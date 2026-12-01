import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Type, ThinkingLevel} from '@google/genai';
import {MsEdgeTTS, OUTPUT_FORMAT} from 'msedge-tts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const SAFE_TRANSLATION_RE = /^[A-Za-z0-9_-]{2,20}$/;
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/webm;codecs=opus',
  'audio/mp4',
  'audio/ogg',
  'audio/ogg;codecs=opus',
  'audio/wav',
  'audio/mpeg',
]);
const ALLOWED_UI_LANGS = new Set([
  'en', 'ru', 'uk', 'es', 'pt', 'fr', 'de', 'it', 'pl', 'tr', 'ar', 'he', 'zh', 'ko', 'ja', 'hi', 'id', 'ro',
]);
const ALLOWED_GEMINI_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const SAFE_EDGE_VOICE_RE = /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/;
const DEFAULT_EDGE_VOICE = 'ru-RU-SvetlanaNeural';

interface EdgeTtsCacheEntry {
  audioBase64: string;
  wordBoundaries: Array<{offsetMs: number; durationMs: number; text: string}>;
}
const edgeTtsCache = new Map<string, EdgeTtsCacheEntry>();
const MAX_EDGE_TTS_CACHE = 400;

// Circuit breaker so free-tier 429 quotas never spam upstream or flood logs
let ttsQuotaCooldownUntil = 0;
let textQuotaCooldownUntil = 0;

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg);
}

function getAiClient(apiVersion: 'v1beta' | 'v1alpha' = 'v1beta'): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Shared server-side LRU caches (zero AI cost on repeated popular verses & words)
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 250;

const wordInsightCache = new Map<string, Record<string, unknown>>();
const MAX_WORD_CACHE = 300;

function lruGet<T>(cache: Map<string, T>, key: string): T | undefined {
  const val = cache.get(key);
  if (val === undefined) return undefined;
  cache.delete(key);
  cache.set(key, val);
  return val;
}

function lruSet<T>(cache: Map<string, T>, key: string, value: T, maxSize: number): void {
  if (cache.size >= maxSize) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, value);
}

// Lightweight zero-dependency sliding-window rate limiter per IP
const rateBuckets = new Map<string, number[]>();
function isRateLimited(bucketKey: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(bucketKey) ?? [];
  const fresh = prev.filter((ts) => now - ts < windowMs);
  if (fresh.length >= limit) {
    rateBuckets.set(bucketKey, fresh);
    return true;
  }
  fresh.push(now);
  rateBuckets.set(bucketKey, fresh);
  if (rateBuckets.size > 600) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey) rateBuckets.delete(oldestKey);
  }
  return false;
}

function safeJsonParse(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function getClientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  const httpServer = http.createServer(app);

  // Baseline security headers (iframe-compatible for preview & PWA)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Strict default JSON body limit (pronunciation route overrides to 8mb for audio blobs)
  const defaultJson = express.json({limit: '256kb'});
  const audioJson = express.json({limit: '8mb'});

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      edgeTtsAvailable: true,
      geminiAvailable: Boolean(getAiClient()),
    });
  });

  /**
   * POST /api/edge/tts
   * Free, crisp Microsoft Edge Neural TTS with real-time WordBoundary timings.
   * Returns base64 MP3 audio (audio/mpeg) and word timing boundaries for karaoke sync.
   */
  app.post('/api/edge/tts', defaultJson, async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const slow = Boolean(req.body?.slow);
      const rawVoice = typeof req.body?.voice === 'string' ? req.body.voice.trim() : '';
      const voice = SAFE_EDGE_VOICE_RE.test(rawVoice) ? rawVoice : DEFAULT_EDGE_VOICE;
      const numericRate =
        typeof req.body?.rate === 'number' && Number.isFinite(req.body.rate)
          ? Math.max(0.55, Math.min(1.5, req.body.rate))
          : 0.95;
      const effectiveRate = slow ? 0.72 : numericRate;
      const ratePct = Math.round((effectiveRate - 1) * 100);
      const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

      if (!text || text.length > 1500) {
        return res.status(400).json({error: 'Text must be between 1 and 1500 characters.'});
      }

      const cacheKey = `${voice}:${rateStr}:${text}`;
      const cached = lruGet(edgeTtsCache, cacheKey);
      if (cached) {
        return res.json({
          audioBase64: cached.audioBase64,
          mimeType: 'audio/mpeg',
          wordBoundaries: cached.wordBoundaries,
          voice,
          cached: true,
        });
      }

      if (isRateLimited(`edge-tts:${getClientIp(req)}`, 180, 60_000)) {
        return res.status(429).json({error: 'Too many TTS requests. Please wait a moment.'});
      }

      const tts = new MsEdgeTTS({connectionTimeoutMs: 8000, synthesisTimeoutMs: 15000});
      try {
        await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {
          wordBoundaryEnabled: true,
        });

        const {audioStream, metadataStream} = tts.toStream(text, {rate: rateStr});
        const chunks: Buffer[] = [];
        const wordBoundaries: Array<{offsetMs: number; durationMs: number; text: string}> = [];

        if (metadataStream) {
          metadataStream.on('data', (rawMeta: Buffer | string) => {
            try {
              const parsed = JSON.parse(rawMeta.toString());
              const events = Array.isArray(parsed?.Metadata) ? parsed.Metadata : [];
              for (const ev of events) {
                if (ev?.Type === 'WordBoundary' && ev?.Data) {
                  wordBoundaries.push({
                    offsetMs: Math.round((Number(ev.Data.Offset) || 0) / 10_000),
                    durationMs: Math.round((Number(ev.Data.Duration) || 0) / 10_000),
                    text: String(ev.Data.text?.Text ?? ''),
                  });
                }
              }
            } catch {
              // Ignore malformed boundary frame
            }
          });
        }

        await new Promise<void>((resolve, reject) => {
          audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
          audioStream.on('end', () => resolve());
          audioStream.on('error', (err: Error) => reject(err));
        });

        const fullBuf = Buffer.concat(chunks);
        if (fullBuf.length === 0) {
          return res.status(502).json({error: 'Empty audio from Edge TTS'});
        }

        const audioBase64 = fullBuf.toString('base64');
        const entry: EdgeTtsCacheEntry = {audioBase64, wordBoundaries};
        lruSet(edgeTtsCache, cacheKey, entry, MAX_EDGE_TTS_CACHE);

        return res.json({
          audioBase64,
          mimeType: 'audio/mpeg',
          wordBoundaries,
          voice,
          cached: false,
        });
      } finally {
        tts.close();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Edge TTS temporarily unavailable';
      return res.status(502).json({error: message, fallback: 'web-speech'});
    }
  });

  // Validated server-side proxy for Bolls Bible API batch verses
  app.post('/api/bolls/get-verses', defaultJson, async (req, res) => {
    try {
      if (isRateLimited(`bolls:${getClientIp(req)}`, 120, 60_000)) {
        return res.status(429).json({error: 'Too many Scripture requests. Please wait a moment.'});
      }
      if (!Array.isArray(req.body) || req.body.length === 0 || req.body.length > 60) {
        return res.status(400).json({error: 'Invalid verses batch payload'});
      }

      const sanitized: Array<{translation: string; book: number; chapter: number; verses: number[]}> = [];
      for (const item of req.body) {
        if (!item || typeof item !== 'object') {
          return res.status(400).json({error: 'Malformed batch entry'});
        }
        const {translation, book, chapter, verses} = item as Record<string, unknown>;
        if (
          typeof translation !== 'string' ||
          !SAFE_TRANSLATION_RE.test(translation) ||
          !Number.isInteger(book) ||
          (book as number) < 1 ||
          (book as number) > 66 ||
          !Number.isInteger(chapter) ||
          (chapter as number) < 1 ||
          (chapter as number) > 150 ||
          !Array.isArray(verses) ||
          verses.length === 0 ||
          verses.length > 60 ||
          !verses.every((v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 176)
        ) {
          return res.status(400).json({error: 'Invalid Bible coordinate in batch request'});
        }
        sanitized.push({
          translation,
          book: book as number,
          chapter: chapter as number,
          verses: verses as number[],
        });
      }

      const upstream = await fetch('https://bolls.life/get-verses/', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(sanitized),
        signal: AbortSignal.timeout(12_000),
      });
      if (!upstream.ok) {
        return res.status(502).json({error: 'Scripture service temporarily unavailable'});
      }
      const data = await upstream.json();
      return res.json(data);
    } catch {
      return res.status(502).json({error: 'Could not reach Scripture service'});
    }
  });

  // Validated server-side proxy for Bolls parallel verses
  app.post('/api/bolls/get-parallel-verses', defaultJson, async (req, res) => {
    try {
      if (isRateLimited(`bolls:${getClientIp(req)}`, 120, 60_000)) {
        return res.status(429).json({error: 'Too many Scripture requests. Please wait a moment.'});
      }
      const {translations, verses, book, chapter} = (req.body ?? {}) as Record<string, unknown>;
      if (
        !Array.isArray(translations) ||
        translations.length === 0 ||
        translations.length > 5 ||
        !translations.every((t) => typeof t === 'string' && SAFE_TRANSLATION_RE.test(t)) ||
        !Array.isArray(verses) ||
        verses.length === 0 ||
        verses.length > 176 ||
        !verses.every((v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 176) ||
        !Number.isInteger(book) ||
        (book as number) < 1 ||
        (book as number) > 66 ||
        !Number.isInteger(chapter) ||
        (chapter as number) < 1 ||
        (chapter as number) > 150
      ) {
        return res.status(400).json({error: 'Invalid parallel verses payload'});
      }

      const upstream = await fetch('https://bolls.life/get-parallel-verses/', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          translations,
          verses,
          book,
          chapter,
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!upstream.ok) {
        return res.status(502).json({error: 'Scripture service temporarily unavailable'});
      }
      const data = await upstream.json();
      return res.json(data);
    } catch {
      return res.status(502).json({error: 'Could not reach Scripture service'});
    }
  });

  /**
   * POST /api/gemini/tts
   * Gemini 3.8 Flash Lite TTS for clear Russian Scripture pronunciation.
   * Returns base64 WAV audio (audio/wav, 24kHz mono 16-bit).
   */
  app.post('/api/gemini/tts', defaultJson, async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const slow = Boolean(req.body?.slow);
      const voiceName =
        typeof req.body?.voiceName === 'string' && ALLOWED_GEMINI_VOICES.has(req.body.voiceName)
          ? req.body.voiceName
          : 'Kore';

      if (!text || text.length > 700) {
        return res.status(400).json({error: 'Text must be between 1 and 700 characters.'});
      }

      const ai = getAiClient('v1beta');
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_UNAVAILABLE',
          message: 'Gemini TTS is unavailable — using browser speech synthesis.',
        });
      }

      const cacheKey = `${voiceName}:${slow ? 'slow' : 'norm'}:${text}`;
      const cached = lruGet(ttsCache, cacheKey);
      if (cached) {
        return res.json({audioBase64: cached, mimeType: 'audio/wav', cached: true});
      }

      if (Date.now() < ttsQuotaCooldownUntil) {
        return res.json({
          fallback: 'web-speech',
          quotaLimited: true,
          message: 'Using unlimited built-in browser speech.',
        });
      }

      if (isRateLimited(`tts:${getClientIp(req)}`, 20, 60_000)) {
        return res.json({
          fallback: 'web-speech',
          quotaLimited: true,
          message: 'Using unlimited built-in browser speech.',
        });
      }

      const stylePrompt = slow
        ? 'Warm, gentle, very clear Russian language tutor speaking slowly and articulating every syllable and stress carefully.'
        : 'Warm, expressive, natural native Russian narrator reading biblical text clearly with authentic Russian stress.';

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {voiceName},
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;
      const mimeType = inlineData?.mimeType || 'audio/wav';
      if (!base64Audio) {
        return res.json({fallback: 'web-speech', quotaLimited: false});
      }

      lruSet(ttsCache, cacheKey, base64Audio, MAX_TTS_CACHE);

      return res.json({audioBase64: base64Audio, mimeType, cached: false});
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        ttsQuotaCooldownUntil = Date.now() + 60 * 60_000;
        return res.json({
          fallback: 'web-speech',
          quotaLimited: true,
          message: 'Free AI voice daily limit reached — using unlimited browser speech.',
        });
      }
      return res.json({
        fallback: 'web-speech',
        quotaLimited: false,
        message: 'Using unlimited built-in browser speech.',
      });
    }
  });

  /**
   * POST /api/gemini/pronunciation
   * Evaluates spoken Russian using gemini-3.5-transcribe + gemini-4-hydrogen.
   */
  app.post('/api/gemini/pronunciation', audioJson, async (req, res) => {
    try {
      const targetText = typeof req.body?.targetText === 'string' ? req.body.targetText.trim() : '';
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : 'audio/webm';
      const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';
      let transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim().slice(0, 900) : '';

      if (!targetText || targetText.length > 700) {
        return res.status(400).json({error: 'Invalid target verse.'});
      }
      if (audioBase64.length > 6_000_000) {
        return res.status(413).json({error: 'Audio recording is too large. Please record a shorter clip.'});
      }

      if (isRateLimited(`pron:${getClientIp(req)}`, 24, 60_000)) {
        return res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'Please pause a moment — using local pronunciation scoring.',
        });
      }

      const ai = getAiClient('v1beta');
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_UNAVAILABLE',
          message: 'Gemini API is unavailable — using local pronunciation scoring.',
        });
      }

      if (audioBase64 && !transcript) {
        const transResp = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              {
                text: 'Transcribe this spoken Russian audio verbatim in Cyrillic without adding commentary.',
              },
            ],
          },
        });
        transcript = (transResp.text ?? '').trim().slice(0, 900);
      }

      if (!transcript) {
        return res.status(400).json({error: 'Could not recognize speech. Please try recording again.'});
      }

      if (Date.now() < textQuotaCooldownUntil) {
        return res.status(503).json({
          error: 'QUOTA_COOLDOWN',
          message: 'Using instant local pronunciation scoring.',
        });
      }

      const evalResp = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Target Russian verse: "${targetText}"\nLearner spoke: "${transcript}"\nEvaluate pronunciation accuracy and word match warmly and encouragingly like a caring Russian tutor.`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
          systemInstruction:
            'You are a warm, encouraging Russian language tutor. Return JSON: score (0-100), feedbackRu (1-2 encouraging sentences in clear English), stressTips (1-2 concise tips in English highlighting Russian stress or tricky Cyrillic sounds), words (array for each word in the target verse with status match | close | miss).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: {type: Type.INTEGER},
              feedbackRu: {type: Type.STRING},
              stressTips: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
              },
              words: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: {type: Type.STRING},
                    status: {type: Type.STRING},
                  },
                },
              },
            },
          },
        },
      });

      const parsed = safeJsonParse((evalResp.text ?? '{}').trim());
      return res.json({
        transcript,
        score: typeof parsed.score === 'number' ? Math.max(0, Math.min(100, parsed.score)) : 75,
        feedbackRu:
          typeof parsed.feedbackRu === 'string' && parsed.feedbackRu
            ? parsed.feedbackRu
            : 'Wonderful effort! Keep practicing Russian word stress gently.',
        stressTips: Array.isArray(parsed.stressTips) ? parsed.stressTips.slice(0, 3) : [],
        words: Array.isArray(parsed.words) ? parsed.words : [],
      });
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        textQuotaCooldownUntil = Date.now() + 15 * 60_000;
      }
      return res.status(503).json({error: 'Using local pronunciation scoring.'});
    }
  });

  /**
   * POST /api/gemini/word-insight
   * Concise Russian biblical word grammar & root breakdown with LRU caching.
   */
  app.post('/api/gemini/word-insight', defaultJson, async (req, res) => {
    try {
      const word = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
      const verseText = typeof req.body?.verseText === 'string' ? req.body.verseText.trim().slice(0, 800) : '';
      const rawLang = typeof req.body?.uiLang === 'string' ? req.body.uiLang.trim().toLowerCase() : 'en';
      const uiLang = ALLOWED_UI_LANGS.has(rawLang) ? rawLang : 'en';

      if (!word || word.length > 60) {
        return res.status(400).json({error: 'Invalid word.'});
      }

      const cacheKey = `${uiLang}:${word.toLowerCase()}:${verseText.slice(0, 90).toLowerCase()}`;
      const cached = lruGet(wordInsightCache, cacheKey);
      if (cached) {
        return res.json(cached);
      }

      if (isRateLimited(`word:${getClientIp(req)}`, 40, 60_000)) {
        return res.status(429).json({error: 'Too many word lookup requests. Please wait a moment.'});
      }

      const ai = getAiClient('v1beta');
      if (!ai || Date.now() < textQuotaCooldownUntil) {
        return res.status(503).json({error: 'GEMINI_UNAVAILABLE'});
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Russian word: "${word}"\nVerse context: "${verseText}"\nExplanation language: ${uiLang}`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
          systemInstruction:
            'Provide a concise, warm, accurate breakdown of a Russian word from a Bible verse, written in the requested explanation language. Return JSON: lemma (Russian dictionary form with acute stress mark), root (Slavic/Russian root), grammarCase (case/tense/form), shortExplanation (1-2 warm sentences), relatedWords (3 related Russian words with brief glosses).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lemma: {type: Type.STRING},
              root: {type: Type.STRING},
              grammarCase: {type: Type.STRING},
              shortExplanation: {type: Type.STRING},
              relatedWords: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
          },
        },
      });

      const parsed = safeJsonParse((response.text ?? '{}').trim());
      lruSet(wordInsightCache, cacheKey, parsed, MAX_WORD_CACHE);
      return res.json(parsed);
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        textQuotaCooldownUntil = Date.now() + 15 * 60_000;
      }
      return res.status(503).json({error: 'Word insight temporarily unavailable.'});
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SLOVO server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
