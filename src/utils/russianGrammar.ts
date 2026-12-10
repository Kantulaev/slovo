import {SrsCard} from '../types';
import {getRuMorph} from '../services/ruNlpEngine';
import {
  addRussianStress,
  applyStressToSentence,
  stripStress,
  transliterateRussian,
} from './russianLinguistics';

export interface ParadigmRow {
  label: string;
  labelRu?: string;
  labelZh?: string;
  form: string;
  hint: string;
  hintRu?: string;
  hintZh?: string;
}

export interface WordMorphologyDetail {
  posEn: string;
  posRu: string;
  posZh: string;
  caseOrTenseEn: string;
  caseOrTenseRu: string;
  caseOrTenseZh: string;
  whyHereEn: string;
  whyHereRu: string;
  whyHereZh: string;
  syllables: string;
  paradigmTitle: string;
  paradigmTitleRu: string;
  paradigmTitleZh: string;
  paradigm: ParadigmRow[];
}

const VOWELS_RE = /[аеёиоуыэюя]/i;
const VOWELS_GLOBAL = /[аеёиоуыэюя]/gi;

/** Splits a Russian word into readable hyphenated syllables (preserving stress mark if present) */
export function splitRussianSyllables(word: string): string {
  const clean = word.trim();
  const vowelPositions: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (VOWELS_RE.test(clean[i])) vowelPositions.push(i);
  }
  if (vowelPositions.length <= 1) return clean;

  const chunks: string[] = [];
  let start = 0;
  for (let k = 0; k < vowelPositions.length - 1; k++) {
    const v1 = vowelPositions[k];
    const v2 = vowelPositions[k + 1];
    // Skip combining acute accent immediately after v1
    let afterV1 = v1 + 1;
    if (clean[afterV1] === '\u0301') afterV1++;
    // Keep soft/hard sign or й with the preceding syllable
    if (afterV1 < v2 && /[ьъй]/i.test(clean[afterV1])) {
      afterV1++;
    }
    const consonantsBetween = v2 - afterV1;
    const splitAt = consonantsBetween <= 1 ? afterV1 : afterV1 + 1;
    chunks.push(clean.slice(start, splitAt));
    start = splitAt;
  }
  chunks.push(clean.slice(start));
  return chunks.join('·');
}

interface KnownLemmaParadigm {
  posEn: string;
  posRu: string;
  posZh: string;
  paradigmTitle: string;
  paradigmTitleRu: string;
  paradigmTitleZh: string;
  forms: Record<
    string,
    {
      caseEn: string;
      caseRu: string;
      caseZh: string;
      form: string;
      hint: string;
      hintRu: string;
      hintZh: string;
    }
  >;
}

const BIBLICAL_PARADIGMS: Record<string, KnownLemmaParadigm> = {
  слово: {
    posEn: 'Neuter Noun',
    posRu: 'Существительное (ср. род)',
    posZh: '中性名词',
    paradigmTitle: 'Declension of сло́во (Word)',
    paradigmTitleRu: 'Склонение сло́во',
    paradigmTitleZh: 'сло́во（话语/道）变格表',
    forms: {
      слово: {caseEn: 'Nominative / Accusative sg.', caseRu: 'Имен. / Винит. ед. ч.', caseZh: '单数主格 / 宾格', form: 'сло́во', hint: 'Subject or direct object', hintRu: 'Подлежащее или прямое дополнение', hintZh: '主语或直接宾语'},
      слова: {caseEn: 'Genitive sg. / Nom-Acc pl.', caseRu: 'Род. ед. / Имен.-Вин. мн.', caseZh: '单数属格 / 复数主宾格', form: 'сло́ва / слова́', hint: 'of a word / words', hintRu: 'слова / слова́', hintZh: '话语的 / 众话语'},
      слову: {caseEn: 'Dative sg.', caseRu: 'Дательный ед. ч.', caseZh: '单数与格', form: 'сло́ву', hint: 'to / toward the word', hintRu: 'слову', hintZh: '向着/对于这词'},
      словом: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'сло́вом', hint: 'by / with the word', hintRu: 'словом', hintZh: '藉着/用话语'},
      слове: {caseEn: 'Prepositional sg.', caseRu: 'Предложный ед. ч.', caseZh: '单数前置格', form: 'сло́ве', hint: 'in / about the word', hintRu: 'в слове / о слове', hintZh: '在话语里/关于话语'},
      словам: {caseEn: 'Dative pl.', caseRu: 'Дательный мн. ч.', caseZh: '复数与格', form: 'слова́м', hint: 'to words', hintRu: 'к словам', hintZh: '对众话语'},
      словами: {caseEn: 'Instrumental pl.', caseRu: 'Творительный мн. ч.', caseZh: '复数工具格', form: 'слова́ми', hint: 'with words', hintRu: 'словами', hintZh: '用言语'},
      словах: {caseEn: 'Prepositional pl.', caseRu: 'Предложный мн. ч.', caseZh: '复数前置格', form: 'слова́х', hint: 'in words', hintRu: 'в словах', hintZh: '在话语中'},
    },
  },
  бог: {
    posEn: 'Masculine Noun',
    posRu: 'Существительное (муж. род)',
    posZh: '阳性名词',
    paradigmTitle: 'Declension of Бог (God)',
    paradigmTitleRu: 'Склонение Бог',
    paradigmTitleZh: 'Бог（神）变格表',
    forms: {
      бог: {caseEn: 'Nominative sg.', caseRu: 'Именительный ед. ч.', caseZh: '单数主格', form: 'Бог', hint: 'Subject', hintRu: 'Подлежащее', hintZh: '主语'},
      бога: {caseEn: 'Genitive / Accusative sg.', caseRu: 'Род. / Винит. ед. ч.', caseZh: '单数属格 / 宾格', form: 'Бо́га', hint: 'of God / God (object)', hintRu: 'Бога', hintZh: '神的 / 神（宾语）'},
      богу: {caseEn: 'Dative sg.', caseRu: 'Дательный ед. ч.', caseZh: '单数与格', form: 'Бо́гу', hint: 'to God', hintRu: 'Богу', hintZh: '向神 / 归与神'},
      богом: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'Бо́гом', hint: 'with / by God', hintRu: 'с Богом', hintZh: '与神 / 藉着神'},
      боге: {caseEn: 'Prepositional sg.', caseRu: 'Предложный ед. ч.', caseZh: '单数前置格', form: 'Бо́ге', hint: 'in / about God', hintRu: 'в Боге / о Боге', hintZh: '在神里面 / 关于神'},
      боже: {caseEn: 'Vocative', caseRu: 'Звательная форма', caseZh: '呼格', form: 'Бо́же', hint: 'O God! (direct prayer)', hintRu: 'обращение в молитве', hintZh: '神啊！（祷告呼求）'},
    },
  },
  любовь: {
    posEn: 'Feminine Noun (3rd decl.)',
    posRu: 'Существительное (жен. род, 3-е скл.)',
    posZh: '阴性名词（第三变格）',
    paradigmTitle: 'Declension of любо́вь (Love)',
    paradigmTitleRu: 'Склонение любо́вь',
    paradigmTitleZh: 'любо́вь（爱）变格表',
    forms: {
      любовь: {caseEn: 'Nominative / Accusative sg.', caseRu: 'Имен. / Винит. ед. ч.', caseZh: '单数主格 / 宾格', form: 'любо́вь', hint: 'Subject / object', hintRu: 'любовь', hintZh: '爱（主语 / 宾语）'},
      любви: {caseEn: 'Genitive / Dative / Prepositional sg.', caseRu: 'Род. / Дат. / Предл. ед. ч.', caseZh: '单数属 / 与 / 前置格', form: 'любви́', hint: 'of / to / in love', hintRu: 'любви', hintZh: '爱的 / 在爱里'},
      любовью: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'любо́вью', hint: 'with love', hintRu: 'с любовью', hintZh: '怀着爱 / 用爱'},
    },
  },
  свет: {
    posEn: 'Masculine Noun',
    posRu: 'Существительное (муж. род)',
    posZh: '阳性名词',
    paradigmTitle: 'Declension of свет (Light)',
    paradigmTitleRu: 'Склонение свет',
    paradigmTitleZh: 'свет（光）变格表',
    forms: {
      свет: {caseEn: 'Nominative / Accusative sg.', caseRu: 'Имен. / Винит. ед. ч.', caseZh: '单数主格 / 宾格', form: 'свет', hint: 'light (subject/object)', hintRu: 'свет', hintZh: '光（主语/宾语）'},
      света: {caseEn: 'Genitive sg.', caseRu: 'Родительный ед. ч.', caseZh: '单数属格', form: 'све́та', hint: 'of light', hintRu: 'света', hintZh: '光的'},
      свету: {caseEn: 'Dative sg.', caseRu: 'Дательный ед. ч.', caseZh: '单数与格', form: 'све́ту', hint: 'to the light', hintRu: 'к свету', hintZh: '向着光'},
      светом: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'све́том', hint: 'by / with light', hintRu: 'светом', hintZh: '用光 / 成为光'},
      свете: {caseEn: 'Prepositional sg.', caseRu: 'Предложный ед. ч.', caseZh: '单数前置格', form: 'све́те', hint: 'in the light', hintRu: 'во свете', hintZh: '在光中'},
    },
  },
  мир: {
    posEn: 'Masculine Noun',
    posRu: 'Существительное (муж. род)',
    posZh: '阳性名词',
    paradigmTitle: 'Declension of мир (Peace / World)',
    paradigmTitleRu: 'Склонение мир',
    paradigmTitleZh: 'мир（平安 / 世界）变格表',
    forms: {
      мир: {caseEn: 'Nominative / Accusative sg.', caseRu: 'Имен. / Винит. ед. ч.', caseZh: '单数主格 / 宾格', form: 'мир', hint: 'peace / world', hintRu: 'мир / покой', hintZh: '平安 / 世界'},
      мира: {caseEn: 'Genitive sg.', caseRu: 'Родительный ед. ч.', caseZh: '单数属格', form: 'ми́ра', hint: 'of peace / of the world', hintRu: 'мира', hintZh: '平安的 / 世界的'},
      миру: {caseEn: 'Dative sg.', caseRu: 'Дательный ед. ч.', caseZh: '单数与格', form: 'ми́ру', hint: 'to the world / peace', hintRu: 'миру', hintZh: '向世界 / 赐平安'},
      миром: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'ми́ром', hint: 'with peace', hintRu: 'с миром', hintZh: '怀着平安'},
      мире: {caseEn: 'Prepositional sg.', caseRu: 'Предложный ед. ч.', caseZh: '单数前置格', form: 'ми́ре', hint: 'in the world / in peace', hintRu: 'в мире', hintZh: '在世上 / 在平安里'},
    },
  },
  сердце: {
    posEn: 'Neuter Noun',
    posRu: 'Существительное (ср. род)',
    posZh: '中性名词',
    paradigmTitle: 'Declension of се́рдце (Heart)',
    paradigmTitleRu: 'Склонение се́рдце',
    paradigmTitleZh: 'се́рдце（心）变格表',
    forms: {
      сердце: {caseEn: 'Nominative / Accusative sg.', caseRu: 'Имен. / Винит. ед. ч.', caseZh: '单数主格 / 宾格', form: 'се́рдце', hint: 'heart', hintRu: 'сердце', hintZh: '心'},
      сердца: {caseEn: 'Genitive sg. / Nom-Acc pl.', caseRu: 'Род. ед. / Имен.-Вин. мн.', caseZh: '单数属格 / 复数主宾格', form: 'се́рдца / сердца́', hint: 'of the heart / hearts', hintRu: 'сердца / сердца́', hintZh: '心的 / 众心'},
      сердцу: {caseEn: 'Dative sg.', caseRu: 'Дательный ед. ч.', caseZh: '单数与格', form: 'се́рдцу', hint: 'to the heart', hintRu: 'к сердцу', hintZh: '向着心'},
      сердцем: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'се́рдцем', hint: 'with the heart', hintRu: 'чистым сердцем', hintZh: '用心灵 / 在心里'},
      сердцах: {caseEn: 'Prepositional pl.', caseRu: 'Предложный мн. ч.', caseZh: '复数前置格', form: 'сердца́х', hint: 'in hearts', hintRu: 'в сердцах', hintZh: '在心里'},
    },
  },
  жизнь: {
    posEn: 'Feminine Noun (3rd decl.)',
    posRu: 'Существительное (жен. род, 3-е скл.)',
    posZh: '阴性名词（第三变格）',
    paradigmTitle: 'Declension of жизнь (Life)',
    paradigmTitleRu: 'Склонение жизнь',
    paradigmTitleZh: 'жизнь（生命）变格表',
    forms: {
      жизнь: {caseEn: 'Nominative / Accusative sg.', caseRu: 'Имен. / Винит. ед. ч.', caseZh: '单数主格 / 宾格', form: 'жизнь', hint: 'life', hintRu: 'жизнь', hintZh: '生命'},
      жизни: {caseEn: 'Gen / Dat / Prep sg.', caseRu: 'Род. / Дат. / Предл. ед. ч.', caseZh: '单数属 / 与 / 前置格', form: 'жи́зни', hint: 'of / to / in life', hintRu: 'жизни', hintZh: '生命的 / 在生命中'},
      жизнью: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'жи́знью', hint: 'with life', hintRu: 'жизнью', hintZh: '以生命'},
    },
  },
  глаз: {
    posEn: 'Masculine Noun',
    posRu: 'Существительное (муж. род)',
    posZh: '阳性名词',
    paradigmTitle: 'Declension of глаз (Eye)',
    paradigmTitleRu: 'Склонение глаз',
    paradigmTitleZh: 'глаз（眼）变格表',
    forms: {
      глаз: {caseEn: 'Nominative / Accusative sg.', caseRu: 'Имен. / Винит. ед. ч.', caseZh: '单数主格 / 宾格', form: 'глаз', hint: 'one eye', hintRu: 'один глаз', hintZh: '一只眼'},
      глаза: {caseEn: 'Nom/Acc pl. (глаза́) or Gen sg. (гла́за)', caseRu: 'Имен./Вин. мн. (глаза́) или Род. ед. (гла́за)', caseZh: '复数主宾格 (глаза́) 或单数属格 (гла́за)', form: 'глаза́ / гла́за', hint: 'eyes / of an eye', hintRu: 'глаза́ / из гла́за', hintZh: '双眼 / 眼睛的'},
      глазам: {caseEn: 'Dative pl.', caseRu: 'Дательный мн. ч.', caseZh: '复数与格', form: 'глаза́м', hint: 'to the eyes', hintRu: 'глазам', hintZh: '向眼睛'},
      глазами: {caseEn: 'Instrumental pl.', caseRu: 'Творительный мн. ч.', caseZh: '复数工具格', form: 'глаза́ми', hint: 'with the eyes', hintRu: 'глазами', hintZh: '用眼睛'},
      глазах: {caseEn: 'Prepositional pl.', caseRu: 'Предложный мн. ч.', caseZh: '复数前置格', form: 'глаза́х', hint: 'in the eyes', hintRu: 'в глазах', hintZh: '在眼中'},
    },
  },
  рука: {
    posEn: 'Feminine Noun',
    posRu: 'Существительное (жен. род)',
    posZh: '阴性名词',
    paradigmTitle: 'Declension of рука́ (Hand)',
    paradigmTitleRu: 'Склонение рука́',
    paradigmTitleZh: 'рука́（手）变格表',
    forms: {
      рука: {caseEn: 'Nominative sg.', caseRu: 'Именительный ед. ч.', caseZh: '单数主格', form: 'рука́', hint: 'hand', hintRu: 'рука', hintZh: '手'},
      руки: {caseEn: 'Gen sg. (руки́) / Nom-Acc pl. (ру́ки)', caseRu: 'Род. ед. (руки́) / Имен.-Вин. мн. (ру́ки)', caseZh: '单数属格 (руки́) / 复数主宾格 (ру́ки)', form: 'руки́ / ру́ки', hint: 'of the hand / hands', hintRu: 'руки́ / ру́ки', hintZh: '手的 / 双手'},
      руку: {caseEn: 'Accusative sg.', caseRu: 'Винительный ед. ч.', caseZh: '单数宾格', form: 'ру́ку', hint: 'hand (object)', hintRu: 'руку', hintZh: '手（宾语）'},
      руке: {caseEn: 'Dative / Prepositional sg.', caseRu: 'Дательный / Предложный ед. ч.', caseZh: '单数与格 / 前置格', form: 'руке́', hint: 'in / to the hand', hintRu: 'в руке', hintZh: '在手里'},
      рукой: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'руко́й', hint: 'by / with the hand', hintRu: 'рукой', hintZh: '用手'},
      руках: {caseEn: 'Prepositional pl.', caseRu: 'Предложный мн. ч.', caseZh: '复数前置格', form: 'рука́х', hint: 'in hands', hintRu: 'в руках', hintZh: '在手中'},
    },
  },
  любить: {
    posEn: 'Verb (Imperfective)',
    posRu: 'Глагол (несов. вид)',
    posZh: '动词（未完成体）',
    paradigmTitle: 'Conjugation of люби́ть (To love)',
    paradigmTitleRu: 'Спряжение люби́ть',
    paradigmTitleZh: 'люби́ть（爱）动词变位表',
    forms: {
      любить: {caseEn: 'Infinitive', caseRu: 'Инфинитив', caseZh: '不定式', form: 'люби́ть', hint: 'to love', hintRu: 'любить', hintZh: '去爱'},
      люблю: {caseEn: '1st sg. Present', caseRu: '1-е лицо ед. ч.', caseZh: '第一人称单数现在时', form: 'люблю́', hint: 'I love', hintRu: 'я люблю', hintZh: '我爱'},
      любишь: {caseEn: '2nd sg. Present', caseRu: '2-е лицо ед. ч.', caseZh: '第二人称单数现在时', form: 'лю́бишь', hint: 'you love', hintRu: 'ты любишь', hintZh: '你爱'},
      любит: {caseEn: '3rd sg. Present', caseRu: '3-е лицо ед. ч.', caseZh: '第三人称单数现在时', form: 'лю́бит', hint: 'he/she loves', hintRu: 'он/она любит', hintZh: '他/她爱'},
      любим: {caseEn: '1st pl. Present', caseRu: '1-е лицо мн. ч.', caseZh: '第一人称复数现在时', form: 'лю́бим', hint: 'we love', hintRu: 'мы любим', hintZh: '我们爱'},
      любите: {caseEn: '2nd pl. (лю́бите) / Imperative (люби́те)', caseRu: '2-е л. мн. ч. (лю́бите) / Повел. (люби́те)', caseZh: '第二人称复数 (лю́бите) / 命令式 (люби́те)', form: 'лю́бите / люби́те', hint: 'you love / Love!', hintRu: 'вы любите / Любите!', hintZh: '你们爱 / 你们要爱！'},
      любят: {caseEn: '3rd pl. Present', caseRu: '3-е лицо мн. ч.', caseZh: '第三人称复数现在时', form: 'лю́бят', hint: 'they love', hintRu: 'они любят', hintZh: '他们爱'},
      любил: {caseEn: 'Past Masculine', caseRu: 'Прош. время (муж. род)', caseZh: '过去时阳性', form: 'люби́л', hint: 'loved', hintRu: 'любил', hintZh: '曾经爱'},
    },
  },
  быть: {
    posEn: 'Verb (To be)',
    posRu: 'Глагол связка',
    posZh: '动词（是 / 存在）',
    paradigmTitle: 'Core Forms of быть (To be)',
    paradigmTitleRu: 'Основные формы быть',
    paradigmTitleZh: 'быть（是 / 在）常用词形',
    forms: {
      быть: {caseEn: 'Infinitive', caseRu: 'Инфинитив', caseZh: '不定式', form: 'быть', hint: 'to be', hintRu: 'быть', hintZh: '是 / 存在'},
      был: {caseEn: 'Past Masculine', caseRu: 'Прош. вр. (муж. род)', caseZh: '过去时阳性', form: 'был', hint: 'was (m.)', hintRu: 'был', hintZh: '曾是（阳）'},
      была: {caseEn: 'Past Feminine', caseRu: 'Прош. вр. (жен. род)', caseZh: '过去时阴性', form: 'была́', hint: 'was (f.)', hintRu: 'была', hintZh: '曾是（阴）'},
      было: {caseEn: 'Past Neuter', caseRu: 'Прош. вр. (ср. род)', caseZh: '过去时中性', form: 'бы́ло', hint: 'was (n.)', hintRu: 'было', hintZh: '曾是（中）'},
      были: {caseEn: 'Past Plural', caseRu: 'Прош. вр. (мн. ч.)', caseZh: '过去时复数', form: 'бы́ли', hint: 'were', hintRu: 'были', hintZh: '曾是（复）'},
      будет: {caseEn: '3rd sg. Future', caseRu: 'Будущее 3-е л. ед.', caseZh: '将来时第三人称单数', form: 'бу́дет', hint: 'will be', hintRu: 'будет', hintZh: '将是 / 必有'},
      будут: {caseEn: '3rd pl. Future', caseRu: 'Будущее 3-е л. мн.', caseZh: '将来时第三人称复数', form: 'бу́дут', hint: 'will be (pl.)', hintRu: 'будут', hintZh: '将是（复）'},
    },
  },
  иисус: {
    posEn: 'Proper Noun (Masculine)',
    posRu: 'Имя собственное (муж. род)',
    posZh: '专有名词（阳性）',
    paradigmTitle: 'Declension of Иису́с (Jesus)',
    paradigmTitleRu: 'Склонение Иису́с',
    paradigmTitleZh: 'Иису́с（耶稣）变格表',
    forms: {
      иисус: {caseEn: 'Nominative sg.', caseRu: 'Именительный ед. ч.', caseZh: '单数主格', form: 'Иису́с', hint: 'Jesus (subject)', hintRu: 'Иисус', hintZh: '耶稣（主语）'},
      иисуса: {caseEn: 'Genitive / Accusative sg.', caseRu: 'Род. / Винит. ед. ч.', caseZh: '单数属格 / 宾格', form: 'Иису́са', hint: 'of Jesus / Jesus (object)', hintRu: 'Иисуса', hintZh: '耶稣的 / 耶稣（宾语）'},
      иисусу: {caseEn: 'Dative sg.', caseRu: 'Дательный ед. ч.', caseZh: '单数与格', form: 'Иису́су', hint: 'to Jesus', hintRu: 'Иисусу', hintZh: '向耶稣'},
      иисусом: {caseEn: 'Instrumental sg.', caseRu: 'Творительный ед. ч.', caseZh: '单数工具格', form: 'Иису́сом', hint: 'with Jesus', hintRu: 'с Иисусом', hintZh: '与耶稣 / 藉着耶稣'},
      иисусе: {caseEn: 'Prepositional sg.', caseRu: 'Предложный ед. ч.', caseZh: '单数前置格', form: 'Иису́се', hint: 'in / about Jesus', hintRu: 'об Иисусе', hintZh: '在耶稣里 / 关于耶稣'},
    },
  },
};

const PREP_EXPLANATIONS: Record<
  string,
  {caseEn: string; caseRu: string; caseZh: string; ruleEn: string; ruleRu: string; ruleZh: string}
> = {
  в: {
    caseEn: 'Prepositional / Accusative',
    caseRu: 'Предложный / Винительный падеж',
    caseZh: '前置格 / 宾格',
    ruleEn: 'Preposition «в» marks location (in, Prepositional) or motion into (Accusative).',
    ruleRu: 'Предлог «в» обозначает место (где? — предложный) или направление внутрь (куда? — винительный).',
    ruleZh: '前置词 «в» 表示地点（在……里，前置格）或方向（进入，宾格）。',
  },
  во: {
    caseEn: 'Prepositional / Accusative',
    caseRu: 'Предложный / Винительный падеж',
    caseZh: '前置格 / 宾格',
    ruleEn: 'Preposition «во» (variant of «в») marks location or direction.',
    ruleRu: 'Предлог «во» (вариант «в» перед стечением согласных) задаёт место или направление.',
    ruleZh: '前置词 «во»（«в» 的音变形式）表示位置或方向。',
  },
  на: {
    caseEn: 'Accusative / Prepositional',
    caseRu: 'Винительный / Предложный падеж',
    caseZh: '宾格 / 前置格',
    ruleEn: 'Preposition «на» takes Accusative for motion onto/toward, or Prepositional for resting on.',
    ruleRu: 'Предлог «на» требует винительного (движение на) или предложного (нахождение на).',
    ruleZh: '前置词 «на» 后接宾格表朝向某处，接前置格表在……上面。',
  },
  с: {
    caseEn: 'Instrumental / Genitive',
    caseRu: 'Творительный / Родительный падеж',
    caseZh: '工具格 / 属格',
    ruleEn: 'Preposition «с» means «with» (Instrumental) or «from» (Genitive).',
    ruleRu: 'Предлог «с» означает «вместе с» (творительный) или «с/от» (родительный).',
    ruleZh: '前置词 «с» 表“与……一起”（工具格）或“从……下来”（属格）。',
  },
  со: {
    caseEn: 'Instrumental / Genitive',
    caseRu: 'Творительный / Родительный падеж',
    caseZh: '工具格 / 属格',
    ruleEn: 'Preposition «со» (variant of «с») means «with» or «from».',
    ruleRu: 'Предлог «со» (фонетический вариант «с») означает «с» или «от».',
    ruleZh: '前置词 «со»（«с» 的变体）表示“同……一起”或“从”。',
  },
  от: {
    caseEn: 'Genitive Case',
    caseRu: 'Родительный падеж',
    caseZh: '属格',
    ruleEn: 'Preposition «от» («from / of») always governs the Genitive case.',
    ruleRu: 'Предлог «от» всегда требует родительного падежа.',
    ruleZh: '前置词 «от»（从 / 源于）固定支配属格。',
  },
  из: {
    caseEn: 'Genitive Case',
    caseRu: 'Родительный падеж',
    caseZh: '属格',
    ruleEn: 'Preposition «из» («out of / from») always governs the Genitive case.',
    ruleRu: 'Предлог «из» всегда требует родительного падежа.',
    ruleZh: '前置词 «из»（从……里面）固定支配属格。',
  },
  без: {
    caseEn: 'Genitive Case',
    caseRu: 'Родительный падеж',
    caseZh: '属格',
    ruleEn: 'Preposition «без» («without») always governs the Genitive case.',
    ruleRu: 'Предлог «без» всегда требует родительного падежа.',
    ruleZh: '前置词 «без»（没有）固定支配属格。',
  },
  для: {
    caseEn: 'Genitive Case',
    caseRu: 'Родительный падеж',
    caseZh: '属格',
    ruleEn: 'Preposition «для» («for») always governs the Genitive case.',
    ruleRu: 'Предлог «для» всегда управляет родительным падежом.',
    ruleZh: '前置词 «для»（为了）固定支配属格。',
  },
  у: {
    caseEn: 'Genitive Case',
    caseRu: 'Родительный падеж',
    caseZh: '属格',
    ruleEn: 'Preposition «у» («by / at / possessing») always governs the Genitive case.',
    ruleRu: 'Предлог «у» всегда требует родительного падежа.',
    ruleZh: '前置词 «у»（在……旁 / 拥有）固定支配属格。',
  },
  до: {
    caseEn: 'Genitive Case',
    caseRu: 'Родительный падеж',
    caseZh: '属格',
    ruleEn: 'Preposition «до» («until / up to») always governs the Genitive case.',
    ruleRu: 'Предлог «до» всегда требует родительного падежа.',
    ruleZh: '前置词 «до»（直到）固定支配属格。',
  },
  к: {
    caseEn: 'Dative Case',
    caseRu: 'Дательный падеж',
    caseZh: '与格',
    ruleEn: 'Preposition «к» («toward / to») always governs the Dative case.',
    ruleRu: 'Предлог «к» всегда требует дательного падежа.',
    ruleZh: '前置词 «к»（朝向 / 到……那里）固定支配与格。',
  },
  ко: {
    caseEn: 'Dative Case',
    caseRu: 'Дательный падеж',
    caseZh: '与格',
    ruleEn: 'Preposition «ко» («toward / to») always governs the Dative case.',
    ruleRu: 'Предлог «ко» всегда требует дательного падежа.',
    ruleZh: '前置词 «ко»（朝向）固定支配与格。',
  },
  по: {
    caseEn: 'Dative Case',
    caseRu: 'Дательный падеж',
    caseZh: '与格',
    ruleEn: 'Preposition «по» («along / according to») typically governs the Dative case.',
    ruleRu: 'Предлог «по» обычно управляет дательным падежом.',
    ruleZh: '前置词 «по»（沿着 / 按照）通常支配与格。',
  },
  через: {
    caseEn: 'Accusative Case',
    caseRu: 'Винительный падеж',
    caseZh: '宾格',
    ruleEn: 'Preposition «че́рез» («through») always governs the Accusative case.',
    ruleRu: 'Предлог «че́рез» всегда требует винительного падежа.',
    ruleZh: '前置词 «че́рез»（经过 / 藉着）固定支配宾格。',
  },
  о: {
    caseEn: 'Prepositional Case',
    caseRu: 'Предложный падеж',
    caseZh: '前置格',
    ruleEn: 'Preposition «о» («about / concerning») governs the Prepositional case.',
    ruleRu: 'Предлог «о» требует предложного падежа.',
    ruleZh: '前置词 «о»（关于）支配前置格。',
  },
  об: {
    caseEn: 'Prepositional Case',
    caseRu: 'Предложный падеж',
    caseZh: '前置格',
    ruleEn: 'Preposition «об» («about») governs the Prepositional case.',
    ruleRu: 'Предлог «об» требует предложного падежа.',
    ruleZh: '前置词 «об»（关于）支配前置格。',
  },
  перед: {
    caseEn: 'Instrumental Case',
    caseRu: 'Творительный падеж',
    caseZh: '工具格',
    ruleEn: 'Preposition «пе́ред» («before / in front of») governs the Instrumental case.',
    ruleRu: 'Предлог «пе́ред» требует творительного падежа.',
    ruleZh: '前置词 «пе́ред»（在……面前）支配工具格。',
  },
  над: {
    caseEn: 'Instrumental Case',
    caseRu: 'Творительный падеж',
    caseZh: '工具格',
    ruleEn: 'Preposition «над» («above / over») governs the Instrumental case.',
    ruleRu: 'Предлог «над» требует творительного падежа.',
    ruleZh: '前置词 «над»（在……之上）支配工具格。',
  },
  под: {
    caseEn: 'Instrumental / Accusative',
    caseRu: 'Творительный / Винительный падеж',
    caseZh: '工具格 / 宾格',
    ruleEn: 'Preposition «под» («under») governs Instrumental (static) or Accusative (direction).',
    ruleRu: 'Предлог «под» требует творительного (где?) или винительного (куда?).',
    ruleZh: '前置词 «под»（在……之下）接工具格表位置，接宾格表方向。',
  },
  между: {
    caseEn: 'Instrumental Case',
    caseRu: 'Творительный падеж',
    caseZh: '工具格',
    ruleEn: 'Preposition «ме́жду» («between / among») governs the Instrumental case.',
    ruleRu: 'Предлог «ме́жду» требует творительного падежа.',
    ruleZh: '前置词 «ме́жду»（在……之间）支配工具格。',
  },
};

function findPreviousWord(targetClean: string, sentence: string): string {
  const words = (stripStress(sentence).match(/[а-яА-ЯёЁ]+/g) || []).map((w) => w.toLowerCase());
  const norm = stripStress(targetClean).toLowerCase();
  const idx = words.indexOf(norm);
  return idx > 0 ? words[idx - 1] : '';
}

/**
 * Pure contextual grammar analyzer for WordInspectorSheet.
 * Explains WHY a Russian ending appears in this verse and builds a mini declension/conjugation table.
 */
export function analyzeRussianWordForm(word: string, sentence: string): WordMorphologyDetail {
  const clean = stripStress(word).trim();
  const lower = clean.toLowerCase();
  const stressed = addRussianStress(clean);
  const syllables = splitRussianSyllables(stressed);
  const prev = findPreviousWord(clean, sentence);
  const prepRule = PREP_EXPLANATIONS[prev];

  // 1. Exact match in curated Biblical paradigms
  for (const lemma of Object.values(BIBLICAL_PARADIGMS)) {
    const hit = lemma.forms[lower];
    if (hit) {
      return {
        posEn: lemma.posEn,
        posRu: lemma.posRu,
        posZh: lemma.posZh,
        caseOrTenseEn: hit.caseEn,
        caseOrTenseRu: hit.caseRu,
        caseOrTenseZh: hit.caseZh,
        whyHereEn: prepRule
          ? `${prepRule.ruleEn} Here «${clean}» appears in ${hit.caseEn}.`
          : `Used here in ${hit.caseEn} (${hit.hint}).`,
        whyHereRu: prepRule
          ? `${prepRule.ruleRu} Здесь «${clean}» стоит в форме: ${hit.caseRu}.`
          : `Здесь используется форма: ${hit.caseRu} (${hit.hintRu}).`,
        whyHereZh: prepRule
          ? `${prepRule.ruleZh} 此处 «${clean}» 为：${hit.caseZh}。`
          : `此处词形为 ${hit.caseZh}（${hit.hintZh}）。`,
        syllables,
        paradigmTitle: lemma.paradigmTitle,
        paradigmTitleRu: lemma.paradigmTitleRu,
        paradigmTitleZh: lemma.paradigmTitleZh,
        paradigm: Object.values(lemma.forms).map((f) => ({
          label: f.caseEn,
          labelRu: f.caseRu,
          labelZh: f.caseZh,
          form: f.form,
          hint: f.hint,
          hintRu: f.hintRu,
          hintZh: f.hintZh,
        })),
      };
    }
  }

  // 1b. Full Biblical pymorphy3 morphological lookup (16,000 Biblical wordforms)
  const nlpMorph = getRuMorph(clean);
  if (nlpMorph) {
    const featEn = nlpMorph.featLabelEn || 'Base / Context Form';
    const featRu = nlpMorph.featLabelRu || 'Начальная / контекстная форма';
    const featZh = nlpMorph.featLabelZh || '基本 / 语境词形';
    return {
      posEn: nlpMorph.posEn,
      posRu: nlpMorph.posRu,
      posZh: nlpMorph.posZh,
      caseOrTenseEn: featEn,
      caseOrTenseRu: featRu,
      caseOrTenseZh: featZh,
      whyHereEn: prepRule
        ? `${prepRule.ruleEn} Dictionary lemma: «${nlpMorph.lemma}» (${featEn}).`
        : `Dictionary lemma: «${nlpMorph.lemma}» · ${featEn}.`,
      whyHereRu: prepRule
        ? `${prepRule.ruleRu} Словарная форма: «${nlpMorph.lemma}» (${featRu}).`
        : `Начальная форма: «${nlpMorph.lemma}» · ${featRu}.`,
      whyHereZh: prepRule
        ? `${prepRule.ruleZh} 词典原形：«${nlpMorph.lemma}»（${featZh}）。`
        : `词典原形：«${nlpMorph.lemma}» · ${featZh}。`,
      syllables,
      paradigmTitle: '',
      paradigmTitleRu: '',
      paradigmTitleZh: '',
      paradigm: [],
    };
  }

  // 2. Suffix-based morphological analysis
  let posEn = 'Noun / Content Word';
  let posRu = 'Существительное / Знаменательное слово';
  let posZh = '名词 / 实词';
  let caseOrTenseEn = 'Base / Context Form';
  let caseOrTenseRu = 'Начальная / контекстная форма';
  let caseOrTenseZh = '基本 / 语境词形';
  let whyHereEn = prepRule
    ? `${prepRule.ruleEn}`
    : 'Notice the ending and vowel stress — Russian endings encode who does the action and to whom.';
  let whyHereRu = prepRule
    ? `${prepRule.ruleRu}`
    : 'Обратите внимание на окончание и ударение — русские окончания показывают роль слова в предложении.';
  let whyHereZh = prepRule
    ? `${prepRule.ruleZh}`
    : '注意词尾与重音位置——俄语词尾表明词在句中的语法角色。';
  const paradigm: ParadigmRow[] = [];

  if (/(ть|ться|ти|чь)$/.test(lower)) {
    posEn = 'Verb (Infinitive)';
    posRu = 'Глагол (инфинитив)';
    posZh = '动词（不定式）';
    caseOrTenseEn = 'Infinitive ("to ...")';
    caseOrTenseRu = 'Начальная форма (что делать?)';
    caseOrTenseZh = '不定式（原型）';
    whyHereEn = `The ending «-${lower.slice(-2)}» marks the dictionary infinitive form of a Russian verb.`;
    whyHereRu = `Окончание «-${lower.slice(-2)}» указывает на начальную (словарную) форму глагола.`;
    whyHereZh = `词尾 «-${lower.slice(-2)}» 表示俄语动词的词典不定式原形。`;
  } else if (/(ешь|ёшь|ишь|ет|ёт|ит|ем|ём|им|ете|ёте|ите|ут|ют|ат|ят)$/.test(lower)) {
    posEn = 'Verb (Present / Future)';
    posRu = 'Глагол (наст. / буд. время)';
    posZh = '动词（现在时 / 将来时）';
    if (/(ите|ете|ёте)$/.test(lower)) {
      caseOrTenseEn = '2nd Person Plural / Imperative';
      caseOrTenseRu = '2-е лицо мн. ч. / Повелительное';
      caseOrTenseZh = '第二人称复数 / 命令式';
      whyHereEn = 'Ending «-ите / -ете» addresses a group ("you all") or gives a plural invitation/command.';
      whyHereRu = 'Окончание «-ите / -ете» обращается к группе людей («вы») или выражает призыв.';
      whyHereZh = '词尾 «-ите / -ете» 用于对众人（你们）说话或发出邀请/命令。';
    } else if (/(ут|ют|ат|ят)$/.test(lower)) {
      caseOrTenseEn = '3rd Person Plural ("they")';
      caseOrTenseRu = '3-е лицо мн. ч. («они»)';
      caseOrTenseZh = '第三人称复数（他们）';
      whyHereEn = 'Ending «-ут/-ют/-ат/-ят» agrees with a plural subject ("they").';
      whyHereRu = 'Окончание «-ут/-ют/-ат/-ят» согласуется с подлежащим во множественном числе («они»).';
      whyHereZh = '词尾 «-ут/-ют/-ат/-ят» 与复数主语“他们”保持人称数一致。';
    } else if (/(ет|ёт|ит)$/.test(lower)) {
      caseOrTenseEn = '3rd Person Singular ("he/she/it")';
      caseOrTenseRu = '3-е лицо ед. ч. («он/она»)';
      caseOrTenseZh = '第三人称单数（他/她/它）';
      whyHereEn = 'Ending «-ет/-ит» agrees with a singular subject ("he / she / it").';
      whyHereRu = 'Окончание «-ет/-ит» согласуется с подлежащим в единственном числе.';
      whyHereZh = '词尾 «-ет/-ит» 与单数第三人称主语一致。';
    } else {
      caseOrTenseEn = 'Conjugated Present/Future';
      caseOrTenseRu = 'Личная форма наст./буд. вр.';
      caseOrTenseZh = '现在/将来时人称变位';
      whyHereEn = 'Verb ending matches the person and number of the subject.';
      whyHereRu = 'Окончание глагола показывает лицо и число действующего лица.';
      whyHereZh = '动词词尾与主语的人称和单复数保持一致。';
    }
  } else if (/(лся|лась|лось|лись|ал|ял|ил|ел|ала|ила|ела|али|или|ели)$/.test(lower) && lower.length > 3) {
    posEn = 'Verb (Past Tense)';
    posRu = 'Глагол (прошедшее время)';
    posZh = '动词（过去时）';
    if (/(ла|лась)$/.test(lower)) {
      caseOrTenseEn = 'Past Feminine Singular';
      caseOrTenseRu = 'Прош. вр., жен. род';
      caseOrTenseZh = '过去时阴性单数';
      whyHereEn = 'Past-tense suffix «-л-» + «-а» agrees with a feminine subject.';
      whyHereRu = 'Суффикс «-л-» и окончание «-а» согласуются с женским родом.';
      whyHereZh = '过去时后缀 «-л-» 加词尾 «-а» 与阴性主语一致。';
    } else if (/(ло|лось)$/.test(lower)) {
      caseOrTenseEn = 'Past Neuter Singular';
      caseOrTenseRu = 'Прош. вр., ср. род';
      caseOrTenseZh = '过去时中性单数';
      whyHereEn = 'Past-tense suffix «-л-» + «-о» agrees with a neuter subject.';
      whyHereRu = 'Суффикс «-л-» и окончание «-о» согласуются со средним родом.';
      whyHereZh = '过去时后缀 «-л-» 加词尾 «-о» 与中性主语一致。';
    } else if (/(ли|лись)$/.test(lower)) {
      caseOrTenseEn = 'Past Plural';
      caseOrTenseRu = 'Прош. вр., мн. ч.';
      caseOrTenseZh = '过去时复数';
      whyHereEn = 'Past-tense suffix «-л-» + «-и» agrees with a plural subject.';
      whyHereRu = 'Суффикс «-л-» и окончание «-и» согласуются со множественным числом.';
      whyHereZh = '过去时后缀 «-л-» 加词尾 «-и» 与复数主语一致。';
    } else {
      caseOrTenseEn = 'Past Masculine Singular';
      caseOrTenseRu = 'Прош. вр., муж. род';
      caseOrTenseZh = '过去时阳性单数';
      whyHereEn = 'Past-tense suffix «-л» agrees with a masculine singular subject.';
      whyHereRu = 'Суффикс «-л» согласуется с мужским родом в единственном числе.';
      whyHereZh = '过去时后缀 «-л» 与阳性单数主语一致。';
    }
  } else if (/(ому|ему|ого|его|ыми|ими|ым|им|ых|их|ый|ий|ой|ая|яя|ое|ее|ые|ие)$/.test(lower) && lower.length > 4) {
    posEn = 'Adjective / Participle';
    posRu = 'Прилагательное / Причастие';
    posZh = '形容词 / 分词';
    if (/(ого|его)$/.test(lower)) {
      caseOrTenseEn = 'Genitive / Accusative (m./n.)';
      caseOrTenseRu = 'Род. / Винит. (муж./ср. р.)';
      caseOrTenseZh = '属格 / 宾格（阳性/中性）';
    } else if (/(ому|ему)$/.test(lower)) {
      caseOrTenseEn = 'Dative (m./n.)';
      caseOrTenseRu = 'Дательный (муж./ср. р.)';
      caseOrTenseZh = '与格（阳性/中性）';
    } else if (/(ыми|ими)$/.test(lower)) {
      caseOrTenseEn = 'Instrumental Plural';
      caseOrTenseRu = 'Творительный мн. ч.';
      caseOrTenseZh = '工具格复数';
    } else if (/(ых|их)$/.test(lower)) {
      caseOrTenseEn = 'Genitive / Prepositional Plural';
      caseOrTenseRu = 'Род. / Предл. мн. ч.';
      caseOrTenseZh = '属格 / 前置格复数';
    } else if (/(ая|яя)$/.test(lower)) {
      caseOrTenseEn = 'Nominative Feminine';
      caseOrTenseRu = 'Именительный жен. р.';
      caseOrTenseZh = '主格阴性';
    } else if (/(ое|ее)$/.test(lower)) {
      caseOrTenseEn = 'Nominative / Accusative Neuter';
      caseOrTenseRu = 'Имен. / Винит. ср. р.';
      caseOrTenseZh = '主格 / 宾格中性';
    } else if (/(ые|ие)$/.test(lower)) {
      caseOrTenseEn = 'Nominative / Accusative Plural';
      caseOrTenseRu = 'Имен. / Винит. мн. ч.';
      caseOrTenseZh = '主格 / 宾格复数';
    } else {
      caseOrTenseEn = 'Nominative Masculine';
      caseOrTenseRu = 'Именительный муж. р.';
      caseOrTenseZh = '主格阳性';
    }
    whyHereEn = prepRule
      ? `${prepRule.ruleEn} Adjective ending agrees in case, gender, and number with its noun.`
      : `Adjective ending signals ${caseOrTenseEn} agreement with the noun it describes.`;
    whyHereRu = prepRule
      ? `${prepRule.ruleRu} Окончание прилагательного согласуется с существительным.`
      : `Окончание показывает согласование с существительным (${caseOrTenseRu}).`;
    whyHereZh = prepRule
      ? `${prepRule.ruleZh} 形容词词尾与所修饰名词保持性、数、格一致。`
      : `形容词词尾标明其与名词在「${caseOrTenseZh}」上的一致。`;
  } else if (/(ами|ями)$/.test(lower) && lower.length > 4) {
    posEn = 'Noun (Plural)';
    posRu = 'Существительное (мн. ч.)';
    posZh = '名词（复数）';
    caseOrTenseEn = 'Instrumental Plural';
    caseOrTenseRu = 'Творительный падеж мн. ч.';
    caseOrTenseZh = '复数工具格';
    whyHereEn = 'Ending «-ами / -ями» always marks Instrumental plural ("with / by means of ...").';
    whyHereRu = 'Окончание «-ами / -ями» всегда указывает на творительный падеж мн. ч. («кем? чем?»).';
    whyHereZh = '词尾 «-ами / -ями» 固定标记复数工具格（表示“用…… / 同……”）。';
  } else if (/(ах|ях)$/.test(lower) && lower.length > 4) {
    posEn = 'Noun (Plural)';
    posRu = 'Существительное (мн. ч.)';
    posZh = '名词（复数）';
    caseOrTenseEn = 'Prepositional Plural';
    caseOrTenseRu = 'Предложный падеж мн. ч.';
    caseOrTenseZh = '复数前置格';
    whyHereEn = 'Ending «-ах / -ях» marks Prepositional plural ("in / on / about ...").';
    whyHereRu = 'Окончание «-ах / -ях» обозначает предложный падеж мн. ч. («в / на / о ...»).';
    whyHereZh = '词尾 «-ах / -ях» 标记复数前置格（表示“在……里 / 关于……”）。';
  } else if (/(ам|ям)$/.test(lower) && lower.length > 4) {
    posEn = 'Noun (Plural)';
    posRu = 'Существительное (мн. ч.)';
    posZh = '名词（复数）';
    caseOrTenseEn = 'Dative Plural';
    caseOrTenseRu = 'Дательный падеж мн. ч.';
    caseOrTenseZh = '复数与格';
    whyHereEn = 'Ending «-ам / -ям» marks Dative plural ("to / toward ...").';
    whyHereRu = 'Окончание «-ам / -ям» обозначает дательный падеж мн. ч. («к / кому? чему?»).';
    whyHereZh = '词尾 «-ам / -ям» 标记复数与格（表示“向 / 给予……”）。';
  } else if (/(ом|ем|ём|ой|ей|ью)$/.test(lower) && lower.length > 3) {
    posEn = 'Noun / Pronoun';
    posRu = 'Существительное / Местоимение';
    posZh = '名词 / 代词';
    caseOrTenseEn = 'Instrumental Singular';
    caseOrTenseRu = 'Творительный падеж ед. ч.';
    caseOrTenseZh = '单数工具格';
    whyHereEn = prepRule
      ? `${prepRule.ruleEn} The Instrumental ending shows accompaniment or means.`
      : 'Ending «-ом / -ем / -ой / -ью» typically marks the Instrumental case ("with / by").';
    whyHereRu = prepRule
      ? `${prepRule.ruleRu} Творительный падеж выражает инструмент или сопровождение.`
      : 'Окончание «-ом / -ем / -ой / -ью» обычно указывает на творительный падеж («кем? чем?»).';
    whyHereZh = prepRule
      ? `${prepRule.ruleZh} 工具格词尾表示伴随或手段。`
      : '词尾 «-ом / -ем / -ой / -ью» 通常标记单数工具格（“用 / 藉着 / 同”）。';
  } else if (prepRule) {
    caseOrTenseEn = prepRule.caseEn;
    caseOrTenseRu = prepRule.caseRu;
    caseOrTenseZh = prepRule.caseZh;
    whyHereEn = prepRule.ruleEn;
    whyHereRu = prepRule.ruleRu;
    whyHereZh = prepRule.ruleZh;
  }

  return {
    posEn,
    posRu,
    posZh,
    caseOrTenseEn,
    caseOrTenseRu,
    caseOrTenseZh,
    whyHereEn,
    whyHereRu,
    whyHereZh,
    syllables,
    paradigmTitle: '',
    paradigmTitleRu: '',
    paradigmTitleZh: '',
    paradigm,
  };
}

export interface RussianDiffToken {
  word: string;
  changed: boolean;
}

/**
 * Compares two Russian Bible translations (e.g. modern BTI vs classic SYNOD/NRT)
 * and marks words in the secondary translation that differ from the primary translation.
 */
export function diffRussianVerses(primaryRu: string, secondaryRu: string): RussianDiffToken[] {
  const primarySet = new Set(
    (stripStress(primaryRu).toLowerCase().match(/[а-яё]+/g) || []).map((w) => w.replace(/ё/g, 'е'))
  );
  const rawTokens = secondaryRu.split(/(\s+)/);
  return rawTokens.map((piece) => {
    const letters = stripStress(piece).toLowerCase().replace(/[^а-яё]/g, '').replace(/ё/g, 'е');
    if (!letters) return {word: piece, changed: false};
    return {
      word: piece,
      changed: !primarySet.has(letters),
    };
  });
}

/** Generates Anki-compatible tab-separated (.tsv) deck from SRS cards */
export function buildAnkiTsv(cards: SrsCard[]): string {
  const esc = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim();
  const header = '#separator:tab\n#html:false\n#columns:Front\tTransliteration\tBack\tReference\tTags\n';
  const rows = cards.map((c) => {
    const stressed = applyStressToSentence(c.frontRu);
    const translit = transliterateRussian(c.frontRu);
    const ref = c.contextRef || 'Scripture';
    const tags = `slovo ${c.type}${c.strongs ? ` ${c.strongs}` : ''}`;
    return [esc(stressed), esc(translit), esc(c.backTranslation), esc(ref), esc(tags)].join('\t');
  });
  return header + rows.join('\n') + '\n';
}

/** Counts Russian vowel syllables in a word */
export function countRussianSyllables(word: string): number {
  return (stripStress(word).match(VOWELS_GLOBAL) || []).length;
}
