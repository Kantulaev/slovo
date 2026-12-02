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
  form: string;
  hint: string;
}

export interface WordMorphologyDetail {
  posEn: string;
  caseOrTenseEn: string;
  whyHereEn: string;
  syllables: string;
  paradigmTitle: string;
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
  paradigmTitle: string;
  forms: Record<string, {caseEn: string; form: string; hint: string}>;
}

const BIBLICAL_PARADIGMS: Record<string, KnownLemmaParadigm> = {
  слово: {
    posEn: 'Neuter Noun',
    paradigmTitle: 'Declension of сло́во (Word)',
    forms: {
      слово: {caseEn: 'Nominative / Accusative sg.', form: 'сло́во', hint: 'Subject or direct object'},
      слова: {caseEn: 'Genitive sg. / Nom-Acc pl.', form: 'сло́ва / слова́', hint: 'of a word / words'},
      слову: {caseEn: 'Dative sg.', form: 'сло́ву', hint: 'to / toward the word'},
      словом: {caseEn: 'Instrumental sg.', form: 'сло́вом', hint: 'by / with the word'},
      слове: {caseEn: 'Prepositional sg.', form: 'сло́ве', hint: 'in / about the word'},
      словам: {caseEn: 'Dative pl.', form: 'слова́м', hint: 'to words'},
      словами: {caseEn: 'Instrumental pl.', form: 'слова́ми', hint: 'with words'},
      словах: {caseEn: 'Prepositional pl.', form: 'слова́х', hint: 'in words'},
    },
  },
  бог: {
    posEn: 'Masculine Noun',
    paradigmTitle: 'Declension of Бог (God)',
    forms: {
      бог: {caseEn: 'Nominative sg.', form: 'Бог', hint: 'Subject'},
      бога: {caseEn: 'Genitive / Accusative sg.', form: 'Бо́га', hint: 'of God / God (object)'},
      богу: {caseEn: 'Dative sg.', form: 'Бо́гу', hint: 'to God'},
      богом: {caseEn: 'Instrumental sg.', form: 'Бо́гом', hint: 'with / by God'},
      боге: {caseEn: 'Prepositional sg.', form: 'Бо́ге', hint: 'in / about God'},
      боже: {caseEn: 'Vocative', form: 'Бо́же', hint: 'O God! (direct prayer)'},
    },
  },
  любовь: {
    posEn: 'Feminine Noun (3rd decl.)',
    paradigmTitle: 'Declension of любо́вь (Love)',
    forms: {
      любовь: {caseEn: 'Nominative / Accusative sg.', form: 'любо́вь', hint: 'Subject / object'},
      любви: {caseEn: 'Genitive / Dative / Prepositional sg.', form: 'любви́', hint: 'of / to / in love'},
      любовью: {caseEn: 'Instrumental sg.', form: 'любо́вью', hint: 'with love'},
    },
  },
  свет: {
    posEn: 'Masculine Noun',
    paradigmTitle: 'Declension of свет (Light)',
    forms: {
      свет: {caseEn: 'Nominative / Accusative sg.', form: 'свет', hint: 'light (subject/object)'},
      света: {caseEn: 'Genitive sg.', form: 'све́та', hint: 'of light'},
      свету: {caseEn: 'Dative sg.', form: 'све́ту', hint: 'to the light'},
      светом: {caseEn: 'Instrumental sg.', form: 'све́том', hint: 'by / with light'},
      свете: {caseEn: 'Prepositional sg.', form: 'све́те', hint: 'in the light'},
    },
  },
  мир: {
    posEn: 'Masculine Noun',
    paradigmTitle: 'Declension of мир (Peace / World)',
    forms: {
      мир: {caseEn: 'Nominative / Accusative sg.', form: 'мир', hint: 'peace / world'},
      мира: {caseEn: 'Genitive sg.', form: 'ми́ра', hint: 'of peace / of the world'},
      миру: {caseEn: 'Dative sg.', form: 'ми́ру', hint: 'to the world / peace'},
      миром: {caseEn: 'Instrumental sg.', form: 'ми́ром', hint: 'with peace'},
      мире: {caseEn: 'Prepositional sg.', form: 'ми́ре', hint: 'in the world / in peace'},
    },
  },
  сердце: {
    posEn: 'Neuter Noun',
    paradigmTitle: 'Declension of се́рдце (Heart)',
    forms: {
      сердце: {caseEn: 'Nominative / Accusative sg.', form: 'се́рдце', hint: 'heart'},
      сердца: {caseEn: 'Genitive sg. / Nom-Acc pl.', form: 'се́рдца / сердца́', hint: 'of the heart / hearts'},
      сердцу: {caseEn: 'Dative sg.', form: 'се́рдцу', hint: 'to the heart'},
      сердцем: {caseEn: 'Instrumental sg.', form: 'се́рдцем', hint: 'with the heart'},
      сердцах: {caseEn: 'Prepositional pl.', form: 'сердца́х', hint: 'in hearts'},
    },
  },
  жизнь: {
    posEn: 'Feminine Noun (3rd decl.)',
    paradigmTitle: 'Declension of жизнь (Life)',
    forms: {
      жизнь: {caseEn: 'Nominative / Accusative sg.', form: 'жизнь', hint: 'life'},
      жизни: {caseEn: 'Gen / Dat / Prep sg.', form: 'жи́зни', hint: 'of / to / in life'},
      жизнью: {caseEn: 'Instrumental sg.', form: 'жи́знью', hint: 'with life'},
    },
  },
  глаз: {
    posEn: 'Masculine Noun',
    paradigmTitle: 'Declension of глаз (Eye)',
    forms: {
      глаз: {caseEn: 'Nominative / Accusative sg.', form: 'глаз', hint: 'one eye'},
      глаза: {caseEn: 'Nom/Acc pl. (глаза́) or Gen sg. (гла́за)', form: 'глаза́ / гла́за', hint: 'eyes / of an eye'},
      глазам: {caseEn: 'Dative pl.', form: 'глаза́м', hint: 'to the eyes'},
      глазами: {caseEn: 'Instrumental pl.', form: 'глаза́ми', hint: 'with the eyes'},
      глазах: {caseEn: 'Prepositional pl.', form: 'глаза́х', hint: 'in the eyes'},
    },
  },
  рука: {
    posEn: 'Feminine Noun',
    paradigmTitle: 'Declension of рука́ (Hand)',
    forms: {
      рука: {caseEn: 'Nominative sg.', form: 'рука́', hint: 'hand'},
      руки: {caseEn: 'Gen sg. (руки́) / Nom-Acc pl. (ру́ки)', form: 'руки́ / ру́ки', hint: 'of the hand / hands'},
      руку: {caseEn: 'Accusative sg.', form: 'ру́ку', hint: 'hand (object)'},
      руке: {caseEn: 'Dative / Prepositional sg.', form: 'руке́', hint: 'in / to the hand'},
      рукой: {caseEn: 'Instrumental sg.', form: 'руко́й', hint: 'by / with the hand'},
      руках: {caseEn: 'Prepositional pl.', form: 'рука́х', hint: 'in hands'},
    },
  },
  любить: {
    posEn: 'Verb (Imperfective)',
    paradigmTitle: 'Conjugation of люби́ть (To love)',
    forms: {
      любить: {caseEn: 'Infinitive', form: 'люби́ть', hint: 'to love'},
      люблю: {caseEn: '1st sg. Present', form: 'люблю́', hint: 'I love'},
      любишь: {caseEn: '2nd sg. Present', form: 'лю́бишь', hint: 'you love'},
      любит: {caseEn: '3rd sg. Present', form: 'лю́бит', hint: 'he/she loves'},
      любим: {caseEn: '1st pl. Present', form: 'лю́бим', hint: 'we love'},
      любите: {caseEn: '2nd pl. (лю́бите) / Imperative (люби́те)', form: 'лю́бите / люби́те', hint: 'you love / Love!'},
      любят: {caseEn: '3rd pl. Present', form: 'лю́бят', hint: 'they love'},
      любил: {caseEn: 'Past Masculine', form: 'люби́л', hint: 'loved'},
    },
  },
  быть: {
    posEn: 'Verb (To be)',
    paradigmTitle: 'Core Forms of быть (To be)',
    forms: {
      быть: {caseEn: 'Infinitive', form: 'быть', hint: 'to be'},
      был: {caseEn: 'Past Masculine', form: 'был', hint: 'was (m.)'},
      была: {caseEn: 'Past Feminine', form: 'была́', hint: 'was (f.)'},
      было: {caseEn: 'Past Neuter', form: 'бы́ло', hint: 'was (n.)'},
      были: {caseEn: 'Past Plural', form: 'бы́ли', hint: 'were'},
      будет: {caseEn: '3rd sg. Future', form: 'бу́дет', hint: 'will be'},
      будут: {caseEn: '3rd pl. Future', form: 'бу́дут', hint: 'will be (pl.)'},
    },
  },
  иисус: {
    posEn: 'Proper Noun (Masculine)',
    paradigmTitle: 'Declension of Иису́с (Jesus)',
    forms: {
      иисус: {caseEn: 'Nominative sg.', form: 'Иису́с', hint: 'Jesus (subject)'},
      иисуса: {caseEn: 'Genitive / Accusative sg.', form: 'Иису́са', hint: 'of Jesus / Jesus (object)'},
      иисусу: {caseEn: 'Dative sg.', form: 'Иису́су', hint: 'to Jesus'},
      иисусом: {caseEn: 'Instrumental sg.', form: 'Иису́сом', hint: 'with Jesus'},
      иисусе: {caseEn: 'Prepositional sg.', form: 'Иису́се', hint: 'in / about Jesus'},
    },
  },
};

const PREP_EXPLANATIONS: Record<string, {caseEn: string; ruleEn: string}> = {
  в: {caseEn: 'Prepositional / Accusative', ruleEn: 'Preposition «в» marks location (in, Prepositional) or motion into (Accusative).'},
  во: {caseEn: 'Prepositional / Accusative', ruleEn: 'Preposition «во» (variant of «в») marks location or direction.'},
  на: {caseEn: 'Accusative / Prepositional', ruleEn: 'Preposition «на» takes Accusative for motion onto/toward, or Prepositional for resting on.'},
  с: {caseEn: 'Instrumental / Genitive', ruleEn: 'Preposition «с» means «with» (Instrumental) or «from» (Genitive).'},
  со: {caseEn: 'Instrumental / Genitive', ruleEn: 'Preposition «со» (variant of «с») means «with» or «from».'},
  от: {caseEn: 'Genitive Case', ruleEn: 'Preposition «от» («from / of») always governs the Genitive case.'},
  из: {caseEn: 'Genitive Case', ruleEn: 'Preposition «из» («out of / from») always governs the Genitive case.'},
  без: {caseEn: 'Genitive Case', ruleEn: 'Preposition «без» («without») always governs the Genitive case.'},
  для: {caseEn: 'Genitive Case', ruleEn: 'Preposition «для» («for») always governs the Genitive case.'},
  у: {caseEn: 'Genitive Case', ruleEn: 'Preposition «у» («by / at / possessing») always governs the Genitive case.'},
  до: {caseEn: 'Genitive Case', ruleEn: 'Preposition «до» («until / up to») always governs the Genitive case.'},
  к: {caseEn: 'Dative Case', ruleEn: 'Preposition «к» («toward / to») always governs the Dative case.'},
  ко: {caseEn: 'Dative Case', ruleEn: 'Preposition «ко» («toward / to») always governs the Dative case.'},
  по: {caseEn: 'Dative Case', ruleEn: 'Preposition «по» («along / according to») typically governs the Dative case.'},
  через: {caseEn: 'Accusative Case', ruleEn: 'Preposition «че́рез» («through») always governs the Accusative case.'},
  о: {caseEn: 'Prepositional Case', ruleEn: 'Preposition «о» («about / concerning») governs the Prepositional case.'},
  об: {caseEn: 'Prepositional Case', ruleEn: 'Preposition «об» («about») governs the Prepositional case.'},
  перед: {caseEn: 'Instrumental Case', ruleEn: 'Preposition «пе́ред» («before / in front of») governs the Instrumental case.'},
  над: {caseEn: 'Instrumental Case', ruleEn: 'Preposition «над» («above / over») governs the Instrumental case.'},
  под: {caseEn: 'Instrumental / Accusative', ruleEn: 'Preposition «под» («under») governs Instrumental (static) or Accusative (direction).'},
  между: {caseEn: 'Instrumental Case', ruleEn: 'Preposition «ме́жду» («between / among») governs the Instrumental case.'},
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
        caseOrTenseEn: hit.caseEn,
        whyHereEn: prepRule
          ? `${prepRule.ruleEn} Here «${clean}» appears in ${hit.caseEn}.`
          : `Used here in ${hit.caseEn} (${hit.hint}).`,
        syllables,
        paradigmTitle: lemma.paradigmTitle,
        paradigm: Object.values(lemma.forms).map((f) => ({
          label: f.caseEn,
          form: f.form,
          hint: f.hint,
        })),
      };
    }
  }

  // 1b. Full Biblical pymorphy3 morphological lookup (16,000 Biblical wordforms)
  const nlpMorph = getRuMorph(clean);
  if (nlpMorph) {
    const featSummary = nlpMorph.featLabelEn || 'Base / Context Form';
    return {
      posEn: nlpMorph.posEn,
      caseOrTenseEn: featSummary,
      whyHereEn: prepRule
        ? `${prepRule.ruleEn} Dictionary lemma: «${nlpMorph.lemma}» (${featSummary}).`
        : `Dictionary lemma: «${nlpMorph.lemma}» · ${featSummary}.`,
      syllables,
      paradigmTitle: '',
      paradigm: [],
    };
  }

  // 2. Suffix-based morphological analysis
  let posEn = 'Noun / Content Word';
  let caseOrTenseEn = 'Base / Context Form';
  let whyHereEn = prepRule
    ? `${prepRule.ruleEn}`
    : 'Notice the ending and vowel stress — Russian endings encode who does the action and to whom.';
  const paradigm: ParadigmRow[] = [];

  if (/(ть|ться|ти|чь)$/.test(lower)) {
    posEn = 'Verb (Infinitive)';
    caseOrTenseEn = 'Infinitive ("to ...")';
    whyHereEn = `The ending «-${lower.slice(-2)}» marks the dictionary infinitive form of a Russian verb.`;
  } else if (/(ешь|ёшь|ишь|ет|ёт|ит|ем|ём|им|ете|ёте|ите|ут|ют|ат|ят)$/.test(lower)) {
    posEn = 'Verb (Present / Future)';
    if (/(ите|ете|ёте)$/.test(lower)) {
      caseOrTenseEn = '2nd Person Plural / Imperative';
      whyHereEn = 'Ending «-ите / -ете» addresses a group ("you all") or gives a plural invitation/command.';
    } else if (/(ут|ют|ат|ят)$/.test(lower)) {
      caseOrTenseEn = '3rd Person Plural ("they")';
      whyHereEn = 'Ending «-ут/-ют/-ат/-ят» agrees with a plural subject ("they").';
    } else if (/(ет|ёт|ит)$/.test(lower)) {
      caseOrTenseEn = '3rd Person Singular ("he/she/it")';
      whyHereEn = 'Ending «-ет/-ит» agrees with a singular subject ("he / she / it").';
    } else {
      caseOrTenseEn = 'Conjugated Present/Future';
      whyHereEn = 'Verb ending matches the person and number of the subject.';
    }
  } else if (/(лся|лась|лось|лись|ал|ял|ил|ел|ала|ила|ела|али|или|ели)$/.test(lower) && lower.length > 3) {
    posEn = 'Verb (Past Tense)';
    if (/(ла|лась)$/.test(lower)) {
      caseOrTenseEn = 'Past Feminine Singular';
      whyHereEn = 'Past-tense suffix «-л-» + «-а» agrees with a feminine subject.';
    } else if (/(ло|лось)$/.test(lower)) {
      caseOrTenseEn = 'Past Neuter Singular';
      whyHereEn = 'Past-tense suffix «-л-» + «-о» agrees with a neuter subject.';
    } else if (/(ли|лись)$/.test(lower)) {
      caseOrTenseEn = 'Past Plural';
      whyHereEn = 'Past-tense suffix «-л-» + «-и» agrees with a plural subject.';
    } else {
      caseOrTenseEn = 'Past Masculine Singular';
      whyHereEn = 'Past-tense suffix «-л» agrees with a masculine singular subject.';
    }
  } else if (/(ому|ему|ого|его|ыми|ими|ым|им|ых|их|ый|ий|ой|ая|яя|ое|ее|ые|ие)$/.test(lower) && lower.length > 4) {
    posEn = 'Adjective / Participle';
    if (/(ого|его)$/.test(lower)) caseOrTenseEn = 'Genitive / Accusative (m./n.)';
    else if (/(ому|ему)$/.test(lower)) caseOrTenseEn = 'Dative (m./n.)';
    else if (/(ыми|ими)$/.test(lower)) caseOrTenseEn = 'Instrumental Plural';
    else if (/(ых|их)$/.test(lower)) caseOrTenseEn = 'Genitive / Prepositional Plural';
    else if (/(ая|яя)$/.test(lower)) caseOrTenseEn = 'Nominative Feminine';
    else if (/(ое|ее)$/.test(lower)) caseOrTenseEn = 'Nominative / Accusative Neuter';
    else if (/(ые|ие)$/.test(lower)) caseOrTenseEn = 'Nominative / Accusative Plural';
    else caseOrTenseEn = 'Nominative Masculine';
    whyHereEn = prepRule
      ? `${prepRule.ruleEn} Adjective ending agrees in case, gender, and number with its noun.`
      : `Adjective ending signals ${caseOrTenseEn} agreement with the noun it describes.`;
  } else if (/(ами|ями)$/.test(lower) && lower.length > 4) {
    posEn = 'Noun (Plural)';
    caseOrTenseEn = 'Instrumental Plural';
    whyHereEn = 'Ending «-ами / -ями» always marks Instrumental plural ("with / by means of ...").';
  } else if (/(ах|ях)$/.test(lower) && lower.length > 4) {
    posEn = 'Noun (Plural)';
    caseOrTenseEn = 'Prepositional Plural';
    whyHereEn = 'Ending «-ах / -ях» marks Prepositional plural ("in / on / about ...").';
  } else if (/(ам|ям)$/.test(lower) && lower.length > 4) {
    posEn = 'Noun (Plural)';
    caseOrTenseEn = 'Dative Plural';
    whyHereEn = 'Ending «-ам / -ям» marks Dative plural ("to / toward ...").';
  } else if (/(ом|ем|ём|ой|ей|ью)$/.test(lower) && lower.length > 3) {
    posEn = 'Noun / Pronoun';
    caseOrTenseEn = 'Instrumental Singular';
    whyHereEn = prepRule
      ? `${prepRule.ruleEn} The Instrumental ending shows accompaniment or means.`
      : 'Ending «-ом / -ем / -ой / -ью» typically marks the Instrumental case ("with / by").';
  } else if (prepRule) {
    caseOrTenseEn = prepRule.caseEn;
    whyHereEn = prepRule.ruleEn;
  }

  return {
    posEn,
    caseOrTenseEn,
    whyHereEn,
    syllables,
    paradigmTitle: '',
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
