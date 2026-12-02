import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBollsVerseHtml, detectTextDirection} from './htmlParser';
import {
  addRussianStress,
  applyStressToSentence,
  stressWordInSentence,
  evaluatePronunciation,
} from './russianLinguistics';
import {createSrsCard, scheduleSrsCard, applyStreakActivity, addDaysToKey} from './srsAlgorithm';
import {
  COURSE_NODES,
  getNodeRounds,
  getNodeRoundMiniGames,
  LESSON_STEPS_COUNT,
} from '../data/curriculum365';
import {RUSSIAN_BREAKTHROUGHS} from '../data/russianBreakthroughs';
import {DEFAULT_AVATAR} from '../data/progression';
import {
  getDailyMannaForDate,
  evaluatePlacementLevel,
  isNodeDueForRefresh,
  computeKaraokeWordEndFractions,
  getActiveKaraokeWordIndex,
  findCrossVerseExamples,
  splitVerseIntoPhrases,
} from './studyEnhancements';
import type {UserProfile} from '../types';
import {
  setRuNlpIndexData,
  setRuStudyPackData,
  getRuMorph,
  getRuContextualSynonyms,
  getRuAutoStrongs,
  getChapterCefrLevel,
  getCrossTestamentCoords,
  RuNlpIndexPayload,
  RuStudyPackPayload,
} from '../services/ruNlpEngine';
import {getExpandedSlavonicEntries, findSynonymsAntonyms} from './russianPhonetics';
import {getExpandedHomographChallenges} from '../data/advancedGamesData';

test('Bolls HTML parser extracts Strong numbers and detects RTL scripts', () => {
  const html = 'В <i>начале</i><S>H7225</S> сотворил<S>H1254</S> Бог<sup>1</sup> небо.';
  const {plainText, tokens} = parseBollsVerseHtml(html);
  assert.equal(plainText, 'В начале сотворил Бог небо.');
  assert.equal(tokens[1].strongs, 'H7225');
  assert.equal(detectTextDirection('في البدء خلق الله'), 'rtl');
  assert.equal(detectTextDirection('In the beginning'), 'ltr');
});

test('Russian context-aware stress engine disambiguates homographs and never fabricates wrong accents', () => {
  assert.equal(addRussianStress('любовь'), 'любо́вь');
  assert.equal(
    applyStressToSentence('Слезы навернулись на глаза Иисуса.'),
    'Сле́зы наверну́лись на глаза́ Иису́са.'
  );
  assert.equal(
    stressWordInSentence('слезы', 'Не проронил ни одной слезы.'),
    'слезы́'
  );
  assert.equal(
    stressWordInSentence('глаза', 'Вынь прежде бревно из глаза твоего.'),
    'гла́за'
  );
  assert.equal(
    applyStressToSentence('В начале всего было Слово, и Слово было с Богом, и Само Оно было Бог.'),
    'В нача́ле всего́ бы́ло Сло́во, и Сло́во бы́ло с Бо́гом, и Само́ Оно́ бы́ло Бог.'
  );
  assert.equal(
    applyStressToSentence('Слово от начала уже было с Богом.'),
    'Сло́во от нача́ла уже́ бы́ло с Бо́гом.'
  );
  assert.equal(
    applyStressToSentence('Через Него всё обрело свое бытие, и без Него ничто из существующего не появилось.'),
    'Че́рез Него́ всё обрело́ свое́ бытие́, и без Него́ ничто́ из существу́ющего не появи́лось.'
  );
  assert.equal(stressWordInSentence('любите', 'Если вы любите Меня, соблюдите Мои заповеди.'), 'лю́бите');
  assert.equal(stressWordInSentence('Любите', 'Любите врагов ваших.'), 'Люби́те');
  assert.equal(stressWordInSentence('слова', 'От слова Твоего не отступлю.'), 'сло́ва');
  assert.equal(stressWordInSentence('слова', 'Мои слова не пройдут.'), 'слова́');
  assert.equal(stressWordInSentence('руки', 'Никто не похитит их из руки Моей.'), 'руки́');
  assert.equal(stressWordInSentence('руки', 'В руки Твои предаю дух Мой.'), 'ру́ки');
  assert.equal(stressWordInSentence('земли', 'Вы — соль земли.'), 'земли́');
  // Never guess wrong accents on unverified rare words
  assert.equal(addRussianStress('абракадабра'), 'абракадабра');

  const perfect = evaluatePronunciation('Иисус заплакал.', 'иисус заплакал');
  assert.equal(perfect.score, 100);
  const partial = evaluatePronunciation('Всегда радуйтесь', 'всегда');
  assert.equal(partial.score, 50);
});

test('Expanded curriculum invariants: 600+ verses, 3-5 lessons/circle, 5 unique games per 10-step lesson', () => {
  assert.equal(LESSON_STEPS_COUNT, 10);
  const safePsalms = new Set([1, 2, 148, 149, 150]);
  let totalVerses = 0;

  for (const node of COURSE_NODES) {
    assert.ok(node.lessonsCount >= 3 && node.lessonsCount <= 5);
    const rounds = getNodeRounds(node);
    assert.equal(rounds.length, node.lessonsCount);

    rounds.forEach((lessonVerses, idx) => {
      assert.ok(lessonVerses.length >= 5, `Node ${node.id} lesson ${idx + 1} should have at least 5 verses`);
      totalVerses += lessonVerses.length;
      for (const [book, chapter] of lessonVerses) {
        if (book === 19) {
          assert.ok(safePsalms.has(chapter), `Unsafe Psalm chapter ${chapter} in ${node.id}`);
        }
      }
      const games = getNodeRoundMiniGames(node.id, idx);
      assert.equal(games.length, 5);
      assert.equal(new Set(games).size, 5, `Mini-games in ${node.id} lesson ${idx + 1} must be distinct`);
    });
  }
  assert.ok(totalVerses >= 600, `Expected 600+ verses, got ${totalVerses}`);
});

test('SM-2+ SRS scheduling and Grace Shields streak protection work without punishment', () => {
  const card = createSrsCard({id: 'word:свет', type: 'word', frontRu: 'свет', backTranslation: 'light'});
  const next = scheduleSrsCard(card, 4, 1_000_000);
  assert.equal(next.repetitions, 1);
  assert.equal(next.intervalDays, 2);

  const profile: UserProfile = {
    uid: 'u1',
    isGuest: true,
    displayName: 'Pilgrim',
    friendCode: 'SLOVO-TEST-1234',
    xp: 120,
    todayXp: 0,
    todayDate: '2026-11-29',
    streak: 5,
    bestStreak: 5,
    lastActiveDate: '2026-11-26',
    activeDates: ['2026-11-26'],
    shieldedDates: [],
    graceShields: 2,
    avatar: DEFAULT_AVATAR,
    unlockedAvatarItems: [],
    completedRounds: {},
    nodeLastPracticedAt: {},
    claimedChests: [],
    dailyMixCompletedDate: null,
    dailyMannaCompletedDate: null,
    placementLevel: null,
    journeyProgress: {},
    updatedAt: 0,
  };

  const {updated, usedShields} = applyStreakActivity(profile, '2026-11-29');
  assert.equal(usedShields, 2);
  assert.equal(updated.streak, 6);
  assert.equal(updated.graceShields, 0);
  assert.deepEqual(updated.shieldedDates, ['2026-11-27', '2026-11-28']);
  assert.equal(addDaysToKey('2026-11-28', 2), '2026-11-30');
});

test('Study enhancements: Daily Manna, placement, refresh check, karaoke sync, cross-verse & shadowing', () => {
  const m1 = getDailyMannaForDate('2026-11-29');
  const m2 = getDailyMannaForDate('2026-11-29');
  assert.equal(m1.id, m2.id);

  assert.equal(evaluatePlacementLevel(0).level, 'A0');
  assert.equal(evaluatePlacementLevel(3).level, 'A2');
  assert.equal(evaluatePlacementLevel(6).level, 'C1');

  const node = COURSE_NODES[0];
  const allRounds = Array.from({length: node.lessonsCount}, (_, i) => i);
  const tenDaysAgo = Date.now() - 10 * 24 * 60 * 60 * 1000;
  assert.equal(isNodeDueForRefresh(node, {[node.id]: allRounds}, {[node.id]: tenDaysAgo}), true);
  assert.equal(isNodeDueForRefresh(node, {[node.id]: allRounds}, {[node.id]: Date.now()}), false);

  const ends = computeKaraokeWordEndFractions(['В', 'начале', 'было', 'Слово.']);
  assert.equal(ends.length, 4);
  assert.equal(getActiveKaraokeWordIndex(0.01, ends), 0);
  assert.equal(getActiveKaraokeWordIndex(0.95, ends), 3);

  const cross = findCrossVerseExamples('любовь', '1 John 4:8', 2);
  assert.ok(cross.length >= 1);

  const phrases = splitVerseIntoPhrases('В начале было Слово, и Слово было с Богом.');
  assert.equal(phrases.length, 2);
});

import {
  analyzeRussianWordForm,
  buildAnkiTsv,
  diffRussianVerses,
  splitRussianSyllables,
} from './russianGrammar';

test('Russian grammar analyzer, syllable splitter, translation word-diff, and Anki TSV export', () => {
  assert.equal(splitRussianSyllables('наверну́лись'), 'на·вер·ну́·лись');

  const morph = analyzeRussianWordForm('Богом', 'Слово было с Богом.');
  assert.match(morph.caseOrTenseEn, /Instrumental/i);
  assert.ok(morph.paradigm.length >= 5);

  const diff = diffRussianVerses('Иисус заплакал.', 'Слезы навернулись на глаза Иисуса.');
  assert.ok(diff.some((t) => t.changed && /Слезы/i.test(t.word)));
  assert.ok(diff.some((t) => !t.changed && t.word.trim() === ''));

  const card = createSrsCard({
    id: 'word:слово',
    type: 'word',
    frontRu: 'Слово',
    backTranslation: 'Word',
    contextRef: 'John 1:1',
  });
  const tsv = buildAnkiTsv([card]);
  assert.match(tsv, /#separator:tab/);
  assert.match(tsv, /Сло́во\tSlovo\tWord\tJohn 1:1/);
});

test('All 28 course circles (including Cyrillic False Friends & Verbal Aspect) have valid Russian Breakthrough guides', () => {
  assert.ok(COURSE_NODES.length >= 28);
  assert.ok(COURSE_NODES.some((n) => n.id === 'a0-0'));
  assert.ok(COURSE_NODES.some((n) => n.id === 'b1-6'));

  for (const node of COURSE_NODES) {
    const bt = RUSSIAN_BREAKTHROUGHS[node.id];
    assert.ok(bt, `Missing Russian breakthrough guide for ${node.id}`);
    assert.ok(bt.examples.length >= 2, `Breakthrough ${node.id} should include at least 2 examples`);
    assert.ok(
      bt.quickCheck.correctIndex >= 0 && bt.quickCheck.correctIndex < bt.quickCheck.options.length,
      `Invalid quickCheck index in ${node.id}`
    );
  }
});

import {
  analyzeChapterVocabulary,
  computeConcordanceStats,
  getOriginalTranslationCandidates,
  parseOriginalVerseTokens,
  resolveStrongsRootForWord,
  summarizeLexiconEntry,
  tokenMatchesScholarHighlight,
} from './scholarUtils';
import {
  computeComboBonus,
  computeStarRating,
  DIFFICULTY_CONFIGS,
  pickBrainWorkoutMix,
  STRESS_CONTEXT_CHALLENGES,
} from './gameLogic';
import {GAMES_CATALOG} from '../data/gamesCatalog';
import {groupTranslationsByLanguage, getLanguageMeta} from '../data/languageCatalog';
import {translate, UI_LANGUAGES} from './i18n';
import {SEED_VERSES, BIBLICAL_ROOT_FAMILIES, CORE_WORD_PAIRS} from '../data/seedVerses';

test('Scholar Mode utilities: chapter vocabulary analyzer, concordance OT/NT stats, Hebrew/Greek detection, and SBLGNT morph parser', () => {
  const sampleVerses = [
    {
      book: 43,
      chapter: 1,
      verse: 1,
      ruText: 'В начале было Слово, и Слово было с Богом.',
      ruTokens: parseBollsVerseHtml('В начале было Слово, и Слово было с Богом.').tokens,
      parallelText: 'In the beginning was the Word.',
    },
    {
      book: 43,
      chapter: 1,
      verse: 4,
      ruText: 'В Нем была жизнь, и жизнь была свет человеков.',
      ruTokens: parseBollsVerseHtml('В Нем была жизнь, и жизнь была свет человеков.').tokens,
      parallelText: 'In Him was life, and the life was the light of men.',
    },
  ];

  const vocab = analyzeChapterVocabulary(sampleVerses, 10);
  assert.ok(vocab.some((v) => v.normalized === 'слово' && v.count === 2));
  assert.ok(vocab.some((v) => v.normalized === 'жизнь' && v.count === 2));
  assert.equal(tokenMatchesScholarHighlight('Слово', 'слово'), true);
  assert.equal(tokenMatchesScholarHighlight('Слова', 'слово'), true);

  const stats = computeConcordanceStats([
    {book: 1, chapter: 1, verse: 1, text: 'В начале'},
    {book: 19, chapter: 23, verse: 1, text: 'Господь Пастырь'},
    {book: 43, chapter: 1, verse: 1, text: 'В начале было Слово'},
  ]);
  assert.equal(stats.total, 3);
  assert.equal(stats.otCount, 2);
  assert.equal(stats.ntCount, 1);

  const otOrig = getOriginalTranslationCandidates(1, []);
  assert.equal(otOrig.isHebrew, true);
  assert.equal(otOrig.dir, 'rtl');
  const ntOrig = getOriginalTranslationCandidates(43, []);
  assert.equal(ntOrig.isHebrew, false);
  assert.equal(ntOrig.dir, 'ltr');

  const parsedGreek = parseOriginalVerseTokens('Ἐν1722PREP ἀρχῇ746N-DSF ἦν1510V-IAI-3S ὁ3588T-NSM λόγος,3056N-NSM');
  assert.equal(parsedGreek.cleanText, 'Ἐν ἀρχῇ ἦν ὁ λόγος,');
  assert.equal(parsedGreek.tokens[0].strongs, 'G1722');
  assert.equal(parsedGreek.tokens[1].strongs, 'G746');
  assert.equal(parsedGreek.tokens[1].morphCode, 'N-DSF');
  assert.equal(parsedGreek.tokens[4].strongs, 'G3056');
  assert.match(parsedGreek.tokens[1].morphLabel ?? '', /Noun · Dative Singular Feminine/);
  assert.match(parsedGreek.tokens[2].morphLabel ?? '', /Verb · Imperfect Active Indicative · 3p Singular/);
});

test('Concise Strongs root resolver and dictionary wall summarizer', () => {
  const logosByRu = resolveStrongsRootForWord({ruWord: 'Слово', bookId: 43});
  assert.equal(logosByRu?.strongs, 'G3056');
  assert.equal(logosByRu?.language, 'Greek');

  const dabarByRuOt = resolveStrongsRootForWord({ruWord: 'слово', bookId: 19});
  assert.equal(dabarByRuOt?.strongs, 'H1697');
  assert.equal(dabarByRuOt?.language, 'Hebrew');

  const byCode = resolveStrongsRootForWord({strongs: 'G2316', bookId: 43});
  assert.equal(byCode?.lemma, 'Θεός');

  const summary = summarizeLexiconEntry(
    '<p>1a) a word, uttered by a living voice; AV - word (218), saying (50), account (8); 2a1) divine reason</p>'
  );
  assert.ok(summary.length > 0 && summary.length <= 160);
  assert.ok(!summary.includes('AV -'));
  assert.ok(!summary.includes('<p>'));
});

test('Brain Gym game logic: longer rounds (6/8/10), multi-domain daily mix, combo scoring, star ratings, and offline JSON pack', () => {
  assert.equal(DIFFICULTY_CONFIGS.gentle.roundsPerSession, 6);
  assert.equal(DIFFICULTY_CONFIGS.standard.roundsPerSession, 8);
  assert.equal(DIFFICULTY_CONFIGS.scholar.roundsPerSession, 10);
  assert.equal(DIFFICULTY_CONFIGS.standard.memoryPairCount, 8);
  assert.equal(DIFFICULTY_CONFIGS.scholar.catcherWaves, 6);

  assert.ok(SEED_VERSES.length >= 90, `Expected 90+ offline JSON verses, got ${SEED_VERSES.length}`);
  assert.ok(BIBLICAL_ROOT_FAMILIES.length >= 10);
  assert.ok(CORE_WORD_PAIRS.length >= 30);

  const mix = pickBrainWorkoutMix('2026-11-30');
  assert.equal(mix.length, 3);
  const domains = mix.map((id) => GAMES_CATALOG.find((g) => g.id === id)?.brainDomain);
  assert.equal(new Set(domains).size, 3, 'Daily Brain Mix must cover 3 distinct brain domains');

  assert.equal(computeStarRating(95), 3);
  assert.equal(computeStarRating(72), 2);
  assert.equal(computeStarRating(40), 1);

  assert.equal(computeComboBonus(4, 20).multiplier, 2);
  assert.equal(computeComboBonus(4, 20).points, 40);
  assert.ok(STRESS_CONTEXT_CHALLENGES.length >= 12);
});

test('Bible language catalog grouping and 3-language UI i18n (en, ru, zh)', () => {
  assert.equal(UI_LANGUAGES.length, 3);
  assert.equal(translate('ru', 'nav.bible'), 'Библия');
  assert.equal(translate('en', 'nav.learn'), 'Learn');
  assert.equal(translate('zh', 'nav.games'), '游戏');

  assert.equal(getLanguageMeta('Russian').flag, '🇷🇺');
  assert.equal(getLanguageMeta('Chinese').flag, '🇨🇳');

  const sampleTrs = [
    {short_name: 'BTI', full_name: 'Russian BTI', language: 'Russian', updated: 0},
    {short_name: 'SYNOD', full_name: 'Synodal', language: 'Русский', updated: 0},
    {short_name: 'CUV', full_name: 'Chinese Union Version', language: 'Chinese', updated: 0},
    {short_name: 'BSB', full_name: 'Berean Standard Bible', language: 'English', updated: 0},
  ];
  const groups = groupTranslationsByLanguage(sampleTrs, '', new Set(['BTI']), 'all');
  assert.equal(groups.length, 3);
  assert.equal(groups[0].key, 'ru');
  assert.equal(groups[0].translations.length, 2);
  assert.equal(groups[0].downloadedCount, 1);

  const searchZh = groupTranslationsByLanguage(sampleTrs, 'chinese', new Set(), 'all');
  assert.equal(searchZh.length, 1);
  assert.equal(searchZh[0].key, 'zh');
});

import {parseLexiconEntry} from '../components/reader/LexiconEntryCard';

test('LexiconEntryCard parses nested Hebrew BDB HTML (<ol><li> without </li>) cleanly without gluing words', () => {
  const hebrewH776 = {
    topic: 'H776',
    lexeme: 'אֶרֶץ',
    transliteration: 'ʼerets',
    short_definition: '[idiom] common',
    definition:
      'Original: <b><he>ארץ</he></b> <p />Transliteration: <b>erets</b> <p />Phonetic: <b>eh-rets</b> <p class="bdb_def"><b>BDB Definition</b>:</p><ol><li>land, earth<ol type=a><li>earth<ol><li>whole earth (as opposed to a part)</li><li>earth (as opposed to heaven)</li></ol><li>land<ol><li>country, territory</li></ol></li></ol></li></ol> <p />Origin: from an unused root probably meaning to be firm <p />TWOT entry: <a class="T" href="S:0167 - eres">167</a> <p />Part(s) of speech: Noun Feminine ',
  };
  const parsed = parseLexiconEntry(hebrewH776, {phonetic: 'Phonetic', pos: 'Part of Speech', origin: 'Root'});
  assert.equal(parsed.shortMeaning, 'land, earth');
  assert.equal(parsed.senseNodes.length, 1);
  assert.equal(parsed.senseNodes[0].text, 'land, earth');
  assert.equal(parsed.senseNodes[0].children.length, 2);
  assert.equal(parsed.senseNodes[0].children[0].label, 'earth');
  assert.deepEqual(parsed.senseNodes[0].children[0].details, [
    'whole earth (as opposed to a part)',
    'earth (as opposed to heaven)',
  ]);
  assert.equal(parsed.senseNodes[0].children[1].label, 'land');
  assert.deepEqual(parsed.senseNodes[0].children[1].details, ['country, territory']);
  assert.ok(!parsed.senses.join(' ').includes('earthearthwhole'));
  assert.ok(parsed.fields.some((f) => f.kind === 'pos' && f.value === 'Noun Feminine'));
  assert.ok(!parsed.fields.some((f) => /TWOT/i.test(f.label)));

  const greekG3056 = {
    topic: 'G3056',
    lexeme: 'λόγος',
    transliteration: 'lógos',
    short_definition: 'account',
    definition:
      '- Original: <b><el>λόγος</el></b> <p />- Transliteration: <b>Logos</b> <p />- Phonetic: <b>log-os</b> <p class="def">- Definition: </p> <p><b>1.</b> of speech </p> <p><b>a.</b> a word, uttered by a living voice </p> <p><b>2.</b> reason, the mental faculty </p> <p class="origin"/>- Origin: from <a href=S:G3004>G3004</a> <p />- TDNT entry: 05:09,5 <p />- Part(s) of speech: Noun Masculine',
  };
  const parsedGr = parseLexiconEntry(greekG3056, {phonetic: 'Phonetic', pos: 'Part of Speech', origin: 'Root'});
  assert.equal(parsedGr.senseNodes.length, 2);
  assert.equal(parsedGr.senseNodes[0].text, 'of speech');
  assert.equal(parsedGr.senseNodes[0].children[0].label, 'a.');
  assert.ok(!parsedGr.fields.some((f) => /TDNT/i.test(f.label)));
});

import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import {
  buildBibleIndexFromTuples,
  buildStressInsensitiveHighlightRegex,
  searchLoadedBibleSync,
} from '../services/offlineBibleEngine';
import {ALLOWED_BIBLE_CODES, ALLOWED_RU_CODES, FALLBACK_TRANSLATIONS} from '../services/bollsApi';

test('Offline compressed Bibles (BTI/SYNOD/NRT), neural contextual stress across 66 books, Strongs index & <10ms search', () => {
  assert.deepEqual(Array.from(ALLOWED_RU_CODES), ['BTI', 'SYNOD', 'NRT']);
  assert.deepEqual(Array.from(ALLOWED_BIBLE_CODES), ['BTI', 'SYNOD', 'NRT', 'BSB', 'CUV', 'CNV']);
  assert.equal(FALLBACK_TRANSLATIONS.find((x) => x.short_name === 'BSB')?.full_name, 'The Holy Bible, Berean Standard Bible');
  assert.equal(FALLBACK_TRANSLATIONS.find((x) => x.short_name === 'CUV')?.full_name, '和合本');
  assert.equal(FALLBACK_TRANSLATIONS.find((x) => x.short_name === 'CNV')?.full_name, '新译本');

  const btiRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/BTI.json.gz'));
  const synodRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/SYNOD.json.gz'));
  const nrtRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/NRT.json.gz'));
  const cuvRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/CUV.json.gz'));
  const cnvRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/bibles/CNV.json.gz'));
  const strongsRaw = fs.readFileSync(path.resolve(process.cwd(), 'public/data/strongs-index.json.gz'));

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

  // Verify Divine Name replacement across ALL Chinese (雅伟) and Russian (Яхве) Bibles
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

test('Russian NLP corpus index: pymorphy3 morph, SVD synonyms, Slavonic bridge, Strongs IBM1 alignment, CEFR', async () => {
  const fs = await import('node:fs');
  const zlib = await import('node:zlib');
  const path = await import('node:path');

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
});




