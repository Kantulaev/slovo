import 'dotenv/config';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Type, ThinkingLevel} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Small in-memory LRU-like cache for Gemini TTS clips to keep playback instant and free-tier friendly
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 80;

async function createServer() {
  const app = express();
  app.use(express.json({limit: '12mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiAvailable: Boolean(getAiClient()),
    });
  });

  // Server-side proxy for Bolls Bible API POST endpoints (avoids browser CORS preflight rejection)
  app.post('/api/bolls/get-verses', async (req, res) => {
    try {
      if (!Array.isArray(req.body) || req.body.length === 0 || req.body.length > 60) {
        return res.status(400).json({error: 'Invalid verses batch payload'});
      }
      const upstream = await fetch('https://bolls.life/get-verses/', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(req.body),
      });
      if (!upstream.ok) {
        return res.status(upstream.status).json({error: `Bolls upstream HTTP ${upstream.status}`});
      }
      const data = await upstream.json();
      return res.json(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bolls proxy error';
      return res.status(502).json({error: msg});
    }
  });

  app.post('/api/bolls/get-parallel-verses', async (req, res) => {
    try {
      const {translations, verses, book, chapter} = req.body ?? {};
      if (!Array.isArray(translations) || !Array.isArray(verses) || !Number.isInteger(book) || !Number.isInteger(chapter)) {
        return res.status(400).json({error: 'Invalid parallel verses payload'});
      }
      const upstream = await fetch('https://bolls.life/get-parallel-verses/', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({translations, verses, book, chapter}),
      });
      if (!upstream.ok) {
        return res.status(upstream.status).json({error: `Bolls upstream HTTP ${upstream.status}`});
      }
      const data = await upstream.json();
      return res.json(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bolls proxy error';
      return res.status(502).json({error: msg});
    }
  });

  /**
   * POST /api/gemini/tts
   * Free-tier Gemini 3.8 Flash Lite TTS for clear Russian scripture pronunciation.
   * Returns base64 WAV audio (audio/wav, 24kHz mono 16-bit).
   */
  app.post('/api/gemini/tts', async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const slow = Boolean(req.body?.slow);
      const voiceName =
        typeof req.body?.voiceName === 'string' &&
        ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'].includes(req.body.voiceName)
          ? req.body.voiceName
          : 'Kore';

      if (!text || text.length > 700) {
        return res.status(400).json({error: 'Текст должен содержать от 1 до 700 символов.'});
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_UNAVAILABLE',
          message: 'Gemini TTS не активен — используется встроенная озвучка браузера.',
        });
      }

      const cacheKey = `${voiceName}:${slow ? 'slow' : 'norm'}:${text}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        return res.json({audioBase64: cached, mimeType: 'audio/wav', cached: true});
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
              } as Record<string, unknown>,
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

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({error: 'Gemini не вернул аудиоданные.'});
      }

      if (ttsCache.size >= MAX_TTS_CACHE) {
        const firstKey = ttsCache.keys().next().value;
        if (firstKey) ttsCache.delete(firstKey);
      }
      ttsCache.set(cacheKey, base64Audio);

      return res.json({audioBase64: base64Audio, mimeType: 'audio/wav', cached: false});
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'TTS generation failed';
      console.error('Gemini TTS error:', msg);
      return res.status(500).json({error: msg});
    }
  });

  /**
   * POST /api/gemini/pronunciation
   * Checks Russian pronunciation using:
   *  1) gemini-3.5-transcribe (if audioBase64 is uploaded from MediaRecorder)
   *  2) gemini-4-hydrogen (structured JSON evaluation with warm tutor feedback & stress tips)
   */
  app.post('/api/gemini/pronunciation', async (req, res) => {
    try {
      const targetText = typeof req.body?.targetText === 'string' ? req.body.targetText.trim() : '';
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
      let transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';

      if (!targetText || targetText.length > 700) {
        return res.status(400).json({error: 'Некорректный целевой стих.'});
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_UNAVAILABLE',
          message: 'Gemini API недоступен — используется локальная проверка произношения.',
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
        transcript = (transResp.text ?? '').trim();
      }

      if (!transcript) {
        return res.status(400).json({error: 'Не удалось распознать речь. Попробуйте записать ещё раз.'});
      }

      const evalResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Целевой русский стих: "${targetText}"\nПроизнесено учеником: "${transcript}"\nОцени точность произношения и совпадение слов мягко и поддерживающе (как заботливый преподаватель русского языка).`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          systemInstruction:
            'Ты мягкий преподаватель русского языка. Верни JSON: score (0-100), feedbackRu (1-2 ободряющих предложения на русском), stressTips (1-2 конкретных совета по ударению или трудным звукам), words (массив по каждому слову целевого стиха со статусом match | close | miss).',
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

      const parsed = JSON.parse((evalResp.text ?? '{}').trim());
      return res.json({
        transcript,
        score: typeof parsed.score === 'number' ? Math.max(0, Math.min(100, parsed.score)) : 75,
        feedbackRu: parsed.feedbackRu || 'Хорошая попытка! Продолжайте спокойно практиковать ударения.',
        stressTips: Array.isArray(parsed.stressTips) ? parsed.stressTips.slice(0, 3) : [],
        words: Array.isArray(parsed.words) ? parsed.words : [],
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Pronunciation check failed';
      console.error('Gemini pronunciation error:', msg);
      return res.status(500).json({error: msg});
    }
  });

  /**
   * POST /api/gemini/word-insight
   * Concise Russian biblical word grammar & root breakdown using free-tier gemini-4-hydrogen.
   */
  app.post('/api/gemini/word-insight', async (req, res) => {
    try {
      const word = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
      const verseText = typeof req.body?.verseText === 'string' ? req.body.verseText.trim() : '';
      const uiLang = typeof req.body?.uiLang === 'string' ? req.body.uiLang : 'ru';

      if (!word || word.length > 60) {
        return res.status(400).json({error: 'Некорректное слово.'});
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({error: 'GEMINI_UNAVAILABLE'});
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Слово: "${word}"\nКонтекст стиха: "${verseText}"\nЯзык пояснения: ${uiLang}`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          systemInstruction:
            'Дай очень краткий и точный разбор русского слова из библейского стиха. Верни JSON: lemma (начальная форма с ударением знаком ударения), root (корень слова), grammarCase (падеж/время/форма), shortExplanation (1-2 предложения), relatedWords (3 однокоренных слова).',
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

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Word insight failed';
      return res.status(500).json({error: msg});
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SLOVO server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
