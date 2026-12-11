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
import {
  formatLastReadRef,
  parseLastReadRef,
  pickNewerLastReadRef,
} from '../services/firebaseService';
import type {UserProfile} from '../types';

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

  const dashEnds = computeKaraokeWordEndFractions(['Я', '—', 'хлеб', 'жизни.']);
  assert.ok(dashEnds[1] - dashEnds[0] < 0.08, 'Standalone em-dash should not steal karaoke time');

  const refA = formatLastReadRef(43, 3, 16, 1733100000000);
  const refB = formatLastReadRef(19, 23, 4, 1733200000000);
  assert.equal(parseLastReadRef(refA)?.bookId, 43);
  assert.equal(parseLastReadRef(refB)?.verse, 4);
  assert.equal(pickNewerLastReadRef(refA, refB), refB);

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
  assert.equal(DIFFICULTY_CONFIGS.standard.roundsPerSession, 10);
  assert.equal(DIFFICULTY_CONFIGS.scholar.roundsPerSession, 10);
  assert.equal(DIFFICULTY_CONFIGS.standard.memoryPairCount, 10);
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

  const parsedYhwh = parseLexiconEntry(
    {
      topic: 'H3068',
      lexeme: 'יְהוָה',
      transliteration: 'Yᵉhôvâh',
      pronunciation: 'yeh-ho-vaw',
      short_definition: 'Jehovah',
      definition: '<b>Phonetic:</b> yeh-ho-vaw <b>Definition:</b> <ol><li>Jehovah = "the existing One"</li><li>the proper name of the one true God</li></ol>',
    },
    {phonetic: 'Phonetic', pos: 'Part of Speech', origin: 'Root'}
  );
  assert.equal(parsedYhwh.translit, 'Yahweh');
  assert.equal(parsedYhwh.shortMeaning, 'Yahweh');
  assert.ok(parsedYhwh.fields.some((f) => f.value.includes('yah-weh')));
  assert.ok(parsedYhwh.senseNodes[0]?.text.includes('Yahweh'));
});

import {
  extractStressAnchors,
  splitAccentClusters,
  wrapCanvasTextClean,
  resolveMultiLangVerseCardLayout,
  resolveVerseCardLayout,
  type TextMeasureContext,
} from './canvasStressText';

test('Canvas stress extractor & adaptive verse card layout avoid glyph gaps and eliminate dead whitespace', () => {
  const sample = '«И согласи́лись с э́тим сыны́ Га́да, Я́хве»';
  const {clean, anchors} = extractStressAnchors(sample);
  assert.equal(clean, '«И согласились с этим сыны Гада, Яхве»');
  assert.ok(!clean.includes('\u0301'));
  assert.deepEqual(
    anchors.map((a) => clean.slice(a.start, a.end)),
    ['и', 'э', 'ы', 'а', 'Я']
  );

  // Cluster splitting keeps combining acute attached to base vowel
  const clusters = splitAccentClusters('Сло́во');
  assert.equal(clusters.length, 5);
  assert.equal(clusters[2], 'о\u0301');

  // Fake monospaced canvas measure context parsing px font size from ctx.font
  const fakeCtx: TextMeasureContext = {
    font: '600 48px Literata',
    measureText(text: string) {
      const m = /(\d+)px/.exec(this.font);
      const px = m ? Number(m[1]) : 30;
      // Deliberately penalize unstripped \u0301 if any leaked in, to prove clean wrapping strips it
      const extra = /\u0301/.test(text) ? 9999 : 0;
      return {width: text.length * px * 0.52 + extra};
    },
  };

  const wrapped = wrapCanvasTextClean(
    fakeCtx,
    '«И согласи́лись с э́тим сыны́ Га́да и Руви́ма: «Сде́лаем всё так, как повеле́л нам, раба́м твои́м, Я́хве:»',
    884
  );
  assert.ok(wrapped.length >= 2 && wrapped.length <= 4);
  assert.ok(wrapped.every((l) => l.includes('\u0301')));

  // Short / medium verse (Numbers 32:31) picks compact landscape proportions instead of padded 1080x1080
  const mediumAuto = resolveVerseCardLayout(fakeCtx, {
    ruText:
      '«И согласи́лись с э́тим сыны́ Га́да и Руви́ма: «Сде́лаем всё так, как повеле́л нам, раба́м твои́м, Я́хве:»',
    enText:
      'The Gadites and Reubenites replied, “As Yahweh has spoken to your servants, so we will do.',
    format: 'auto',
  });
  assert.equal(mediumAuto.width, 1080);
  assert.ok(mediumAuto.height >= 600 && mediumAuto.height <= 860);
  assert.equal(mediumAuto.formatLabel, 'Wide');
  assert.ok(mediumAuto.ru0Baseline - mediumAuto.ruTopOverhang >= mediumAuto.headerBottom + 36);

  // Long verse grows cleanly and never overlaps footer even in forced 1:1 square
  const longTextRu = 'Госпо́дь повеле́л наро́ду Своему́ помни́ть за́поведи, соблюда́ть зако́н, твори́ть правду и ми́лость на вся́ком ме́сте во все дни жи́зни и́х, что́бы благослове́ние покои́лось на до́ме и насле́дии и́х наве́ки, а́минь. '.repeat(3);
  const longTextEn = 'Yahweh commanded His people to remember the statutes, keep the law, and practice righteousness and mercy everywhere all their days. '.repeat(3);

  const longAuto = resolveVerseCardLayout(fakeCtx, {
    ruText: longTextRu,
    enText: longTextEn,
    format: 'auto',
  });
  assert.ok(longAuto.height > 1000 && longAuto.height <= 1560);
  const lastEnBase =
    longAuto.ru0Baseline +
    (longAuto.ruLines.length - 1) * longAuto.ruLineHeight +
    longAuto.gapAboveDivider +
    longAuto.gapBelowDivider +
    (longAuto.enLines.length - 1) * longAuto.enLineHeight;
  assert.ok(lastEnBase < longAuto.footerTop);

  const longSquare = resolveVerseCardLayout(fakeCtx, {
    ruText: longTextRu,
    enText: longTextEn,
    format: 'square',
  });
  assert.equal(longSquare.height, 1080);
  const lastEnBaseSq =
    longSquare.ru0Baseline +
    (longSquare.ruLines.length - 1) * longSquare.ruLineHeight +
    longSquare.gapAboveDivider +
    longSquare.gapBelowDivider +
    (longSquare.enLines.length - 1) * longSquare.enLineHeight;
  assert.ok(lastEnBaseSq < longSquare.footerTop);

  // 1-language hero card boosts primary size and uses no divider
  const singleLang = resolveMultiLangVerseCardLayout(fakeCtx, {
    blocks: [{text: '«Иису́с прослези́лся.»', isPrimary: true, isRussian: true}],
    format: 'auto',
  });
  assert.equal(singleLang.blocks.length, 1);
  assert.equal(singleLang.blocks[0].dividerBeforeY, null);
  assert.ok(singleLang.blocks[0].fontSize >= 60);

  // 3-language card (RU + EN + ZH) lays out 2 dividers cleanly without footer collision
  const triLang = resolveMultiLangVerseCardLayout(fakeCtx, {
    blocks: [
      {
        text: '«Ибо так возлюби́л Бог мир, что о́тдал Сы́на Своего́ Единоро́дного...»',
        isPrimary: true,
        isRussian: true,
      },
      {
        text: 'For God so loved the world that He gave His one and only Son...',
      },
      {
        text: '神爱世人，甚至将他的独生子赐给他们，叫一切信他的，不致灭亡，反得永生。',
        isCjk: true,
      },
    ],
    format: 'auto',
  });
  assert.equal(triLang.blocks.length, 3);
  assert.equal(triLang.blocks[0].dividerBeforeY, null);
  assert.ok(triLang.blocks[1].dividerBeforeY !== null);
  assert.ok(triLang.blocks[2].dividerBeforeY !== null);
  assert.equal(triLang.blocks[2].isCjk, true);
  const triLastBlock = triLang.blocks[2];
  const triLastBase =
    triLastBlock.baseline0 + (triLastBlock.lines.length - 1) * triLastBlock.lineHeight;
  assert.ok(triLastBase < triLang.footerTop);
});

import {pickNewerSettings, sanitizeAppSettings} from './settingsStorage';

test('Settings persistence sanitizes Bible & Map languages, fonts, and feature toggles cleanly', () => {
  // Legacy settings migrate smoothly without dropping choices
  const migrated = sanitizeAppSettings(
    {
      ruTranslation: 'SYNOD',
      parallelTranslation: 'CUV',
      showStressMarks: false,
      ruFontFamily: 'sans',
    },
    'emerald'
  );
  assert.equal(migrated.ruTranslation, 'SYNOD');
  assert.equal(migrated.parallelTranslation, 'CUV');
  assert.equal(migrated.readerPalette, 'emerald');
  assert.equal(migrated.mapPrimaryTr, 'SYNOD');
  assert.equal(migrated.mapSecondaryTr, 'CUV');
  assert.equal(migrated.mapShowStress, false);
  assert.equal(migrated.mapFontFamily, 'sans');

  // Full Bible + Map state survives round-trip & clamps out-of-range numeric inputs
  const saved = sanitizeAppSettings({
    scholarMode: true,
    showOriginalColumn: false,
    syllableMode: true,
    dimKnownWords: true,
    onlyAnnotated: true,
    chapterSpeed: 0.75,
    loopVerse: true,
    readerPalette: 'sinai',
    mapPrimaryTr: 'CUV',
    mapSecondaryTr: 'NONE',
    mapShowStress: false,
    mapFontFamily: 'sans',
    mapFontSize: 99, // clamped to 22
    mapShowJourneys: false,
    mapEra: 'paul',
    mapActiveJourneyId: 'paul',
    mapVerseScope: 'nt',
    mapSelectedPlaceId: 'nineveh',
    mapSelectedBook: 34,
    settingsUpdatedAt: 1733165000000,
  });

  assert.equal(saved.scholarMode, true);
  assert.equal(saved.showOriginalColumn, false);
  assert.equal(saved.syllableMode, true);
  assert.equal(saved.dimKnownWords, true);
  assert.equal(saved.onlyAnnotated, true);
  assert.equal(saved.chapterSpeed, 0.75);
  assert.equal(saved.loopVerse, true);
  assert.equal(saved.readerPalette, 'sinai');
  assert.equal(saved.mapPrimaryTr, 'CUV');
  assert.equal(saved.mapSecondaryTr, 'NONE');
  assert.equal(saved.mapShowStress, false);
  assert.equal(saved.mapFontFamily, 'sans');
  assert.equal(saved.mapFontSize, 22);
  assert.equal(saved.mapShowJourneys, false);
  assert.equal(saved.mapEra, 'paul');
  assert.equal(saved.mapActiveJourneyId, 'paul');
  assert.equal(saved.mapVerseScope, 'nt');
  assert.equal(saved.mapSelectedPlaceId, 'nineveh');
  assert.equal(saved.mapSelectedBook, 34);

  // Newer timestamp across phone <-> PC wins cleanly
  const older = sanitizeAppSettings({ruFontSize: 16, settingsUpdatedAt: 1000});
  const newer = sanitizeAppSettings({ruFontSize: 24, mapFontSize: 18, settingsUpdatedAt: 2000});
  const picked = pickNewerSettings(older, newer);
  assert.equal(picked.ruFontSize, 24);
  assert.equal(picked.mapFontSize, 18);

  // Third reading language & card language checkboxes persist cleanly
  const withThird = sanitizeAppSettings({
    thirdTranslation: 'CUV',
    cardShowLang1: false,
    cardShowLang2: true,
    cardShowLang3: true,
  });
  assert.equal(withThird.thirdTranslation, 'CUV');
  assert.equal(withThird.cardShowLang1, false);
  assert.equal(withThird.cardShowLang2, true);
  assert.equal(withThird.cardShowLang3, true);
});

import {
  BIBLE_BOOKS,
  buildVerseDeepLink,
  formatVerseRef as formatBookVerseRef,
  parseVerseRefToCoord,
} from '../data/books';
import {formatMultiLangVerseCopy, resolveSelectedCopyCodes, resolveTrilingualCopyCodes} from './verseCopy';

test('Trilingual verse copy prefixes localized book names and deep links resolve all 66 books', () => {
  assert.equal(BIBLE_BOOKS.length, 66);
  assert.ok(BIBLE_BOOKS.every((b) => b.nameZh.length > 0 && b.nameRu.length > 0 && b.nameEn.length > 0));

  assert.equal(formatBookVerseRef(43, 3, 16, 'zh'), '约翰福音 3:16');
  assert.equal(formatBookVerseRef(43, 3, 16, 'ruFull'), 'От Иоанна 3:16');
  assert.equal(formatBookVerseRef(43, 3, 16, 'en'), 'John 3:16');

  // resolveSelectedCopyCodes: only currently selected translations in exact selection order
  assert.deepEqual(
    resolveSelectedCopyCodes({ruTranslation: 'BTI', secondaryRuTranslation: '', parallelTranslation: 'NONE', thirdTranslation: ''}),
    ['BTI']
  );
  assert.deepEqual(
    resolveSelectedCopyCodes({ruTranslation: 'BTI', secondaryRuTranslation: '', parallelTranslation: 'BSB', thirdTranslation: ''}),
    ['BTI', 'BSB']
  );
  assert.deepEqual(
    resolveSelectedCopyCodes({ruTranslation: 'SYNOD', secondaryRuTranslation: 'BTI', parallelTranslation: 'NONE', thirdTranslation: ''}),
    ['SYNOD', 'BTI']
  );
  assert.deepEqual(
    resolveSelectedCopyCodes({ruTranslation: 'BTI', secondaryRuTranslation: 'SYNOD', parallelTranslation: 'BSB', thirdTranslation: 'CUV'}),
    ['BTI', 'SYNOD', 'BSB', 'CUV']
  );

  assert.deepEqual(resolveTrilingualCopyCodes('BTI', 'BSB', ''), ['BTI', 'BSB', 'CUV']);
  assert.deepEqual(resolveTrilingualCopyCodes('SYNOD', 'CUV', 'BSB'), ['SYNOD', 'CUV', 'BSB']);
  assert.deepEqual(resolveTrilingualCopyCodes('NRT', 'BSB', 'CNV'), ['NRT', 'BSB', 'CNV']);

  const formatted = formatMultiLangVerseCopy({
    book: 43,
    chapter: 3,
    verse: 16,
    entries: [
      {code: 'BTI', text: 'Ибо так возлюбил Бог мир...'},
      {code: 'BSB', text: 'For God so loved the world...'},
      {code: 'CUV', text: '神爱世人...'},
    ],
  });
  assert.match(formatted, /От Иоанна 3:16 — Ибо так возлюбил Бог мир\.\.\./);
  assert.match(formatted, /John 3:16 — For God so loved the world\.\.\./);
  assert.match(formatted, /约翰福音 3:16 — 神爱世人\.\.\./);

  const url = buildVerseDeepLink(43, 3, 16, 'https://thewordslovo.web.app');
  assert.equal(url, 'https://thewordslovo.web.app/?tab=reader&book=43&chapter=3&verse=16');
  assert.deepEqual(parseVerseRefToCoord('Psalm 23:1'), {book: 19, chapter: 23, verse: 1});
  assert.deepEqual(parseVerseRefToCoord('约翰福音 3:16'), {book: 43, chapter: 3, verse: 16});
});

test('Context-aware Chinese Pinyin corpus covers all 66 books of CUV & CNV with tone marks and copies cleanly', async () => {
  const fs = await import('node:fs');
  const zlib = await import('node:zlib');
  const path = await import('node:path');
  const {
    setChinesePinyinData,
    segmentChineseWithPinyin,
    formatChineseWithPinyinForCopy,
    buildChineseRubyHtml,
  } = await import('./chinesePinyin');

  for (const code of ['CUV', 'CNV'] as const) {
    const gzPath = path.resolve(process.cwd(), `public/data/pinyin-${code}.json.gz`);
    assert.ok(fs.existsSync(gzPath), `Expected public/data/pinyin-${code}.json.gz to exist`);
    const payload = JSON.parse(zlib.gunzipSync(fs.readFileSync(gzPath)).toString('utf8')) as {
      v: number;
      code: string;
      verses: Record<string, string>;
    };
    const count = Object.keys(payload.verses).length;
    assert.ok(count >= 31000, `Expected >= 31000 ${code} verses with pinyin, got ${count}`);
    setChinesePinyinData(code, payload.verses);

    // Zero numeric tones anywhere in key verses & Gen 1:1 / John 3:3
    const gen11 = payload.verses['1001001'];
    assert.equal(gen11, 'qǐ chū shén chuàng zào tiān dì');
    const ps231 = payload.verses['19023001'];
    assert.ok(ps231.includes('yǎ wěi'), `Expected Яхве/雅伟 -> yǎ wěi in ${code} Ps 23:1, got ${ps231}`);
    const jn33 = payload.verses['43003003'];
    assert.ok(jn33.includes('chóng shēng'), `Expected 重生 -> chóng shēng in ${code} John 3:3, got ${jn33}`);
    assert.ok(!/[1-5]/.test(jn33), 'Pinyin must use tone marks, never tone digits');
  }

  // Verify CUV John 3:3 contextual adverbial particle 实实在在地 -> shí shí zài zài de
  const cuvJn33 = (await import('./chinesePinyin')).getVersePinyinString('CUV', 43, 3, 3);
  assert.ok(cuvJn33 && cuvJn33.includes('shí shí zài zài de'));

  // Verify ruby alignment & copy formats
  const segs = segmentChineseWithPinyin('起初，神创造天地。', 'qǐ chū shén chuàng zào tiān dì');
  assert.equal(segs.filter((s) => s.isHanzi).length, 7);
  assert.equal(segs[0].pinyin, 'qǐ');
  assert.equal(segs[2].isHanzi, false);

  const plainCopy = formatChineseWithPinyinForCopy('起初，神创造天地。', 'qǐ chū shén chuàng zào tiān dì');
  const [hzLine, pyLine] = plainCopy.split('\n');
  assert.equal(hzLine, '起初，神创造天地。');
  assert.ok(pyLine.includes('qǐ') && pyLine.includes('chuàng') && pyLine.includes('tiān'));
  assert.ok(!plainCopy.includes('(') && !plainCopy.includes(')'), 'Must not put Pinyin in side parentheses');

  const htmlCopy = buildChineseRubyHtml('起初', 'qǐ chū');
  assert.ok(htmlCopy.includes('<ruby ') && htmlCopy.includes('>起<rt ') && htmlCopy.includes('qǐ</rt></ruby>'));
  assert.ok(!htmlCopy.includes('<rp>'), 'Must not emit <rp> parentheses');

  const multiWithPinyin = formatMultiLangVerseCopy({
    book: 1,
    chapter: 1,
    verse: 1,
    entries: [{code: 'CUV', text: '起初，神创造天地。'}],
    includeChinesePinyin: true,
  });
  assert.equal(multiWithPinyin, '创世记 1:1 — 起初，神创造天地。\nqǐ chū, shén chuàng zào tiān dì.');

  const multiWithoutPinyin = formatMultiLangVerseCopy({
    book: 1,
    chapter: 1,
    verse: 1,
    entries: [{code: 'CUV', text: '起初，神创造天地。'}],
    includeChinesePinyin: false,
  });
  assert.equal(multiWithoutPinyin, '创世记 1:1 — 起初，神创造天地。');
});

import {parseFlashcardInput, parseFlashcardBatches, hasRussianText} from './flashcardParser';

test('Smart flashcard parser handles any language pair and arbitrary pasted formats', () => {
  const sample = `
    Готовить 做饭
    Готовить пищу 做饭 (zuò fàn)
    1. Учиться — 学习
    • Любить: 爱
    Доброе утро\tGood morning
    Мир = peace
    | Слово | Перевод |
    | --- | --- |
    | Благодать | Grace |
    Спасибо谢谢
    Пить
    喝
  `;
  const parsed = parseFlashcardInput(sample);
  assert.equal(parsed.unparsedLines.length, 0);
  const pairs = parsed.cards.map((c) => [c.front, c.back, c.note]);
  assert.deepEqual(pairs, [
    ['Готовить', '做饭', undefined],
    ['Готовить пищу', '做饭', 'zuò fàn'],
    ['Учиться', '学习', undefined],
    ['Любить', '爱', undefined],
    ['Доброе утро', 'Good morning', undefined],
    ['Мир', 'peace', undefined],
    ['Благодать', 'Grace', undefined],
    ['Спасибо', '谢谢', undefined],
    ['Пить', '喝', undefined],
  ]);

  assert.equal(hasRussianText('Готовить'), true);
  assert.equal(hasRussianText('做饭'), false);
});

import {formatMultipleVersesCopy, formatVerseNumberRanges} from './verseCopy';
import {
  buildDeckShareUrl,
  buildPortableFolderBundlePayload,
  buildShortShareCode,
  buildShortShareUrl,
  decodeBase64ZPayload,
  decodeSharedDeckInput,
  encodeDeckShareCode,
  encodePayloadToBase64Z,
  encodeSharePayloadToken,
  extractShortDeckCode,
  flattenPortableToCardDrafts,
  isPortableDeckBundle,
} from './flashcardDeckShare';
import {
  buildFolderHierarchy,
  cardMatchesDeckSelection,
  DEFAULT_COLLECTION_NAME,
  joinDeckPath,
  splitDeckPath,
} from './flashcardFolders';
import {buildCardsFromDefaultBundle} from './defaultFlashcardBundle';
import {detectSystemUiLang} from './settingsStorage';
import {hasUnstressedRussianWord, needsBridgeThirdLang, needsFullTranslation} from './flashcardEnricher';

test('Batch multi-verse copy groups by language, formats verse range once, and merges into single text', () => {
  assert.equal(formatVerseNumberRanges([1, 2, 3, 5, 6, 9]), '1–3, 5–6, 9');

  const out = formatMultipleVersesCopy({
    verses: [
      {
        book: 43,
        chapter: 1,
        verse: 2,
        entries: [
          {code: 'BTI', text: 'Оно было в начале у Бога.'},
          {code: 'CUV', text: '这道太初与神同在。'},
        ],
      },
      {
        book: 43,
        chapter: 1,
        verse: 1,
        entries: [
          {code: 'BTI', text: 'В начале было Слово.'},
          {code: 'CUV', text: '太初有道。'},
        ],
      },
    ],
  });
  const blocks = out.split('\n\n');
  assert.equal(blocks.length, 2);
  assert.equal(
    blocks[0],
    'От Иоанна 1:1–2 — 1. В начале было Слово. 2. Оно было в начале у Бога.'
  );
  assert.equal(blocks[1], '约翰福音 1:1–2 — 1. 太初有道。2. 这道太初与神同在。');
});

test('Flashcard deck share encode/decode round-trips JSON, SLOVO1 code, and URL with Cyrillic & Hanzi', () => {
  const sampleCards = [
    {front: 'Гото́вить', back: '做饭', thirdLang: 'to cook', note: 'zuò fàn'},
    {front: 'Учи́ться', back: '学习', thirdLang: 'to study'},
  ];
  const code = encodeDeckShareCode('Глаголы', sampleCards);
  assert.ok(code.startsWith('SLOVO1:'));

  const fromCode = decodeSharedDeckInput(code);
  assert.ok(fromCode && !isPortableDeckBundle(fromCode));
  assert.equal(fromCode.name, 'Глаголы');
  assert.equal(fromCode.cards.length, 2);
  assert.equal(fromCode.cards[0].thirdLang, 'to cook');

  const url = buildDeckShareUrl('Глаголы', sampleCards, 'https://example.com');
  const fromUrl = decodeSharedDeckInput(url);
  assert.ok(fromUrl && !isPortableDeckBundle(fromUrl));
  assert.equal(fromUrl.cards[1].back, '学习');

  const fromJson = decodeSharedDeckInput(JSON.stringify(fromCode));
  assert.ok(fromJson && !isPortableDeckBundle(fromJson));
  assert.equal(fromJson.name, 'Глаголы');
});

test('Flashcard enricher detects unstressed Russian words, lone Russian entries, and bridge needs', () => {
  assert.equal(hasUnstressedRussianWord('Готовить'), true);
  assert.equal(hasUnstressedRussianWord('Гото́вить'), false);
  assert.equal(hasUnstressedRussianWord('дом'), false);
  assert.equal(hasUnstressedRussianWord('ёлка'), false);

  assert.equal(needsBridgeThirdLang({front: 'Готовить', back: '做饭'}), true);
  assert.equal(needsBridgeThirdLang({front: 'Готовить', back: 'to cook'}), true);
  assert.equal(
    needsBridgeThirdLang({front: 'Готовить', back: '做饭', thirdLang: 'to cook'}),
    false
  );
  assert.equal(needsBridgeThirdLang({front: 'to cook', back: '做饭'}), false);

  assert.equal(needsFullTranslation({front: 'Готовить', back: ''}), true);
  assert.equal(needsFullTranslation({front: 'Доброе утро', back: '   '}), true);
  assert.equal(needsFullTranslation({front: 'Готовить', back: '做饭'}), false);
  assert.equal(needsFullTranslation({front: 'hello', back: ''}), false);

  const loneParsed = parseFlashcardInput('Готовить\nДоброе утро\nСвет — light');
  assert.equal(loneParsed.unparsedLines.length, 0);
  assert.deepEqual(
    loneParsed.cards.map((c) => [c.front, c.back]),
    [
      ['Свет', 'light'],
      ['Готовить', ''],
      ['Доброе утро', ''],
    ]
  );

  assert.ok(['ru', 'en', 'zh'].includes(detectSystemUiLang()));
});

test('Multi-folder batch parser splits lessons automatically without misclassifying pairs', () => {
  const bulk = `
    Урок 1: Еда
    Готовить 做饭
    Помидор - 番茄

    Урок 2 - Семья
    Учиться 学习
    Урок — lesson

    Lesson 3: Tech
    Информация
    Библиотека — 图书馆
  `;
  const batches = parseFlashcardBatches(bulk);
  assert.equal(batches.decks.length, 3);
  assert.equal(batches.decks[0].deckName, 'Урок 1: Еда');
  assert.equal(batches.decks[0].cards.length, 2);
  assert.equal(batches.decks[1].deckName, 'Урок 2 - Семья');
  assert.equal(batches.decks[1].cards.length, 2);
  assert.equal(batches.decks[1].cards[1].front, 'Урок');
  assert.equal(batches.decks[1].cards[1].back, 'lesson');
  assert.equal(batches.decks[2].deckName, 'Lesson 3: Tech');
  assert.equal(batches.decks[2].cards.length, 2);

  // New invariant morphological Russian stress rules
  assert.equal(
    applyStressToSentence('информация библиотека логический нормальный'),
    'информа́ция библиоте́ка логи́ческий норма́льный'
  );
});

import {
  matchesBibleBookQuery,
  normalizeSearchField,
  parseQuickBibleReference,
  pickSearchTranslationOrder,
} from './quickSearch';

test('Quick search parses EN/RU/ZH Bible references, matches 66 books, and orders translations by script', () => {
  const refEn = parseQuickBibleReference('John 3:16');
  assert.equal(refEn?.book.id, 43);
  assert.equal(refEn?.chapter, 3);
  assert.equal(refEn?.verse, 16);

  const refRu = parseQuickBibleReference('Ин 3:16');
  assert.equal(refRu?.book.id, 43);
  assert.equal(refRu?.chapter, 3);
  assert.equal(refRu?.verse, 16);

  const refZh = parseQuickBibleReference('约3:16');
  assert.equal(refZh?.book.id, 43);
  assert.equal(refZh?.chapter, 3);
  assert.equal(refZh?.verse, 16);

  const ref1Cor = parseQuickBibleReference('1 Кор 13');
  assert.equal(ref1Cor?.book.id, 46);
  assert.equal(ref1Cor?.chapter, 13);
  assert.equal(ref1Cor?.verse, undefined);

  assert.equal(parseQuickBibleReference('благодать'), null);

  assert.equal(matchesBibleBookQuery(refZh!.book, '约'), true);
  assert.equal(matchesBibleBookQuery(refZh!.book, 'Иоанна'), true);

  assert.deepEqual(pickSearchTranslationOrder('благодать', 'SYNOD', 'NIV', 'CUV'), ['SYNOD', 'BTI']);
  assert.deepEqual(pickSearchTranslationOrder('grace', 'BTI', 'ESV', ''), ['ESV', 'BSB']);
  assert.deepEqual(pickSearchTranslationOrder('恩典', 'BTI', 'BSB', 'CNV'), ['CNV', 'CUV']);

  assert.equal(normalizeSearchField('Гото́вить ёлка'), 'готовить елка');
});

test('Folder hierarchy splits/joins paths, sorts lessons naturally 1..11, and matches folder selections', () => {
  const joined = joinDeckPath('Мои уроки', 'Урок 10');
  assert.equal(joined, 'Мои уроки / Урок 10');
  const parts = splitDeckPath(joined);
  assert.equal(parts.parent, 'Мои уроки');
  assert.equal(parts.child, 'Урок 10');
  assert.equal(parts.isNested, true);

  const now = 1_700_000_000_000;
  const sample = [
    {id: 'c10', front: 'а', back: 'a', deckName: 'Курс / Урок 10', correctCount: 0, reviewCount: 0, mastered: false, createdAt: now, updatedAt: now},
    {id: 'c2', front: 'б', back: 'b', deckName: 'Курс / Урок 2', correctCount: 0, reviewCount: 0, mastered: false, createdAt: now + 1, updatedAt: now + 1},
    {id: 'c1', front: 'в', back: 'c', deckName: 'Курс / Урок 1', correctCount: 0, reviewCount: 0, mastered: false, createdAt: now + 2, updatedAt: now + 2},
    {id: 'c11', front: 'г', back: 'd', deckName: 'Курс / Урок 11', correctCount: 0, reviewCount: 0, mastered: false, createdAt: now + 3, updatedAt: now + 3},
    {id: 'solo', front: 'д', back: 'e', deckName: 'Разговорник', correctCount: 0, reviewCount: 0, mastered: false, createdAt: now + 4, updatedAt: now + 4},
  ];
  const hierarchy = buildFolderHierarchy(sample, 'Без папки');
  assert.equal(hierarchy.topFolders.length, 2);
  const courseFolder = hierarchy.topFolders.find((f) => f.parentName === 'Курс');
  assert.ok(courseFolder);
  assert.deepEqual(
    courseFolder.subdecks.map((s) => s.label),
    ['Урок 1', 'Урок 2', 'Урок 10', 'Урок 11']
  );
  assert.equal(cardMatchesDeckSelection(sample[0], 'FOLDER:Курс'), true);
  assert.equal(cardMatchesDeckSelection(sample[4], 'FOLDER:Курс'), false);
  assert.equal(cardMatchesDeckSelection(sample[0], 'Курс / Урок 10'), true);
});

test('Default Small Apple flashcard bundle sorts all 16 lessons (1..11) top-to-bottom and validates gz when present', async () => {
  const fs = await import('node:fs');
  const zlib = await import('node:zlib');
  const path = await import('node:path');
  const {DEFAULT_COLLECTION_ORDER} = await import('./flashcardFolders');

  const gzPath = path.resolve(process.cwd(), 'public/data/default-flashcard-bundle.json.gz');
  const bundleData = fs.existsSync(gzPath)
    ? JSON.parse(zlib.gunzipSync(fs.readFileSync(gzPath)).toString('utf8'))
    : {
        parentFolder: DEFAULT_COLLECTION_NAME,
        decks: [...DEFAULT_COLLECTION_ORDER].reverse().map((name, idx) => ({
          name,
          cards: [{front: `слово${idx}`, back: `词${idx}`, thirdLang: `word${idx}`}],
        })),
      };

  assert.equal(bundleData.parentFolder, DEFAULT_COLLECTION_NAME);
  assert.equal(bundleData.decks.length, 16);

  const cards = buildCardsFromDefaultBundle(bundleData);
  if (fs.existsSync(gzPath)) {
    assert.equal(cards.length, 962);
  } else {
    assert.equal(cards.length, 16);
  }

  const hierarchy = buildFolderHierarchy(cards, 'Без папки');
  assert.equal(hierarchy.topFolders.length, 1);
  assert.equal(hierarchy.topFolders[0].parentName, DEFAULT_COLLECTION_NAME);
  assert.deepEqual(
    hierarchy.topFolders[0].subdecks.map((s) => s.label),
    [
      'Урок 1',
      'УРОК 2',
      'УРОК 3',
      '高频日常短语',
      'УРОК 4',
      '动词',
      'УРОК 5',
      '本课动词',
      'УРОК 6',
      'УРОК 7',
      'курс',
      'УРОК 8',
      'день рождения 生日',
      'УРОК 9',
      'УРОК 10',
      'УРОК 11',
    ]
  );
});

test('Whole-folder SLOVO2 bundle share & short ?s= / SLOVO-XXXXXX codes round-trip cleanly', () => {
  const bundle = buildPortableFolderBundlePayload('Мой курс', [
    {
      name: 'Мой курс / Урок 1',
      cards: [{front: 'Мир', back: '和平', thirdLang: 'peace'}],
    },
    {
      name: 'Мой курс / Урок 2',
      cards: [{front: 'Свет', back: '光', thirdLang: 'light', note: 'guāng'}],
    },
  ]);
  assert.equal(bundle.slovoBundle, 2);
  assert.equal(bundle.decks.length, 2);
  assert.equal(bundle.decks[0].name, 'Урок 1');

  const slovo2 = encodeSharePayloadToken(bundle);
  assert.ok(slovo2.startsWith('SLOVO2:'));
  const decoded = decodeSharedDeckInput(slovo2);
  assert.ok(decoded && isPortableDeckBundle(decoded));
  assert.equal(decoded.name, 'Мой курс');
  assert.equal(decoded.decks.length, 2);

  const drafts = flattenPortableToCardDrafts(decoded);
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].deckName, 'Мой курс / Урок 1');
  assert.equal(drafts[1].deckName, 'Мой курс / Урок 2');
  assert.equal(drafts[1].note, 'guāng');

  // Firestore compressed payloadZ round-trip
  const payloadZ = encodePayloadToBase64Z(bundle);
  const decodedZ = decodeBase64ZPayload(payloadZ);
  assert.ok(decodedZ && isPortableDeckBundle(decodedZ));
  assert.equal(decodedZ.decks[1].cards[0].front, 'Свет');

  // Short URL & SLOVO-XXXXXX code extraction
  assert.equal(buildShortShareUrl('k7m3p9', 'https://slovo.app'), 'https://slovo.app/?s=K7M3P9');
  assert.equal(buildShortShareCode('k7m3p9'), 'SLOVO-K7M3P9');
  assert.equal(extractShortDeckCode('https://slovo.app/?s=k7m3p9'), 'K7M3P9');
  assert.equal(extractShortDeckCode('SLOVO-K7M3P9'), 'K7M3P9');
  assert.equal(extractShortDeckCode('k7m3p9'), 'K7M3P9');
  assert.equal(extractShortDeckCode('SLOVO2:abc'), null);
});

import {
  applyAnkiReview,
  applyGameWordOutcome,
  clearAnkiMemoryCache,
  getCardMemoryState,
  getFolderMemorySummary,
  getMemoryTier,
  previewAnkiIntervals,
  setCardMemoryStateForTest,
} from './flashcardAnkiEngine';
import {
  buildFlashcardWordItems,
  extractDecoyWordsFromCards,
  flashcardsToVerseStubs,
  resolveCardGameSides,
  selectCardsForGame,
} from './flashcardGameAdapter';

test('Anki memory engine tracks 0-100% word mastery, intervals, and mini-game word outcomes', () => {
  clearAnkiMemoryCache();
  const baseCard = {
    id: 'anki-card-1',
    front: 'Гото́вить',
    back: '做饭',
    thirdLang: 'to cook',
    note: 'zuò fàn',
    deckName: 'Курс / Урок 1',
    correctCount: 0,
    reviewCount: 0,
    mastered: false,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
  };

  const initial = getCardMemoryState(baseCard);
  assert.equal(initial.memoryPct, 0);
  assert.equal(getMemoryTier(initial.memoryPct, 'ru').label, 'Новое');

  const previews = previewAnkiIntervals(baseCard, 'ru');
  assert.equal(previews.again.intervalLabel, '10 мин');
  assert.ok(previews.good.intervalLabel.length > 0 && previews.easy.intervalLabel.length > 0);

  const afterGood = applyAnkiReview(baseCard, 'good');
  assert.ok(afterGood.nextPct >= 18, `Expected Good grade to boost memoryPct, got ${afterGood.nextPct}`);
  assert.ok(afterGood.deltaPct > 0);

  const afterEasy = applyAnkiReview(baseCard, 'easy');
  assert.ok(afterEasy.nextPct > afterGood.nextPct);

  const afterAgain = applyAnkiReview(baseCard, 'again');
  assert.ok(afterAgain.deltaPct < 0);
  assert.ok(afterAgain.nextPct < afterEasy.nextPct);

  // Active recall game gives higher gain than recognition game; misses drop score
  const c2 = {...baseCard, id: 'anki-card-2'};
  const recallWin = applyGameWordOutcome(c2, true, 'scribe-spelling');
  assert.ok(recallWin.deltaPct >= 15, `Expected active recall gain >=15, got ${recallWin.deltaPct}`);

  const recogWin = applyGameWordOutcome({...baseCard, id: 'anki-card-3'}, true, 'meaning-flash');
  assert.ok(recogWin.deltaPct >= 10 && recogWin.deltaPct < recallWin.deltaPct);

  const gameMiss = applyGameWordOutcome(c2, false, 'scribe-spelling');
  assert.ok(gameMiss.deltaPct <= -8);
  assert.ok(gameMiss.nextPct < recallWin.nextPct);

  setCardMemoryStateForTest('anki-card-1', {
    memoryPct: 92,
    easeFactor: 2.6,
    intervalDays: 10,
    repetitions: 5,
    lapses: 0,
    nextReviewAt: Date.now() + 86_400_000,
    lastReviewedAt: Date.now(),
    streak: 5,
    gameHits: 0,
    gameMisses: 0,
  });
  assert.equal(getMemoryTier(92, 'en').label, 'Strong');

  const summary = getFolderMemorySummary([baseCard, c2]);
  assert.equal(summary.masteredCount, 1);
  assert.ok(summary.avgPct >= 45);
});

test('Flashcard game adapter prioritizes weak/due cards, resolves Russian targets, and maps to verse stubs', () => {
  clearAnkiMemoryCache();
  const strongCard = {
    id: 'fc-strong',
    front: 'Свет',
    back: '光',
    thirdLang: 'light',
    deckName: 'Курс / Урок 1',
    correctCount: 5,
    reviewCount: 5,
    mastered: true,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
  };
  const weakCard = {
    id: 'fc-weak',
    front: 'Любо́вь',
    back: '爱',
    thirdLang: 'love',
    deckName: 'Курс / Урок 1',
    correctCount: 0,
    reviewCount: 0,
    mastered: false,
    createdAt: 1_700_000_001_000,
    updatedAt: 1_700_000_001_000,
  };
  const flippedCard = {
    id: 'fc-flipped',
    front: 'peace',
    back: 'Мир',
    thirdLang: '和平',
    deckName: 'Курс / Урок 1',
    correctCount: 0,
    reviewCount: 0,
    mastered: false,
    createdAt: 1_700_000_002_000,
    updatedAt: 1_700_000_002_000,
  };

  setCardMemoryStateForTest('fc-strong', {
    memoryPct: 95,
    easeFactor: 2.6,
    intervalDays: 12,
    repetitions: 5,
    lapses: 0,
    nextReviewAt: Date.now() + 86_400_000,
    lastReviewedAt: Date.now(),
    streak: 5,
    gameHits: 0,
    gameMisses: 0,
  });
  setCardMemoryStateForTest('fc-weak', {
    memoryPct: 5,
    easeFactor: 2.3,
    intervalDays: 0,
    repetitions: 0,
    lapses: 1,
    nextReviewAt: Date.now() - 1000,
    lastReviewedAt: Date.now() - 100_000,
    streak: 0,
    gameHits: 0,
    gameMisses: 1,
  });

  const sides = resolveCardGameSides(flippedCard, 'ru');
  assert.equal(sides.ru, 'Мир');
  assert.ok(sides.meaning.length > 0);

  const selected = selectCardsForGame([strongCard, weakCard, flippedCard], 2);
  assert.equal(selected.length, 2);
  assert.ok(selected.some((c) => c.id === 'fc-weak'));

  const wordItems = buildFlashcardWordItems([weakCard, flippedCard, strongCard], 3, 'ru');
  assert.equal(wordItems.length, 3);
  assert.ok(wordItems.every((w) => w.cardId && w.ru.length > 0 && w.meaning.length > 0));

  const decoys = extractDecoyWordsFromCards([strongCard, weakCard, flippedCard], 'мир', 5);
  assert.ok(decoys.includes('Свет'));
  assert.ok(decoys.includes('Любовь'));
  assert.ok(!decoys.some((d) => d.toLowerCase() === 'мир'));

  const stubs = flashcardsToVerseStubs([weakCard, strongCard], 2, 'en');
  assert.equal(stubs.length, 2);
  assert.equal(stubs[0].cardId, 'fc-weak');
  assert.ok(stubs[0].ruTokens.length > 0);
});

import {COURSE_SECTIONS, getLocalizedNodeTitle, getUnitStepKinds} from '../data/curriculum365';
import {COURSE_UNIT_VOCAB, getUnitVocab} from '../data/courseVocabulary';
import {getRadioForNode, getStoryForNode} from '../data/courseStoriesRadio';
import {getLocalizedBreakthrough} from '../data/russianBreakthroughsI18n';
import {buildStructuredLessonSteps, isTypedRussianAnswerCorrect} from './structuredLessonBuilder';

test('Duolingo course hierarchy: 5 Sections, all 29 Units localized (EN/ZH/RU) with Story, Radio, Practice & Review steps', () => {
  assert.equal(COURSE_SECTIONS.length, 5);
  const coveredCefr = COURSE_SECTIONS.flatMap((s) => s.cefr);
  assert.deepEqual(coveredCefr, ['A0', 'A1', 'A2', 'B1', 'B2', 'C1']);

  for (const node of COURSE_NODES) {
    const vocab = COURSE_UNIT_VOCAB[node.id];
    assert.ok(vocab && vocab.length >= 5, `Unit ${node.id} must have >=5 curated vocab items`);
    for (const item of vocab) {
      assert.ok(item.ru.length > 0 && item.en.length > 0 && item.zh.length > 0, `Incomplete trilingual vocab in ${node.id}`);
    }

    const stepKinds = getUnitStepKinds(node);
    assert.equal(stepKinds.length, node.lessonsCount);
    assert.equal(stepKinds[0], 'lesson');
    assert.equal(stepKinds[stepKinds.length - 1], 'review');
    assert.ok(stepKinds.includes('story'), `Unit ${node.id} should include a Story step`);

    const enTitle = getLocalizedNodeTitle(node, 'en');
    const zhTitle = getLocalizedNodeTitle(node, 'zh');
    const ruTitle = getLocalizedNodeTitle(node, 'ru');
    assert.ok(enTitle.length > 0 && zhTitle.length > 0 && ruTitle.length > 0);
    assert.notEqual(zhTitle, enTitle, `Unit ${node.id} should have dedicated Chinese title`);

    const story = getStoryForNode(node.id);
    assert.ok(story.lines.length >= 3 && story.questions.length >= 1);
    const radio = getRadioForNode(node.id);
    assert.ok(radio.audioTextRu.length > 10 && radio.questions.length >= 1);

    const btZh = getLocalizedBreakthrough(node.id, node.level, 'zh');
    assert.ok(btZh.title.length > 0 && btZh.rule.length > 0);
  }
});

test('Structured 10-step lesson flows progressively (Recognition -> Comprehension -> Listening -> Production -> Speaking) across EN & ZH with attempt variation', () => {
  const node = COURSE_NODES[0]; // a0-0
  const sampleVerses = [
    {
      book: 43,
      chapter: 1,
      verse: 1,
      ruText: 'В начале было Слово, и Слово было с Богом.',
      ruTokens: [],
      parallelText: 'In the beginning was the Word, and the Word was with God.',
    },
    {
      book: 62,
      chapter: 1,
      verse: 5,
      ruText: 'Бог есть свет, и нет в Нем никакой тьмы.',
      ruTokens: [],
      parallelText: 'God is light, and in Him is no darkness at all.',
    },
  ];

  for (const lang of ['en', 'zh', 'ru'] as const) {
    const steps = buildStructuredLessonSteps({
      node,
      roundIndex: 0,
      stepKind: 'lesson',
      verses: sampleVerses,
      lang,
      attemptSeed: 101,
    });
    assert.equal(steps.length, 10);
    assert.deepEqual(
      steps.map((s) => s.phase),
      [
        'recognition',
        'recognition',
        'recognition',
        'comprehension',
        'comprehension',
        'comprehension',
        'listening',
        'listening',
        'production',
        'speaking',
      ]
    );

    const unitWords = getUnitVocab(node.id).map((v) => v.ru);
    const visStep = steps.find((s) => s.kind === 'vocab-visual');
    assert.ok(visStep && visStep.kind === 'vocab-visual');
    assert.ok(unitWords.includes(visStep.item.ru));
    if (lang === 'zh') {
      assert.ok(visStep.item.zh.length > 0);
    }
  }

  // Different attempt seeds vary lesson exercises and include inline unit mini-games
  const seedVariants = [1, 2, 3, 4, 5, 6].map((attemptSeed) =>
    buildStructuredLessonSteps({
      node: COURSE_NODES[2], // a0-2 has polysyllabic words for stress-drill
      roundIndex: 0,
      stepKind: 'lesson',
      verses: sampleVerses,
      lang: 'zh',
      attemptSeed,
    })
  );
  const allKinds = new Set(seedVariants.flat().map((s) => s.kind));
  assert.ok(
    allKinds.has('stress-drill') || allKinds.has('blitz-tf') || allKinds.has('word-scramble'),
    'Structured lessons must inject inline unit-specific mini-games'
  );
  const signatures = new Set(seedVariants.map((s) => s.map((x) => x.kind).join(',')));
  assert.ok(signatures.size >= 2, 'Attempt seed should vary step layouts');

  // Typing grading ignores stress marks and accepts ё/е cleanly
  assert.equal(isTypedRussianAnswerCorrect('Сло́во', 'Слово'), true);
  assert.equal(isTypedRussianAnswerCorrect('  пошел ', 'пошёл'), true);
  assert.equal(isTypedRussianAnswerCorrect('хлеб', 'свет'), false);
});

test('Course vocabulary has 100% Russian stress marks, no duplicates across units, smooth A0->C1 difficulty curve, and full ZH parity', async () => {
  const vowelsRe = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/g;
  const seenPrimaryWords = new Set<string>();

  for (const [unitId, items] of Object.entries(COURSE_UNIT_VOCAB)) {
    for (const item of items) {
      const cleanKey = item.ru.replace(/\u0301/g, '').toLowerCase();
      assert.ok(!seenPrimaryWords.has(cleanKey), `Duplicate unit word "${cleanKey}" found in ${unitId}`);
      seenPrimaryWords.add(cleanKey);

      // Easy -> Hard check: A0 introductory words should stay concise (<= 4 vowel syllables)
      if (unitId.startsWith('a0-')) {
        const syl = (cleanKey.match(vowelsRe) || []).length;
        assert.ok(syl <= 4, `A0 word "${cleanKey}" in ${unitId} is too complex (${syl} syllables)`);
      }

      // Check every polysyllabic non-ё Cyrillic token in ru, clauseRu, ruNote has explicit stress \u0301
      for (const text of [item.ru, item.clauseRu, item.ruNote]) {
        if (!text) continue;
        const tokens = text.match(/[а-яА-ЯёЁ\u0301-]+/g) || [];
        for (const tok of tokens) {
          const cleanTok = tok.replace(/\u0301/g, '');
          const vCount = (cleanTok.match(vowelsRe) || []).length;
          if (vCount >= 2 && !/[ёЁ]/.test(cleanTok)) {
            assert.ok(tok.includes('\u0301'), `Missing stress mark on "${tok}" in ${unitId} (${text})`);
          }
        }
      }
    }
  }

  // Verify Chinese output parity on grammar, placement & linguistics utilities
  const morphZh = analyzeRussianWordForm('Богом', 'Слово было с Богом.');
  assert.match(morphZh.caseOrTenseZh, /工具格/);
  const placement = evaluatePlacementLevel(2);
  assert.equal(placement.level, 'A1');
  assert.match(placement.titleZh, /A1/);
});

import {normalizeNjbDivineNames} from '../services/bollsApi';
import {computeVerseRangeSelection} from './verseCopy';
import {analyzeRussianPhonetics} from './russianPhonetics';

test('NJB1985 Yahweh normalization, numeric verse range selection, and universal Russian spoken phonetics', () => {
  // NJB1985 divine name normalization -> Yahweh without broken grammar
  assert.equal(normalizeNjbDivineNames('In the beginning, the LORD God spoke.'), 'In the beginning, Yahweh God spoke.');
  assert.equal(normalizeNjbDivineNames('The word of the LORD came; praise the LORD!'), 'The word of Yahweh came; praise Yahweh!');
  assert.equal(normalizeNjbDivineNames('Thus says Lord GOD and YHWH and Jehovah.'), 'Thus says Yahweh God and Yahweh and Yahweh.');
  assert.equal(normalizeNjbDivineNames('LORD of Hosts is with us.'), 'Yahweh of Hosts is with us.');

  // Numeric verse range picker (1..15, reversed bounds, clamped to chapter verses)
  const chapterVerses = Array.from({length: 30}, (_, idx) => idx + 1);
  assert.deepEqual(
    computeVerseRangeSelection('1', '15', chapterVerses),
    Array.from({length: 15}, (_, idx) => idx + 1)
  );
  assert.deepEqual(computeVerseRangeSelection('15', '12', chapterVerses), [12, 13, 14, 15]);
  assert.deepEqual(computeVerseRangeSelection('28', '999', chapterVerses), [28, 29, 30]);
  assert.deepEqual(computeVerseRangeSelection('', '3', chapterVerses), [1, 2, 3]);
  assert.deepEqual(computeVerseRangeSelection('', '', chapterVerses), []);

  // Spoken Russian phonetics [сы́на] works across all words & keeps stress aligned through clusters
  assert.equal(analyzeRussianPhonetics('сы́на').spoken, '[сы́на]');
  assert.equal(analyzeRussianPhonetics('моли́ться').spoken, '[мали́ца]');
  assert.equal(analyzeRussianPhonetics('свято́го').spoken, '[свито́ва]');
  assert.equal(analyzeRussianPhonetics('любо́вь').spoken, '[любо́фь]');
  assert.equal(analyzeRussianPhonetics('Бог').spoken, '[бох]');
  assert.equal(analyzeRussianPhonetics('его').spoken, '[йиво́]');
  assert.equal(analyzeRussianPhonetics('честне́йший').spoken, '[чисне́йший]');
  assert.equal(analyzeRussianPhonetics('Навуходоно́сор').spoken, '[навухадано́сар]');
});

import {
  analyzeVerseGrammar,
  computeChapterGrammarStats,
  shouldHighlightGrammarToken,
} from './grammarHighlightEngine';

test('Algorithmic Russian Grammar-in-Text engine resolves cases, verb aspect/tense, prepositions, and syntactic triggers across the Bible', () => {
  // John 1:1 — Prepositional ("В начале"), Past IPF ("было"), Genitive ("у Бога"), Nominative ("Слово", "Бог")
  const jn11Tokens = parseBollsVerseHtml('В начале было Слово, и Слово было у Бога, и Слово было Бог.').tokens;
  const jn11 = analyzeVerseGrammar(jn11Tokens);
  assert.equal(jn11[0].category, 'prep');
  assert.equal(jn11[1].category, 'case_loc');
  assert.equal(jn11[1].governedBy?.tokenIndex, 0);
  assert.match(jn11[1].whyRu, /В/);
  assert.ok(jn11[1].whyEn.length > 10 && jn11[1].whyZh.length > 5);
  assert.equal(jn11[2].category, 'verb_ipf');
  assert.equal(jn11[2].tense, 'past');
  assert.equal(jn11[7].category, 'prep'); // у
  assert.equal(jn11[8].category, 'case_gen'); // Бога
  assert.equal(jn11[8].governedBy?.tokenIndex, 7);

  // Dual-case preposition disambiguation: "с" + Instrumental ("с Богом") vs "с" + Genitive ("с неба")
  const withGod = analyzeVerseGrammar(parseBollsVerseHtml('Слово было с Богом.').tokens);
  assert.equal(withGod[2].category, 'prep');
  assert.equal(withGod[3].category, 'case_ins');
  assert.equal(withGod[3].governedBy?.tokenIndex, 2);

  const fromHeaven = analyzeVerseGrammar(parseBollsVerseHtml('Свет сошёл с неба.').tokens);
  assert.equal(fromHeaven[2].category, 'prep');
  assert.equal(fromHeaven[3].category, 'case_gen');

  // Dual-case "в": motion ("вошёл в дом" -> Accusative) vs static location ("жил в доме" -> Prepositional)
  const intoHouse = analyzeVerseGrammar(parseBollsVerseHtml('Он вошёл в дом.').tokens);
  assert.equal(intoHouse[1].category, 'verb_pf');
  assert.equal(intoHouse[2].category, 'prep');
  assert.equal(intoHouse[3].category, 'case_acc');

  const inHouse = analyzeVerseGrammar(parseBollsVerseHtml('Он жил в доме.').tokens);
  assert.equal(inHouse[1].category, 'verb_ipf');
  assert.equal(inHouse[3].category, 'case_loc');

  // Vocative address ("Боже", "Господи") & negation genitive ("нет осуждения")
  const prayer = analyzeVerseGrammar(parseBollsVerseHtml('Боже, нет ныне никакого осуждения.').tokens);
  assert.equal(prayer[0].category, 'case_voc');
  assert.equal(prayer[4].category, 'case_gen');

  // Verb aspect contrast (Imperfective "говорил" vs Perfective "сказал") and layer/filter logic
  const speech = analyzeVerseGrammar(parseBollsVerseHtml('Иисус говорил народу и сказал ученикам.').tokens);
  assert.equal(speech[1].category, 'verb_ipf');
  assert.equal(speech[1].tense, 'past');
  assert.equal(speech[2].category, 'case_dat');
  assert.equal(speech[4].category, 'verb_pf');
  assert.equal(speech[5].category, 'case_dat');

  assert.equal(shouldHighlightGrammarToken(speech[1], 'verbs', null), true);
  assert.equal(shouldHighlightGrammarToken(speech[1], 'cases', null), false);
  assert.equal(shouldHighlightGrammarToken(speech[1], 'verbs', 'past'), true);
  assert.equal(shouldHighlightGrammarToken(speech[1], 'verbs', 'pres'), false);
  assert.equal(shouldHighlightGrammarToken(speech[2], 'cases', 'case_dat'), true);

  // Chapter statistics aggregate cleanly
  const stats = computeChapterGrammarStats(
    new Map([
      [1, jn11],
      [2, speech],
    ])
  );
  assert.ok(stats.prep >= 2);
  assert.ok(stats.case_dat >= 2);
  assert.ok(stats.verb_pf >= 1 && stats.verb_ipf >= 2);
});

import {BIBLE_BOOK_CONTEXT_MAP, BIBLE_TIMELINE_ERAS, getBookContext} from '../data/bibleBookContext';
import {analyzeChapterContext} from './chapterContextEngine';

test('Book & Chapter Context Engine covers all 66 books (all 1,189 chapters), live People/Places extraction, and timeline mapping', () => {
  // Every single one of the 66 books must have complete trilingual metadata & section coverage for all its chapters
  assert.equal(BIBLE_BOOK_CONTEXT_MAP.size, 66);
  assert.equal(BIBLE_TIMELINE_ERAS.length, 9);

  for (const book of BIBLE_BOOKS) {
    const ctx = getBookContext(book.id);
    assert.equal(ctx.bookId, book.id);
    assert.ok(ctx.authorRu.length > 0 && ctx.authorEn.length > 0 && ctx.authorZh.length > 0);
    assert.ok(ctx.purposeRu.length > 0 && ctx.purposeEn.length > 0 && ctx.purposeZh.length > 0);
    assert.ok(ctx.themesRu.length >= 3 && ctx.themesEn.length >= 3 && ctx.themesZh.length >= 3);
    // Every chapter 1..book.chapters must fall within a declared literary division
    for (let ch = 1; ch <= book.chapters; ch++) {
      const hit = ctx.sections.some((s) => ch >= s.startCh && ch <= s.endCh);
      assert.ok(hit, `Missing structural division for book ${book.id} (${book.nameEn}) chapter ${ch}`);
    }
  }

  // Test algorithmic People + Places + Dynamic Proper Noun + Passage Mode extraction on a realistic chapter
  const sampleActsVerses = [
    {
      book: 44,
      chapter: 18,
      verse: 1,
      ruText: 'После сего Павел оставил Афины и пришел в Коринф.',
      ruTokens: parseBollsVerseHtml('После сего Павел оставил Афины и пришел в Коринф.').tokens,
      parallelText: 'After this, Paul left Athens and went to Corinth.',
    },
    {
      book: 44,
      chapter: 18,
      verse: 2,
      ruText: 'И, найдя некоторого Иудея, именем Акилу, и жену его Прискиллу, он пришел к ним.',
      ruTokens: parseBollsVerseHtml('И, найдя некоторого Иудея, именем Акилу, и жену его Прискиллу, он пришел к ним.').tokens,
      parallelText: 'There he found a Jew named Aquila, with his wife Priscilla.',
    },
    {
      book: 44,
      chapter: 18,
      verse: 9,
      ruText: 'Господь же в видении ночью сказал Павлу: «Не бойся, но говори и не умолкай».',
      ruTokens: parseBollsVerseHtml('Господь же в видении ночью сказал Павлу: «Не бойся, но говори и не умолкай».').tokens,
      parallelText: 'One night the Lord spoke to Paul in a vision: “Do not be afraid.”',
    },
  ];

  const mockMapPayload = {
    v: 1,
    journeys: [],
    places: [
      {
        id: 'corinth',
        lat: 37.9,
        lng: 22.88,
        region: 'Greece',
        eras: ['paul'],
        ru: 'Коринф',
        ruStressed: 'Кори́нф',
        en: 'Corinth',
        zh: '哥林多',
        descRu: 'Богатый портовый город Греции.',
        descEn: 'Wealthy port city of Greece.',
        descZh: '希腊富庶的港口城市。',
        total: 10,
        ot: 0,
        nt: 10,
        topBooks: [],
        samples: [],
        allCoords: [44018001],
        quiz: null,
      },
      {
        id: 'athens',
        lat: 37.98,
        lng: 23.72,
        region: 'Greece',
        eras: ['paul'],
        ru: 'Афины',
        ruStressed: 'Афи́ны',
        en: 'Athens',
        zh: '雅典',
        descRu: 'Центр греческой философии.',
        descEn: 'Center of Greek philosophy.',
        descZh: '希腊哲学中心。',
        total: 5,
        ot: 0,
        nt: 5,
        topBooks: [],
        samples: [],
        allCoords: [],
        quiz: null,
      },
    ],
  };

  const ctxActs18 = analyzeChapterContext(44, 18, sampleActsVerses, mockMapPayload);
  assert.equal(ctxActs18.era.id, 'early_church');
  assert.equal(ctxActs18.currentSectionIndex, 2); // Paul's Three Missionary Journeys (13–20)
  assert.ok(ctxActs18.people.some((p) => p.id === 'paul' && p.verses.includes(1) && p.verses.includes(9)));
  // Dynamic proper noun discovery finds Aquila & Priscilla directly from the verse text!
  assert.ok(ctxActs18.people.some((p) => p.kind === 'discovered' && /Акил/i.test(p.nameRu)));
  assert.ok(ctxActs18.people.some((p) => p.kind === 'discovered' && /Прискилл/i.test(p.nameRu)));
  // Both pre-indexed (Corinth) AND live-scanned (Athens) places are extracted cleanly!
  assert.ok(ctxActs18.places.some((pl) => pl.id === 'corinth' && pl.verses.includes(1)));
  assert.ok(ctxActs18.places.some((pl) => pl.id === 'athens' && pl.verses.includes(1)));
  assert.ok(ctxActs18.summaryRu.includes('Коринф') || ctxActs18.summaryRu.includes('Афины'));
  assert.ok(ctxActs18.contemporaryBookIds.includes(45)); // Romans is in same Early Church era

  // Algorithmic Chapter Brief assertions (happening, whyWritten, chapterInsights, beats, motifs, anchorVerse)
  assert.ok(ctxActs18.brief.happeningRu.length > 30 && ctxActs18.brief.happeningEn.length > 30 && ctxActs18.brief.happeningZh.length > 10);
  assert.ok(ctxActs18.brief.whyWrittenRu.length > 20 && ctxActs18.brief.whyWrittenEn.length > 20 && ctxActs18.brief.whyWrittenZh.length > 10);
  // Chapter 18 must NOT repeat Acts' book-level purpose/audience boilerplate (reserved for Chapter 1 & Book tab)
  assert.ok(!ctxActs18.brief.whyWrittenRu.includes(ctxActs18.book.audienceRu));
  assert.ok(Array.isArray(ctxActs18.brief.chapterInsights));
  assert.ok(ctxActs18.brief.beats.length >= 1);
  assert.ok(ctxActs18.brief.beats[0].excerptRu.length > 15);
  assert.ok(ctxActs18.brief.motifs.some((m) => m.id === 'faith_trust' || m.id === 'mission_witness'));
  assert.ok(ctxActs18.brief.anchorVerse && ctxActs18.brief.anchorVerse.verse >= 1);

  // Strict Proper-Noun Filtering: pronouns, verbs, adjectives, titles & colon speech starters must NEVER appear as people!
  const noisyGospelVerses = [
    {
      book: 43,
      chapter: 3,
      verse: 1,
      ruText: 'Иисус сказал им: Блаженны вы, когда верите в Него и исполняете Его Слово и Свою заповедь, ибо Сам Небесный Отец любит Тебя.',
      ruTokens: parseBollsVerseHtml('Иисус сказал им: Блаженны вы, когда верите в Него и исполняете Его Слово и Свою заповедь, ибо Сам Небесный Отец любит Тебя.').tokens,
      parallelText: 'Jesus said to them: Blessed are you when you believe in Him.',
    },
    {
      book: 43,
      chapter: 3,
      verse: 2,
      ruText: 'И пришёл ночью Никодим, говоря: Учитель, мы знаем, что Ты от Бога; Идите за Ним, но почему Иудейский закон молчит?',
      ruTokens: parseBollsVerseHtml('И пришёл ночью Никодим, говоря: Учитель, мы знаем, что Ты от Бога; Идите за Ним, но почему Иудейский закон молчит?').tokens,
      parallelText: 'Nicodemus came by night and asked why the law is silent?',
    },
  ];
  const ctxNoisy = analyzeChapterContext(43, 3, noisyGospelVerses, mockMapPayload);
  const discoveredNames = ctxNoisy.people.filter((p) => p.kind === 'discovered').map((p) => p.nameRu.toLowerCase());
  for (const forbidden of ['него', 'его', 'свою', 'сам', 'небесный', 'тебя', 'блаженны', 'учитель', 'идите', 'ним', 'иудейский', 'слово', 'отец']) {
    assert.ok(!discoveredNames.includes(forbidden), `Non-person word "${forbidden}" must NOT be extracted as a person`);
  }
  assert.ok(ctxNoisy.people.some((p) => p.id === 'jesus'));
  assert.ok(ctxNoisy.people.some((p) => p.id === 'nicodemus'));
  assert.ok(ctxNoisy.brief.chapterInsights.some((ins) => ins.id === 'chapter_question' && ins.verse === 2));
});



