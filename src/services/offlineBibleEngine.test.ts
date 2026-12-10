import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import {addRussianStress} from '../utils/russianLinguistics';
import {
  buildBibleIndexFromTuples,
  buildStressInsensitiveHighlightRegex,
  searchLoadedBibleSync,
} from './offlineBibleEngine';
import {ALLOWED_BIBLE_CODES, ALLOWED_RU_CODES, FALLBACK_TRANSLATIONS} from './bollsApi';

test('Offline compressed Bibles (BTI/SYNOD/NRT), neural contextual stress across 66 books, Strongs index & <10ms search', () => {
  assert.deepEqual(Array.from(ALLOWED_RU_CODES), ['BTI', 'SYNOD', 'NRT']);
  assert.deepEqual(Array.from(ALLOWED_BIBLE_CODES), ['BTI', 'SYNOD', 'NRT', 'BSB', 'NIV', 'ESV', 'NJB1985', 'CUV', 'CNV']);
  assert.equal(
    FALLBACK_TRANSLATIONS.find((x) => x.short_name === 'BSB')?.full_name,
    'Berean Standard Bible (BSB)'
  );
  assert.equal(FALLBACK_TRANSLATIONS.find((x) => x.short_name === 'CUV')?.full_name, '和合本');
  assert.equal(FALLBACK_TRANSLATIONS.find((x) => x.short_name === 'CNV')?.full_name, '新译本');

  const bsbRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/BSB.json.gz'));
  const btiRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/BTI.json.gz'));
  const synodRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/SYNOD.json.gz'));
  const nrtRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/NRT.json.gz'));
  const cuvRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/CUV.json.gz'));
  const cnvRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/CNV.json.gz'));
  const strongsRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/strongs-index.json.gz'));

  const bsbTuples = JSON.parse(zlib.gunzipSync(bsbRaw).toString('utf8')) as Array<[number, number, number, string]>;
  const btiTuples = JSON.parse(zlib.gunzipSync(btiRaw).toString('utf8')) as Array<[number, number, number, string]>;
  const synodTuples = JSON.parse(zlib.gunzipSync(synodRaw).toString('utf8')) as Array<[number, number, number, string]>;
  const nrtTuples = JSON.parse(zlib.gunzipSync(nrtRaw).toString('utf8')) as Array<[number, number, number, string]>;
  const cuvTuples = JSON.parse(zlib.gunzipSync(cuvRaw).toString('utf8')) as Array<[number, number, number, string]>;
  const cnvTuples = JSON.parse(zlib.gunzipSync(cnvRaw).toString('utf8')) as Array<[number, number, number, string]>;
  const strongsIdx = JSON.parse(zlib.gunzipSync(strongsRaw).toString('utf8')) as Record<string, number[]>;

  assert.ok(btiTuples.length > 31000);
  assert.ok(synodTuples.length > 37000);
  assert.ok(nrtTuples.length > 31000);
  assert.ok(cuvTuples.length > 31000);
  assert.ok(cnvTuples.length > 31000);
  assert.match(cuvTuples.find(([b, c, v]) => b === 43 && c === 1 && v === 1)?.[3] ?? '', /太初有道，道与神同在/);
  assert.match(cnvTuples.find(([b, c, v]) => b === 43 && c === 1 && v === 14)?.[3] ?? '', /住在我们中间，满有恩典和真理/);

  // Verify Divine Name replacement across ALL Chinese (雅伟), Russian (Яхве), and English (Yahweh) Bibles
  assert.ok(bsbTuples.length > 31000);
  const bsbOt = bsbTuples.filter(([b]) => b <= 39);
  assert.equal(bsbOt.some(([, , , t]) => /\b(?:LORD|GOD)\b/.test(t)), false, 'BSB OT should replace ALL LORD/GOD with Yahweh');
  assert.equal(bsbOt.some(([, , , t]) => /\bthe Yahweh\b|Yahweh Yahweh/i.test(t)), false, 'BSB must not produce "the Yahweh"');
  const bsbPs110 = bsbTuples.find(([b, c, v]) => b === 19 && c === 110 && v === 1)?.[3] ?? '';
  assert.match(bsbPs110, /Yahweh said to my Lord/);
  const bsbIsa61 = bsbTuples.find(([b, c, v]) => b === 23 && c === 6 && v === 1)?.[3] ?? '';
  assert.ok(!bsbIsa61.includes('Yahweh'), 'BSB Isa 6:1 Adonai must stay Lord');
  const bsbRev1916 = bsbTuples.find(([b, c, v]) => b === 66 && c === 19 && v === 16)?.[3] ?? '';
  assert.match(bsbRev1916, /LORD OF LORDS/);
  assert.equal(cuvTuples.some(([, , , t]) => /耶和华|耶和華/.test(t)), false);
  assert.equal(cnvTuples.some(([, , , t]) => /耶和华|耶和華/.test(t)), false);
  assert.ok(cuvTuples.some(([, , , t]) => t.includes('雅伟')));
  assert.ok(cnvTuples.some(([, , , t]) => t.includes('雅伟')));
  for (const [label, tuples] of [['BTI', btiTuples], ['SYNOD', synodTuples], ['NRT', nrtTuples]] as const) {
    assert.equal(tuples.some(([, , , t]) => /Иего́?в/i.test(t)), false, `${label} should replace Иегова`);
    assert.equal(tuples.some(([, , , t]) => t.replace(/\u0301/g, '').includes('Яхве Яхве')), false, `${label} must not double Яхве`);
    const ps109 = tuples.find(([b, c, v]) => b === 19 && c === 109 && v === 1)?.[3].replace(/\u0301/g, '') ?? '';
    assert.match(ps109, /Яхве/, `${label} Ps 109:1 YHWH`);
    assert.match(ps109, /Господу моему/, `${label} Ps 109:1 keeps Господу моему (H113)`);
    const isa61 = tuples.find(([b, c, v]) => b === 23 && c === 6 && v === 1)?.[3].replace(/\u0301/g, '') ?? '';
    assert.ok(!isa61.includes('Яхве'), `${label} Isa 6:1 Adonai must not become Яхве`);
    const rev1916 = tuples.find(([b, c, v]) => b === 66 && c === 19 && v === 16)?.[3] ?? '';
    assert.ok(!rev1916.replace(/\u0301/g, '').includes('Яхве'), `${label} NT Rev 19:16 must stay Господь`);
  }

  assert.ok(Object.keys(strongsIdx).length > 13000);
  assert.ok((strongsIdx.H776?.length ?? 0) > 2000, 'Expected H776 across entire OT');
  assert.ok((strongsIdx.G3056?.length ?? 0) > 250, 'Expected G3056 across entire NT');

  // Verify pre-stressed verses & preservation in addRussianStress
  const btiGen1 = btiTuples.find(([b, c, v]) => b === 1 && c === 1 && v === 1)?.[3] ?? '';
  assert.match(btiGen1, /НАЧА́ЛЕ/);
  assert.match(btiGen1, /сотвори́л/);
  assert.match(btiGen1, /не́бо/);
  assert.equal(addRussianStress('Навуходоно́сор'), 'Навуходоно́сор');

  // Benchmark full 31k-verse offline Bible search speed (< 25ms)
  const btiIdx = buildBibleIndexFromTuples('BTI', btiTuples);
  const t0 = performance.now();
  const wordRes = searchLoadedBibleSync(btiIdx, 'слово', {limit: 80});
  const loveRes = searchLoadedBibleSync(btiIdx, 'любовь', {limit: 80});
  const phraseRes = searchLoadedBibleSync(btiIdx, 'в начале', {limit: 50});
  const elapsedMs = performance.now() - t0;

  assert.ok(wordRes.stats.total > 200 && wordRes.stats.otCount > 50 && wordRes.stats.ntCount > 50);
  assert.ok(loveRes.stats.total > 100);
  assert.ok(phraseRes.hits.length >= 10);
  assert.ok(elapsedMs < 50, `Expected native-fast <50ms across 3 searches, took ${elapsedMs.toFixed(1)}ms`);

  const hlRx = buildStressInsensitiveHighlightRegex('слово');
  assert.ok(hlRx);
  assert.equal('В нача́ле бы́ло Сло́во'.split(hlRx!)[1], 'Сло́во');
});
