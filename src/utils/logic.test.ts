import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBollsVerseHtml, detectTextDirection} from './htmlParser';
import {
  addRussianStress,
  applyStressToSentence,
  stressWordInSentence,
  evaluatePronunciation,
} from './russianLinguistics';
import {createSrsCard, scheduleSrsCard, applyStreakActivity} from './srsAlgorithm';
import {
  COURSE_NODES,
  getNodeRounds,
  getNodeRoundMiniGames,
  LESSON_STEPS_COUNT,
} from '../data/curriculum365';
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

