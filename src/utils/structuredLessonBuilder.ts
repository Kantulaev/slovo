import {
  BibleVerseItem,
  CourseNodeDef,
  CourseVocabItem,
  MistakeItem,
  PathStepKind,
  SrsCard,
  UILanguage,
} from '../types';
import {COURSE_UNIT_VOCAB, getUnitVocab} from '../data/courseVocabulary';
import {applyStressToSentence, stripStress} from './russianLinguistics';

export type LessonPhase = 'recognition' | 'comprehension' | 'listening' | 'production' | 'speaking';

export interface VocabVisualStep {
  kind: 'vocab-visual';
  phase: 'recognition';
  item: CourseVocabItem;
  options: Array<{id: string; icon: string; gloss: string; isCorrect: boolean}>;
}

export interface MatchPairsStep {
  kind: 'match-pairs';
  phase: 'recognition';
  pairs: Array<{id: string; ru: string; target: string; phonetic?: string}>;
}

export interface StressDrillStep {
  kind: 'stress-drill';
  phase: 'recognition';
  gloss: string;
  audioTextRu: string;
  correctRu: string;
  options: Array<{id: string; text: string; isCorrect: boolean}>;
}

export interface BlitzTfStep {
  kind: 'blitz-tf';
  phase: 'comprehension';
  wordRu: string;
  shownGloss: string;
  actualGloss: string;
  isTrue: boolean;
  clauseHint: string;
}

export interface WordScrambleStep {
  kind: 'word-scramble';
  phase: 'production';
  promptGloss: string;
  contextHint: string;
  expectedRu: string;
  expectedDisplay: string;
  tiles: string[];
}

export interface VerseDiscoverStep {
  kind: 'verse-discover';
  phase: 'comprehension';
  verse: BibleVerseItem;
  highlightWords: string[];
}

export interface MeaningChoiceStep {
  kind: 'meaning-choice';
  phase: 'comprehension';
  promptRu: string;
  direction: 'ru-to-ui' | 'ui-to-ru';
  promptDisplay: string;
  audioTextRu: string;
  options: Array<{id: string; label: string; isCorrect: boolean}>;
  explain: string;
}

export interface ClozeVerseStep {
  kind: 'cloze-verse';
  phase: 'comprehension';
  verseRef: string;
  blankedRu: string;
  fullRu: string;
  parallelHint: string;
  correctWord: string;
  options: string[];
}

export interface ListenPickStep {
  kind: 'listen-pick';
  phase: 'listening';
  audioTextRu: string;
  correctLabel: string;
  correctGloss: string;
  options: Array<{id: string; ru: string; gloss: string; isCorrect: boolean}>;
}

export interface ListenBuildStep {
  kind: 'listen-build';
  phase: 'listening';
  audioTextRu: string;
  meaningHint: string;
  expectedTokens: string[];
  bankTokens: string[];
}

export interface TypeProduceStep {
  kind: 'type-produce';
  phase: 'production';
  promptTarget: string;
  contextHint: string;
  expectedRu: string;
  expectedDisplay: string;
  letterHints: string[];
}

export interface SpeakCheckStep {
  kind: 'speak-check';
  phase: 'speaking';
  targetRu: string;
  translationHint: string;
}

export type StructuredLessonStep =
  | VocabVisualStep
  | MatchPairsStep
  | StressDrillStep
  | BlitzTfStep
  | WordScrambleStep
  | VerseDiscoverStep
  | MeaningChoiceStep
  | ClozeVerseStep
  | ListenPickStep
  | ListenBuildStep
  | TypeProduceStep
  | SpeakCheckStep;

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = hashStr(seedStr);
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getVocabGloss(item: CourseVocabItem, lang: UILanguage): string {
  if (lang === 'zh') return item.zh;
  if (lang === 'ru') return item.ruNote ? `${stripStress(item.ru)} — ${item.ruNote}` : item.en;
  return item.en;
}

export function getClauseGloss(item: CourseVocabItem, lang: UILanguage): string {
  if (lang === 'zh') return item.clauseZh ?? item.zh;
  if (lang === 'ru') return item.clauseRu ? `${item.clauseRu} (${item.en})` : item.en;
  return item.clauseEn ?? item.en;
}

function getAllOtherVocabPool(excludeNodeId: string): CourseVocabItem[] {
  const out: CourseVocabItem[] = [];
  for (const [k, list] of Object.entries(COURSE_UNIT_VOCAB)) {
    if (k === excludeNodeId) continue;
    out.push(...list);
  }
  return out;
}

function pickDistinctVocabDistractors(
  correct: CourseVocabItem,
  unitVocab: CourseVocabItem[],
  excludeNodeId: string,
  count: number,
  seedStr: string
): CourseVocabItem[] {
  const normCorrect = stripStress(correct.ru).toLowerCase();
  const sameUnit = unitVocab.filter((v) => stripStress(v.ru).toLowerCase() !== normCorrect);
  const otherUnits = getAllOtherVocabPool(excludeNodeId).filter(
    (v) => stripStress(v.ru).toLowerCase() !== normCorrect
  );
  const combined = deterministicShuffle(
    sameUnit.length >= count ? sameUnit : [...sameUnit, ...otherUnits],
    seedStr
  );
  const picked: CourseVocabItem[] = [];
  const seen = new Set<string>([normCorrect]);
  for (const cand of combined) {
    const key = stripStress(cand.ru).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(cand);
    if (picked.length >= count) break;
  }
  return picked;
}

function buildClozeFromVerse(
  verse: BibleVerseItem,
  unitVocab: CourseVocabItem[],
  nodeId: string,
  seedStr: string
): ClozeVerseStep {
  const cleanWords = verse.ruText
    .replace(/[«»„".,!?;:()—–-]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && /[а-яё]/i.test(w));

  const vocabRoots = unitVocab.map((v) => stripStress(v.ru).toLowerCase().slice(0, 4));

  const matchingWords = cleanWords.filter((w) => {
    const lw = w.toLowerCase();
    return vocabRoots.some((r) => r.length >= 3 && lw.startsWith(r));
  });
  const rotatedMatch =
    matchingWords.length > 0
      ? matchingWords[hashStr(seedStr) % matchingWords.length]
      : undefined;

  const targetWord =
    rotatedMatch ??
    [...cleanWords].sort((a, b) => b.length - a.length)[0] ??
    stripStress(unitVocab[0]?.ru ?? 'Слово');

  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stressedFull = applyStressToSentence(verse.ruText);
  const blankedRu = verse.ruText.replace(new RegExp(`(?<![а-яёА-ЯЁ])${escaped}(?![а-яёА-ЯЁ])`, 'i'), '______');

  const distractors = pickDistinctVocabDistractors(
    {
      ru: targetWord,
      en: '',
      zh: '',
      icon: '',
      pos: 'noun',
    },
    unitVocab,
    nodeId,
    3,
    seedStr
  ).map((d) => stripStress(d.ru));

  const options = deterministicShuffle([targetWord, ...distractors].slice(0, 4), `${seedStr}:opt`);

  return {
    kind: 'cloze-verse',
    phase: 'comprehension',
    verseRef: `${verse.book}:${verse.chapter}:${verse.verse}`,
    blankedRu: blankedRu === verse.ruText ? `${verse.ruText} (______)` : blankedRu,
    fullRu: stressedFull,
    parallelHint: verse.parallelText || '',
    correctWord: targetWord,
    options,
  };
}

function cleanTokensForBuilder(clause: string): string[] {
  return clause
    .replace(/[«»„"!?,.:;—–()]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function buildCyrillicKeyboardHints(expected: string, seedStr: string): string[] {
  const letters = Array.from(
    new Set(
      stripStress(expected)
        .toLowerCase()
        .replace(/[^а-яё]/g, '')
        .split('')
    )
  );
  const extraPool = ['а', 'е', 'и', 'о', 'у', 'с', 'т', 'в', 'н', 'р', 'л', 'м', 'ь', 'й'];
  for (const ch of extraPool) {
    if (letters.length >= Math.max(10, letters.length + 3)) break;
    if (!letters.includes(ch)) letters.push(ch);
  }
  return deterministicShuffle(letters, seedStr);
}

function buildStressDrillStep(
  rawVocab: CourseVocabItem[],
  lang: UILanguage,
  seedStr: string
): StressDrillStep | null {
  const vowelsRe = /[аеёиоуыэюя]/i;
  const candidates = deterministicShuffle(rawVocab, `${seedStr}:cand`).filter((item) => {
    const clean = stripStress(item.ru);
    if (clean.includes(' ')) return false;
    const vowelPositions = [...clean].filter((c) => vowelsRe.test(c)).length;
    return vowelPositions >= 2 && item.ru.includes('\u0301');
  });

  const target = candidates[0];
  if (!target) return null;

  const clean = stripStress(target.ru);
  const stressCharIdx = target.ru.indexOf('\u0301') - 1;
  const otherVowelIndices: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (vowelsRe.test(clean[i]) && i !== stressCharIdx) {
      otherVowelIndices.push(i);
    }
  }
  if (otherVowelIndices.length === 0) return null;

  const variants: Array<{id: string; text: string; isCorrect: boolean}> = [
    {id: 'ok', text: target.ru, isCorrect: true},
  ];
  const shuffledVowels = deterministicShuffle(otherVowelIndices, `${seedStr}:vow`);
  shuffledVowels.slice(0, 2).forEach((vIdx, idx) => {
    const fake = `${clean.slice(0, vIdx + 1)}\u0301${clean.slice(vIdx + 1)}`;
    variants.push({id: `f-${idx}`, text: fake, isCorrect: false});
  });

  return {
    kind: 'stress-drill',
    phase: 'recognition',
    gloss: getVocabGloss(target, lang),
    audioTextRu: target.ru,
    correctRu: target.ru,
    options: deterministicShuffle(variants, `${seedStr}:opts`),
  };
}

function buildBlitzTfStep(
  item: CourseVocabItem,
  rawVocab: CourseVocabItem[],
  nodeId: string,
  lang: UILanguage,
  seedStr: string
): BlitzTfStep {
  const actualGloss = getVocabGloss(item, lang);
  const isTrue = (hashStr(seedStr) & 1) === 0;
  let shownGloss = actualGloss;
  if (!isTrue) {
    const distractor = pickDistinctVocabDistractors(item, rawVocab, nodeId, 1, `${seedStr}:tf`)[0];
    if (distractor) {
      shownGloss = getVocabGloss(distractor, lang);
    }
  }
  return {
    kind: 'blitz-tf',
    phase: 'comprehension',
    wordRu: item.ru,
    shownGloss,
    actualGloss,
    isTrue: shownGloss === actualGloss,
    clauseHint: item.clauseRu ? `${item.clauseRu} — ${getClauseGloss(item, lang)}` : '',
  };
}

function buildWordScrambleStep(
  item: CourseVocabItem,
  lang: UILanguage,
  seedStr: string
): WordScrambleStep {
  const cleanWord = stripStress(item.ru).replace(/\s+/g, '');
  const chars = cleanWord.toLowerCase().split('');
  let tiles: string[];
  if (chars.length <= 8) {
    tiles = chars;
  } else {
    // Group into readable 2-3 char syllable-like chunks so long words remain fun and snappy
    tiles = [];
    for (let i = 0; i < chars.length; i += 2) {
      tiles.push(chars.slice(i, i + 2).join(''));
    }
  }
  let shuffled = deterministicShuffle(tiles, `${seedStr}:tiles`);
  if (shuffled.join('') === tiles.join('') && shuffled.length > 1) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }
  return {
    kind: 'word-scramble',
    phase: 'production',
    promptGloss: getVocabGloss(item, lang),
    contextHint: item.clauseRu
      ? `${getClauseGloss(item, lang)}`
      : item.phonetic ?? '',
    expectedRu: cleanWord.toLowerCase(),
    expectedDisplay: item.ru,
    tiles: shuffled,
  };
}

/**
 * Generates an ordered, cohesive, and engaging Duolingo lesson with per-attempt variety
 * and short inline unit-specific mini-games (Stress Drill, Blitz True/False, Word Scramble).
 */
export function buildStructuredLessonSteps(params: {
  node: CourseNodeDef;
  roundIndex: number;
  stepKind: PathStepKind;
  verses: BibleVerseItem[];
  lang: UILanguage;
  refreshMode?: boolean;
  srsCards?: SrsCard[];
  mistakes?: MistakeItem[];
  attemptSeed?: number;
}): StructuredLessonStep[] {
  const {
    node,
    roundIndex,
    stepKind,
    verses,
    lang,
    refreshMode,
    srsCards = [],
    mistakes = [],
    attemptSeed = 0,
  } = params;
  const seedBase = `${node.id}:${roundIndex}:${stepKind}:${attemptSeed}`;
  const rawVocab = getUnitVocab(node.id);

  // Blend up to 2 user mistakes/due SRS cards during Practice steps
  const practiceExtras: CourseVocabItem[] = [];
  if (stepKind === 'practice') {
    for (const m of mistakes.slice(0, 2)) {
      if (m.expectedAnswer && m.parallelHint) {
        practiceExtras.push({
          ru: applyStressToSentence(m.expectedAnswer),
          en: m.parallelHint,
          zh: m.parallelHint,
          icon: '🎯',
          pos: 'phrase',
        });
      }
    }
    for (const c of srsCards.slice(0, 2)) {
      if (practiceExtras.length >= 2) break;
      practiceExtras.push({
        ru: applyStressToSentence(c.frontRu),
        en: c.backTranslation,
        zh: c.backTranslation,
        icon: '🗂️',
        pos: 'noun',
      });
    }
  }

  // Shuffle unit vocab per attempt so different words anchor recognition/listening/production each playthrough
  const vocab = deterministicShuffle(rawVocab, `${seedBase}:v`);
  const v0 = vocab[0];
  const v1 = vocab[1] ?? vocab[0];
  const v2 = vocab[2] ?? vocab[0];
  const v3 = vocab[3] ?? vocab[1] ?? vocab[0];
  const v4 = vocab[4] ?? vocab[2] ?? vocab[0];

  const makeVocabVisual = (item: CourseVocabItem, tag: string): VocabVisualStep => {
    const distractors = pickDistinctVocabDistractors(item, rawVocab, node.id, 3, `${seedBase}:${tag}`);
    const opts = deterministicShuffle(
      [
        {id: 'ok', icon: item.icon, gloss: getVocabGloss(item, lang), isCorrect: true},
        ...distractors.map((d, idx) => ({
          id: `d-${idx}`,
          icon: d.icon,
          gloss: getVocabGloss(d, lang),
          isCorrect: false,
        })),
      ],
      `${seedBase}:${tag}:sh`
    );
    return {kind: 'vocab-visual', phase: 'recognition', item, options: opts};
  };

  const matchPool =
    practiceExtras.length > 0
      ? [...practiceExtras, ...vocab].slice(0, 5)
      : deterministicShuffle(vocab, `${seedBase}:mp`).slice(0, 5);
  const matchStep: MatchPairsStep = {
    kind: 'match-pairs',
    phase: 'recognition',
    pairs: matchPool.map((item, idx) => ({
      id: `pair-${idx}-${stripStress(item.ru)}`,
      ru: item.ru,
      target: getVocabGloss(item, lang),
      phonetic: item.phonetic,
    })),
  };

  const shuffledVerses = verses.length > 1 ? deterministicShuffle(verses, `${seedBase}:vs`) : verses;
  const verse0: BibleVerseItem = shuffledVerses[0] ?? {
    book: 43,
    chapter: 1,
    verse: 1,
    ruText: v0.clauseRu ?? 'В начале было Слово, и Слово было с Богом.',
    ruTokens: [],
    parallelText: getClauseGloss(v0, lang),
  };
  const verse1: BibleVerseItem = shuffledVerses[1] ?? verse0;

  const verseDiscoverStep: VerseDiscoverStep = {
    kind: 'verse-discover',
    phase: 'comprehension',
    verse: verse0,
    highlightWords: rawVocab.map((v) => stripStress(v.ru).toLowerCase()),
  };

  const makeMeaningStep = (
    item: CourseVocabItem,
    direction: 'ru-to-ui' | 'ui-to-ru',
    tag: string
  ): MeaningChoiceStep => {
    const distractors = pickDistinctVocabDistractors(item, rawVocab, node.id, 3, `${seedBase}:${tag}`);
    const promptRu = item.clauseRu ?? item.ru;
    const targetMeaning = item.clauseRu ? getClauseGloss(item, lang) : getVocabGloss(item, lang);
    const options = deterministicShuffle(
      [
        {
          id: 'ok',
          label: direction === 'ru-to-ui' ? targetMeaning : promptRu,
          isCorrect: true,
        },
        ...distractors.map((d, idx) => ({
          id: `d-${idx}`,
          label:
            direction === 'ru-to-ui'
              ? d.clauseRu
                ? getClauseGloss(d, lang)
                : getVocabGloss(d, lang)
              : d.clauseRu ?? d.ru,
          isCorrect: false,
        })),
      ],
      `${seedBase}:${tag}:opts`
    );
    return {
      kind: 'meaning-choice',
      phase: 'comprehension',
      promptRu,
      direction,
      promptDisplay: direction === 'ru-to-ui' ? promptRu : targetMeaning,
      audioTextRu: promptRu,
      options,
      explain: `${promptRu} — ${targetMeaning}`,
    };
  };

  const clozeStep = buildClozeFromVerse(verse1, rawVocab, node.id, `${seedBase}:cloze`);

  const listenTarget = v2;
  const listenDistractors = pickDistinctVocabDistractors(listenTarget, rawVocab, node.id, 3, `${seedBase}:lp`);
  const listenPickStep: ListenPickStep = {
    kind: 'listen-pick',
    phase: 'listening',
    audioTextRu: listenTarget.ru,
    correctLabel: listenTarget.ru,
    correctGloss: getVocabGloss(listenTarget, lang),
    options: deterministicShuffle(
      [
        {id: 'ok', ru: listenTarget.ru, gloss: getVocabGloss(listenTarget, lang), isCorrect: true},
        ...listenDistractors.map((d, idx) => ({
          id: `d-${idx}`,
          ru: d.ru,
          gloss: getVocabGloss(d, lang),
          isCorrect: false,
        })),
      ],
      `${seedBase}:lp:o`
    ),
  };

  const buildClauseSource =
    v3.clauseRu && cleanTokensForBuilder(v3.clauseRu).length >= 3
      ? {ru: v3.clauseRu, hint: getClauseGloss(v3, lang)}
      : {ru: v0.clauseRu ?? 'В нача́ле бы́ло Сло́во', hint: getClauseGloss(v0, lang)};
  const expectedTokens = cleanTokensForBuilder(buildClauseSource.ru);
  const decoyWords = pickDistinctVocabDistractors(v3, rawVocab, node.id, 2, `${seedBase}:lb`).map((d) => d.ru);
  const bankTokens = deterministicShuffle([...expectedTokens, ...decoyWords], `${seedBase}:lb:bank`);

  const listenBuildStep: ListenBuildStep = {
    kind: 'listen-build',
    phase: 'listening',
    audioTextRu: buildClauseSource.ru,
    meaningHint: buildClauseSource.hint,
    expectedTokens,
    bankTokens,
  };

  // Production step: single word or Scramble mini-game
  const singleWordCandidates = vocab.filter((v) => !v.ru.includes(' '));
  const typeTargetItem = singleWordCandidates[0] ?? (v4.ru.includes(' ') ? v0 : v4);
  const cleanTypeWord = stripStress(typeTargetItem.ru);
  const typeProduceStep: TypeProduceStep = {
    kind: 'type-produce',
    phase: 'production',
    promptTarget: getVocabGloss(typeTargetItem, lang),
    contextHint:
      typeTargetItem.clauseRu
        ? `${getClauseGloss(typeTargetItem, lang)} · (${typeTargetItem.clauseRu.replace(
            new RegExp(cleanTypeWord, 'i'),
            '_____'
          )})`
        : typeTargetItem.phonetic ?? '',
    expectedRu: cleanTypeWord,
    expectedDisplay: typeTargetItem.ru,
    letterHints: buildCyrillicKeyboardHints(cleanTypeWord, `${seedBase}:kb`),
  };

  const speakTargetPhrase = v0.clauseRu ?? applyStressToSentence(verse0.ruText);
  const speakStep: SpeakCheckStep = {
    kind: 'speak-check',
    phase: 'speaking',
    targetRu: speakTargetPhrase,
    translationHint: v0.clauseRu ? getClauseGloss(v0, lang) : verse0.parallelText || '',
  };

  // Inline unit-specific mini-game steps
  const stressDrillStep = buildStressDrillStep(rawVocab, lang, `${seedBase}:sd`);
  const blitzTfStep = buildBlitzTfStep(v3, rawVocab, node.id, lang, `${seedBase}:tf`);
  const scrambleTarget = singleWordCandidates[1] ?? typeTargetItem;
  const wordScrambleStep = buildWordScrambleStep(scrambleTarget, lang, `${seedBase}:ws`);

  // Vary meaning direction per attempt so learner trains both EN/ZH -> RU and RU -> EN/ZH
  const mcDirA: 'ru-to-ui' | 'ui-to-ru' = (hashStr(`${seedBase}:dirA`) & 1) === 0 ? 'ru-to-ui' : 'ui-to-ru';
  const mcDirB: 'ru-to-ui' | 'ui-to-ru' = mcDirA === 'ru-to-ui' ? 'ui-to-ru' : 'ru-to-ui';

  if (refreshMode) {
    const miniPick = stressDrillStep ?? blitzTfStep;
    return [
      matchStep,
      miniPick,
      makeMeaningStep(v1, mcDirA, 'ref-mc'),
      clozeStep,
      (hashStr(`${seedBase}:refP`) & 1) === 0 ? wordScrambleStep : typeProduceStep,
    ];
  }

  if (stepKind === 'review') {
    const midDrills = deterministicShuffle(
      [
        makeMeaningStep(v0, mcDirA, 'rev-mc0'),
        makeMeaningStep(v1, mcDirB, 'rev-mc1'),
        blitzTfStep,
        clozeStep,
        buildClozeFromVerse(shuffledVerses[2] ?? verse0, rawVocab, node.id, `${seedBase}:cloze2`),
      ],
      `${seedBase}:revMid`
    );
    return [
      matchStep,
      ...(stressDrillStep ? [stressDrillStep] : [makeVocabVisual(v4, 'rev-vis')]),
      verseDiscoverStep,
      ...midDrills.slice(0, 4),
      listenPickStep,
      listenBuildStep,
      (hashStr(`${seedBase}:revProd`) & 1) === 0 ? wordScrambleStep : typeProduceStep,
      speakStep,
    ];
  }

  if (stepKind === 'practice') {
    const prMid = deterministicShuffle(
      [
        makeMeaningStep(v0, mcDirA, 'pr-mc0'),
        makeMeaningStep(v2, mcDirB, 'pr-mc2'),
        blitzTfStep,
        clozeStep,
      ],
      `${seedBase}:prMid`
    );
    return [
      makeVocabVisual(v4, 'pr-vis'),
      matchStep,
      ...(stressDrillStep ? [stressDrillStep] : []),
      verseDiscoverStep,
      ...prMid.slice(0, 3),
      listenPickStep,
      listenBuildStep,
      wordScrambleStep,
      speakStep,
    ];
  }

  // Standard Lesson: keep pedagogical progression (Intro -> Comprehension -> Listen -> Produce -> Speak)
  // while mixing mini-games & shuffling drill order per attempt so every playthrough feels fresh!
  const coin = hashStr(`${seedBase}:layout`) % 3;
  const recognitionPhase: StructuredLessonStep[] =
    coin === 0
      ? [makeVocabVisual(v0, 'vis0'), makeVocabVisual(v1, 'vis1'), matchStep]
      : coin === 1
      ? [makeVocabVisual(v0, 'vis0'), ...(stressDrillStep ? [stressDrillStep] : [makeVocabVisual(v1, 'vis1')]), matchStep]
      : [matchStep, makeVocabVisual(v0, 'vis0'), ...(stressDrillStep ? [stressDrillStep] : [makeVocabVisual(v1, 'vis1')])];

  const comprehensionPool = deterministicShuffle(
    [makeMeaningStep(v2, mcDirA, 'mc-ru'), blitzTfStep, clozeStep],
    `${seedBase}:comp`
  ).slice(0, 2);
  const comprehensionPhase: StructuredLessonStep[] =
    coin === 2
      ? [comprehensionPool[0], verseDiscoverStep, comprehensionPool[1]]
      : [verseDiscoverStep, ...comprehensionPool];

  const listeningPhase = deterministicShuffle(
    [listenPickStep, listenBuildStep],
    `${seedBase}:list`
  );

  const productionStep: StructuredLessonStep =
    coin === 1 ? wordScrambleStep : typeProduceStep;

  return [
    ...recognitionPhase,
    ...comprehensionPhase,
    ...listeningPhase,
    productionStep,
    speakStep,
  ];
}

export function normalizeRussianAnswerForTyping(input: string): string {
  return stripStress(input)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»„".,!?;:()—–\-\s]+/g, ' ')
    .trim();
}

export function isTypedRussianAnswerCorrect(userInput: string, expected: string): boolean {
  const a = normalizeRussianAnswerForTyping(userInput);
  const b = normalizeRussianAnswerForTyping(expected);
  return a.length > 0 && a === b;
}
