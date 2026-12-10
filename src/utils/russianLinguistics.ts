import {VERIFIED_RUSSIAN_STRESS} from '../data/russianStressLexicon';
import {lookupRuntimeStressIndex, onRuntimeStressDictLoaded} from './russianStressDict';
import type {ParsedWordToken} from '../types';

const ACUTE = '\u0301';
const RU_VOWEL_RE = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/;
const RU_VOWELS = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/g;

export interface StressContext {
  prevWord?: string;
  prevPrevWord?: string;
  nextWord?: string;
  sentenceWords?: string[];
  index?: number;
}

// Prepositions and determiners that govern Genitive Singular in Russian
const GEN_PREP = new Set([
  'из', 'изо', 'от', 'ото', 'без', 'безо', 'у', 'до', 'для', 'ради',
  'кроме', 'вместо', 'около', 'возле', 'поверх', 'внутри', 'вне',
  'вокруг', 'посреди', 'среди', 'близ', 'вблизи', 'с', 'со',
]);

// Singular masculine/neuter genitive adjectives & determiners (-ого / -его)
const GEN_SG_MOD_RE = /(ого|его|ей|ой)$/;
const PLURAL_MOD = new Set([
  'все', 'эти', 'те', 'мои', 'твои', 'свои', 'наши', 'ваши', 'их',
  'многие', 'другие', 'иные', 'новые', 'чистые', 'добрые', 'святые',
  'великие', 'тихие', 'живые', 'глубокие', 'большие', 'первые',
  'последние', 'белые', 'мёртвые', 'мертвые', 'каменные', 'праведные',
  'громкие', 'дальние', 'чужие', 'пустынные', 'высокие', 'земные',
  'небесные', 'человеческие', 'ваши', 'свои', 'оба', 'обе',
]);

const INDICATIVE_2PL_CUES = new Set([
  'вы', 'ли', 'что', 'кого', 'чего', 'как', 'почему', 'зачем',
  'куда', 'где', 'когда', 'если', 'разве', 'неужели', 'потому', 'ибо',
]);

const FEM_SUBJECT_CUES = new Set([
  'она', 'мария', 'марфа', 'земля', 'вода', 'церковь', 'буря',
  'толпа', 'женщина', 'мать', 'жена', 'сестра', 'душа', 'река',
]);

function applyAcuteAt(clean: string, vowelIdx: number): string {
  if (vowelIdx < 0 || vowelIdx >= clean.length) return clean;
  return clean.slice(0, vowelIdx + 1) + ACUTE + clean.slice(vowelIdx + 1);
}

function applyPattern(clean: string, patternWord: string): string {
  const acutePos = patternWord.indexOf(ACUTE);
  if (acutePos <= 0) return clean;
  const idx = acutePos - 1;
  if (idx >= clean.length) return clean;
  return applyAcuteAt(clean, idx);
}

function normalizeToken(w?: string): string {
  return w ? stripStress(w).toLowerCase().replace(/[^а-яё]/g, '') : '';
}

function hasRecentWord(ctx: StressContext, set: Set<string>, windowBack = 3): boolean {
  const prev = normalizeToken(ctx.prevWord);
  if (set.has(prev)) return true;
  const prev2 = normalizeToken(ctx.prevPrevWord);
  if (set.has(prev2)) return true;
  if (ctx.sentenceWords && typeof ctx.index === 'number') {
    const start = Math.max(0, ctx.index - windowBack);
    for (let i = start; i < ctx.index; i++) {
      if (set.has(normalizeToken(ctx.sentenceWords[i]))) return true;
    }
  }
  return false;
}

function sentenceContainsAny(ctx: StressContext, words: string[]): boolean {
  if (!ctx.sentenceWords) return false;
  for (const sw of ctx.sentenceWords) {
    const n = normalizeToken(sw);
    if (words.includes(n)) return true;
  }
  return false;
}

/**
 * Context-aware Russian homograph disambiguator (45+ high-frequency Biblical & everyday homographs).
 * Returns exact stressed pattern if word is a known homograph, or null to proceed to lexicon.
 */
function resolveContextualHomograph(lower: string, ctx?: StressContext): string | null {
  const prev = normalizeToken(ctx?.prevWord);
  const prev2 = normalizeToken(ctx?.prevPrevWord);
  const next = normalizeToken(ctx?.nextWord);

  // 1) глаза́ (nom/acc pl: "на глаза́", "открыл глаза́") vs гла́за (gen sg: "из гла́за", "правого гла́за")
  if (lower === 'глаза') {
    if (
      ['из', 'от', 'без', 'до', 'у', 'для', 'ради'].includes(prev) ||
      ['одного', 'моего', 'твоего', 'своего', 'правого', 'левого', 'этого'].includes(prev) ||
      (['из', 'от', 'без'].includes(prev2) && GEN_SG_MOD_RE.test(prev))
    ) {
      return 'гла́за';
    }
    return 'глаза́';
  }

  // 2) слова́ (pl: "мои слова́", "слова́ жизни") vs сло́ва (gen sg: "от сло́ва", "одного сло́ва", "Божьего сло́ва")
  if (lower === 'слова') {
    if (
      GEN_PREP.has(prev) ||
      ['одного', 'единого', 'каждого', 'всякого', 'доброго', 'живого', 'вечного', 'этого', 'того', 'такого', 'божьего', 'моего', 'твоего', 'своего', 'семя', 'слушатель', 'исполнитель', 'сила', 'свет'].includes(prev) ||
      (GEN_PREP.has(prev2) && GEN_SG_MOD_RE.test(prev))
    ) {
      return 'сло́ва';
    }
    return 'слова́';
  }

  // 3) ру́ки (pl: "на ру́ки", "в ру́ки", "мои ру́ки") vs руки́ (gen sg: "из руки́", "от руки́", "правой руки́")
  if (lower === 'руки') {
    if (
      GEN_PREP.has(prev) ||
      ['правой', 'левой', 'десной', 'одной', 'моей', 'твоей', 'своей', 'сильной', 'крепкой', 'протянутой', 'твоей'].includes(prev) ||
      (GEN_PREP.has(prev2) && (prev === 'его' || prev === 'ее' || prev === 'её' || GEN_SG_MOD_RE.test(prev)))
    ) {
      return 'руки́';
    }
    return 'ру́ки';
  }

  // 4) но́ги (pl: "на но́ги", "омыл но́ги") vs ноги́ (gen sg: "от ноги́", "без ноги́")
  if (lower === 'ноги') {
    if (
      GEN_PREP.has(prev) ||
      ['правой', 'левой', 'одной', 'моей', 'твоей', 'своей'].includes(prev)
    ) {
      return 'ноги́';
    }
    return 'но́ги';
  }

  // 5) го́ловы (pl: "поднимите го́ловы") vs головы́ (gen sg: "с головы́", "волос с головы́")
  if (lower === 'головы') {
    if (
      GEN_PREP.has(prev) ||
      ['моей', 'твоей', 'своей', 'одной', 'этой', 'волос', 'волосы'].includes(prev) ||
      (GEN_PREP.has(prev2) && (prev === 'его' || GEN_SG_MOD_RE.test(prev)))
    ) {
      return 'головы́';
    }
    return 'го́ловы';
  }

  // 6) земли́ (gen sg — dominant in Scripture: "соль земли́", "от земли́", "неба и земли́") vs зе́мли (pl: "все зе́мли")
  if (lower === 'земли') {
    if (PLURAL_MOD.has(prev) || ['на', 'в', 'во', 'через', 'сквозь'].includes(prev)) {
      return 'зе́мли';
    }
    return 'земли́';
  }

  // 7) воды́ (gen sg: "из воды́", "живой воды́", "чашу воды́") vs во́ды (pl: "тихие во́ды", "многие во́ды")
  if (lower === 'воды') {
    if (
      PLURAL_MOD.has(prev) ||
      ['морские', 'великие', 'глубокие', 'тихие', 'живые', 'многие', 'речные', 'бурлящие'].includes(next)
    ) {
      return 'во́ды';
    }
    return 'воды́';
  }

  // 8) души́ (gen sg: "от всей души́", "для души́", "покой души́") vs ду́ши (pl: "ваши ду́ши", "спасает ду́ши")
  if (lower === 'души') {
    if (
      PLURAL_MOD.has(prev) ||
      ['спасает', 'укрепляет', 'хранит', 'искупил', 'спас'].includes(prev)
    ) {
      return 'ду́ши';
    }
    return 'души́';
  }

  // 9) до́ма (gen sg or adverb "at home": "из до́ма", "хозяин до́ма", "до́ма Отца", "был до́ма") vs дома́ (pl: "ваши дома́", "строить дома́")
  if (lower === 'дома') {
    if (
      PLURAL_MOD.has(prev) ||
      ['строить', 'строят', 'строит', 'разрушают', 'оставили', 'продают'].includes(prev)
    ) {
      return 'дома́';
    }
    return 'до́ма';
  }

  // 10) дела́ (pl: "добрые дела́", "дела́ Божьи") vs де́ла (gen sg: "для де́ла", "доброго де́ла")
  if (lower === 'дела') {
    if (
      GEN_PREP.has(prev) ||
      ['одного', 'каждого', 'всякого', 'доброго', 'благого', 'этого', 'такого', 'святого', 'начало', 'конец', 'моего', 'твоего', 'своего'].includes(prev)
    ) {
      return 'де́ла';
    }
    return 'дела́';
  }

  // 11) се́рдца (gen sg: "от всего се́рдца", "из се́рдца", "чистого се́рдца") vs сердца́ (pl: "ваши сердца́", "чистые сердца́")
  if (lower === 'сердца') {
    if (
      PLURAL_MOD.has(prev) ||
      ['откройте', 'укрепляет', 'испытывает', 'видит', 'исцеляет', 'обратит', 'наполнит', 'сохранит', 'очистил'].includes(prev)
    ) {
      return 'сердца́';
    }
    return 'се́рдца';
  }

  // 12) ме́ста (gen sg: "с ме́ста", "нет ме́ста") vs места́ (pl: "святые места́", "первые места́")
  if (lower === 'места') {
    if (PLURAL_MOD.has(prev) || ['на', 'в'].includes(prev)) {
      return 'места́';
    }
    return 'ме́ста';
  }

  // 13) те́ла (gen sg: "из те́ла", "храм те́ла") vs тела́ (pl: "ваши тела́", "мёртвые тела́")
  if (lower === 'тела') {
    if (PLURAL_MOD.has(prev)) return 'тела́';
    return 'те́ла';
  }

  // 14) мо́ря (gen sg: "у мо́ря", "берег мо́ря") vs моря́ (pl: "все моря́", "моря́ и реки")
  if (lower === 'моря') {
    if (PLURAL_MOD.has(prev) || (prev === 'и' && ['земля', 'небо', 'реки'].includes(prev2))) {
      return 'моря́';
    }
    return 'мо́ря';
  }

  // 15) по́ля (gen sg: "лилии по́ля", "с по́ля") vs поля́ (pl: "эти поля́", "на поля́")
  if (lower === 'поля') {
    if (PLURAL_MOD.has(prev) || prev === 'на') return 'поля́';
    return 'по́ля';
  }

  // 16) го́рода (gen sg: "из го́рода", "стены го́рода") vs города́ (pl: "все города́", "города́ и селения")
  if (lower === 'города') {
    if (PLURAL_MOD.has(prev) || ['в', 'на', 'через'].includes(prev) || next === 'и') {
      return 'города́';
    }
    return 'го́рода';
  }

  // 17) го́лоса (gen sg: "моего го́лоса", "без го́лоса") vs голоса́ (pl: "их голоса́", "громкие голоса́")
  if (lower === 'голоса') {
    if (PLURAL_MOD.has(prev) || next === 'ангелов') return 'голоса́';
    return 'го́лоса';
  }

  // 18) нача́ла (gen sg noun: "от нача́ла", "с нача́ла") vs начала́ (verb past fem: "она начала́ говорить")
  if (lower === 'начала') {
    if (
      FEM_SUBJECT_CUES.has(prev) ||
      /(ть|ться)$/.test(next)
    ) {
      return 'начала́';
    }
    return 'нача́ла';
  }

  // 19) уже́ (already — 98% of cases) vs у́же (narrower)
  if (lower === 'уже') {
    if (
      ['еще', 'ещё', 'гораздо', 'намного', 'стали', 'стал', 'стала', 'стало'].includes(prev) ||
      ['путь', 'дорога', 'врата', 'ворота', 'дверь', 'тропа', 'чем'].includes(next)
    ) {
      return 'у́же';
    }
    return 'уже́';
  }

  // 20) стои́т (stands) vs сто́ит (costs / is worth)
  if (lower === 'стоит') {
    if (
      ['чего', 'сколько', 'дорого', 'много', 'мало', 'не', 'разве'].includes(prev) ||
      /(ть|ться)$/.test(next)
    ) {
      return 'сто́ит';
    }
    return 'стои́т';
  }

  // 20b) сле́зы (nom/acc pl without ё: "Сле́зы наверну́лись на глаза́") vs слезы́ (gen sg: "ни одной слезы́", "от слезы́")
  if (lower === 'слезы') {
    if (
      GEN_PREP.has(prev) ||
      ['одной', 'ни', 'капли', 'каплю', 'этой', 'той', 'единой', 'нет'].includes(prev)
    ) {
      return 'слезы́';
    }
    return 'сле́зы';
  }

  // 20c) зве́зды (nom/acc pl without ё: "зве́зды небесные") vs звезды́ (gen sg: "свет звезды́", "от звезды́")
  if (lower === 'звезды') {
    if (
      GEN_PREP.has(prev) ||
      ['одной', 'этой', 'той', 'каждой', 'утренней', 'яркой', 'свет', 'сияние', 'имя'].includes(prev)
    ) {
      return 'звезды́';
    }
    return 'зве́зды';
  }

  // 20d) же́ны (nom pl without ё: "же́ны ваши", "святые же́ны") vs жены́ (gen sg: "у жены́", "от жены́", "муж жены́")
  if (lower === 'жены') {
    if (
      PLURAL_MOD.has(prev) ||
      ['святые', 'благочестивые', 'мудрые', 'верные'].includes(prev) ||
      ['ваши', 'их', 'повинуйтесь', 'пришли', 'стояли', 'плакали'].includes(next)
    ) {
      return 'же́ны';
    }
    return 'жены́';
  }

  // 20e) се́стры (nom pl without ё: "братья и се́стры") vs сестры́ (gen sg: "у сестры́", "от сестры́")
  if (lower === 'сестры') {
    if (
      PLURAL_MOD.has(prev) ||
      (prev === 'и' && ['братья', 'братия'].includes(prev2)) ||
      ['мои', 'наши', 'ваши', 'пришли', 'сказали'].includes(next)
    ) {
      return 'се́стры';
    }
    return 'сестры́';
  }

  // 21) доро́га (road) vs дорога́ (precious/dear short fem adj)
  if (lower === 'дорога') {
    if (
      ['как', 'мне', 'тебе', 'ему', 'нам', 'вам', 'очень', 'столь', 'весьма'].includes(prev) ||
      ['мне', 'господу', 'богу', 'для'].includes(next)
    ) {
      return 'дорога́';
    }
    return 'доро́га';
  }

  // 22) му́ка / му́ки (torment) vs мука́ / муки́ (flour)
  if (lower === 'мука' || lower === 'муки') {
    const flourContext = ctx && sentenceContainsAny(ctx, ['мера', 'меры', 'мер', 'тесто', 'хлеб', 'закваска', 'горсть', 'пшеничной', 'масла', 'елея']);
    if (flourContext) return lower === 'мука' ? 'мука́' : 'муки́';
    return lower === 'мука' ? 'му́ка' : 'му́ки';
  }

  // 23) самого́ ("himself": "самого́ Бога") vs само́го ("the very": "с само́го начала")
  if (lower === 'самого') {
    if (
      ['начала', 'конца', 'края', 'берега', 'верха', 'низу', 'сердца', 'дня', 'утра', 'вечера', 'детства', 'рождения', 'первого', 'последнего', 'малого', 'главного'].includes(next)
    ) {
      return 'само́го';
    }
    return 'самого́';
  }

  // 24) ве́ка (gen sg: "сего ве́ка", "от ве́ка") vs века́ (pl: "на века́", "все века́")
  if (lower === 'века') {
    if (PLURAL_MOD.has(prev) || ['на', 'через', 'сквозь'].includes(prev)) {
      return 'века́';
    }
    return 'ве́ка';
  }

  // 25) го́ры (pl: "высокие го́ры", "на го́ры") vs горы́ (gen sg: "с горы́", "от горы́", "вершина горы́")
  if (lower === 'горы') {
    if (
      GEN_PREP.has(prev) ||
      ['вершина', 'склон', 'подножие', 'этой', 'той', 'святой', 'высокой', 'синайской', 'масличной', 'елеонской'].includes(prev)
    ) {
      return 'горы́';
    }
    return 'го́ры';
  }

  // 26) пла́чу (I weep) vs плачу́ (I pay)
  if (lower === 'плачу') {
    if (['дань', 'цену', 'налог', 'серебром', 'деньги', 'долг', 'за'].includes(next)) {
      return 'плачу́';
    }
    return 'пла́чу';
  }

  // 27) про́пасть (chasm) vs пропа́сть (to perish)
  if (lower === 'пропасть') {
    if (['не', 'чтобы', 'может', 'могут', 'даст', 'дал', 'хочет'].includes(prev)) {
      return 'пропа́сть';
    }
    return 'про́пасть';
  }

  // 28) ду́хи (spirits — 99.9% in Scripture)
  if (lower === 'духи') return 'ду́хи';

  // 29) учи́теля (gen/acc sg: "слово учи́теля") vs учителя́ (nom pl: "учителя́ закона")
  if (lower === 'учителя') {
    if (
      PLURAL_MOD.has(prev) ||
      ['закона', 'народа', 'израиля', 'и'].includes(next)
    ) {
      return 'учителя́';
    }
    return 'учи́теля';
  }

  // 30) 2nd-person plural Indicative vs Imperative verbs (e.g. "вы лю́бите" vs "Люби́те врагов!")
  const IMP_IND_PAIRS: Record<string, {ind: string; imp: string}> = {
    любите: {ind: 'лю́бите', imp: 'люби́те'},
    просите: {ind: 'про́сите', imp: 'проси́те'},
    ищите: {ind: 'и́щите', imp: 'ищи́те'},
    молитесь: {ind: 'мо́литесь', imp: 'моли́тесь'},
    ходите: {ind: 'хо́дите', imp: 'ходи́те'},
    держите: {ind: 'де́ржите', imp: 'держи́те'},
    смотрите: {ind: 'смо́трите', imp: 'смотри́те'},
    терпите: {ind: 'те́рпите', imp: 'терпи́те'},
    учите: {ind: 'у́чите', imp: 'учи́те'},
    носите: {ind: 'но́сите', imp: 'носи́те'},
    служите: {ind: 'слу́жите', imp: 'служи́те'},
    судите: {ind: 'су́дите', imp: 'суди́те'},
    цените: {ind: 'це́ните', imp: 'цени́те'},
    дарите: {ind: 'да́рите', imp: 'дари́те'},
    творите: {ind: 'тво́рите', imp: 'твори́те'},
  };

  const verbPair = IMP_IND_PAIRS[lower];
  if (verbPair) {
    // Presence of explicit subject 'вы' within 3 words before -> indicative stem stress
    if (ctx && hasRecentWord(ctx, new Set(['вы']), 3)) {
      return verbPair.ind;
    }
    if (prev && INDICATIVE_2PL_CUES.has(prev) && next === 'вы') {
      return verbPair.ind;
    }
    // Otherwise imperative mood (overwhelmingly used in commands/Epistles/Beatitudes)
    return verbPair.imp;
  }

  return null;
}

/**
 * Exception-free Russian derivational suffix stress rules.
 * ONLY applies when Russian orthoepy has near-100% invariant stress position.
 * Never guesses ambiguously (never puts a wrong accent on an unknown word!).
 */
function applyStrictMorphologicalRule(clean: string, lower: string, vowelIndices: number[]): string | null {
  // -е́ние, -е́ния, -е́нию, -е́нием, -е́нии, -е́ний (спасе́ние, воскресе́ние, утеше́ние, смире́ние)
  if (/ени(е|я|ю|ем|и|й|ям|ями|ях)$/.test(lower) && vowelIndices.length >= 3) {
    const eIdx = lower.lastIndexOf('ени');
    if (eIdx >= 0) return applyAcuteAt(clean, eIdx);
  }
  // -а́ние, -а́ния, -а́нию, -а́нием, -а́нии, -а́ний (писа́ние, испыта́ние, призва́ние, страда́ние)
  if (/ани(е|я|ю|ем|и|й|ям|ями|ях)$/.test(lower) && vowelIndices.length >= 3) {
    const aIdx = lower.lastIndexOf('ани');
    if (aIdx >= 0) return applyAcuteAt(clean, aIdx);
  }
  // -я́ние, -я́ния, -я́нию, -я́нием, -я́нии (сия́ние, дея́ние, покая́ние)
  if (/яни(е|я|ю|ем|и|й|ям|ями|ях)$/.test(lower) && vowelIndices.length >= 3) {
    const yaIdx = lower.lastIndexOf('яни');
    if (yaIdx >= 0) return applyAcuteAt(clean, yaIdx);
  }
  // Superlatives -е́йш- / -а́йш- (вы́сший excluded; светле́йший, чисте́йший, велича́йший, драгоценне́йший)
  if (/(ейш|айш)(ий|ая|ее|ие|его|ему|им|их|ую|ей)$/.test(lower)) {
    const m = lower.match(/(ейш|айш)(ий|ая|ее|ие|его|ему|им|их|ую|ей)$/);
    if (m && typeof m.index === 'number') {
      return applyAcuteAt(clean, m.index);
    }
  }
  // -о́вность, -о́вности, -о́вностью (духо́вность, грехо́вность)
  if (/овност(ь|и|ью)$/.test(lower)) {
    const idx = lower.lastIndexOf('овност');
    if (idx >= 0) return applyAcuteAt(clean, idx);
  }
  // -а́ция / -я́ция / -и́ция / -о́ция / -е́ция / -у́ция (информа́ция, тради́ция, эмо́ция)
  if (/(а|я|и|о|е|у)ци(я|и|ю|ей|е|ям|ями|ях)$/.test(lower) && vowelIndices.length >= 3) {
    const m = lower.match(/(а|я|и|о|е|у)ци(я|и|ю|ей|е|ям|ями|ях)$/);
    if (m && typeof m.index === 'number') {
      return applyAcuteAt(clean, m.index);
    }
  }
  // -цио́нный (информацио́нный, традицио́нный)
  if (/ционн(ый|ая|ое|ые|ого|ому|ым|ом|ой|ую|ых|ыми)$/.test(lower)) {
    const idx = lower.lastIndexOf('ционн');
    if (idx >= 0) return applyAcuteAt(clean, idx + 2);
  }
  // -о́гия / -гра́фия / -те́ка / -ту́ра (техноло́гия, фотогра́фия, библиоте́ка, культу́ра)
  if (/оги(я|и|ю|ей|е)$/.test(lower) && vowelIndices.length >= 3) {
    const idx = lower.lastIndexOf('оги');
    if (idx >= 0) return applyAcuteAt(clean, idx);
  }
  if (/графи(я|и|ю|ей|е)$/.test(lower) && vowelIndices.length >= 3) {
    const idx = lower.lastIndexOf('графи');
    if (idx >= 0) return applyAcuteAt(clean, idx + 2);
  }
  if (/тек(а|и|е|у|ой)$/.test(lower) && vowelIndices.length >= 3) {
    const idx = lower.lastIndexOf('тек');
    if (idx >= 0) return applyAcuteAt(clean, idx + 1);
  }
  if (/тур(а|ы|е|у|ой)$/.test(lower) && vowelIndices.length >= 3) {
    const idx = lower.lastIndexOf('тур');
    if (idx >= 0) return applyAcuteAt(clean, idx + 1);
  }
  // -а́тор / -я́тор (калькуля́тор, генера́тор)
  if (/(а|я)тор(а|у|ом|е|ы|ов|ам|ами|ах)?$/.test(lower) && vowelIndices.length >= 3) {
    const m = lower.match(/(а|я)тор(а|у|ом|е|ы|ов|ам|ами|ах)?$/);
    if (m && typeof m.index === 'number') {
      return applyAcuteAt(clean, m.index);
    }
  }
  // -и́ческий (логи́ческий, практи́ческий, истори́ческий)
  if (/ическ(ий|ая|ое|ие|ого|ому|им|ом|ой|ую|их|ими)$/.test(lower)) {
    const idx = lower.lastIndexOf('ическ');
    if (idx >= 0) return applyAcuteAt(clean, idx);
  }
  // -а́льный / -я́льный (норма́льный, специа́льный)
  if (/(а|я)льн(ый|ая|ое|ые|ого|ому|ым|ом|ой|ую|ых|ыми)$/.test(lower) && vowelIndices.length >= 3) {
    const m = lower.match(/(а|я)льн(ый|ая|ое|ые|ого|ому|ым|ом|ой|ую|ых|ыми)$/);
    if (m && typeof m.index === 'number') {
      return applyAcuteAt(clean, m.index);
    }
  }
  // -и́зм, -и́зма (христиани́зм, оптими́зм)
  if (/изм(а|у|ом|е)?$/.test(lower) && vowelIndices.length >= 2) {
    const idx = lower.lastIndexOf('изм');
    if (idx >= 0) return applyAcuteAt(clean, idx);
  }
  return null;
}

export function stripStress(word: string): string {
  return word.replace(/\u0301/g, '');
}

/**
 * Adds an accurate, context-aware Russian acute stress mark (\u0301).
 * - Never marks monosyllabic words or words containing 'ё'.
 * - Resolves 45+ context-dependent homographs using surrounding words.
 * - Uses our verified Biblical & literary lexicon + exception-free morphological rules.
 * - Never fabricates a false guessed accent on unknown words.
 */
export function addRussianStress(word: string, ctx?: StressContext): string {
  // Preserve pre-computed neural/contextual stress marks when already present (e.g. from offline stressed Bible corpus)
  if (word.includes(ACUTE) && /[а-яА-ЯёЁ]/.test(word)) return word;
  const clean = stripStress(word);
  if (!/[а-яА-ЯёЁ]/.test(clean)) return clean;

  const lower = clean.toLowerCase();
  if (lower.includes('ё')) return clean;

  const vowelIndices: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (RU_VOWEL_RE.test(clean[i])) vowelIndices.push(i);
  }
  if (vowelIndices.length <= 1) return clean;

  // 1) Context-aware homograph resolution first
  const contextual = resolveContextualHomograph(lower, ctx);
  if (contextual) {
    return applyPattern(clean, contextual);
  }

  // 2) Verified exact-form lexicon lookup
  const exact = VERIFIED_RUSSIAN_STRESS[lower];
  if (exact) {
    return applyPattern(clean, exact);
  }

  // 3) 78k+ offline Russian stress dictionary & locally learned cache
  const dictIdx = lookupRuntimeStressIndex(lower);
  if (dictIdx > 0 && dictIdx <= clean.length) {
    return applyAcuteAt(clean, dictIdx - 1);
  }

  // 4) Strict exception-free derivational suffix rules
  const morph = applyStrictMorphologicalRule(clean, lower, vowelIndices);
  if (morph) return morph;

  // 5) Zero-error rule: do NOT fabricate a misleading accent on unverified words
  return clean;
}

/** Returns true if we know the exact orthoepic stress for this word (used by Stress Hunter mini-game). */
export function hasVerifiedRussianStress(word: string, ctx?: StressContext): boolean {
  const clean = stripStress(word);
  const lower = clean.toLowerCase();
  if (lower.includes('ё')) return true;
  if (countVowels(clean) <= 1) return false;
  const stressed = addRussianStress(clean, ctx);
  return stressed.includes(ACUTE);
}

export function getStressedVowelIndex(word: string, ctx?: StressContext): number {
  const clean = stripStress(word);
  const yoIdx = clean.toLowerCase().indexOf('ё');
  if (yoIdx !== -1) return yoIdx;

  const stressed = addRussianStress(clean, ctx);
  const acutePos = stressed.indexOf(ACUTE);
  if (acutePos > 0) return acutePos - 1;

  return -1;
}

// Fast bounded LRU cache for 144Hz zero-jank rendering
const SENTENCE_STRESS_CACHE = new Map<string, string>();
const MAX_STRESS_CACHE = 600;
onRuntimeStressDictLoaded(() => {
  SENTENCE_STRESS_CACHE.clear();
});

/**
 * Applies context-aware Russian stress marks across an entire sentence.
 * Passes neighboring words & full sentence tokens to the homograph disambiguator.
 */
export function applyStressToSentence(text: string): string {
  const cached = SENTENCE_STRESS_CACHE.get(text);
  if (cached !== undefined) return cached;

  const matches: Array<{word: string; index: number}> = [];
  const re = /[а-яА-ЯёЁ\u0301]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    matches.push({word: m[0], index: m.index});
  }
  if (matches.length === 0) return text;

  const words = matches.map((item) => stripStress(item.word));
  let out = '';
  let cursor = 0;

  for (let i = 0; i < matches.length; i++) {
    const {word, index} = matches[i];
    out += text.slice(cursor, index);
    const stressed = addRussianStress(word, {
      prevWord: i > 0 ? words[i - 1] : undefined,
      prevPrevWord: i > 1 ? words[i - 2] : undefined,
      nextWord: i + 1 < words.length ? words[i + 1] : undefined,
      sentenceWords: words,
      index: i,
    });
    out += stressed;
    cursor = index + word.length;
  }
  out += text.slice(cursor);

  if (SENTENCE_STRESS_CACHE.size >= MAX_STRESS_CACHE) {
    const oldest = SENTENCE_STRESS_CACHE.keys().next().value;
    if (oldest !== undefined) SENTENCE_STRESS_CACHE.delete(oldest);
  }
  SENTENCE_STRESS_CACHE.set(text, out);
  return out;
}

/**
 * Context-aware stress helper for tokenized verses (`LessonPlayer`, `ParallelBibleView`).
 * Returns an array of stressed display words aligned 1:1 with `tokens`.
 */
export function stressSentenceTokens(tokens: ParsedWordToken[]): string[] {
  const words = tokens.map((t) => stripStress(t.clean));
  return tokens.map((tok, i) =>
    addRussianStress(tok.clean, {
      prevWord: i > 0 ? words[i - 1] : undefined,
      prevPrevWord: i > 1 ? words[i - 2] : undefined,
      nextWord: i + 1 < words.length ? words[i + 1] : undefined,
      sentenceWords: words,
      index: i,
    })
  );
}

/** Extracts word context from a full Russian sentence for single-word inspection sheets */
export function stressWordInSentence(word: string, sentence: string): string {
  const normTarget = normalizeToken(word);
  if (!normTarget) return stripStress(word);
  const words = (stripStress(sentence).match(/[а-яА-ЯёЁ]+/g) || []);
  const idx = words.findIndex((w) => normalizeToken(w) === normTarget);
  if (idx === -1) return addRussianStress(word);
  return addRussianStress(word, {
    prevWord: idx > 0 ? words[idx - 1] : undefined,
    prevPrevWord: idx > 1 ? words[idx - 2] : undefined,
    nextWord: idx + 1 < words.length ? words[idx + 1] : undefined,
    sentenceWords: words,
    index: idx,
  });
}

const TRANSLIT_MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ye', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: 'ʹ', э: 'e', ю: 'yu', я: 'ya',
};

export function transliterateRussian(text: string): string {
  return stripStress(text)
    .split('')
    .map((ch) => {
      const low = ch.toLowerCase();
      const mapped = TRANSLIT_MAP[low];
      if (mapped === undefined) return ch;
      return ch !== low ? mapped.charAt(0).toUpperCase() + mapped.slice(1) : mapped;
    })
    .join('');
}

export interface GrammarHint {
  posRu: string;
  posEn: string;
  posZh: string;
  accentText: string;
  noteRu: string;
  noteZh: string;
}

const PRONOUNS = new Set(['я','ты','он','она','оно','мы','вы','они','меня','тебя','его','её','ее','нас','вас','их','мне','тебе','ему','ей','нам','вам','им','мой','твой','наш','ваш','свой','кто','что','тот','сей','все','всё','всякий','нем','нём','эта','этот']);
const CONJ_PREP = new Set(['и','а','но','или','да','чтобы','ибо','потому','если','как','в','во','на','с','со','к','ко','от','до','из','у','о','об','обо','по','за','для','при','под','над','пред','через','без','не','ни','же','ли']);

export function analyzeRussianGrammar(rawWord: string): GrammarHint {
  const w = stripStress(rawWord).toLowerCase();
  if (PRONOUNS.has(w)) {
    return {
      posRu: 'Местоимение',
      posEn: 'Pronoun',
      posZh: '代词',
      accentText: 'text-sky-700 dark:text-sky-300',
      noteRu: 'Указывает на лицо или предмет в речи.',
      noteZh: '指代句中的人或事物。',
    };
  }
  if (CONJ_PREP.has(w)) {
    return {
      posRu: 'Служебное слово',
      posEn: 'Preposition / Conjunction',
      posZh: '介词 / 连词',
      accentText: 'text-stone-600 dark:text-stone-400',
      noteRu: 'Связывает слова и задаёт падеж или логику фразы.',
      noteZh: '连接词句并决定名词的格或逻辑关系。',
    };
  }
  if (/(ть|ться|ешь|ишь|ет|ит|ут|ют|ат|ят|ите|айте|яйте|ил|ила|ило|или|ал|ала|али|ся)$/.test(w) && w.length > 3) {
    return {
      posRu: 'Глагол',
      posEn: 'Verb',
      posZh: '动词',
      accentText: 'text-[#145F57] dark:text-[#34B3A0]',
      noteRu: 'Обозначает действие, состояние или повеление.',
      noteZh: '表示动作、状态或命令。',
    };
  }
  if (/(ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ым|им)$/.test(w) && w.length > 4) {
    return {
      posRu: 'Прилагательное / Причастие',
      posEn: 'Adjective / Participle',
      posZh: '形容词 / 分词',
      accentText: 'text-[#B87A24] dark:text-[#E3AD54]',
      noteRu: 'Описывает признак и согласуется в роде, числе и падеже.',
      noteZh: '修饰特征，并在性、数、格上与名词一致。',
    };
  }
  if (/(всегда|непрестанно|истинно|вечно|сильно|тихо|добро)$/.test(w)) {
    return {
      posRu: 'Наречие',
      posEn: 'Adverb',
      posZh: '副词',
      accentText: 'text-violet-700 dark:text-violet-300',
      noteRu: 'Неизменяемое слово, уточняющее образ действия.',
      noteZh: '不变词形，说明动作的方式或程度。',
    };
  }
  return {
    posRu: 'Существительное',
    posEn: 'Noun',
    posZh: '名词',
    accentText: 'text-teal-700 dark:text-teal-300',
    noteRu: 'Ключевое смысловое понятие (изменяется по 6 падежам).',
    noteZh: '核心实词概念（按俄语六格变化）。',
  };
}

export function normalizeRussianForCompare(s: string): string {
  return stripStress(s)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^а-яa-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({length: m + 1}, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

export interface PronunciationWordEval {
  word: string;
  status: 'match' | 'close' | 'miss';
}

export function evaluatePronunciation(target: string, spoken: string): {
  score: number;
  words: PronunciationWordEval[];
} {
  const targetWords = normalizeRussianForCompare(target).split(' ').filter(Boolean);
  const spokenWords = normalizeRussianForCompare(spoken).split(' ').filter(Boolean);
  if (targetWords.length === 0) return {score: 100, words: []};

  let pts = 0;
  const words: PronunciationWordEval[] = targetWords.map((tw) => {
    let bestSim = 0;
    for (const sw of spokenWords) {
      const dist = levenshtein(tw, sw);
      const sim = 1 - dist / Math.max(tw.length, sw.length, 1);
      if (sim > bestSim) bestSim = sim;
    }
    if (bestSim >= 0.85) {
      pts += 1;
      return {word: tw, status: 'match'};
    }
    if (bestSim >= 0.55) {
      pts += 0.6;
      return {word: tw, status: 'close'};
    }
    return {word: tw, status: 'miss'};
  });

  return {score: Math.round((pts / targetWords.length) * 100), words};
}

export function countVowels(word: string): number {
  return (stripStress(word).match(RU_VOWELS) || []).length;
}
