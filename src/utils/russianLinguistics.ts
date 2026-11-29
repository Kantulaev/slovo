const ACUTE = '\u0301';
const RU_VOWELS = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/g;

const STRESS_DICT: Record<string, string> = {
  начале: 'нача́ле', сотворил: 'сотвори́л', небо: 'не́бо', землю: 'зе́млю', земля: 'земля́',
  сказал: 'сказа́л', будет: 'бу́дет', слово: 'сло́во', слова: 'слова́', бога: 'Бо́га',
  богу: 'Бо́гу', богом: 'Бо́гом', жизнь: 'жи́знь', жизни: 'жи́зни', человеков: 'челове́ков',
  человек: 'челове́к', светит: 'све́тит', сияет: 'сия́ет', объяла: 'объя́ла', поглотила: 'поглоти́ла',
  иисус: 'Иису́с', прослезился: 'прослези́лся', заплакал: 'запла́кал',
  всегда: 'всегда́', радуйтесь: 'ра́дуйтесь', непрестанно: 'непреста́нно', молитесь: 'моли́тесь',
  угашайте: 'угаша́йте', пророчества: 'проро́чества', пророчествами: 'проро́чествами',
  уничижайте: 'уничижа́йте', пренебрегайте: 'пренебрега́йте', любит: 'лю́бит',
  познал: 'позна́л', потому: 'потому́', любовь: 'любо́вь', любовью: 'любо́вью', никакой: 'никако́й',
  убивай: 'убива́й', кради: 'кради́', истина: 'и́стина', истину: 'и́стину', пастырь: 'па́стырь',
  добрый: 'до́брый', воскресение: 'воскресе́ние', благодать: 'благода́ть', господа: 'Го́спода',
  господь: 'Госпо́дь', нашего: 'на́шего', христа: 'Христа́', всеми: 'все́ми', вами: 'ва́ми',
  аминь: 'ами́нь', благословит: 'благослови́т', тебя: 'тебя́', сохранит: 'сохрани́т',
  блаженны: 'блаже́нны', нищие: 'ни́щие', духом: 'ду́хом', плачущие: 'пла́чущие', кроткие: 'кро́ткие',
  правды: 'пра́вды', милостивые: 'ми́лостивые', чистые: 'чи́стые', сердцем: 'се́рдцем',
  сердце: 'се́рдце', миротворцы: 'миротво́рцы', хвалите: 'хвали́те', отче: 'О́тче', небесах: 'небеса́х',
  насущный: 'насу́щный', вода: 'вода́', воды: 'воды́', хлеб: 'хле́б', время: 'вре́мя',
  мудрость: 'му́дрость', вера: 'ве́ра', веры: 'ве́ры', надежда: 'наде́жда', мир: 'ми́р',
  мира: 'ми́ра', свет: 'све́т', тьма: 'тьма́', тьме: 'тьме́', душа: 'душа́', души: 'души́',
  сила: 'си́ла', силы: 'си́лы', слава: 'сла́ва', славы: 'сла́вы', путь: 'пу́ть', пути: 'пути́',
  братия: 'бра́тия', бодрствуйте: 'бо́дрствуйте', стойте: 'сто́йте', будьте: 'бу́дьте',
  тверды: 'тве́рды', утешатся: 'уте́шатся', наследуют: 'насле́дуют', узрят: 'у́зрят',
  аллилуия: 'аллилу́ия', дышащее: 'ды́шащее', хвалит: 'хва́лит', просите: 'проси́те',
  ищите: 'ищи́те', стучите: 'стучи́те', откроют: 'откро́ют', придите: 'приди́те', покой: 'поко́й',
  страха: 'стра́ха', спасение: 'спасе́ние', прощение: 'проще́ние', творение: 'творе́ние',
  людей: 'люде́й', появился: 'появи́лся', делаете: 'де́лаете', делайте: 'де́лайте',
  озарит: 'озари́т', лицом: 'лицо́м', милостив: 'ми́лостив', дарует: 'дару́ет',
};

export function stripStress(word: string): string {
  return word.replace(/\u0301/g, '');
}

export function addRussianStress(word: string): string {
  const clean = stripStress(word);
  if (!/[а-яА-ЯёЁ]/.test(clean)) return clean;

  const lower = clean.toLowerCase();
  if (lower.includes('ё')) return clean;

  const vowelIndices: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (/[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/.test(clean[i])) vowelIndices.push(i);
  }
  if (vowelIndices.length <= 1) return clean;

  if (STRESS_DICT[lower]) {
    const dictWord = STRESS_DICT[lower];
    const acutePos = dictWord.indexOf(ACUTE);
    if (acutePos > 0) {
      const idx = acutePos - 1;
      return clean.slice(0, idx + 1) + ACUTE + clean.slice(idx + 1);
    }
  }

  let targetIdx = vowelIndices[Math.max(0, vowelIndices.length - 2)];
  if (/(ение|ание|ость|ите|айте|яйте)$/.test(lower)) {
    targetIdx = vowelIndices[Math.max(0, vowelIndices.length - 2)];
  } else if (/(овать|евать|ивать)$/.test(lower)) {
    targetIdx = vowelIndices[Math.max(0, vowelIndices.length - 1)];
  } else if (/(ого|его|ому|ему)$/.test(lower)) {
    targetIdx = vowelIndices[Math.max(0, vowelIndices.length - 2)];
  }

  return clean.slice(0, targetIdx + 1) + ACUTE + clean.slice(targetIdx + 1);
}

export function getStressedVowelIndex(word: string): number {
  const clean = stripStress(word);
  const yoIdx = clean.toLowerCase().indexOf('ё');
  if (yoIdx !== -1) return yoIdx;

  const stressed = addRussianStress(clean);
  const acutePos = stressed.indexOf(ACUTE);
  if (acutePos > 0) return acutePos - 1;

  for (let i = 0; i < clean.length; i++) {
    if (/[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/.test(clean[i])) return i;
  }
  return -1;
}

export function applyStressToSentence(text: string): string {
  return text.replace(/[а-яА-ЯёЁ]+/g, (w) => addRussianStress(w));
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
  accentText: string;
  noteRu: string;
}

const PRONOUNS = new Set(['я','ты','он','она','оно','мы','вы','они','меня','тебя','его','её','ее','нас','вас','их','мне','тебе','ему','ей','нам','вам','им','мой','твой','наш','ваш','свой','кто','что','тот','сей','все','всё','всякий','нем','нём','эта','этот']);
const CONJ_PREP = new Set(['и','а','но','или','да','чтобы','ибо','потому','если','как','в','во','на','с','со','к','ко','от','до','из','у','о','об','обо','по','за','для','при','под','над','пред','через','без','не','ни','же','ли']);

export function analyzeRussianGrammar(rawWord: string): GrammarHint {
  const w = stripStress(rawWord).toLowerCase();
  if (PRONOUNS.has(w)) {
    return {posRu: 'Местоимение', posEn: 'Pronoun', accentText: 'text-sky-700 dark:text-sky-300', noteRu: 'Указывает на лицо или предмет в речи.'};
  }
  if (CONJ_PREP.has(w)) {
    return {posRu: 'Служебное слово', posEn: 'Preposition / Conjunction', accentText: 'text-stone-600 dark:text-stone-400', noteRu: 'Связывает слова и задаёт падеж или логику фразы.'};
  }
  if (/(ть|ться|ешь|ишь|ет|ит|ут|ют|ат|ят|ите|айте|яйте|ил|ила|ило|или|ал|ала|али|ся)$/.test(w) && w.length > 3) {
    return {posRu: 'Глагол', posEn: 'Verb', accentText: 'text-[#145F57] dark:text-[#34B3A0]', noteRu: 'Обозначает действие, состояние или повеление.'};
  }
  if (/(ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ым|им)$/.test(w) && w.length > 4) {
    return {posRu: 'Прилагательное / Причастие', posEn: 'Adjective / Participle', accentText: 'text-[#B87A24] dark:text-[#E3AD54]', noteRu: 'Описывает признак и согласуется в роде, числе и падеже.'};
  }
  if (/(всегда|непрестанно|истинно|вечно|сильно|тихо|добро)$/.test(w)) {
    return {posRu: 'Наречие', posEn: 'Adverb', accentText: 'text-violet-700 dark:text-violet-300', noteRu: 'Неизменяемое слово, уточняющее образ действия.'};
  }
  return {posRu: 'Существительное', posEn: 'Noun', accentText: 'text-teal-700 dark:text-teal-300', noteRu: 'Ключевое смысловое понятие (изменяется по 6 падежам).'};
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
