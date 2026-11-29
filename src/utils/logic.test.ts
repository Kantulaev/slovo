import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBollsVerseHtml, detectTextDirection} from './htmlParser';
import {addRussianStress, evaluatePronunciation} from './russianLinguistics';
import {createSrsCard, scheduleSrsCard, applyStreakActivity} from './srsAlgorithm';
import {
  COURSE_NODES,
  getNodeRounds,
  getNodeRoundMiniGames,
  LESSON_STEPS_COUNT,
} from '../data/curriculum365';
import {DEFAULT_AVATAR} from '../data/progression';
import type {UserProfile} from '../types';

test('Bolls HTML parser extracts Strong numbers and detects RTL scripts', () => {
  const html = 'В <i>начале</i><S>H7225</S> сотворил<S>H1254</S> Бог<sup>1</sup> небо.';
  const {plainText, tokens} = parseBollsVerseHtml(html);
  assert.equal(plainText, 'В начале сотворил Бог небо.');
  assert.equal(tokens[1].strongs, 'H7225');
  assert.equal(detectTextDirection('في البدء خلق الله'), 'rtl');
  assert.equal(detectTextDirection('In the beginning'), 'ltr');
});

test('Russian stress helper and pronunciation scoring work accurately', () => {
  assert.equal(addRussianStress('любовь'), 'любо́вь');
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
    claimedChests: [],
    dailyMixCompletedDate: null,
    updatedAt: 0,
  };

  const {updated, usedShields} = applyStreakActivity(profile, '2026-11-29');
  assert.equal(usedShields, 2);
  assert.equal(updated.streak, 6);
  assert.equal(updated.graceShields, 0);
});
