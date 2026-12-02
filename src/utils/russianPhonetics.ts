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
  rules: Array<{tag: string; noteEn: string; noteRu: string}>;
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
  isFalseFriend?: boolean;
  trapNoteEn?: string;
  trapNoteRu?: string;
  verseRef: string;
  synodSnippet: string;
  modernSnippet: string;
}

export interface BiblicalLexicalPair {
  lemma: string;
  stressed: string;
  en: string;
  antonyms: Array<{word: string; stressed: string; en: string}>;
  synonyms: Array<{word: string; stressed: string; en: string}>;
}

export interface BookMasteryStat {
  bookId: number;
  nameEn: string;
  nameRu: string;
  subtitleEn: string;
  subtitleRu: string;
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

const SPECIAL_SPOKEN: Record<
  string,
  {spoken: string; tag: string; noteEn: string; noteRu: string}
> = {
  бог: {
    spoken: 'бох',
    tag: 'Фрикативное «г»',
    noteEn: 'Final «г» in «Бог» is traditionally pronounced as a soft «х» [бох].',
    noteRu: 'Конечная «г» в слове «Бог» традиционно звучит как мягкое [х] → [бох].',
  },
  что: {
    spoken: 'што',
    tag: 'Особое чтение',
    noteEn: '«чт» in «что» is always pronounced «шт» → [што].',
    noteRu: 'Сочетание «чт» в слове «что» всегда читается как [што].',
  },
  чтобы: {
    spoken: 'што́бы',
    tag: 'Особое чтение',
    noteEn: '«чтобы» is pronounced with «шт» → [што́бы].',
    noteRu: 'Слово «чтобы» звучит через «шт» → [што́бы].',
  },
  сердце: {
    spoken: 'се́рцэ',
    tag: 'Непроизносимая «д»',
    noteEn: 'The «д» in «се́рдце» is silent in natural speech → [се́рцэ].',
    noteRu: 'Буква «д» в слове «се́рдце» не произносится → [се́рцэ].',
  },
  сердца: {
    spoken: 'се́рца',
    tag: 'Непроизносимая «д»',
    noteEn: 'The «д» in «се́рдца» is silent → [се́рца].',
    noteRu: 'Буква «д» в слове «се́рдца» выпадает в речи → [се́рца].',
  },
  сердцу: {
    spoken: 'се́рцу',
    tag: 'Непроизносимая «д»',
    noteEn: 'The «д» is silent → [се́рцу].',
    noteRu: 'Непроизносимая «д» → [се́рцу].',
  },
  сердцем: {
    spoken: 'се́рцэм',
    tag: 'Непроизносимая «д»',
    noteEn: 'The «д» is silent → [се́рцэм].',
    noteRu: 'Непроизносимая «д» → [се́рцэм].',
  },
  солнце: {
    spoken: 'со́нцэ',
    tag: 'Непроизносимая «л»',
    noteEn: 'The «л» in «со́лнце» is silent in spoken Russian → [со́нцэ].',
    noteRu: 'Буква «л» в слове «со́лнце» не произносится → [со́нцэ].',
  },
  его: {
    spoken: 'йиво́',
    tag: 'Окончание -его',
    noteEn: 'In «его́», «г» is pronounced as «в» → [йиво́].',
    noteRu: 'В слове «его́» буква «г» читается как [в] → [йиво́].',
  },
  него: {
    spoken: 'ниво́',
    tag: 'Окончание -его',
    noteEn: '«г» is pronounced as «в» → [ниво́].',
    noteRu: 'Буква «г» читается как [в] → [ниво́].',
  },
  кого: {
    spoken: 'каво́',
    tag: 'Окончание -ого',
    noteEn: 'Genitive «-ого» is pronounced «-ово» + unstressed «о» → «а» [каво́].',
    noteRu: 'Окончание «-ого» звучит как [ово], а безударное «о» как [а] → [каво́].',
  },
  того: {
    spoken: 'таво́',
    tag: 'Окончание -ого',
    noteEn: 'Pronounced [таво́]: «г» → «в» and unstressed «о» → «а».',
    noteRu: 'Читается [таво́]: «г» → [в] и аканье в первом слоге.',
  },
  всего: {
    spoken: 'фсиво́',
    tag: 'Оглушение + -его',
    noteEn: '«в» devoices before «с» → «ф», and «г» sounds like «в» → [фсиво́].',
    noteRu: '«в» оглушается перед «с» в [ф], а «г» звучит как [в] → [фсиво́].',
  },
  здравствуй: {
    spoken: 'здра́ствуй',
    tag: 'Непроизносимая «в»',
    noteEn: 'First «в» is silent in «здра́вствуй» → [здра́ствуй].',
    noteRu: 'Первая «в» не произносится → [здра́ствуй].',
  },
  радостный: {
    spoken: 'ра́дасный',
    tag: 'Непроизносимая «т»',
    noteEn: '«т» in «стн» cluster is silent → [ра́дасный].',
    noteRu: 'Буква «т» в сочетании «стн» не произносится → [ра́дасный].',
  },
  праздник: {
    spoken: 'пра́зник',
    tag: 'Непроизносимая «д»',
    noteEn: '«д» in «здн» is silent → [пра́зник].',
    noteRu: 'Буква «д» в сочетании «здн» не произносится → [пра́зник].',
  },
};

/**
 * Computes real spoken Russian pronunciation hints:
 * vowel reduction (аканье/иканье), final consonant devoicing, silent consonant clusters, and -ого/-его → -ово/-ево.
 */
export function analyzeRussianPhonetics(rawWord: string): PhoneticAnalysis {
  const clean = stripStress(rawWord).trim();
  const lower = clean.toLowerCase();
  const stressed = addRussianStress(clean);

  if (!lower || !/[а-яё]/.test(lower)) {
    return {word: clean, stressed, spoken: clean, rules: []};
  }

  const rules: Array<{tag: string; noteEn: string; noteRu: string}> = [];

  if (SPECIAL_SPOKEN[lower]) {
    const sp = SPECIAL_SPOKEN[lower];
    return {
      word: clean,
      stressed,
      spoken: `[${sp.spoken}]`,
      rules: [{tag: sp.tag, noteEn: sp.noteEn, noteRu: sp.noteRu}],
    };
  }

  // Locate stressed vowel index in clean lowercase word
  let stressedVowelIdx = -1;
  const yoIdx = lower.indexOf('ё');
  if (yoIdx >= 0) {
    stressedVowelIdx = yoIdx;
  } else {
    const acutePos = stressed.indexOf('\u0301');
    if (acutePos > 0) {
      // Map index back to clean lowercase string
      stressedVowelIdx = stripStress(stressed.slice(0, acutePos)).length - 1;
    } else {
      // Single-vowel word is stressed on its only vowel
      const vowelIdxs: number[] = [];
      for (let i = 0; i < lower.length; i++) {
        if (VOWELS.has(lower[i])) vowelIdxs.push(i);
      }
      if (vowelIdxs.length === 1) stressedVowelIdx = vowelIdxs[0];
    }
  }

  // Handle adjective/pronoun -ого / -его ending
  let working = lower;
  let hasOgoRule = false;
  if (working.length >= 4 && /(ого|его)$/.test(working) && lower !== 'много' && lower !== 'строго') {
    working = working.slice(0, -2) + 'во';
    hasOgoRule = true;
    rules.push({
      tag: 'Окончание -ого/-его',
      noteEn: 'Genitive ending «-ого/-его» is pronounced with «в» ([ово]/[ево]).',
      noteRu: 'Окончание «-ого/-его» в живой речи звучит через [в] → [-ово/-ево].',
    });
  }

  // Silent clusters (стн, здн, рдц, лнц)
  if (/стн/.test(working)) {
    working = working.replace(/стн/g, 'сн');
    rules.push({
      tag: 'Непроизносимая «т»',
      noteEn: 'In «стн», «т» drops out smoothly → «сн».',
      noteRu: 'В сочетании «стн» буква «т» не произносится → [сн].',
    });
  }
  if (/здн/.test(working)) {
    working = working.replace(/здн/g, 'зн');
    rules.push({
      tag: 'Непроизносимая «д»',
      noteEn: 'In «здн», «д» is silent → «зн».',
      noteRu: 'В сочетании «здн» буква «д» выпадает → [зн].',
    });
  }

  // Build spoken transcription char-by-char
  const out: string[] = [];
  let hadAkaniye = false;
  let hadIkaniye = false;
  let hadDevoicing = false;

  for (let i = 0; i < working.length; i++) {
    const ch = working[i];
    const next = working[i + 1] ?? '';
    const isStressed = i === stressedVowelIdx;

    // Final consonant devoicing (e.g. хлеб → хлеп, свет, род → рот, друг → друк)
    if (i === working.length - 1 && VOICED_TO_VOICELESS[ch]) {
      out.push(VOICED_TO_VOICELESS[ch]);
      hadDevoicing = true;
      continue;
    }

    // Regressive devoicing before voiceless consonant (e.g. в + с/т/к/п/ш/х)
    if (
      VOICED_TO_VOICELESS[ch] &&
      next &&
      'пфктшсхцчщ'.includes(next) &&
      !(hasOgoRule && i === working.length - 2)
    ) {
      out.push(VOICED_TO_VOICELESS[ch]);
      hadDevoicing = true;
      continue;
    }

    // Vowel reduction (аканье: unstressed о → а; иканье: unstressed е/я → и)
    if (ch === 'о' && stressedVowelIdx >= 0 && !isStressed) {
      out.push('а');
      hadAkaniye = true;
      continue;
    }
    if ((ch === 'е' || ch === 'я') && stressedVowelIdx >= 0 && !isStressed) {
      const prev = working[i - 1] ?? '';
      if (ALWAYS_HARD.has(prev)) {
        out.push('ы');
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
      noteEn: 'Unstressed «о» softens toward «а» in natural Russian speech.',
      noteRu: 'Безударная «о» в потоке речи звучит как мягкое [а] (аканье).',
    });
  }
  if (hadIkaniye) {
    rules.push({
      tag: 'Иканье (е/я → и)',
      noteEn: 'Unstressed «е» and «я» lean toward a quick «и» sound.',
      noteRu: 'Безударные «е» и «я» редуцируются и звучат ближе к [и] (иканье).',
    });
  }
  if (hadDevoicing) {
    rules.push({
      tag: 'Оглушение согласной',
      noteEn: 'Voiced consonants (б/в/г/д/ж/з) become voiceless (п/ф/к/т/ш/с) at word ends or before voiceless sounds.',
      noteRu: 'Звонкая согласная в конце слова или перед глухой оглушается (б→п, д→т, в→ф).',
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
    antonyms: [
      {word: 'тьма', stressed: 'тьма', en: 'darkness'},
      {word: 'мрак', stressed: 'мрак', en: 'gloom'},
    ],
    synonyms: [
      {word: 'сияние', stressed: 'сия́ние', en: 'radiance'},
      {word: 'светильник', stressed: 'свети́льник', en: 'lamp'},
    ],
  },
  {
    lemma: 'тьма',
    stressed: 'тьма',
    en: 'darkness',
    antonyms: [{word: 'свет', stressed: 'свет', en: 'light'}],
    synonyms: [
      {word: 'мрак', stressed: 'мрак', en: 'gloom'},
      {word: 'тень', stressed: 'тень', en: 'shadow'},
    ],
  },
  {
    lemma: 'мир',
    stressed: 'мир',
    en: 'peace / world',
    antonyms: [
      {word: 'вражда', stressed: 'вражда́', en: 'hostility'},
      {word: 'тревога', stressed: 'трево́га', en: 'anxiety'},
    ],
    synonyms: [
      {word: 'покой', stressed: 'поко́й', en: 'rest / calm'},
      {word: 'согласие', stressed: 'согла́сие', en: 'harmony'},
    ],
  },
  {
    lemma: 'любовь',
    stressed: 'любо́вь',
    en: 'love',
    antonyms: [{word: 'ненависть', stressed: 'не́нависть', en: 'hatred'}],
    synonyms: [
      {word: 'милость', stressed: 'ми́лость', en: 'mercy'},
      {word: 'благодать', stressed: 'благода́ть', en: 'grace'},
    ],
  },
  {
    lemma: 'смирение',
    stressed: 'смире́ние',
    en: 'humility',
    antonyms: [{word: 'гордость', stressed: 'го́рдость', en: 'pride'}],
    synonyms: [{word: 'кротость', stressed: 'кро́тость', en: 'gentleness'}],
  },
  {
    lemma: 'гордость',
    stressed: 'го́рдость',
    en: 'pride',
    antonyms: [
      {word: 'смирение', stressed: 'смире́ние', en: 'humility'},
      {word: 'кротость', stressed: 'кро́тость', en: 'meekness'},
    ],
    synonyms: [{word: 'надменность', stressed: 'надме́нность', en: 'arrogance'}],
  },
  {
    lemma: 'жизнь',
    stressed: 'жизнь',
    en: 'life',
    antonyms: [{word: 'смерть', stressed: 'смерть', en: 'death'}],
    synonyms: [{word: 'дыхание', stressed: 'дыха́ние', en: 'breath'}],
  },
  {
    lemma: 'истина',
    stressed: 'и́стина',
    en: 'truth',
    antonyms: [{word: 'ложь', stressed: 'ложь', en: 'lie / falsehood'}],
    synonyms: [
      {word: 'правда', stressed: 'пра́вда', en: 'righteousness / truth'},
      {word: 'верность', stressed: 'ве́рность', en: 'faithfulness'},
    ],
  },
  {
    lemma: 'завет',
    stressed: 'заве́т',
    en: 'covenant',
    antonyms: [{word: 'измена', stressed: 'изме́на', en: 'betrayal'}],
    synonyms: [
      {word: 'обещание', stressed: 'обеща́ние', en: 'promise'},
      {word: 'союз', stressed: 'сою́з', en: 'alliance'},
    ],
  },
  {
    lemma: 'мудрость',
    stressed: 'му́дрость',
    en: 'wisdom',
    antonyms: [{word: 'глупость', stressed: 'глу́пость', en: 'folly'}],
    synonyms: [
      {word: 'разум', stressed: 'ра́зум', en: 'understanding'},
      {word: 'знание', stressed: 'зна́ние', en: 'knowledge'},
    ],
  },
  {
    lemma: 'вера',
    stressed: 'ве́ра',
    en: 'faith',
    antonyms: [
      {word: 'сомнение', stressed: 'сомне́ние', en: 'doubt'},
      {word: 'страх', stressed: 'страх', en: 'fear'},
    ],
    synonyms: [
      {word: 'доверие', stressed: 'дове́рие', en: 'trust'},
      {word: 'верность', stressed: 'ве́рность', en: 'loyalty'},
    ],
  },
  {
    lemma: 'радость',
    stressed: 'ра́дость',
    en: 'joy',
    antonyms: [
      {word: 'печаль', stressed: 'печа́ль', en: 'sorrow'},
      {word: 'скорбь', stressed: 'скорбь', en: 'grief'},
    ],
    synonyms: [{word: 'веселье', stressed: 'весе́лье', en: 'gladness'}],
  },
  {
    lemma: 'путь',
    stressed: 'путь',
    en: 'way / path',
    antonyms: [{word: 'заблуждение', stressed: 'заблужде́ние', en: 'wandering astray'}],
    synonyms: [
      {word: 'дорога', stressed: 'доро́га', en: 'road'},
      {word: 'стезя', stressed: 'стезя́', en: 'trail'},
    ],
  },
  {
    lemma: 'слово',
    stressed: 'сло́во',
    en: 'word',
    antonyms: [{word: 'молчание', stressed: 'молча́ние', en: 'silence'}],
    synonyms: [
      {word: 'речь', stressed: 'речь', en: 'speech'},
      {word: 'весть', stressed: 'весть', en: 'message / tidings'},
    ],
  },
  {
    lemma: 'благодать',
    stressed: 'благода́ть',
    en: 'grace',
    antonyms: [{word: 'осуждение', stressed: 'осужде́ние', en: 'condemnation'}],
    synonyms: [
      {word: 'милость', stressed: 'ми́лость', en: 'mercy'},
      {word: 'дар', stressed: 'дар', en: 'gift'},
    ],
  },
  {
    lemma: 'сердце',
    stressed: 'се́рдце',
    en: 'heart',
    antonyms: [{word: 'равнодушие', stressed: 'равноду́шие', en: 'indifference'}],
    synonyms: [
      {word: 'душа', stressed: 'душа́', en: 'soul'},
      {word: 'дух', stressed: 'дух', en: 'spirit'},
    ],
  },
  {
    lemma: 'небо',
    stressed: 'не́бо',
    en: 'heaven / sky',
    antonyms: [{word: 'земля', stressed: 'земля́', en: 'earth'}],
    synonyms: [{word: 'небеса', stressed: 'небеса́', en: 'heavens'}],
  },
  {
    lemma: 'надежда',
    stressed: 'наде́жда',
    en: 'hope',
    antonyms: [{word: 'отчаяние', stressed: 'отча́яние', en: 'despair'}],
    synonyms: [{word: 'упование', stressed: 'упова́ние', en: 'confident trust'}],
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
      subtitleEn: 'Light, Word, Life & Love (A1–B1)',
      subtitleRu: 'Свет, Слово, Жизнь и Любовь (A1–B1)',
      accent: '#2D6A4F',
      totalKeyVocab: 180,
      suggestedChapter: 1,
    },
    {
      bookId: 19,
      nameEn: 'Psalms',
      nameRu: 'Псалтирь',
      subtitleEn: 'Poetic stress, prayer & nature (A1–B2)',
      subtitleRu: 'Поэтика, ударения и молитва (A1–B2)',
      accent: '#3B82A6',
      totalKeyVocab: 260,
      suggestedChapter: 23,
    },
    {
      bookId: 20,
      nameEn: 'Proverbs',
      nameRu: 'Притчи Соломона',
      subtitleEn: 'Antonyms, wisdom & everyday idioms (A2–B2)',
      subtitleRu: 'Антонимы, мудрость и идиомы (A2–B2)',
      accent: '#C7791C',
      totalKeyVocab: 220,
      suggestedChapter: 3,
    },
    {
      bookId: 1,
      nameEn: 'Genesis',
      nameRu: 'Бытие',
      subtitleEn: 'Creation, narrative past & aspects (A0–B1)',
      subtitleRu: 'Сотворение, повествование и виды глагола',
      accent: '#8E4B3E',
      totalKeyVocab: 240,
      suggestedChapter: 1,
    },
    {
      bookId: 40,
      nameEn: 'Gospel of Matthew',
      nameRu: 'Евангелие от Матфея',
      subtitleEn: 'Beatitudes, parables & commands (A2–B2)',
      subtitleRu: 'Нагорная проповедь и притчи (A2–B2)',
      accent: '#5E4F87',
      totalKeyVocab: 250,
      suggestedChapter: 5,
    },
    {
      bookId: 45,
      nameEn: 'Romans',
      nameRu: 'Послание к Римлянам',
      subtitleEn: 'Complex clauses, grace & theology (B2–C1)',
      subtitleRu: 'Сложные союзы, благодать и богословие',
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
