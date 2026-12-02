import {gunzipSync, strFromU8} from 'fflate';
import {stripStress} from '../utils/russianLinguistics';

export interface RawAutoRootBranch {
  ru: string;
  l: string;
  p: string;
  c: number;
  ref: string;
}

export interface RawAutoRootFamily {
  id: string;
  rootRu: string;
  stem: string;
  total: number;
  words: RawAutoRootBranch[];
}

export interface RawAutoSlavonicEntry {
  archaic: string;
  archaicStressed: string;
  modern: string;
  modernStressed: string;
  verseRef: string;
  synodSnippet: string;
  modernSnippet: string;
  score: number;
}

export interface RuNlpIndexPayload {
  v: number;
  audit: {
    btiVerses: number;
    synodVerses: number;
    nrtVerses: number;
    morphEntries: number;
    autoRoots: number;
    synonymEntries: number;
    slavonicAligned: number;
    strongsAligned: number;
    cefrChapters: number;
  };
  /** wordform -> [lemma, posShort, compactFeats, bestStressed] */
  morph: Record<string, [string, string, string, string]>;
  roots: RawAutoRootFamily[];
  /** lemma -> Array<[neighborLemma, neighborStressed]> */
  synonyms: Record<string, Array<[string, string]>>;
  slavonic: RawAutoSlavonicEntry[];
  /** lemma -> [otStrongsCode, ntStrongsCode] */
  strongs: Record<string, [string, string]>;
  /** "book:chapter" -> "A2" | "B1" | "B2" | "C1" */
  cefr: Record<string, string>;
}

export interface RuMorphLookup {
  lemma: string;
  posCode: string;
  posEn: string;
  posRu: string;
  feats: string;
  featLabelEn: string;
  featLabelRu: string;
  stressed: string;
}

const POS_LABELS: Record<string, {en: string; ru: string}> = {
  N: {en: 'Noun', ru: 'Существительное'},
  V: {en: 'Verb', ru: 'Глагол'},
  A: {en: 'Adjective', ru: 'Прилагательное'},
  P: {en: 'Participle / Gerund', ru: 'Причастие / Деепричастие'},
  D: {en: 'Adverb', ru: 'Наречие'},
  R: {en: 'Pronoun', ru: 'Местоимение'},
  I: {en: 'Preposition', ru: 'Предлог'},
  C: {en: 'Conjunction', ru: 'Союз'},
  L: {en: 'Particle', ru: 'Частица'},
  M: {en: 'Numeral', ru: 'Числительное'},
  X: {en: 'Interjection', ru: 'Междометие'},
  O: {en: 'Word', ru: 'Слово'},
};

const FEAT_EN: Record<string, string> = {
  pf: 'Perfective aspect',
  ipf: 'Imperfective aspect',
  past: 'Past tense',
  pres: 'Present tense',
  fut: 'Future tense',
  imp: 'Imperative mood',
  nom: 'Nominative',
  gen: 'Genitive',
  dat: 'Dative',
  acc: 'Accusative',
  ins: 'Instrumental',
  loc: 'Prepositional',
  voc: 'Vocative',
  sg: 'sg.',
  pl: 'pl.',
  m: 'masc.',
  f: 'fem.',
  n: 'neut.',
  '1per': '1st person',
  '2per': '2nd person',
  '3per': '3rd person',
};

const FEAT_RU: Record<string, string> = {
  pf: 'Совершенный вид',
  ipf: 'Несовершенный вид',
  past: 'Прошедшее время',
  pres: 'Настоящее время',
  fut: 'Будущее время',
  imp: 'Повелительное наклонение',
  nom: 'Именительный падеж',
  gen: 'Родительный падеж',
  dat: 'Дательный падеж',
  acc: 'Винительный падеж',
  ins: 'Творительный падеж',
  loc: 'Предложный падеж',
  voc: 'Звательный падеж',
  sg: 'ед. ч.',
  pl: 'мн. ч.',
  m: 'муж. р.',
  f: 'жен. р.',
  n: 'ср. р.',
  '1per': '1-е лицо',
  '2per': '2-е лицо',
  '3per': '3-е лицо',
};

let nlpCache: RuNlpIndexPayload | null = null;
let inflightLoad: Promise<RuNlpIndexPayload | null> | null = null;

export function setRuNlpIndexData(payload: RuNlpIndexPayload): void {
  nlpCache = payload;
}

export async function preloadRuNlpIndex(): Promise<RuNlpIndexPayload | null> {
  if (nlpCache) return nlpCache;
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async (): Promise<RuNlpIndexPayload | null> => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
    try {
      const res = await fetch('/data/ru-nlp-index.json.gz');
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
      const parsed = JSON.parse(jsonText) as RuNlpIndexPayload;
      nlpCache = parsed;
      return parsed;
    } catch {
      return null;
    } finally {
      inflightLoad = null;
    }
  })();

  return inflightLoad;
}

function normalizeRuLookupKey(word: string): string {
  return stripStress(word).toLowerCase().replace(/[^а-яё]/g, '');
}

function formatFeats(feats: string, map: Record<string, string>): string {
  if (!feats) return '';
  return feats
    .split(',')
    .map((f) => map[f] || f)
    .filter(Boolean)
    .join(' · ');
}

export function getRuMorph(word: string): RuMorphLookup | null {
  if (!nlpCache) return null;
  const key = normalizeRuLookupKey(word);
  if (!key) return null;
  const hit = nlpCache.morph[key] ?? nlpCache.morph[key.replace(/ё/g, 'е')];
  if (!hit) return null;
  const [lemma, posCode, feats, stressed] = hit;
  const posMeta = POS_LABELS[posCode] || POS_LABELS.O;
  return {
    lemma,
    posCode,
    posEn: posMeta.en,
    posRu: posMeta.ru,
    feats,
    featLabelEn: formatFeats(feats, FEAT_EN),
    featLabelRu: formatFeats(feats, FEAT_RU),
    stressed,
  };
}

export function getRuContextualSynonyms(
  word: string
): Array<{word: string; stressed: string}> {
  if (!nlpCache) return [];
  const key = normalizeRuLookupKey(word);
  if (!key || key.length < 3) return [];
  const m = nlpCache.morph[key] ?? nlpCache.morph[key.replace(/ё/g, 'е')];
  const lemma = (m ? m[0] : key).replace(/ё/g, 'е');
  const neighbors = nlpCache.synonyms[lemma];
  if (!neighbors || neighbors.length === 0) return [];
  return neighbors.map(([w, st]) => ({word: w, stressed: st}));
}

export function getRuAutoStrongs(word: string, bookId: number): string | undefined {
  if (!nlpCache) return undefined;
  const key = normalizeRuLookupKey(word);
  if (!key || key.length < 3) return undefined;
  const m = nlpCache.morph[key] ?? nlpCache.morph[key.replace(/ё/g, 'е')];
  const lemma = (m ? m[0] : key).replace(/ё/g, 'е');
  const pair = nlpCache.strongs[lemma];
  if (!pair) return undefined;
  const preferred = bookId <= 39 ? pair[0] || pair[1] : pair[1] || pair[0];
  return preferred || undefined;
}

export function getRuAutoRoots(): RawAutoRootFamily[] {
  return nlpCache?.roots ?? [];
}

export function getRuAlignedSlavonicEntries(): RawAutoSlavonicEntry[] {
  return nlpCache?.slavonic ?? [];
}

export function getChapterCefrLevel(bookId: number, chapter: number): string | null {
  if (!nlpCache) return null;
  return nlpCache.cefr[`${bookId}:${chapter}`] ?? null;
}

export function isRuNlpLoaded(): boolean {
  return nlpCache !== null;
}

export function getRuNlpAudit() {
  return nlpCache?.audit ?? null;
}
