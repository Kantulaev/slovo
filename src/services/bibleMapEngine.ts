import {gunzipSync, strFromU8} from 'fflate';
import {getManifestFileHash, loadOfflineBible, syncDataManifestVersion} from './offlineBibleEngine';

export interface BibleMapPlace {
  id: string;
  lat: number;
  lng: number;
  region: string;
  eras: string[];
  ru: string;
  ruStressed: string;
  en: string;
  zh: string;
  descEn: string;
  descRu: string;
  descZh: string;
  total: number;
  ot: number;
  nt: number;
  topBooks: Array<{b: number; cnt: number; c?: number; v?: number}>;
  samples: Array<[number, number, number]>;
  allCoords?: number[];
  quiz: {
    ref: string;
    ruMasked: string;
    en: string;
  } | null;
}

export interface BibleMapJourney {
  id: string;
  color: string;
  titleEn: string;
  titleRu: string;
  titleZh: string;
  stops: string[];
}

export interface BibleMapPayload {
  v: number;
  places: BibleMapPlace[];
  journeys: BibleMapJourney[];
}

let mapDataCache: BibleMapPayload | null = null;
let inflightMapLoad: Promise<BibleMapPayload | null> | null = null;

export function setBibleMapData(payload: BibleMapPayload): void {
  mapDataCache = payload;
}

export async function preloadBibleMapData(
  ruTranslation = 'BTI',
  parallelTranslation = 'BSB'
): Promise<BibleMapPayload | null> {
  // Also pre-warm active Bible translations in parallel so verse samples resolve cleanly in 0ms
  void loadOfflineBible(ruTranslation);
  if (parallelTranslation && parallelTranslation !== ruTranslation) {
    void loadOfflineBible(parallelTranslation);
  }

  if (mapDataCache) return mapDataCache;
  if (inflightMapLoad) return inflightMapLoad;

  inflightMapLoad = (async () => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
    try {
      await syncDataManifestVersion();
      const mapHash = getManifestFileHash('/data/bible-map-index.json.gz');
      const reqUrl = mapHash
        ? `/data/bible-map-index.json.gz?v=${encodeURIComponent(mapHash)}`
        : '/data/bible-map-index.json.gz';
      const res = await fetch(reqUrl);
      if (!res.ok) return null;
      const buf = new Uint8Array(await res.arrayBuffer());
      let jsonText: string;
      if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
        if (typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('gzip');
          const stream = new Blob([buf]).stream().pipeThrough(ds);
          jsonText = await new Response(stream).text();
        } else {
          jsonText = strFromU8(gunzipSync(buf));
        }
      } else {
        jsonText = new TextDecoder('utf-8').decode(buf);
      }
      const parsed = JSON.parse(jsonText) as BibleMapPayload;
      mapDataCache = parsed;
      return parsed;
    } catch {
      return null;
    } finally {
      inflightMapLoad = null;
    }
  })();

  return inflightMapLoad;
}
