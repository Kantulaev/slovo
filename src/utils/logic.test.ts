import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBollsVerseHtml, detectTextDirection} from './htmlParser';
import {
  addRussianStress,
  getStressedVowelIndex,
  evaluatePronunciation,
  transliterateRussian,
} from './russianLinguistics';
import {createSrsCard, scheduleSrsCard, applyStreakActivity} from './srsAlgorithm';
import {COURSE_NODES, getNodeRounds, getNodeRoundMiniGames, ROUNDS_PER_NODE} from '../data/curriculum365';
import {getLevelInfo, DEFAULT_AVATAR} from '../data/progression';
import {getDailyMixGames} from '../data/gamesCatalog';
import type {UserProfile} from '../types';

test('parseBollsVerseHtml strips markup and attaches Strong numbers to preceding words', () => {
  const html = 'В <i>начале</i><S>H7225</S> сотворил<S>H1254</S> Бог<sup>1</sup> небо.';
  const {plainText, tokens} = parseBollsVerseHtml(html);
  assert.equal(plainText, 'В начале сотворил Бог небо.');
  assert.equal(tokens[1].clean, 'начале');
  assert.equal(tokens[1].strongs, 'H7225');
  assert.equal(tokens[2].clean, 'сотворил');
  assert.equal(tokens[2].strongs, 'H1254');
});

test('detectTextDirection identifies Arabic and Hebrew RTL scripts', () => {
  assert.equal(detectTextDirection('في البدء خلق الله السماوات والأرض'), 'rtl');
  assert.equal(detectTextDirection('בְּרֵאשִׁית בָּרָא אֱלֹהִים'), 'rtl');
  assert.equal(detectTextDirection('In the beginning God created'), 'ltr');
});

test('Russian stress & transliteration utilities work accurately', () => {
  assert.equal(addRussianStress('любовь'), 'любо́вь');
  assert.equal(getStressedVowelIndex('любовь'), 3); // 'о' in л-ю-б-о-в-ь
  assert.equal(transliterateRussian('Слово'), 'Slovo');
});

test('evaluatePronunciation scores exact, close, and missed words', () => {
  const perfect = evaluatePronunciation('Иисус заплакал.', 'иисус заплакал');
  assert.equal(perfect.score, 100);
  assert.equal(perfect.words.every((w) => w.status === 'match'), true);

  const partial = evaluatePronunciation('Всегда радуйтесь', 'всегда');
  assert.equal(partial.score, 50);
  assert.equal(partial.words[0].status, 'match');
  assert.equal(partial.words[1].status, 'miss');
});

test('365-verse curriculum invariants: exact 365 unique verses, 3 disjoint rounds, zero game repeats per node', () => {
  const seen = new Set<string>();
  let total = 0;
  for (const node of COURSE_NODES) {
    const rounds = getNodeRounds(node);
    assert.equal(rounds.length, ROUNDS_PER_NODE);
    const nodeSeen = new Set<string>();
    const nodeGames = new Set<string>();

    rounds.forEach((round, rIdx) => {
      assert.ok(round.length >= 4, `Node ${node.id} round ${rIdx} has at least 4 verses`);
      for (const [b, c, v] of round) {
        const key = `${b}:${c}:${v}`;
        assert.equal(nodeSeen.has(key), false, `Duplicate verse inside node ${node.id}: ${key}`);
        assert.equal(seen.has(key), false, `Duplicate verse across course: ${key}`);
        nodeSeen.add(key);
        seen.add(key);
        total += 1;
      }
      const [g1, g2] = getNodeRoundMiniGames(node.id, rIdx);
      assert.notEqual(g1, g2, 'Two games in same round must differ');
      assert.equal(nodeGames.has(g1), false, `Game ${g1} repeated in node ${node.id}`);
      assert.equal(nodeGames.has(g2), false, `Game ${g2} repeated in node ${node.id}`);
      nodeGames.add(g1);
      nodeGames.add(g2);
    });
  }
  assert.equal(total, 365);
  assert.equal(seen.size, 365);
});

test('SM-2+ SRS scheduling advances intervals and handles lapses cleanly', () => {
  const base = createSrsCard({id: 'word:свет', type: 'word', frontRu: 'свет', backTranslation: 'light'});
  const r1 = scheduleSrsCard(base, 4, 1_000_000);
  assert.equal(r1.repetitions, 1);
  assert.equal(r1.intervalDays, 2);

  const r2 = scheduleSrsCard(r1, 5, 2_000_000);
  assert.equal(r2.repetitions, 2);
  assert.equal(r2.intervalDays, 9);

  const lapse = scheduleSrsCard(r2, 0, 3_000_000);
  assert.equal(lapse.repetitions, 0);
  assert.equal(lapse.lapses, 1);
  assert.equal(lapse.intervalDays, 1);
});

test('Grace Shields protect streak across missed days without punishment', () => {
  const profile: UserProfile = {
    uid: 'u1',
    isGuest: true,
    displayName: 'Test',
    friendCode: 'SLOVO-TEST-1234',
    xp: 120,
    todayXp: 0,
    todayDate: '2026-11-29',
    streak: 5,
    bestStreak: 5,
    lastActiveDate: '2026-11-26', // 2 missed days: Nov 27 & Nov 28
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
  assert.deepEqual(updated.shieldedDates, ['2026-11-27', '2026-11-28']);
});

test('Progression levels (1-20), 10 ranks, and deterministic Daily Mix', () => {
  assert.equal(getLevelInfo(0).level, 1);
  assert.equal(getLevelInfo(0).rank.titleRu, 'Странник');
  assert.equal(getLevelInfo(8000).level, 20);
  assert.equal(getLevelInfo(8000).rank.titleRu, 'Просветитель');

  const mix = getDailyMixGames('2026-11-29');
  assert.equal(new Set(mix).size, 3);
  assert.deepEqual(mix, getDailyMixGames('2026-11-29'));
});
