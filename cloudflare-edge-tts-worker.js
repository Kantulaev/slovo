/**
 * Free Cloudflare Worker proxy for Microsoft Edge Neural TTS (100,000 req/day free).
 * Deploy: create a Worker at https://dash.cloudflare.com -> paste this file -> Deploy,
 * then paste the Worker URL into SLOVO Settings -> "Edge TTS Server URL" (or VITE_EDGE_TTS_URL).
 */

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const WSS_URL = 'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1';
const CHROMIUM_FULL_VERSION = '143.0.3650.96';
const SEC_MS_GEC_VERSION = `2-${CHROMIUM_FULL_VERSION}`;
const WIN_EPOCH = 11644473600n;
const S_TO_NS = 10000000n;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

async function generateSecMsGec() {
  const ticks = BigInt(Math.floor(Date.now() / 1000)) + WIN_EPOCH;
  const rounded = (ticks - (ticks % 300n)) * S_TO_NS;
  const str = `${rounded.toString()}${TRUSTED_CLIENT_TOKEN}`;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function escapeXml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toBase64(uint8) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < uint8.length; i += chunk) {
    binary += String.fromCharCode(...uint8.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {status: 204, headers: CORS_HEADERS});
    }

    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.endsWith('/health')) {
      return Response.json({ok: true, edgeTtsAvailable: true}, {headers: CORS_HEADERS});
    }

    if (request.method !== 'POST') {
      return Response.json({error: 'Use POST with {text, voice, rate, slow}'}, {status: 405, headers: CORS_HEADERS});
    }

    try {
      const body = await request.json();
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 1500) {
        return Response.json({error: 'Invalid text length'}, {status: 400, headers: CORS_HEADERS});
      }

      const voice =
        typeof body?.voice === 'string' && /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/.test(body.voice)
          ? body.voice
          : 'ru-RU-SvetlanaNeural';
      const slow = Boolean(body?.slow);
      const numericRate = typeof body?.rate === 'number' ? Math.max(0.55, Math.min(1.5, body.rate)) : 0.95;
      const effRate = slow ? 0.72 : numericRate;
      const ratePct = Math.round((effRate - 1) * 100);
      const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

      const secMsGec = await generateSecMsGec();
      const connId = crypto.randomUUID().replace(/-/g, '');
      const wsUrl = `${WSS_URL}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}&ConnectionId=${connId}`;

      const resp = await fetch(wsUrl.replace('wss://', 'https://'), {
        headers: {
          Upgrade: 'websocket',
          Connection: 'Upgrade',
          Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
        },
      });

      const ws = resp.webSocket;
      if (!ws) {
        return Response.json({error: `Upstream WebSocket failed (${resp.status})`}, {status: 502, headers: CORS_HEADERS});
      }
      ws.accept();

      const audioChunks = [];
      const wordBoundaries = [];
      const reqId = crypto.randomUUID().replace(/-/g, '');

      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          try {
            ws.close();
          } catch {}
          reject(new Error('Edge TTS timeout'));
        }, 12000);

        ws.addEventListener('message', (event) => {
          if (typeof event.data === 'string') {
            if (event.data.includes('Path:turn.end')) {
              clearTimeout(timer);
              try {
                ws.close();
              } catch {}
              resolve();
            } else if (event.data.includes('Path:audio.metadata')) {
              const idx = event.data.indexOf('\r\n\r\n');
              if (idx !== -1) {
                try {
                  const meta = JSON.parse(event.data.slice(idx + 4));
                  for (const ev of meta?.Metadata ?? []) {
                    if (ev?.Type === 'WordBoundary' && ev?.Data) {
                      wordBoundaries.push({
                        offsetMs: Math.round((Number(ev.Data.Offset) || 0) / 10000),
                        durationMs: Math.round((Number(ev.Data.Duration) || 0) / 10000),
                        text: String(ev.Data.text?.Text ?? ''),
                      });
                    }
                  }
                } catch {}
              }
            }
          } else {
            const bytes = new Uint8Array(event.data);
            const marker = new TextEncoder().encode('Path:audio\r\n');
            for (let i = 0; i <= bytes.length - marker.length; i++) {
              let match = true;
              for (let j = 0; j < marker.length; j++) {
                if (bytes[i + j] !== marker[j]) {
                  match = false;
                  break;
                }
              }
              if (match) {
                audioChunks.push(bytes.subarray(i + marker.length));
                break;
              }
            }
          }
        });

        ws.addEventListener('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });

        ws.send(
          `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
            JSON.stringify({
              context: {
                synthesis: {
                  audio: {
                    metadataoptions: {sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'true'},
                    outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
                  },
                },
              },
            })
        );

        const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ru-RU"><voice name="${voice}"><prosody rate="${rateStr}">${escapeXml(text)}</prosody></voice></speak>`;
        ws.send(`X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n${ssml}`);
      });

      const totalLen = audioChunks.reduce((s, c) => s + c.length, 0);
      if (totalLen === 0) {
        return Response.json({error: 'Empty audio'}, {status: 502, headers: CORS_HEADERS});
      }
      const merged = new Uint8Array(totalLen);
      let offset = 0;
      for (const c of audioChunks) {
        merged.set(c, offset);
        offset += c.length;
      }

      return Response.json(
        {
          audioBase64: toBase64(merged),
          mimeType: 'audio/mpeg',
          wordBoundaries,
          voice,
        },
        {headers: CORS_HEADERS}
      );
    } catch (err) {
      return Response.json(
        {error: err instanceof Error ? err.message : 'Edge TTS error'},
        {status: 502, headers: CORS_HEADERS}
      );
    }
  },
};
