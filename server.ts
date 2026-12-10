import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Type, ThinkingLevel} from '@google/genai';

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
const ALLOWED_UI_LANGS = new Set(['en', 'ru', 'zh']);

// Circuit breaker so free-tier 429 quotas never spam upstream or flood logs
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

// Shared server-side LRU cache for Russian word grammar breakdowns & flashcard enrichment
const wordInsightCache = new Map<string, Record<string, unknown>>();
const MAX_WORD_CACHE = 300;
const flashcardEnrichCache = new Map<
  string,
  {front: string; back: string; thirdLang?: string; note?: string}
>();
const MAX_FLASHCARD_CACHE = 1000;
const ttsAudioCache = new Map<string, Buffer>();
const MAX_TTS_CACHE = 300;

function splitTtsChunks(text: string, maxLen = 180): string[] {
  const clean = text.replace(/\u0301/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const chunks: string[] = [];
  let remaining = clean;
  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    let breakAt = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
    if (breakAt < 40) breakAt = Math.max(slice.lastIndexOf(', '), slice.lastIndexOf('; '), slice.lastIndexOf(': '));
    if (breakAt < 30) breakAt = slice.lastIndexOf(' ');
    if (breakAt < 20) breakAt = maxLen;
    else breakAt += 1;
    chunks.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks.filter(Boolean);
}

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
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);

  // Baseline security headers (iframe-compatible for AI Studio preview & PWA)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self' https: data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https: wss: ws:; media-src 'self' data: blob:; worker-src 'self' blob:; base-uri 'self'; form-action 'self'; object-src 'none';"
    );
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  // Strict default JSON body limit (pronunciation route overrides to 8mb for audio blobs)
  const defaultJson = express.json({limit: '256kb'});
  const audioJson = express.json({limit: '8mb'});

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiAvailable: Boolean(getAiClient()),
    });
  });

  // Cross-device Russian TTS MP3 proxy (essential for HarmonyOS / Huawei / Android devices lacking native Russian voices)
  app.get('/api/tts', async (req, res) => {
    try {
      const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
      const clean = rawQ.replace(/\u0301/g, '').replace(/\s+/g, ' ').trim();
      if (!clean || clean.length > 700) {
        return res.status(400).json({error: 'Invalid TTS text.'});
      }

      const slow = req.query.slow === '1' || req.query.slow === 'true';
      const cacheKey = `${slow ? 's' : 'n'}:${clean.toLowerCase()}`;
      const cachedBuf = lruGet(ttsAudioCache, cacheKey);
      if (cachedBuf) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(cachedBuf);
      }

      if (isRateLimited(`tts:${getClientIp(req)}`, 120, 60_000)) {
        return res.status(429).json({error: 'Too many audio requests.'});
      }

      const chunks = splitTtsChunks(clean, 180);
      if (chunks.length === 0) {
        return res.status(400).json({error: 'Empty TTS text.'});
      }

      const partBuffers: Buffer[] = [];
      for (const chunk of chunks) {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ru&ttsspeed=${slow ? '0.6' : '1'}&q=${encodeURIComponent(chunk)}`;
        const upstream = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
            Referer: 'https://translate.google.com/',
          },
          signal: AbortSignal.timeout(8000),
        });
        if (!upstream.ok) {
          return res.status(502).json({error: 'TTS upstream unavailable.'});
        }
        const ab = await upstream.arrayBuffer();
        partBuffers.push(Buffer.from(ab));
      }

      const combined = Buffer.concat(partBuffers);
      if (combined.byteLength === 0) {
        return res.status(502).json({error: 'Empty TTS audio response.'});
      }

      lruSet(ttsAudioCache, cacheKey, combined, MAX_TTS_CACHE);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(combined);
    } catch {
      return res.status(502).json({error: 'TTS service unavailable.'});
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

  /**
   * POST /api/gemini/flashcard-enrich
   * Adds accurate Russian acute stress (\u0301) on multi-syllable Russian words and
   * automatically provides a 3rd-language bridge translation:
   * - Russian + Chinese -> adds English in thirdLang
   * - Russian + English -> adds Simplified Chinese in thirdLang (and optional pinyin note)
   */
  app.post('/api/gemini/flashcard-enrich', defaultJson, async (req, res) => {
    try {
      const rawItems = Array.isArray(req.body?.items) ? (req.body.items as unknown[]) : [];
      if (rawItems.length === 0 || rawItems.length > 80) {
        return res.status(400).json({error: 'Provide between 1 and 80 flashcards.'});
      }

      interface EnrichItemPayload {
        front: string;
        back: string;
        thirdLang: string;
        note: string;
      }
      interface EnrichItemResult {
        front: string;
        back: string;
        thirdLang?: string;
        note?: string;
      }

      const items: EnrichItemPayload[] = rawItems.map((raw: unknown): EnrichItemPayload => {
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        return {
          front: typeof obj.front === 'string' ? obj.front.trim().slice(0, 300) : '',
          back: typeof obj.back === 'string' ? obj.back.trim().slice(0, 300) : '',
          thirdLang: typeof obj.thirdLang === 'string' ? obj.thirdLang.trim().slice(0, 300) : '',
          note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 300) : '',
        };
      });

      const cacheKeys = items.map(
        (it: EnrichItemPayload) =>
          `${it.front.replace(/\u0301/g, '').toLowerCase()}||${it.back.replace(/\u0301/g, '').toLowerCase()}||${it.thirdLang.toLowerCase()}`
      );
      const output: Array<EnrichItemResult | null> = items.map((_it: EnrichItemPayload, idx: number) => {
        const hit = lruGet(flashcardEnrichCache, cacheKeys[idx]);
        return hit ? {...hit} : null;
      });

      const missingIndices: number[] = [];
      for (let i = 0; i < items.length; i++) {
        if (!output[i] && items[i].front) {
          missingIndices.push(i);
        }
      }

      if (missingIndices.length === 0) {
        return res.json({
          items: output.map((o: EnrichItemResult | null, i: number) => o ?? items[i]),
        });
      }

      if (isRateLimited(`fc-enrich:${getClientIp(req)}`, 60, 60_000)) {
        return res.status(429).json({error: 'RATE_LIMITED'});
      }

      const ai = getAiClient('v1beta');
      if (!ai || Date.now() < textQuotaCooldownUntil) {
        return res.status(503).json({error: 'GEMINI_UNAVAILABLE'});
      }

      const batchPayload = missingIndices.map((origIdx, batchPos) => ({
        idx: batchPos,
        front: items[origIdx].front.replace(/\u0301/g, ''),
        back: items[origIdx].back.replace(/\u0301/g, ''),
        thirdLang: items[origIdx].thirdLang,
        note: items[origIdx].note,
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: JSON.stringify(batchPayload),
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
          systemInstruction: [
            'You are an authoritative Russian orthoepy lexicographer and trilingual translator (Russian, Simplified Chinese, English).',
            'Process each input flashcard object in the JSON array cleanly:',
            '1) RUSSIAN STRESS: For both "front" and "back", if the text contains Russian Cyrillic letters, insert the Unicode combining acute accent U+0301 immediately AFTER the stressed vowel of every multi-syllable Russian word (e.g. "Гото́вить", "Учи́ться", "Любо́вь", "Споко́йной но́чи").',
            '   - NEVER add U+0301 to single-syllable Russian words (e.g. "мир", "дом", "он", "да", "хлеб").',
            '   - NEVER add U+0301 to words containing "ё" or "Ё" (since ё is always stressed).',
            '   - NEVER change spelling, capitalization, punctuation, or non-Russian words.',
            '   - Use the pair translation and note to disambiguate Russian homographs accurately (e.g. "му́ка" torment vs "мука́" flour, "за́мок" castle vs "замо́к" lock).',
            '2) LONE RUSSIAN WORD OR PHRASE (when input "back" is empty and "front" contains Russian Cyrillic letters):',
            '   - Stress "front" accurately per rule (1).',
            '   - Set "back" to a concise, natural Simplified Chinese translation (Hanzi only, no parentheses).',
            '   - Set "thirdLang" (if empty) to a concise, natural English translation (no parentheses).',
            '   - If "note" is empty, optionally put clean tone-marked Pinyin in "note".',
            '3) 3RD LANGUAGE BRIDGE (when input "back" is non-empty and "thirdLang" is empty):',
            '   - If one side is Russian and the other side is Chinese (Hanzi), set "thirdLang" to a concise, natural English translation (without parentheses).',
            '   - If one side is Russian and the other side is English (Latin letters), set "thirdLang" to a concise, natural Simplified Chinese translation (Hanzi only), and if "note" is empty you may optionally put clean tone-marked Pinyin in "note".',
            '   - If "thirdLang" is already non-empty or neither RU+ZH nor RU+EN applies, keep "thirdLang" unchanged.',
            'Return ONLY a JSON array matching the input order and length with keys: idx, front, back, thirdLang, note.',
          ].join('\n'),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                idx: {type: Type.INTEGER},
                front: {type: Type.STRING},
                back: {type: Type.STRING},
                thirdLang: {type: Type.STRING},
                note: {type: Type.STRING},
              },
              required: ['idx', 'front', 'back'],
            },
          },
        },
      });

      const rawArr = JSON.parse((response.text ?? '[]').trim());
      if (Array.isArray(rawArr)) {
        for (const entry of rawArr) {
          if (!entry || typeof entry !== 'object') continue;
          const batchPos = Number((entry as Record<string, unknown>).idx);
          if (!Number.isInteger(batchPos) || batchPos < 0 || batchPos >= missingIndices.length) continue;
          const origIdx = missingIndices[batchPos];
          const orig = items[origIdx];
          const candFront =
            typeof (entry as Record<string, unknown>).front === 'string'
              ? ((entry as Record<string, unknown>).front as string).trim()
              : orig.front;
          const candBack =
            typeof (entry as Record<string, unknown>).back === 'string'
              ? ((entry as Record<string, unknown>).back as string).trim()
              : orig.back;

          // Integrity guard: stripping U+0301 must preserve exact original spelling
          const safeFront =
            candFront.replace(/\u0301/g, '').toLowerCase() ===
            orig.front.replace(/\u0301/g, '').toLowerCase()
              ? candFront
              : orig.front;
          const safeBack = !orig.back
            ? candBack.slice(0, 300)
            : candBack.replace(/\u0301/g, '').toLowerCase() ===
                orig.back.replace(/\u0301/g, '').toLowerCase()
              ? candBack
              : orig.back;

          const candThird =
            orig.thirdLang ||
            (typeof (entry as Record<string, unknown>).thirdLang === 'string'
              ? ((entry as Record<string, unknown>).thirdLang as string).trim().slice(0, 300)
              : '');
          const candNote =
            orig.note ||
            (typeof (entry as Record<string, unknown>).note === 'string'
              ? ((entry as Record<string, unknown>).note as string).trim().slice(0, 300)
              : '');

          const enriched = {
            front: safeFront,
            back: safeBack,
            thirdLang: candThird || undefined,
            note: candNote || undefined,
          };
          output[origIdx] = enriched;
          lruSet(flashcardEnrichCache, cacheKeys[origIdx], enriched, MAX_FLASHCARD_CACHE);
        }
      }

      return res.json({
        items: output.map(
          (o: EnrichItemResult | null, i: number): EnrichItemResult =>
            o ?? {
              front: items[i].front,
              back: items[i].back,
              thirdLang: items[i].thirdLang || undefined,
              note: items[i].note || undefined,
            }
        ),
      });
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        textQuotaCooldownUntil = Date.now() + 15 * 60_000;
      }
      return res.status(503).json({error: 'Flashcard enrichment temporarily unavailable.'});
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  app.get('/fonts/:file', (req, res, next) => {
    const safeFile = path.basename(req.params.file || '');
    if (!/^[A-Za-z0-9._-]+\.(ttf|woff2)$/.test(safeFile)) {
      return next();
    }
    const fontPath = isProd
      ? path.resolve(__dirname, 'dist', 'fonts', safeFile)
      : path.resolve(__dirname, 'public', 'fonts', safeFile);
    if (!fs.existsSync(fontPath)) {
      return next();
    }
    res.setHeader('Content-Type', safeFile.endsWith('.ttf') ? 'font/ttf' : 'font/woff2');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (req.query.download === '1' || safeFile.endsWith('.ttf')) {
      res.setHeader('Content-Disposition', `attachment; filename="${safeFile}"`);
    }
    return res.sendFile(fontPath);
  });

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
