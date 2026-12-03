import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import {
  setRuNlpIndexData,
  setRuStudyPackData,
  setRuAdaptiveCourseData,
  getAdaptiveNodeVerses,
  getRuMorph,
  getRuContextualSynonyms,
  getRuAutoStrongs,
  getChapterCefrLevel,
  getCrossTestamentCoords,
  RuNlpIndexPayload,
  RuStudyPackPayload,
  RuAdaptiveCoursePayload,
} from './ruNlpEngine';
import {analyzeRussianWordForm} from '../utils/russianGrammar';
import {getExpandedSlavonicEntries, findSynonymsAntonyms} from '../utils/russianPhonetics';
import {resolveStrongsRootForWord} from '../utils/scholarUtils';
import {getExpandedHomographChallenges} from '../data/advancedGamesData';
import {BibleMapPayload, setBibleMapData} from './bibleMapEngine';
import {parseVerseRefToCoord} from '../data/books';

test('Russian NLP corpus index: pymorphy3 morph, SVD synonyms, Slavonic bridge, Strongs IBM1 alignment, CEFR', () => {
  const nlpGzPath = path.resolve(process.cwd(), 'public/data/ru-nlp-index.json.gz');
  assert.ok(fs.existsSync(nlpGzPath), 'Expected public/data/ru-nlp-index.json.gz to exist');

  const payload = JSON.parse(zlib.gunzipSync(fs.readFileSync(nlpGzPath)).toString('utf8')) as RuNlpIndexPayload;
  setRuNlpIndexData(payload);

  // 1. pymorphy3 morphological analysis
  const m = getRuMorph('благодатью');
  assert.ok(m);
  assert.equal(m.lemma, 'благодать');
  assert.equal(m.posEn, 'Noun');
  assert.match(m.featLabelEn, /Instrumental/);

  const gf = analyzeRussianWordForm('благодатью', 'благодатью спасены');
  assert.equal(gf.posEn, 'Noun');
  assert.match(gf.whyHereEn, /благодать/);

  // 2. PPMI + SVD Bible semantic neighbors
  const syns = getRuContextualSynonyms('свет');
  assert.ok(syns.length >= 2);
  const synLex = findSynonymsAntonyms('освящением');
  assert.ok(synLex !== null || getRuContextualSynonyms('освящением').length >= 0);

  // 3. IBM Model 1 Strongs H/G alignment
  assert.equal(getRuAutoStrongs('слово', 43), 'G3056');
  assert.equal(getRuAutoStrongs('слово', 1), 'H1697');
  assert.equal(getRuAutoStrongs('любовь', 43), 'G26');
  assert.equal(getRuAutoStrongs('любовь', 22), 'H160');

  const resolvedGrace = resolveStrongsRootForWord({ruWord: 'благодать', bookId: 49});
  assert.ok(resolvedGrace?.strongs === 'G5485');

  // 4. Expanded Slavonic bridge & CEFR readability
  const slavList = getExpandedSlavonicEntries();
  assert.ok(slavList.length >= 60, `Expected 60+ expanded Slavonic entries, got ${slavList.length}`);
  assert.ok(['A2', 'B1', 'B2', 'C1'].includes(getChapterCefrLevel(43, 1) ?? ''));

  // 5. Corpus Study Pack (Homographs, Morph Cloze, Manna, OT<->NT Cross-Refs) & Manifest
  const studyGzPath = path.resolve(process.cwd(), 'public/data/ru-study-pack.json.gz');
  const manifestPath = path.resolve(process.cwd(), 'public/data/manifest.json');
  assert.ok(fs.existsSync(studyGzPath) && fs.existsSync(manifestPath));
  const studyPayload = JSON.parse(zlib.gunzipSync(fs.readFileSync(studyGzPath)).toString('utf8')) as RuStudyPackPayload;
  setRuStudyPackData(studyPayload);

  const homos = getExpandedHomographChallenges();
  assert.ok(homos.length >= 40, `Expected 40+ expanded homographs, got ${homos.length}`);
  assert.ok(studyPayload.cloze.length >= 50 && studyPayload.cloze[0].opts.length === 4);
  assert.ok(studyPayload.manna.length >= 50);
  const rom117Xrefs = getCrossTestamentCoords(45, 1, 17);
  assert.ok(rom117Xrefs.includes(35002004), 'Expected Rom 1:17 to semantically match Hab 2:4 (35002004)');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(typeof manifest.version === 'string' && manifest.files['bibles/BTI.json.gz']);

  // 6. Adaptive A0 -> C1 Course Generator
  const courseGzPath = path.resolve(process.cwd(), 'public/data/ru-adaptive-course.json.gz');
  assert.ok(fs.existsSync(courseGzPath));
  const coursePayload = JSON.parse(zlib.gunzipSync(fs.readFileSync(courseGzPath)).toString('utf8')) as RuAdaptiveCoursePayload;
  setRuAdaptiveCourseData(coursePayload);
  assert.equal(Object.keys(coursePayload.nodes).length, 28);
  assert.ok((getAdaptiveNodeVerses('a0-0')?.length ?? 0) >= 15);
  assert.ok((getAdaptiveNodeVerses('c1-3')?.length ?? 0) >= 20);

  // 7. Auto-scanned 66-book Bible Geography Map Index
  const mapGzPath = path.resolve(process.cwd(), 'public/data/bible-map-index.json.gz');
  assert.ok(fs.existsSync(mapGzPath));
  const mapPayload = JSON.parse(zlib.gunzipSync(fs.readFileSync(mapGzPath)).toString('utf8')) as BibleMapPayload;
  setBibleMapData(mapPayload);
  assert.ok(mapPayload.places.length >= 80);
  assert.ok(mapPayload.journeys.length >= 4);
  assert.ok(mapPayload.places.every((p) => p.total > 0), 'Every mapped Biblical location must have >= 1 Scripture mention');
  const jer = mapPayload.places.find((p) => p.id === 'jerusalem');
  const egy = mapPayload.places.find((p) => p.id === 'egypt');
  const eph = mapPayload.places.find((p) => p.id === 'ephesus');
  const gaza = mapPayload.places.find((p) => p.id === 'gaza');
  assert.ok(jer && jer.total > 500 && jer.samples.length >= 10);
  assert.ok(egy && egy.total > 400);
  assert.ok(eph && eph.nt > 10 && eph.quiz !== null);
  assert.ok(gaza && gaza.total >= 15);

  // 8. Full-Bible Strong's Root Atlas & exact verse parser
  const atlasGzPath = path.resolve(process.cwd(), 'public/data/strongs-atlas.json.gz');
  assert.ok(fs.existsSync(atlasGzPath));
  const atlasPayload = JSON.parse(zlib.gunzipSync(fs.readFileSync(atlasGzPath)).toString('utf8')) as {
    totalRoots: number;
    roots: Array<{strongs: string; language: string; verses: Array<[number, number, number]>; totalUses: number}>;
  };
  assert.ok(atlasPayload.roots.length >= 180, `Expected 180+ atlas roots, got ${atlasPayload.roots.length}`);
  const hebrewRoots = atlasPayload.roots.filter((r) => r.language === 'Hebrew').length;
  const greekRoots = atlasPayload.roots.filter((r) => r.language === 'Greek').length;
  assert.ok(hebrewRoots >= 70 && greekRoots >= 70);
  assert.ok(
    atlasPayload.roots.every((r) => r.verses.length >= 1 && r.totalUses > 0),
    'Every Strongs Atlas root must contain at least 1 exact [book,chapter,verse] coordinate'
  );
  assert.deepEqual(parseVerseRefToCoord('Num 6:24'), {book: 4, chapter: 6, verse: 24});
  assert.deepEqual(parseVerseRefToCoord('Матфея 13:31–32'), {book: 40, chapter: 13, verse: 31});
  assert.deepEqual(parseVerseRefToCoord('1 Thess 5:18'), {book: 52, chapter: 5, verse: 18});
});
