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
  posZh: string;
  feats: string;
  featLabelEn: string;
  featLabelRu: string;
  featLabelZh: string;
  stressed: string;
}

const POS_LABELS: Record<string, {en: string; ru: string; zh: string}> = {
  N: {en: 'Noun', ru: 'Существительное', zh: '名词'},
  V: {en: 'Verb', ru: 'Глагол', zh: '动词'},
  A: {en: 'Adjective', ru: 'Прилагательное', zh: '形容词'},
  P: {en: 'Participle / Gerund', ru: 'Причастие / Деепричастие', zh: '分词 / 副动词'},
  D: {en: 'Adverb', ru: 'Наречие', zh: '副词'},
  R: {en: 'Pronoun', ru: 'Местоимение', zh: '代词'},
  I: {en: 'Preposition', ru: 'Предлог', zh: '介词'},
  C: {en: 'Conjunction', ru: 'Союз', zh: '连词'},
  L: {en: 'Particle', ru: 'Частица', zh: '语气词'},
  M: {en: 'Numeral', ru: 'Числительное', zh: '数词'},
  X: {en: 'Interjection', ru: 'Междометие', zh: '感叹词'},
  O: {en: 'Word', ru: 'Слово', zh: '词'},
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

const FEAT_ZH: Record<string, string> = {
  pf: '完成体',
  ipf: '未完成体',
  past: '过去时',
  pres: '现在时',
  fut: '将来时',
  imp: '命令式',
  nom: '主格',
  gen: '属格',
  dat: '与格',
  acc: '宾格',
  ins: '工具格',
  loc: '前置格',
  voc: '呼格',
  sg: '单数',
  pl: '复数',
  m: '阳性',
  f: '阴性',
  n: '中性',
  '1per': '第一人称',
  '2per': '第二人称',
  '3per': '第三人称',
};

export interface CorpusHomographRaw {
  base: string;
  target: string;
  contrast: string;
  ru: string;
  en: string;
  ref: string;
}

export interface CorpusClozeRaw {
  ref: string;
  blankRu: string;
  ans: string;
  opts: string[];
  en: string;
  pos: string;
  feats: string;
  theme: string;
}

export interface CorpusMannaRaw {
  ref: string;
  b: number;
  c: number;
  v: number;
  ru: string;
  en: string;
  zh: string;
  theme: string;
}

export interface RuStudyPackPayload {
  v: number;
  audit: {
    homographs: number;
    cloze: number;
    manna: number;
    xrefs: number;
  };
  homographs: CorpusHomographRaw[];
  cloze: CorpusClozeRaw[];
  manna: CorpusMannaRaw[];
  xrefs: Record<string, number[]>;
}

export interface AdaptiveNodeMeta {
  avgWords: number;
  everydayPct: number;
  keywords: string[];
}

export interface RuAdaptiveCoursePayload {
  v: number;
  nodes: Record<string, Array<[number, number, number]>>;
  meta?: Record<string, AdaptiveNodeMeta>;
}

export interface StrongsAtlasRoot {
  id: string;
  strongs: string;
  language: 'Hebrew' | 'Greek';
  original: string;
  translit: string;
  correctRu: string;
  insightRu: string;
  insightEn: string;
  verseRef: string;
  verses: Array<[number, number, number]>;
  totalUses: number;
  theme: string;
}

export interface StrongsAtlasPayload {
  v: number;
  audit: {
    totalRoots: number;
    hebrewRoots: number;
    greekRoots: number;
  };
  roots: StrongsAtlasRoot[];
}

let nlpCache: RuNlpIndexPayload | null = null;
let inflightLoad: Promise<RuNlpIndexPayload | null> | null = null;
let studyPackCache: RuStudyPackPayload | null = null;
let inflightStudyPackLoad: Promise<RuStudyPackPayload | null> | null = null;
let adaptiveCourseCache: RuAdaptiveCoursePayload | null = null;
let inflightAdaptiveCourseLoad: Promise<RuAdaptiveCoursePayload | null> | null = null;
let strongsAtlasCache: StrongsAtlasPayload | null = null;
let inflightStrongsAtlasLoad: Promise<StrongsAtlasPayload | null> | null = null;

export function setRuNlpIndexData(payload: RuNlpIndexPayload): void {
  nlpCache = payload;
}

export function setRuStudyPackData(payload: RuStudyPackPayload): void {
  studyPackCache = payload;
}

export function setRuAdaptiveCourseData(payload: RuAdaptiveCoursePayload): void {
  adaptiveCourseCache = payload;
}

export function setStrongsAtlasData(payload: StrongsAtlasPayload): void {
  strongsAtlasCache = payload;
}

async function fetchGzJsonAsset<T>(url: string, versionHash?: string): Promise<T | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const reqUrl = versionHash ? `${url}?v=${encodeURIComponent(versionHash)}` : url;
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
    return JSON.parse(jsonText) as T;
  } catch {
    return null;
  }
}

export async function preloadRuNlpIndex(versionHash?: string): Promise<RuNlpIndexPayload | null> {
  if (nlpCache) return nlpCache;
  if (inflightLoad) return inflightLoad;

  inflightLoad = fetchGzJsonAsset<RuNlpIndexPayload>('/data/ru-nlp-index.json.gz', versionHash).then(
    (parsed) => {
      if (parsed) nlpCache = parsed;
      inflightLoad = null;
      return parsed;
    }
  );

  return inflightLoad;
}

export async function preloadRuStudyPack(versionHash?: string): Promise<RuStudyPackPayload | null> {
  if (studyPackCache) return studyPackCache;
  if (inflightStudyPackLoad) return inflightStudyPackLoad;

  inflightStudyPackLoad = fetchGzJsonAsset<RuStudyPackPayload>(
    '/data/ru-study-pack.json.gz',
    versionHash
  ).then((parsed) => {
    if (parsed) studyPackCache = parsed;
    inflightStudyPackLoad = null;
    return parsed;
  });

  return inflightStudyPackLoad;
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
    posZh: posMeta.zh,
    feats,
    featLabelEn: formatFeats(feats, FEAT_EN),
    featLabelRu: formatFeats(feats, FEAT_RU),
    featLabelZh: formatFeats(feats, FEAT_ZH),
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

export function getCorpusHomographs(): CorpusHomographRaw[] {
  return studyPackCache?.homographs ?? [];
}

export function getCorpusClozeDrills(): CorpusClozeRaw[] {
  return studyPackCache?.cloze ?? [];
}

export function getCorpusMannaPool(): CorpusMannaRaw[] {
  return studyPackCache?.manna ?? [];
}

export async function preloadRuAdaptiveCourse(versionHash?: string): Promise<RuAdaptiveCoursePayload | null> {
  if (adaptiveCourseCache) return adaptiveCourseCache;
  if (inflightAdaptiveCourseLoad) return inflightAdaptiveCourseLoad;

  inflightAdaptiveCourseLoad = fetchGzJsonAsset<RuAdaptiveCoursePayload>(
    '/data/ru-adaptive-course.json.gz',
    versionHash
  ).then((parsed) => {
    if (parsed) adaptiveCourseCache = parsed;
    inflightAdaptiveCourseLoad = null;
    return parsed;
  });

  return inflightAdaptiveCourseLoad;
}

export function getAdaptiveNodeVerses(nodeId: string): Array<[number, number, number]> | null {
  return adaptiveCourseCache?.nodes[nodeId] ?? null;
}

export function getAdaptiveNodeMeta(nodeId: string): AdaptiveNodeMeta | null {
  return adaptiveCourseCache?.meta?.[nodeId] ?? null;
}

export function getCrossTestamentCoords(
  book: number,
  chapter: number,
  verse: number
): number[] {
  if (!studyPackCache) return [];
  const coord = book * 1_000_000 + chapter * 1_000 + verse;
  return studyPackCache.xrefs[String(coord)] ?? [];
}

export async function preloadStrongsAtlas(versionHash?: string): Promise<StrongsAtlasPayload | null> {
  if (strongsAtlasCache) return strongsAtlasCache;
  if (inflightStrongsAtlasLoad) return inflightStrongsAtlasLoad;

  inflightStrongsAtlasLoad = fetchGzJsonAsset<StrongsAtlasPayload>(
    '/data/strongs-atlas.json.gz',
    versionHash
  ).then((parsed) => {
    if (parsed) strongsAtlasCache = parsed;
    inflightStrongsAtlasLoad = null;
    return parsed;
  });

  return inflightStrongsAtlasLoad;
}

export function getStrongsAtlasRoots(): StrongsAtlasRoot[] {
  return strongsAtlasCache?.roots ?? [];
}

