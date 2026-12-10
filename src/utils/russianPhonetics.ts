import {CourseNodeDef, SrsCard} from '../types';
import {addRussianStress, stripStress} from './russianLinguistics';
import {
  getRuAlignedSlavonicEntries,
  getRuContextualSynonyms,
} from '../services/ruNlpEngine';

export interface PhoneticAnalysis {
  word: string;
  stressed: string;
  spoken: string;
  rules: Array<{tag: string; tagZh?: string; noteEn: string; noteRu: string; noteZh?: string}>;
}

export interface SyllablePart {
  text: string;
  isStressed: boolean;
}

export interface SlavonicBridgeEntry {
  archaic: string;
  archaicStressed: string;
  modern: string;
  modernStressed: string;
  enMeaning: string;
  zhMeaning?: string;
  isFalseFriend?: boolean;
  trapNoteEn?: string;
  trapNoteRu?: string;
  trapNoteZh?: string;
  verseRef: string;
  synodSnippet: string;
  modernSnippet: string;
}

export interface BiblicalLexicalPair {
  lemma: string;
  stressed: string;
  en: string;
  zh?: string;
  antonyms: Array<{word: string; stressed: string; en: string; zh?: string}>;
  synonyms: Array<{word: string; stressed: string; en: string; zh?: string}>;
}

export interface BookMasteryStat {
  bookId: number;
  nameEn: string;
  nameRu: string;
  nameZh?: string;
  subtitleEn: string;
  subtitleRu: string;
  subtitleZh?: string;
  accent: string;
  masteryPct: number;
  knownVocabCount: number;
  totalKeyVocab: number;
  suggestedChapter: number;
}

const VOWELS = new Set(['а', 'е', 'ё', 'и', 'о', 'у', 'ы', 'э', 'ю', 'я']);
const SOFTENING_VOWELS = new Set(['е', 'ё', 'и', 'ю', 'я']);
const ALWAYS_HARD = new Set(['ж', 'ш', 'ц']);
const ALWAYS_SOFT = new Set(['ч', 'щ', 'й']);
const VOICED_TO_VOICELESS: Record<string, string> = {
  б: 'п',
  в: 'ф',
  г: 'к',
  д: 'т',
  ж: 'ш',
  з: 'с',
};
const VOICELESS_TO_VOICED: Record<string, string> = {
  п: 'б',
  ф: 'в',
  к: 'г',
  т: 'д',
  ш: 'ж',
  с: 'з',
};
const VOICELESS_CONSONANTS = new Set(['п', 'ф', 'к', 'т', 'ш', 'с', 'х', 'ц', 'ч', 'щ']);
const VOICED_OBSTRUENTS_TRIGGER = new Set(['б', 'д', 'г', 'ж', 'з']);
const OGO_ADVERB_EXCEPTIONS = new Set([
  'много',
  'немного',
  'строго',
  'благо',
  'иго',
  'убого',
  'дорого',
  'недорого',
  'полого',
  'отлого',
  'наго',
]);
const CHN_AS_SHN_WORDS = new Set([
  'конечно',
  'скучно',
  'нарочно',
  'яичница',
  'скворечник',
  'прачечная',
  'горчичник',
  'пустячный',
]);

const SPECIAL_SPOKEN: Record<
  string,
  {spoken: string; tag: string; tagZh: string; noteEn: string; noteRu: string; noteZh: string}
> = {
  бог: {
    spoken: 'бох',
    tag: 'Фрикативное «г»',
    tagZh: '摩擦音 «г»',
    noteEn: 'Final «г» in «Бог» is traditionally pronounced as a soft «х» [бох].',
    noteRu: 'Конечная «г» в слове «Бог» традиционно звучит как мягкое [х] → [бох].',
    noteZh: '词尾的 «г» 在 «Бог» 中按传统习惯读作轻摩擦音 [х] → [бох]。',
  },
  что: {
    spoken: 'што',
    tag: 'Особое чтение',
    tagZh: '特殊读法',
    noteEn: '«чт» in «что» is always pronounced «шт» → [што].',
    noteRu: 'Сочетание «чт» в слове «что» всегда читается как [што].',
    noteZh: '«что» 中的字母组合 «чт» 一律读作 [шт] → [што]。',
  },
  чтобы: {
    spoken: 'што́бы',
    tag: 'Особое чтение',
    tagZh: '特殊读法',
    noteEn: '«чтобы» is pronounced with «шт» → [што́бы].',
    noteRu: 'Слово «чтобы» звучит через «шт» → [што́бы].',
    noteZh: '«чтобы» 中的 «чт» 读作 «шт» → [што́бы]。',
  },
  ничто: {
    spoken: 'ништо́',
    tag: 'Особое чтение',
    tagZh: '特殊读法',
    noteEn: '«чт» in «ничто́» is pronounced «шт» → [ништо́].',
    noteRu: 'Сочетание «чт» в слове «ничто́» читается как [шт] → [ништо́].',
    noteZh: '«ничто́» 中的 «чт» 读作 [шт] → [ништо́]。',
  },
  сердце: {
    spoken: 'се́рцэ',
    tag: 'Непроизносимая «д»',
    tagZh: '不发音字母 «д»',
    noteEn: 'The «д» in «се́рдце» is silent in natural speech → [се́рцэ].',
    noteRu: 'Буква «д» в слове «се́рдце» не произносится → [се́рцэ].',
    noteZh: '«се́рдце» 中的辅音 «д» 在自然口语中不发音 → [се́рцэ]。',
  },
  сердца: {
    spoken: 'се́рца',
    tag: 'Непроизносимая «д»',
    tagZh: '不发音字母 «д»',
    noteEn: 'The «д» in «се́рдца» is silent → [се́рца].',
    noteRu: 'Буква «д» в слове «се́рдца» выпадает в речи → [се́рца].',
    noteZh: '«се́рдца» 中的 «д» 不发音 → [се́рца]。',
  },
  сердцу: {
    spoken: 'се́рцу',
    tag: 'Непроизносимая «д»',
    tagZh: '不发音字母 «д»',
    noteEn: 'The «д» is silent → [се́рцу].',
    noteRu: 'Непроизносимая «д» → [се́рцу].',
    noteZh: '辅音 «д» 不发音 → [се́рцу]。',
  },
  сердцем: {
    spoken: 'се́рцэм',
    tag: 'Непроизносимая «д»',
    tagZh: '不发音字母 «д»',
    noteEn: 'The «д» is silent → [се́рцэм].',
    noteRu: 'Непроизносимая «д» → [се́рцэм].',
    noteZh: '辅音 «д» 不发音 → [се́рцэм]。',
  },
  солнце: {
    spoken: 'со́нцэ',
    tag: 'Непроизносимая «л»',
    tagZh: '不发音字母 «л»',
    noteEn: 'The «л» in «со́лнце» is silent in spoken Russian → [со́нцэ].',
    noteRu: 'Буква «л» в слове «со́лнце» не произносится → [со́нцэ].',
    noteZh: '«со́лнце» 中的 «л» 在口语中不发音 → [со́нцэ]。',
  },
  его: {
    spoken: 'йиво́',
    tag: 'Окончание -его',
    tagZh: '词尾 -его 读音',
    noteEn: 'In «его́», «г» is pronounced as «в» → [йиво́].',
    noteRu: 'В слове «его́» буква «г» читается как [в] → [йиво́].',
    noteZh: '在 «его́» 中，字母 «г» 读作 [в] → [йиво́]。',
  },
  него: {
    spoken: 'ниво́',
    tag: 'Окончание -его',
    tagZh: '词尾 -его 读音',
    noteEn: '«г» is pronounced as «в» → [ниво́].',
    noteRu: 'Буква «г» читается как [в] → [ниво́].',
    noteZh: '字母 «г» 读作 [в] → [ниво́]。',
  },
  кого: {
    spoken: 'каво́',
    tag: 'Окончание -ого',
    tagZh: '词尾 -ого 读音',
    noteEn: 'Genitive «-ого» is pronounced «-ово» + unstressed «о» → «а» [каво́].',
    noteRu: 'Окончание «-ого» звучит как [ово], а безударное «о» как [а] → [каво́].',
    noteZh: '属格词尾 «-ого» 读作 «-ово»，非重读 «о» 弱化为 «а» → [каво́]。',
  },
  чего: {
    spoken: 'чиво́',
    tag: 'Окончание -его',
    tagZh: '词尾 -его 读音',
    noteEn: '«г» is pronounced as «в» and unstressed «е» softens toward «и» → [чиво́].',
    noteRu: 'Буква «г» читается как [в], а безударная «е» как [и] → [чиво́].',
    noteZh: '字母 «г» 读作 [в]，非重读 «е» 弱化为 [и] → [чиво́]。',
  },
  ничего: {
    spoken: 'ничиво́',
    tag: 'Окончание -его',
    tagZh: '词尾 -его 读音',
    noteEn: 'In «ничего́», «г» is pronounced as «в» → [ничиво́].',
    noteRu: 'В слове «ничего́» буква «г» читается как [в] → [ничиво́].',
    noteZh: '在 «ничего́» 中，字母 «г» 读作 [в] → [ничиво́]。',
  },
  того: {
    spoken: 'таво́',
    tag: 'Окончание -ого',
    tagZh: '词尾 -ого 读音',
    noteEn: 'Pronounced [таво́]: «г» → «в» and unstressed «о» → «а».',
    noteRu: 'Читается [таво́]: «г» → [в] и аканье в первом слоге.',
    noteZh: '读作 [таво́]：«г» 读成 «в»，非重读 «о» 读成 «а»。',
  },
  всего: {
    spoken: 'фсиво́',
    tag: 'Оглушение + -его',
    tagZh: '清化 + 词尾 -его',
    noteEn: '«в» devoices before «с» → «ф», and «г» sounds like «в» → [фсиво́].',
    noteRu: '«в» оглушается перед «с» в [ф], а «г» звучит как [в] → [фсиво́].',
    noteZh: '«в» 在清辅音 «с» 前清化为 [ф]，«г» 读作 [в] → [фсиво́]。',
  },
  своего: {
    spoken: 'сваиво́',
    tag: 'Аканье + -его',
    tagZh: '弱化元音 + 词尾 -его',
    noteEn: 'Unstressed «о/е» reduce and «г» sounds like «в» → [сваиво́].',
    noteRu: 'Безударные гласные редуцируются, а «г» звучит как [в] → [сваиво́].',
    noteZh: '非重读元音弱化，词尾 «г» 读作 [в] → [сваиво́]。',
  },
  моего: {
    spoken: 'маиво́',
    tag: 'Аканье + -его',
    tagZh: '弱化元音 + 词尾 -его',
    noteEn: 'Unstressed «о/е» reduce and «г» sounds like «в» → [маиво́].',
    noteRu: 'Безударные гласные редуцируются, а «г» звучит как [в] → [маиво́].',
    noteZh: '非重读元音弱化，词尾 «г» 读作 [в] → [маиво́]。',
  },
  твоего: {
    spoken: 'тваиво́',
    tag: 'Аканье + -его',
    tagZh: '弱化元音 + 词尾 -его',
    noteEn: 'Unstressed «о/е» reduce and «г» sounds like «в» → [тваиво́].',
    noteRu: 'Безударные гласные редуцируются, а «г» звучит как [в] → [тваиво́].',
    noteZh: '非重读元音弱化，词尾 «г» 读作 [в] → [тваиво́]。',
  },
  здравствуй: {
    spoken: 'здра́ствуй',
    tag: 'Непроизносимая «в»',
    tagZh: '不发音字母 «в»',
    noteEn: 'First «в» is silent in «здра́вствуй» → [здра́ствуй].',
    noteRu: 'Первая «в» не произносится → [здра́ствуй].',
    noteZh: '第一个 «в» 在 «здра́вствуй» 中不发音 → [здра́ствуй]。',
  },
  радостный: {
    spoken: 'ра́дасный',
    tag: 'Непроизносимая «т»',
    tagZh: '不发音字母 «т»',
    noteEn: '«т» in «стн» cluster is silent → [ра́дасный].',
    noteRu: 'Буква «т» в сочетании «стн» не произносится → [ра́дасный].',
    noteZh: '辅音丛 «стн» 中的 «т» 不发音 → [ра́дасный]。',
  },
  праздник: {
    spoken: 'пра́зник',
    tag: 'Непроизносимая «д»',
    tagZh: '不发音字母 «д»',
    noteEn: '«д» in «здн» is silent → [пра́зник].',
    noteRu: 'Буква «д» в сочетании «здн» не произносится → [пра́зник].',
    noteZh: '辅音丛 «здн» 中的 «д» 不发音 → [пра́зник]。',
  },
  пожалуйста: {
    spoken: 'пажа́луста',
    tag: 'Живая речь',
    tagZh: '口语连读',
    noteEn: 'In fast spoken Russian «й» before «ст» drops smoothly → [пажа́луста].',
    noteRu: 'В живой речи «й» выпадает, а безударная «о» звучит как [а] → [пажа́луста].',
    noteZh: '在自然口语中，«й» 脱落且非重读 «о» 弱化为 [а] → [пажа́луста]。',
  },
};

interface PhoneticToken {
  ch: string;
  stressed: boolean;
  blockDevoice?: boolean;
}

/**
 * Computes real spoken Russian pronunciation hints for every word:
 * preserves incoming stress marks, handles vowel reduction (аканье/иканье),
 * final & soft-sign consonant devoicing, regressive voicing/devoicing,
 * silent consonant clusters, -тся/-ться, and -ого/-его → -ово/-ево.
 */
export function analyzeRussianPhonetics(rawWord: string): PhoneticAnalysis {
  const trimmedRaw = rawWord.trim();
  const clean = stripStress(trimmedRaw);
  const lower = clean.toLowerCase();
  const stressed = trimmedRaw.includes('\u0301') ? trimmedRaw : addRussianStress(clean);

  if (!lower || !/[а-яё]/.test(lower)) {
    return {word: clean, stressed, spoken: clean, rules: []};
  }

  const rules: Array<{tag: string; tagZh?: string; noteEn: string; noteRu: string; noteZh?: string}> = [];

  if (SPECIAL_SPOKEN[lower]) {
    const sp = SPECIAL_SPOKEN[lower];
    return {
      word: clean,
      stressed,
      spoken: `[${sp.spoken}]`,
      rules: [{tag: sp.tag, tagZh: sp.tagZh, noteEn: sp.noteEn, noteRu: sp.noteRu, noteZh: sp.noteZh}],
    };
  }

  // Locate stressed vowel index in clean lowercase word (preserving any explicit \u0301 from corpus/API)
  let stressedVowelIdx = -1;
  const acutePos = stressed.indexOf('\u0301');
  if (acutePos > 0) {
    stressedVowelIdx = stripStress(stressed.slice(0, acutePos)).length - 1;
  } else {
    const yoIdx = lower.indexOf('ё');
    if (yoIdx >= 0) {
      stressedVowelIdx = yoIdx;
    } else {
      const vowelIdxs: number[] = [];
      for (let i = 0; i < lower.length; i++) {
        if (VOWELS.has(lower[i])) vowelIdxs.push(i);
      }
      if (vowelIdxs.length === 1) stressedVowelIdx = vowelIdxs[0];
    }
  }

  // Build indexed character tokens BEFORE cluster reductions so stress flags never shift out of sync
  let tokens: PhoneticToken[] = Array.from(lower).map((ch, idx) => ({
    ch,
    stressed: idx === stressedVowelIdx,
  }));

  const replacePattern = (pattern: string[], replacement: (slice: PhoneticToken[]) => PhoneticToken[]) => {
    for (let i = 0; i <= tokens.length - pattern.length; i++) {
      let match = true;
      for (let j = 0; j < pattern.length; j++) {
        if (tokens[i + j].ch !== pattern[j]) {
          match = false;
          break;
        }
      }
      if (match) {
        const rep = replacement(tokens.slice(i, i + pattern.length));
        tokens.splice(i, pattern.length, ...rep);
        return true;
      }
    }
    return false;
  };

  // Word-initial чт in что-* (e.g. что-либо, что-то)
  if (tokens.length >= 3 && tokens[0].ch === 'ч' && tokens[1].ch === 'т' && lower.startsWith('что')) {
    tokens[0].ch = 'ш';
    rules.push({
      tag: 'Чтение «чт» → [шт]',
      tagZh: '«чт» 读作 [шт]',
      noteEn: '«чт» at the start of «что-» words sounds like «шт».',
      noteRu: 'Сочетание «чт» в словах с корнем «что» звучит как [шт].',
      noteZh: '在以 «что» 开头的词中，«чт» 读作 [шт]。',
    });
  }

  // Genitive / accusative adjective & pronoun ending -ого / -его → -ово / -ево
  if (tokens.length >= 4 && !OGO_ADVERB_EXCEPTIONS.has(lower)) {
    const n = tokens.length;
    const tail3 = tokens[n - 3].ch + tokens[n - 2].ch + tokens[n - 1].ch;
    if (tail3 === 'ого' || tail3 === 'его') {
      tokens[n - 2] = {ch: 'в', stressed: false, blockDevoice: true};
      rules.push({
        tag: 'Окончание -ого/-его',
        tagZh: '词尾 -ого/-его',
        noteEn: 'Genitive ending «-ого/-его» is pronounced with «в» ([ово]/[ево]).',
        noteRu: 'Окончание «-ого/-его» в живой речи звучит через [в] → [-ово/-ево].',
        noteZh: '属格词尾 «-ого/-его» 在口语中按 [в] 发音 → [-ово/-ево]。',
      });
    }
  }

  // Reflexive verb endings -ться / -тся → -ца
  if (tokens.length >= 4) {
    const n = tokens.length;
    if (
      n >= 5 &&
      tokens[n - 4].ch === 'т' &&
      tokens[n - 3].ch === 'ь' &&
      tokens[n - 2].ch === 'с' &&
      tokens[n - 1].ch === 'я'
    ) {
      tokens.splice(n - 4, 4, {ch: 'ц', stressed: false}, {ch: 'а', stressed: tokens[n - 1].stressed});
      rules.push({
        tag: '-ться → [ца]',
        tagZh: '词尾 -ться → [ца]',
        noteEn: 'Verb ending «-ться» blends smoothly into [ца].',
        noteRu: 'Глагольное окончание «-ться» произносится слитно как [ца].',
        noteZh: '动词词尾 «-ться» 在口语中连读为 [ца]。',
      });
    } else if (tokens[n - 3].ch === 'т' && tokens[n - 2].ch === 'с' && tokens[n - 1].ch === 'я') {
      tokens.splice(n - 3, 3, {ch: 'ц', stressed: false}, {ch: 'а', stressed: tokens[n - 1].stressed});
      rules.push({
        tag: '-тся → [ца]',
        tagZh: '词尾 -тся → [ца]',
        noteEn: 'Verb ending «-тся» blends smoothly into [ца].',
        noteRu: 'Глагольное окончание «-тся» произносится слитно как [ца].',
        noteZh: '动词词尾 «-тся» 在口语中连读为 [ца]。',
      });
    }
  }

  // Silent consonant clusters (preserving all token stress flags!)
  let silentTApplied = false;
  while (replacePattern(['с', 'т', 'н'], (s) => [s[0], s[2]])) silentTApplied = true;
  if (replacePattern(['с', 'т', 'л', 'и'], (s) => [s[0], s[2], s[3]])) silentTApplied = true;
  if (silentTApplied) {
    rules.push({
      tag: 'Непроизносимая «т»',
      tagZh: '不发音字母 «т»',
      noteEn: 'In «стн»/«стли», «т» drops out smoothly in speech.',
      noteRu: 'В сочетаниях «стн» и «стли» буква «т» не произносится.',
      noteZh: '在 «стн»/«стли» 辅音丛中 «т» 脱落不发音。',
    });
  }

  let silentDApplied = false;
  while (replacePattern(['з', 'д', 'н'], (s) => [s[0], s[2]])) silentDApplied = true;
  while (replacePattern(['р', 'д', 'ц'], (s) => [s[0], s[2]])) silentDApplied = true;
  if (silentDApplied) {
    rules.push({
      tag: 'Непроизносимая «д»',
      tagZh: '不发音字母 «д»',
      noteEn: 'In «здн»/«рдц», «д» is silent → [зн]/[рц].',
      noteRu: 'В сочетаниях «здн» и «рдц» буква «д» выпадает → [зн]/[рц].',
      noteZh: '在 «здн»/«рдц» 中 «д» 脱落不发音 → [зн]/[рц]。',
    });
  }

  while (replacePattern(['л', 'н', 'ц'], (s) => [s[1], s[2]])) {
    rules.push({
      tag: 'Непроизносимая «л»',
      tagZh: '不发音字母 «л»',
      noteEn: 'In «лнц», «л» is silent → [нц].',
      noteRu: 'В сочетании «лнц» буква «л» не произносится → [нц].',
      noteZh: '在 «лнц» 中 «л» 不发音 → [нц]。',
    });
  }

  while (replacePattern(['в', 'с', 'т', 'в'], (s) => [s[1], s[2], s[3]])) {
    rules.push({
      tag: 'Непроизносимая «в»',
      tagZh: '不发音字母 «в»',
      noteEn: 'In «вств», the first «в» drops out → [ств].',
      noteRu: 'В сочетании «вств» первая «в» не произносится → [ств].',
      noteZh: '在 «вств» 中第一个 «в» 脱落不发音 → [ств]。',
    });
  }

  // Consonant assimilations: сч/зч/жч/шч → щ, гк/гч → хк/хч, lexical чн → шн
  let shchAssimilated = false;
  for (const first of ['с', 'з', 'ж', 'ш']) {
    while (replacePattern([first, 'ч'], () => [{ch: 'щ', stressed: false}])) {
      shchAssimilated = true;
    }
  }
  if (shchAssimilated) {
    rules.push({
      tag: 'Слияние в [щ]',
      tagZh: '音变 [щ]',
      noteEn: 'Clusters like «сч/зч» merge smoothly into a single «щ».',
      noteRu: 'Сочетания «сч/зч/жч» в потоке речи сливаются в звук [щ].',
      noteZh: '辅音组 «сч/зч/жч» 在口语中连读为 [щ]。',
    });
  }

  while (replacePattern(['г', 'к'], (s) => [{ch: 'х', stressed: false}, s[1]])) {
    rules.push({
      tag: 'Смягчение «гк» → [хк]',
      tagZh: '«гк» → [хк]',
      noteEn: '«г» softens into «х» before «к» (e.g. лёгкий → [лёхкий]).',
      noteRu: 'Перед «к» буква «г» читается как мягкое [х] → [хк].',
      noteZh: '«г» 在 «к» 前弱化为摩擦音 [х] → [хк]。',
    });
  }
  while (replacePattern(['г', 'ч'], (s) => [{ch: 'х', stressed: false}, s[1]])) {
    rules.push({
      tag: '«гч» → [хч]',
      tagZh: '«гч» → [хч]',
      noteEn: '«г» softens into «х» before «ч» (e.g. ле́гче → [ле́хче]).',
      noteRu: 'Перед «ч» буква «г» звучит как [х] → [хч].',
      noteZh: '«г» 在 «ч» 前读作 [х] → [хч]。',
    });
  }
  if (CHN_AS_SHN_WORDS.has(lower)) {
    if (replacePattern(['ч', 'н'], (s) => [{ch: 'ш', stressed: false}, s[1]])) {
      rules.push({
        tag: '«чн» → [шн]',
        tagZh: '«чн» 读作 [шн]',
        noteEn: 'In this classic word, «чн» is pronounced «шн».',
        noteRu: 'В этом слове по орфоэпической норме «чн» звучит как [шн].',
        noteZh: '在这个常用词中，«чн» 按习惯读作 [шн]。',
      });
    }
  }

  // Build spoken transcription token-by-token
  const hasKnownStress = tokens.some((t) => t.stressed);
  const out: string[] = [];
  let hadAkaniye = false;
  let hadIkaniye = false;
  let hadDevoicing = false;
  let hadVoicing = false;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const ch = tok.ch;
    const next = tokens[i + 1]?.ch ?? '';
    const isStressed = tok.stressed;

    // Final consonant devoicing, including before final 'ь' (любовь → любофь, заповедь → запавить)
    const isFinalConsonant = i === tokens.length - 1 || (i === tokens.length - 2 && next === 'ь');
    if (isFinalConsonant && VOICED_TO_VOICELESS[ch] && !tok.blockDevoice) {
      out.push(VOICED_TO_VOICELESS[ch]);
      hadDevoicing = true;
      continue;
    }

    // Regressive devoicing before voiceless consonant (skipping 'в' in -ого/-его)
    if (VOICED_TO_VOICELESS[ch] && next && VOICELESS_CONSONANTS.has(next) && !tok.blockDevoice) {
      out.push(VOICED_TO_VOICELESS[ch]);
      hadDevoicing = true;
      continue;
    }

    // Regressive voicing before true voiced obstruents (б, д, г, ж, з; never before в!)
    if (VOICELESS_TO_VOICED[ch] && next && VOICED_OBSTRUENTS_TRIGGER.has(next)) {
      out.push(VOICELESS_TO_VOICED[ch]);
      hadVoicing = true;
      continue;
    }

    // Vowel reduction (аканье: unstressed о → а; иканье: unstressed е/я → и or ы/э after ж/ш/ц)
    if (ch === 'о' && hasKnownStress && !isStressed) {
      out.push('а');
      hadAkaniye = true;
      continue;
    }
    if ((ch === 'е' || ch === 'я') && hasKnownStress && !isStressed) {
      const prev = tokens[i - 1]?.ch ?? '';
      if (ALWAYS_HARD.has(prev)) {
        out.push(i === tokens.length - 1 ? 'э' : 'ы');
      } else {
        out.push('и');
      }
      hadIkaniye = true;
      continue;
    }

    // Keep stressed acute mark on the stressed vowel
    if (isStressed && ch !== 'ё') {
      out.push(ch + '\u0301');
    } else if (
      !VOWELS.has(ch) &&
      ch !== 'ь' &&
      ch !== 'ъ' &&
      !ALWAYS_HARD.has(ch) &&
      !ALWAYS_SOFT.has(ch) &&
      (next === 'ь' || SOFTENING_VOWELS.has(next))
    ) {
      out.push(ch);
    } else {
      out.push(ch);
    }
  }

  if (hadAkaniye) {
    rules.push({
      tag: 'Аканье (о → а)',
      tagZh: '弱化元音 Аканье (о → а)',
      noteEn: 'Unstressed «о» softens toward «а» in natural Russian speech.',
      noteRu: 'Безударная «о» в потоке речи звучит как мягкое [а] (аканье).',
      noteZh: '非重读元音 «о» 在俄语自然语流中弱化为轻短的 [а]。',
    });
  }
  if (hadIkaniye) {
    rules.push({
      tag: 'Иканье (е/я → и)',
      tagZh: '弱化元音 Иканье (е/я → и)',
      noteEn: 'Unstressed «е» and «я» lean toward a quick «и» sound.',
      noteRu: 'Безударные «е» и «я» редуцируются и звучат ближе к [и] (иканье).',
      noteZh: '非重读的 «е» 和 «я» 弱化为接近轻短的 [и]。',
    });
  }
  if (hadDevoicing) {
    rules.push({
      tag: 'Оглушение согласной',
      tagZh: '辅音清化',
      noteEn: 'Voiced consonants (б/в/г/д/ж/з) become voiceless (п/ф/к/т/ш/с) at word ends or before voiceless sounds.',
      noteRu: 'Звонкая согласная в конце слова или перед глухой оглушается (б→п, д→т, в→ф).',
      noteZh: '浊辅音 (б/в/г/д/ж/з) 在词尾或清辅音前清化为 (п/ф/к/т/ш/с)。',
    });
  }
  if (hadVoicing) {
    rules.push({
      tag: 'Озвончение согласной',
      tagZh: '辅音浊化',
      noteEn: 'Voiceless consonants become voiced right before voiced consonants (б/д/г/ж/з).',
      noteRu: 'Глухая согласная перед звонкой (б/д/г/ж/з) озвончается (например, с→з, т→д).',
      noteZh: '清辅音在浊辅音 (б/д/г/ж/з) 前同化为浊辅音（如 с→з、т→д）。',
    });
  }

  return {
    word: clean,
    stressed,
    spoken: `[${out.join('')}]`,
    rules: rules.slice(0, 3),
  };
}

/**
 * Splits a stressed Russian word into syllable parts and flags which syllable carries primary stress.
 * Example: "нача́ле" -> [{text: "на", isStressed: false}, {text: "ча́", isStressed: true}, {text: "ле", isStressed: false}]
 */
export function splitSyllablesWithStress(word: string): SyllablePart[] {
  const clean = word.trim();
  const vowelPositions: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (VOWELS.has(clean[i].toLowerCase())) vowelPositions.push(i);
  }
  if (vowelPositions.length <= 1) {
    const isStressed = clean.includes('\u0301') || /[ёЁ]/.test(clean) || vowelPositions.length === 1;
    return [{text: clean, isStressed}];
  }

  const rawChunks: string[] = [];
  let start = 0;
  for (let k = 0; k < vowelPositions.length - 1; k++) {
    const v1 = vowelPositions[k];
    const v2 = vowelPositions[k + 1];
    let afterV1 = v1 + 1;
    if (clean[afterV1] === '\u0301') afterV1++;
    if (afterV1 < v2 && /[ьъй]/i.test(clean[afterV1])) {
      afterV1++;
    }
    const consonantsBetween = v2 - afterV1;
    const splitAt = consonantsBetween <= 1 ? afterV1 : afterV1 + 1;
    rawChunks.push(clean.slice(start, splitAt));
    start = splitAt;
  }
  rawChunks.push(clean.slice(start));

  return rawChunks.map((chunk) => ({
    text: chunk,
    isStressed: chunk.includes('\u0301') || /[ёЁ]/.test(chunk),
  }));
}

/**
 * Curated Church Slavonic & High-Register Synodal Bridge (SYNOD ↔ NRT / BTI)
 */
export const SLAVONIC_BRIDGE_ENTRIES: SlavonicBridgeEntry[] = [
  {
    archaic: 'живот',
    archaicStressed: 'живо́т',
    modern: 'жизнь',
    modernStressed: 'жизнь',
    enMeaning: 'life (NOT stomach!)',
    isFalseFriend: true,
    trapNoteEn: 'In modern Russian «живо́т» means belly, but in Synodal Scripture it means «life»!',
    trapNoteRu: 'В современном языке «живо́т» — часть тела, но в Синодальном переводе это «жизнь»!',
    verseRef: 'Proverbs 10:11',
    synodSnippet: 'Уста праведника — источник живо́та.',
    modernSnippet: 'Уста праведного — источник жи́зни.',
  },
  {
    archaic: 'брань',
    archaicStressed: 'брань',
    modern: 'битва / борьба',
    modernStressed: 'би́тва / борьба́',
    enMeaning: 'battle, spiritual warfare (NOT swearing!)',
    isFalseFriend: true,
    trapNoteEn: 'Modern «брань» means profanity/scolding; Biblical «брань» means battle or warfare.',
    trapNoteRu: 'Сейчас «брань» — ругань, а в Библии — «битва, сражение».',
    verseRef: 'Ephesians 6:12',
    synodSnippet: 'Наша брань не против крови и плоти.',
    modernSnippet: 'Мы ведём борьбу́ не против людей.',
  },
  {
    archaic: 'зело',
    archaicStressed: 'зело́',
    modern: 'очень / весьма',
    modernStressed: 'о́чень / весьма́',
    enMeaning: 'exceedingly, very much',
    verseRef: 'Genesis 1:31',
    synodSnippet: 'И вот, хорошо зело́ (весьма).',
    modernSnippet: 'Всё было о́чень хорошо.',
  },
  {
    archaic: 'паче',
    archaicStressed: 'па́че',
    modern: 'больше / превыше',
    modernStressed: 'бо́льше / превы́ше',
    enMeaning: 'more than, above all',
    verseRef: 'Psalm 50:9 (51:7)',
    synodSnippet: 'Омой меня, и буду белее па́че снега.',
    modernSnippet: 'Омой меня — и я стану беле́е снега.',
  },
  {
    archaic: 'очи',
    archaicStressed: 'о́чи',
    modern: 'глаза',
    modernStressed: 'глаза́',
    enMeaning: 'eyes (elevated poetic)',
    verseRef: 'Psalm 121:1',
    synodSnippet: 'Возвожу о́чи мои к горам.',
    modernSnippet: 'Я поднимаю глаза́ к горам.',
  },
  {
    archaic: 'уста',
    archaicStressed: 'уста́',
    modern: 'губы / рот',
    modernStressed: 'гу́бы / рот',
    enMeaning: 'mouth, lips',
    verseRef: 'Psalm 51:15',
    synodSnippet: 'Господи! отверзи уста́ мои.',
    modernSnippet: 'Господи, открой мои гу́бы.',
  },
  {
    archaic: 'глаголать',
    archaicStressed: 'глаго́лать',
    modern: 'говорить / возвещать',
    modernStressed: 'говори́ть',
    enMeaning: 'to speak, proclaim solemnly',
    verseRef: 'John 1:1 / Acts 2:4',
    synodSnippet: 'Стали глаго́лать иными языками.',
    modernSnippet: 'Стали говори́ть на других языках.',
  },
  {
    archaic: 'десница',
    archaicStressed: 'десни́ца',
    modern: 'правая рука',
    modernStressed: 'пра́вая рука́',
    enMeaning: 'right hand (symbol of honor & strength)',
    verseRef: 'Psalm 118:16',
    synodSnippet: 'Десни́ца Господня высока!',
    modernSnippet: 'Пра́вая рука́ Господа вознесена!',
  },
  {
    archaic: 'алчущий',
    archaicStressed: 'а́лчущий',
    modern: 'голодный / жаждущий',
    modernStressed: 'голо́дный',
    enMeaning: 'hungering, deeply longing',
    verseRef: 'Matthew 5:6',
    synodSnippet: 'Блаженны а́лчущие и жаждущие правды.',
    modernSnippet: 'Счастливы те, кто жа́ждет праведности.',
  },
  {
    archaic: 'ибо',
    archaicStressed: 'и́бо',
    modern: 'потому что / ведь',
    modernStressed: 'потому́ что',
    enMeaning: 'for, because',
    verseRef: 'John 3:16',
    synodSnippet: 'И́бо так возлюбил Бог мир.',
    modernSnippet: 'Потому́ что Бог так полюбил мир.',
  },
  {
    archaic: 'всуе',
    archaicStressed: 'всу́е',
    modern: 'напрасно / впустую',
    modernStressed: 'напра́сно',
    enMeaning: 'in vain, emptily',
    verseRef: 'Psalm 127:1',
    synodSnippet: 'Напрасно (всу́е) трудятся строящие его.',
    modernSnippet: 'Напра́сно трудятся строители.',
  },
  {
    archaic: 'яко',
    archaicStressed: 'я́ко',
    modern: 'как / потому что',
    modernStressed: 'как / потому́ что',
    enMeaning: 'as, for, because',
    verseRef: 'Psalm 136:1',
    synodSnippet: 'Я́ко вовек милость Его.',
    modernSnippet: 'Потому́ что вечна милость Его.',
  },
  {
    archaic: 'прелесть',
    archaicStressed: 'пре́лесть',
    modern: 'обман / обольщение',
    modernStressed: 'обма́н / обольще́ние',
    enMeaning: 'deception, spiritual delusion (NOT charm!)',
    isFalseFriend: true,
    trapNoteEn: 'In modern Russian «пре́лесть» means "lovely/charm"; in Biblical/Slavonic it means "deception"!',
    trapNoteRu: 'В быту «пре́лесть» — красота, но в духовных текстах — «обольщение, самообман»!',
    verseRef: '2 Thessalonians 2:10',
    synodSnippet: 'Всякое неправедное обольщение (пре́лесть).',
    modernSnippet: 'Всякий коварный обма́н.',
  },
  {
    archaic: 'уповать',
    archaicStressed: 'упова́ть',
    modern: 'доверять / надеяться',
    modernStressed: 'доверя́ть / наде́яться',
    enMeaning: 'to trust wholly, place hope in',
    verseRef: 'Proverbs 3:5',
    synodSnippet: 'Надейся (упова́й) на Господа всем сердцем твоим.',
    modernSnippet: 'Доверя́й Господу всем сердцем.',
  },
  {
    archaic: 'стяжать',
    archaicStressed: 'стяжа́ть',
    modern: 'приобретать / обрести',
    modernStressed: 'обрести́',
    enMeaning: 'to acquire, earnestly gain',
    verseRef: 'Proverbs 4:7',
    synodSnippet: 'Стяжи́ мудрость и разум.',
    modernSnippet: 'Приобрета́й мудрость и понимание.',
  },
  {
    archaic: 'воззреть',
    archaicStressed: 'воззре́ть',
    modern: 'посмотреть / взглянуть',
    modernStressed: 'взгляну́ть',
    enMeaning: 'to lift eyes, gaze upon',
    verseRef: 'Matthew 6:26',
    synodSnippet: 'Взгляните (воззри́те) на птиц небесных.',
    modernSnippet: 'Посмотри́те на небесных птиц.',
  },
  {
    archaic: 'благостыня',
    archaicStressed: 'благосты́ня',
    modern: 'доброта / щедрость',
    modernStressed: 'доброта́',
    enMeaning: 'goodness, loving-kindness',
    verseRef: 'Psalm 23:6',
    synodSnippet: 'Благость (благосты́ня) и милость да сопровождают меня.',
    modernSnippet: 'Доброта́ и милость будут со мной.',
  },
  {
    archaic: 'дщерь',
    archaicStressed: 'дщерь',
    modern: 'дочь',
    modernStressed: 'дочь',
    enMeaning: 'daughter',
    verseRef: 'Mark 5:34',
    synodSnippet: 'Дщерь! вера твоя спасла тебя.',
    modernSnippet: 'Дочь! Твоя вера спасла тебя.',
  },
  {
    archaic: 'ведать',
    archaicStressed: 'ве́дать',
    modern: 'знать',
    modernStressed: 'знать',
    enMeaning: 'to know deeply',
    verseRef: 'Luke 23:34',
    synodSnippet: 'Не ве́дают (не знают), что делают.',
    modernSnippet: 'Они не зна́ют, что творят.',
  },
  {
    archaic: 'вовек',
    archaicStressed: 'вове́к',
    modern: 'навсегда / вечно',
    modernStressed: 'навсегда́',
    enMeaning: 'forever, eternally',
    verseRef: 'John 4:14',
    synodSnippet: 'Не будет жаждать вове́к.',
    modernSnippet: 'Никогда́ больше не будет испытывать жажду.',
  },
];

export function getExpandedSlavonicEntries(): SlavonicBridgeEntry[] {
  const auto = getRuAlignedSlavonicEntries();
  if (auto.length === 0) return SLAVONIC_BRIDGE_ENTRIES;
  const seen = new Set(SLAVONIC_BRIDGE_ENTRIES.map((e) => e.archaic));
  const merged: SlavonicBridgeEntry[] = [...SLAVONIC_BRIDGE_ENTRIES];
  for (const item of auto) {
    if (seen.has(item.archaic)) continue;
    seen.add(item.archaic);
    merged.push({
      archaic: item.archaic,
      archaicStressed: item.archaicStressed,
      modern: item.modern,
      modernStressed: item.modernStressed,
      enMeaning: `SYNOD ↔ NRT (score ${item.score})`,
      verseRef: item.verseRef,
      synodSnippet: item.synodSnippet,
      modernSnippet: item.modernSnippet,
    });
  }
  return merged;
}

export function findSlavonicBridge(word: string): SlavonicBridgeEntry | null {
  const norm = stripStress(word).toLowerCase().replace(/[^а-яё]/g, '');
  if (!norm || norm.length < 3) return null;
  const pool = getExpandedSlavonicEntries();
  return (
    pool.find(
      (e) =>
        norm === e.archaic ||
        (e.archaic.length >= 4 && norm.startsWith(e.archaic.slice(0, Math.min(e.archaic.length, 5))))
    ) ?? null
  );
}

/**
 * Curated Biblical Synonyms & Antonyms (Idea #13)
 */
export const BIBLICAL_LEXICAL_PAIRS: BiblicalLexicalPair[] = [
  {
    lemma: 'свет',
    stressed: 'свет',
    en: 'light',
    zh: '光',
    antonyms: [
      {word: 'тьма', stressed: 'тьма', en: 'darkness', zh: '黑暗'},
      {word: 'мрак', stressed: 'мрак', en: 'gloom', zh: '幽暗'},
    ],
    synonyms: [
      {word: 'сияние', stressed: 'сия́ние', en: 'radiance', zh: '光辉'},
      {word: 'светильник', stressed: 'свети́льник', en: 'lamp', zh: '灯'},
    ],
  },
  {
    lemma: 'тьма',
    stressed: 'тьма',
    en: 'darkness',
    zh: '黑暗',
    antonyms: [{word: 'свет', stressed: 'свет', en: 'light', zh: '光'}],
    synonyms: [
      {word: 'мрак', stressed: 'мрак', en: 'gloom', zh: '幽暗'},
      {word: 'тень', stressed: 'тень', en: 'shadow', zh: '阴影'},
    ],
  },
  {
    lemma: 'мир',
    stressed: 'мир',
    en: 'peace / world',
    zh: '平安 / 世界',
    antonyms: [
      {word: 'вражда', stressed: 'вражда́', en: 'hostility', zh: '仇恨'},
      {word: 'тревога', stressed: 'трево́га', en: 'anxiety', zh: '忧虑'},
    ],
    synonyms: [
      {word: 'покой', stressed: 'поко́й', en: 'rest / calm', zh: '安息'},
      {word: 'согласие', stressed: 'согла́сие', en: 'harmony', zh: '和谐'},
    ],
  },
  {
    lemma: 'любовь',
    stressed: 'любо́вь',
    en: 'love',
    zh: '爱',
    antonyms: [{word: 'ненависть', stressed: 'не́нависть', en: 'hatred', zh: '恨恶'}],
    synonyms: [
      {word: 'милость', stressed: 'ми́лость', en: 'mercy', zh: '怜悯'},
      {word: 'благодать', stressed: 'благода́ть', en: 'grace', zh: '恩典'},
    ],
  },
  {
    lemma: 'смирение',
    stressed: 'смире́ние',
    en: 'humility',
    zh: '谦卑',
    antonyms: [{word: 'гордость', stressed: 'го́рдость', en: 'pride', zh: '骄傲'}],
    synonyms: [{word: 'кротость', stressed: 'кро́тость', en: 'gentleness', zh: '温柔'}],
  },
  {
    lemma: 'гордость',
    stressed: 'го́рдость',
    en: 'pride',
    zh: '骄傲',
    antonyms: [
      {word: 'смирение', stressed: 'смире́ние', en: 'humility', zh: '谦卑'},
      {word: 'кротость', stressed: 'кро́тость', en: 'meekness', zh: '柔和'},
    ],
    synonyms: [{word: 'надменность', stressed: 'надме́нность', en: 'arrogance', zh: '狂傲'}],
  },
  {
    lemma: 'жизнь',
    stressed: 'жизнь',
    en: 'life',
    zh: '生命',
    antonyms: [{word: 'смерть', stressed: 'смерть', en: 'death', zh: '死亡'}],
    synonyms: [{word: 'дыхание', stressed: 'дыха́ние', en: 'breath', zh: '气息'}],
  },
  {
    lemma: 'истина',
    stressed: 'и́стина',
    en: 'truth',
    zh: '真理',
    antonyms: [{word: 'ложь', stressed: 'ложь', en: 'lie / falsehood', zh: '谎言'}],
    synonyms: [
      {word: 'правда', stressed: 'пра́вда', en: 'righteousness / truth', zh: '公义 / 真理'},
      {word: 'верность', stressed: 'ве́рность', en: 'faithfulness', zh: '信实'},
    ],
  },
  {
    lemma: 'завет',
    stressed: 'заве́т',
    en: 'covenant',
    zh: '圣约',
    antonyms: [{word: 'измена', stressed: 'изме́на', en: 'betrayal', zh: '背约'}],
    synonyms: [
      {word: 'обещание', stressed: 'обеща́ние', en: 'promise', zh: '应许'},
      {word: 'союз', stressed: 'сою́з', en: 'alliance', zh: '盟约'},
    ],
  },
  {
    lemma: 'мудрость',
    stressed: 'му́дрость',
    en: 'wisdom',
    zh: '智慧',
    antonyms: [{word: 'глупость', stressed: 'глу́пость', en: 'folly', zh: '愚昧'}],
    synonyms: [
      {word: 'разум', stressed: 'ра́зум', en: 'understanding', zh: '悟性'},
      {word: 'знание', stressed: 'зна́ние', en: 'knowledge', zh: '知识'},
    ],
  },
  {
    lemma: 'вера',
    stressed: 'ве́ра',
    en: 'faith',
    zh: '信心',
    antonyms: [
      {word: 'сомнение', stressed: 'сомне́ние', en: 'doubt', zh: '怀疑'},
      {word: 'страх', stressed: 'страх', en: 'fear', zh: '惧怕'},
    ],
    synonyms: [
      {word: 'доверие', stressed: 'дове́рие', en: 'trust', zh: '信赖'},
      {word: 'верность', stressed: 'ве́рность', en: 'loyalty', zh: '忠诚'},
    ],
  },
  {
    lemma: 'радость',
    stressed: 'ра́дость',
    en: 'joy',
    zh: '喜乐',
    antonyms: [
      {word: 'печаль', stressed: 'печа́ль', en: 'sorrow', zh: '忧愁'},
      {word: 'скорбь', stressed: 'скорбь', en: 'grief', zh: '哀恸'},
    ],
    synonyms: [{word: 'веселье', stressed: 'весе́лье', en: 'gladness', zh: '欢欣'}],
  },
  {
    lemma: 'путь',
    stressed: 'путь',
    en: 'way / path',
    zh: '道路',
    antonyms: [{word: 'заблуждение', stressed: 'заблужде́ние', en: 'wandering astray', zh: '迷途'}],
    synonyms: [
      {word: 'дорога', stressed: 'доро́га', en: 'road', zh: '路途'},
      {word: 'стезя', stressed: 'стезя́', en: 'trail', zh: '小径'},
    ],
  },
  {
    lemma: 'слово',
    stressed: 'сло́во',
    en: 'word',
    zh: '道 / 话语',
    antonyms: [{word: 'молчание', stressed: 'молча́ние', en: 'silence', zh: '静默'}],
    synonyms: [
      {word: 'речь', stressed: 'речь', en: 'speech', zh: '言语'},
      {word: 'весть', stressed: 'весть', en: 'message / tidings', zh: '信息'},
    ],
  },
  {
    lemma: 'благодать',
    stressed: 'благода́ть',
    en: 'grace',
    zh: '恩典',
    antonyms: [{word: 'осуждение', stressed: 'осужде́ние', en: 'condemnation', zh: '定罪'}],
    synonyms: [
      {word: 'милость', stressed: 'ми́лость', en: 'mercy', zh: '怜悯'},
      {word: 'дар', stressed: 'дар', en: 'gift', zh: '恩赐'},
    ],
  },
  {
    lemma: 'сердце',
    stressed: 'се́рдце',
    en: 'heart',
    zh: '心',
    antonyms: [{word: 'равнодушие', stressed: 'равноду́шие', en: 'indifference', zh: '冷漠'}],
    synonyms: [
      {word: 'душа', stressed: 'душа́', en: 'soul', zh: '灵魂'},
      {word: 'дух', stressed: 'дух', en: 'spirit', zh: '灵'},
    ],
  },
  {
    lemma: 'небо',
    stressed: 'не́бо',
    en: 'heaven / sky',
    zh: '天 / 天堂',
    antonyms: [{word: 'земля', stressed: 'земля́', en: 'earth', zh: '大地'}],
    synonyms: [{word: 'небеса', stressed: 'небеса́', en: 'heavens', zh: '诸天'}],
  },
  {
    lemma: 'надежда',
    stressed: 'наде́жда',
    en: 'hope',
    zh: '盼望',
    antonyms: [{word: 'отчаяние', stressed: 'отча́яние', en: 'despair', zh: '绝望'}],
    synonyms: [{word: 'упование', stressed: 'упова́ние', en: 'confident trust', zh: '笃信'}],
  },
];

export function findSynonymsAntonyms(word: string): BiblicalLexicalPair | null {
  const norm = stripStress(word).toLowerCase().replace(/[^а-яё]/g, '');
  if (!norm || norm.length < 3) return null;
  let base: BiblicalLexicalPair | null = null;
  for (const entry of BIBLICAL_LEXICAL_PAIRS) {
    const stem = entry.lemma.length >= 5 ? entry.lemma.slice(0, entry.lemma.length - 1) : entry.lemma;
    if (norm === entry.lemma || norm.startsWith(stem)) {
      base = entry;
      break;
    }
    if (norm.startsWith('люб') && entry.lemma === 'любовь') {
      base = entry;
      break;
    }
    if (norm.startsWith('небес') && entry.lemma === 'небо') {
      base = entry;
      break;
    }
  }

  const svdNeighbors = getRuContextualSynonyms(norm);
  if (base) {
    if (svdNeighbors.length === 0) return base;
    const seen = new Set(base.synonyms.map((s) => s.word));
    const mergedSyns = [...base.synonyms];
    for (const n of svdNeighbors) {
      if (!seen.has(n.word)) {
        seen.add(n.word);
        mergedSyns.push({word: n.word, stressed: n.stressed, en: ''});
      }
    }
    return {...base, synonyms: mergedSyns.slice(0, 5)};
  }

  if (svdNeighbors.length > 0) {
    return {
      lemma: norm,
      stressed: addRussianStress(word),
      en: '',
      antonyms: [],
      synonyms: svdNeighbors.map((n) => ({word: n.word, stressed: n.stressed, en: ''})),
    };
  }
  return null;
}

/**
 * Common A1/A2 high-frequency Russian words for "Hide Known Words" focus mode (Idea #14)
 */
export const A1_KNOWN_RUSSIAN_WORDS = new Set([
  'и', 'в', 'во', 'не', 'на', 'я', 'он', 'она', 'оно', 'они', 'мы', 'вы', 'ты', 'с', 'со',
  'что', 'а', 'по', 'к', 'ко', 'у', 'из', 'за', 'от', 'до', 'о', 'об', 'но', 'да', 'же', 'бы',
  'то', 'это', 'все', 'всё', 'так', 'как', 'для', 'его', 'её', 'их', 'меня', 'мне', 'тебе',
  'тебя', 'нам', 'нас', 'вам', 'вас', 'им', 'ним', 'ней', 'них', 'мой', 'моя', 'моё', 'мои',
  'твой', 'твоя', 'наш', 'ваш', 'свой', 'кто', 'где', 'когда', 'если', 'или', 'ни', 'уже',
  'ещё', 'еще', 'тут', 'там', 'был', 'была', 'было', 'были', 'есть', 'будет', 'будут',
  'быть', 'сказал', 'говорит', 'говорил', 'бог', 'бога', 'богу', 'богом', 'господь', 'господа',
  'иисус', 'иисуса', 'мир', 'дом', 'день', 'рука', 'слово', 'свет', 'жизнь', 'любовь', 'путь',
  'человек', 'люди', 'сын', 'отец', 'дух', 'ибо', 'вот', 'нет', 'да', 'при', 'над', 'под',
  'без', 'через', 'после', 'перед', 'между', 'чтобы', 'потому', 'который', 'которая', 'которые',
]);

export function isWordKnownByLearner(word: string, masteredSrsWords: Set<string>): boolean {
  const norm = stripStress(word).toLowerCase().replace(/[^а-яё]/g, '');
  if (!norm || norm.length <= 2) return true;
  if (A1_KNOWN_RUSSIAN_WORDS.has(norm)) return true;
  if (masteredSrsWords.has(norm)) return true;
  return false;
}

/**
 * Computes Biblical Russian mastery percentages across 6 flagship books (Idea #18)
 */
export function computeBookMastery(params: {
  courseNodes: CourseNodeDef[];
  completedRounds: Record<string, number[]>;
  srsCards: SrsCard[];
  xp: number;
}): BookMasteryStat[] {
  const {courseNodes, completedRounds, srsCards, xp} = params;

  const BOOKS_CONFIG = [
    {
      bookId: 43,
      nameEn: 'Gospel of John',
      nameRu: 'Евангелие от Иоанна',
      nameZh: '约翰福音',
      subtitleEn: 'Light, Word, Life & Love (A1–B1)',
      subtitleRu: 'Свет, Слово, Жизнь и Любовь (A1–B1)',
      subtitleZh: '光、道、生命与爱 (A1–B1)',
      accent: '#2D6A4F',
      totalKeyVocab: 180,
      suggestedChapter: 1,
    },
    {
      bookId: 19,
      nameEn: 'Psalms',
      nameRu: 'Псалтирь',
      nameZh: '诗篇',
      subtitleEn: 'Poetic stress, prayer & nature (A1–B2)',
      subtitleRu: 'Поэтика, ударения и молитва (A1–B2)',
      subtitleZh: '诗歌重音、祷告与自然 (A1–B2)',
      accent: '#3B82A6',
      totalKeyVocab: 260,
      suggestedChapter: 23,
    },
    {
      bookId: 20,
      nameEn: 'Proverbs',
      nameRu: 'Притчи Соломона',
      nameZh: '箴言',
      subtitleEn: 'Antonyms, wisdom & everyday idioms (A2–B2)',
      subtitleRu: 'Антонимы, мудрость и идиомы (A2–B2)',
      subtitleZh: '反义词、智慧与日常习语 (A2–B2)',
      accent: '#C7791C',
      totalKeyVocab: 220,
      suggestedChapter: 3,
    },
    {
      bookId: 1,
      nameEn: 'Genesis',
      nameRu: 'Бытие',
      nameZh: '创世记',
      subtitleEn: 'Creation, narrative past & aspects (A0–B1)',
      subtitleRu: 'Сотворение, повествование и виды глагола',
      subtitleZh: '创世、过去时叙事与动词体 (A0–B1)',
      accent: '#8E4B3E',
      totalKeyVocab: 240,
      suggestedChapter: 1,
    },
    {
      bookId: 40,
      nameEn: 'Gospel of Matthew',
      nameRu: 'Евангелие от Матфея',
      nameZh: '马太福音',
      subtitleEn: 'Beatitudes, parables & commands (A2–B2)',
      subtitleRu: 'Нагорная проповедь и притчи (A2–B2)',
      subtitleZh: '八福、比喻与命令式 (A2–B2)',
      accent: '#5E4F87',
      totalKeyVocab: 250,
      suggestedChapter: 5,
    },
    {
      bookId: 45,
      nameEn: 'Romans',
      nameRu: 'Послание к Римлянам',
      nameZh: '罗马书',
      subtitleEn: 'Complex clauses, grace & theology (B2–C1)',
      subtitleRu: 'Сложные союзы, благодать и богословие',
      subtitleZh: '复合从句、恩典与神学词汇 (B2–C1)',
      accent: '#946427',
      totalKeyVocab: 210,
      suggestedChapter: 8,
    },
  ];

  // Count completed rounds touching each book
  const completedByBook = new Map<number, number>();
  const totalByBook = new Map<number, number>();
  for (const node of courseNodes) {
    const doneCount = completedRounds[node.id]?.length ?? 0;
    const bookIdsInNode = new Set(node.verses.map(([b]) => b));
    for (const b of bookIdsInNode) {
      totalByBook.set(b, (totalByBook.get(b) ?? 0) + node.lessonsCount);
      completedByBook.set(b, (completedByBook.get(b) ?? 0) + doneCount);
    }
  }

  const srsWordBonus = Math.min(35, srsCards.length * 2);
  const xpBaseline = Math.min(22, Math.floor(xp / 180));

  return BOOKS_CONFIG.map((cfg) => {
    const bookDone = completedByBook.get(cfg.bookId) ?? 0;
    const bookTotal = Math.max(1, totalByBook.get(cfg.bookId) ?? 6);
    const courseRatio = Math.min(1, bookDone / bookTotal);
    const rawPct = Math.round(courseRatio * 55 + srsWordBonus * 0.7 + xpBaseline);
    // Keep realistic floor for John/Psalms A0 starter words
    const starterFloor = cfg.bookId === 43 ? 8 : cfg.bookId === 19 ? 6 : 4;
    const masteryPct = Math.min(100, Math.max(starterFloor, rawPct));
    const knownVocabCount = Math.round((masteryPct / 100) * cfg.totalKeyVocab);

    return {
      ...cfg,
      masteryPct,
      knownVocabCount,
    };
  });
}
