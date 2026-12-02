import {stripStress} from '../utils/russianLinguistics';
import {getCorpusHomographs} from '../services/ruNlpEngine';

export interface HomographChallenge {
  id: string;
  baseWord: string;
  targetStressed: string;
  contrastStressed: string;
  sentenceRu: string;
  targetMeaningEn: string;
  targetMeaningRu: string;
  contrastMeaningEn: string;
  contrastMeaningRu: string;
  verseHint: string;
}

export interface VerbAspectChallenge {
  id: string;
  sentenceWithBlank: string;
  enTranslation: string;
  verseRef: string;
  correctForm: string;
  correctAspect: 'SV' | 'NSV';
  svPair: string;
  nsvPair: string;
  options: [string, string];
  whyEn: string;
  whyRu: string;
}

export interface StrongsRootQuizItem {
  id: string;
  strongs: string;
  language: 'Greek' | 'Hebrew';
  original: string;
  translit: string;
  verseRef: string;
  verseSnippetEn: string;
  correctRu: string;
  optionsRu: [string, string, string];
  insightEn: string;
  insightRu: string;
}

export interface AudioClozeGrade {
  exact: boolean;
  isAcceptable: boolean;
  issueType: 'perfect' | 'yo-missing' | 'case-ending' | 'spelling';
  feedbackEn: string;
  feedbackRu: string;
}

/**
 * Idea #1: Rich Russian Homograph Deck («Где ударение?»)
 * Words whose meaning shifts completely based on vowel stress.
 */
export const HOMOGRAPH_CHALLENGES: HomographChallenge[] = [
  {
    id: 'hom-muka-1',
    baseWord: 'мука',
    targetStressed: 'мука́',
    contrastStressed: 'му́ка',
    sentenceRu: 'Мука́ в кадке не истощится, и масло в кувшине не убудет.',
    targetMeaningEn: 'flour (for baking bread)',
    targetMeaningRu: 'мука́ — для хлеба',
    contrastMeaningEn: 'torment / suffering (му́ка)',
    contrastMeaningRu: 'му́ка — страдание',
    verseHint: '1 Kings 17:14',
  },
  {
    id: 'hom-muka-2',
    baseWord: 'мука',
    targetStressed: 'му́ка',
    contrastStressed: 'мука́',
    sentenceRu: 'В любви нет страха, потому что в страхе есть му́ка.',
    targetMeaningEn: 'torment / anguish',
    targetMeaningRu: 'му́ка — страдание',
    contrastMeaningEn: 'flour (мука́)',
    contrastMeaningRu: 'мука́ — для хлеба',
    verseHint: '1 John 4:18',
  },
  {
    id: 'hom-doma-1',
    baseWord: 'дома',
    targetStressed: 'до́ма',
    contrastStressed: 'дома́',
    sentenceRu: 'Я останусь до́ма и буду размышлять о Слове.',
    targetMeaningEn: 'at home (adverb)',
    targetMeaningRu: 'до́ма — в своём доме',
    contrastMeaningEn: 'houses (plural: дома́)',
    contrastMeaningRu: 'дома́ — здания (мн. ч.)',
    verseHint: 'Daily Biblical Russian',
  },
  {
    id: 'hom-doma-2',
    baseWord: 'дома',
    targetStressed: 'дома́',
    contrastStressed: 'до́ма',
    sentenceRu: 'Мудростью устрояются дома́ и разумом утверждаются.',
    targetMeaningEn: 'houses (plural)',
    targetMeaningRu: 'дома́ — здания (мн. ч.)',
    contrastMeaningEn: 'at home (до́ма)',
    contrastMeaningRu: 'до́ма — дома',
    verseHint: 'Proverbs 24:3',
  },
  {
    id: 'hom-dorogoi-1',
    baseWord: 'дорогой',
    targetStressed: 'доро́гой',
    contrastStressed: 'дорого́й',
    sentenceRu: 'Идите узкой доро́гой, ведущей в жизнь.',
    targetMeaningEn: 'along the road (Instrumental of доро́га)',
    targetMeaningRu: 'доро́гой — по пути',
    contrastMeaningEn: 'dear / precious (дорого́й)',
    contrastMeaningRu: 'дорого́й — ценный, любимый',
    verseHint: 'Matthew 7:14',
  },
  {
    id: 'hom-dorogoi-2',
    baseWord: 'дорогой',
    targetStressed: 'дорого́й',
    contrastStressed: 'доро́гой',
    sentenceRu: 'Купец нашёл одну дорого́й цены жемчужину.',
    targetMeaningEn: 'precious / costly (adjective)',
    targetMeaningRu: 'дорого́й — ценный',
    contrastMeaningEn: 'along the road (доро́гой)',
    contrastMeaningRu: 'доро́гой — по пути',
    verseHint: 'Matthew 13:46',
  },
  {
    id: 'hom-zamok-1',
    baseWord: 'замок',
    targetStressed: 'за́мок',
    contrastStressed: 'замо́к',
    sentenceRu: 'Господь — моя крепость и неприступный за́мок.',
    targetMeaningEn: 'castle / fortress',
    targetMeaningRu: 'за́мок — крепость',
    contrastMeaningEn: 'door lock (замо́к)',
    contrastMeaningRu: 'замо́к — дверной замо́к',
    verseHint: 'Psalm 18:2',
  },
  {
    id: 'hom-zamok-2',
    baseWord: 'замок',
    targetStressed: 'замо́к',
    contrastStressed: 'за́мок',
    sentenceRu: 'Он открыл замо́к на воротах темницы.',
    targetMeaningEn: 'lock (on a gate/door)',
    targetMeaningRu: 'замо́к — на воротах',
    contrastMeaningEn: 'castle (за́мок)',
    contrastMeaningRu: 'за́мок — крепость',
    verseHint: 'Acts 12:10',
  },
  {
    id: 'hom-slova-1',
    baseWord: 'слова',
    targetStressed: 'сло́ва',
    contrastStressed: 'слова́',
    sentenceRu: 'Не хлебом единым жив человек, но всяким исходом сло́ва Божия.',
    targetMeaningEn: 'of the Word (Genitive singular)',
    targetMeaningRu: 'сло́ва — род. п. ед. ч.',
    contrastMeaningEn: 'words (plural: слова́)',
    contrastMeaningRu: 'слова́ — мн. ч.',
    verseHint: 'Matthew 4:4',
  },
  {
    id: 'hom-slova-2',
    baseWord: 'слова',
    targetStressed: 'слова́',
    contrastStressed: 'сло́ва',
    sentenceRu: 'Небо и земля пройдут, но слова́ Мои не пройдут.',
    targetMeaningEn: 'words (plural)',
    targetMeaningRu: 'слова́ — мн. ч.',
    contrastMeaningEn: 'of a word (сло́ва)',
    contrastMeaningRu: 'сло́ва — род. п. ед. ч.',
    verseHint: 'Matthew 24:35',
  },
  {
    id: 'hom-serdca-1',
    baseWord: 'сердца',
    targetStressed: 'се́рдца',
    contrastStressed: 'сердца́',
    sentenceRu: 'От избытка се́рдца говорят уста.',
    targetMeaningEn: 'of the heart (Genitive singular)',
    targetMeaningRu: 'се́рдца — род. п. ед. ч.',
    contrastMeaningEn: 'hearts (plural: сердца́)',
    contrastMeaningRu: 'сердца́ — мн. ч.',
    verseHint: 'Matthew 12:34',
  },
  {
    id: 'hom-serdca-2',
    baseWord: 'сердца',
    targetStressed: 'сердца́',
    contrastStressed: 'се́рдца',
    sentenceRu: 'Мир Божий сохранит ваши сердца́ и умы.',
    targetMeaningEn: 'hearts (plural)',
    targetMeaningRu: 'сердца́ — мн. ч.',
    contrastMeaningEn: 'of the heart (се́рдца)',
    contrastMeaningRu: 'се́рдца — род. п. ед. ч.',
    verseHint: 'Philippians 4:7',
  },
  {
    id: 'hom-stoit-1',
    baseWord: 'стоит',
    targetStressed: 'стои́т',
    contrastStressed: 'сто́ит',
    sentenceRu: 'Се, стою у двери и стучу; кто стои́т твёрдо — устоит.',
    targetMeaningEn: 'stands (verb стоя́ть)',
    targetMeaningRu: 'стои́т — находится стоя',
    contrastMeaningEn: 'costs / is worth (сто́ит)',
    contrastMeaningRu: 'сто́ит — имеет цену',
    verseHint: '1 Corinthians 10:12',
  },
  {
    id: 'hom-plachu-1',
    baseWord: 'плачу',
    targetStressed: 'пла́чу',
    contrastStressed: 'плачу́',
    sentenceRu: 'Я пла́чу от радости, видя милость Господа.',
    targetMeaningEn: 'I weep / cry (пла́кать)',
    targetMeaningRu: 'пла́чу — проливаю слёзы',
    contrastMeaningEn: 'I pay (плачу́)',
    contrastMeaningRu: 'плачу́ — отдаю деньги',
    verseHint: 'Psalm 126:5',
  },
  {
    id: 'hom-vody-1',
    baseWord: 'воды',
    targetStressed: 'воды́',
    contrastStressed: 'во́ды',
    sentenceRu: 'Кто подаст чашу холодной воды́ — не потеряет награды.',
    targetMeaningEn: 'of water (Genitive singular)',
    targetMeaningRu: 'воды́ — род. п. ед. ч.',
    contrastMeaningEn: 'waters (plural: во́ды)',
    contrastMeaningRu: 'во́ды — мн. ч.',
    verseHint: 'Matthew 10:42',
  },
  {
    id: 'hom-vody-2',
    baseWord: 'воды',
    targetStressed: 'во́ды',
    contrastStressed: 'воды́',
    sentenceRu: 'Он водит меня к тихим во́дам; во́ды покоя освежают душу.',
    targetMeaningEn: 'waters (plural)',
    targetMeaningRu: 'во́ды — мн. ч.',
    contrastMeaningEn: 'of water (воды́)',
    contrastMeaningRu: 'воды́ — род. п. ед. ч.',
    verseHint: 'Psalm 23:2',
  },
];

/**
 * Idea #8: Biblical Verb Aspect Trainer (СВ ⚡ Результат vs НСВ 🌊 Процесс)
 */
export const VERB_ASPECT_CHALLENGES: VerbAspectChallenge[] = [
  {
    id: 'asp-1',
    sentenceWithBlank: 'В начале ____ Бог небо и землю.',
    enTranslation: 'In the beginning God created (completed act) the heavens and the earth.',
    verseRef: 'Genesis 1:1',
    correctForm: 'сотвори́л',
    correctAspect: 'SV',
    svPair: 'сотвори́ть (СВ)',
    nsvPair: 'твори́ть (НСВ)',
    options: ['сотвори́л', 'твори́л'],
    whyEn: 'A single completed creation act with a finished result → Perfective (СВ).',
    whyRu: 'Единый завершённый акт с результатом → Совершенный вид (СВ).',
  },
  {
    id: 'asp-2',
    sentenceWithBlank: 'Иисус часто ____ с учениками притчами.',
    enTranslation: 'Jesus often spoke (repeated/ongoing habit) to the disciples in parables.',
    verseRef: 'Matthew 13:34',
    correctForm: 'говори́л',
    correctAspect: 'NSV',
    svPair: 'сказа́ть (СВ)',
    nsvPair: 'говори́ть (НСВ)',
    options: ['сказа́л', 'говори́л'],
    whyEn: '«ча́сто» (often) signals a repeated ongoing action → Imperfective (НСВ).',
    whyRu: 'Слово «ча́сто» указывает на повторяющееся действие → Несовершенный вид (НСВ).',
  },
  {
    id: 'asp-3',
    sentenceWithBlank: 'И ____ Бог: «Да будет свет!» — и стал свет.',
    enTranslation: 'And God said (one decisive utterance): "Let there be light!"',
    verseRef: 'Genesis 1:3',
    correctForm: 'сказа́л',
    correctAspect: 'SV',
    svPair: 'сказа́ть (СВ)',
    nsvPair: 'говори́ть (НСВ)',
    options: ['сказа́л', 'говори́л'],
    whyEn: 'One decisive spoken command leading immediately to a result → Perfective (СВ).',
    whyRu: 'Одно конкретное речевое действие, вызвавшее результат → Совершенный вид (СВ).',
  },
  {
    id: 'asp-4',
    sentenceWithBlank: 'Любовь долготерпит, милосердствует и всё ____.',
    enTranslation: 'Love is patient, kind, and continually bears/endures all things.',
    verseRef: '1 Corinthians 13:7',
    correctForm: 'покрыва́ет',
    correctAspect: 'NSV',
    svPair: 'покры́ть (СВ)',
    nsvPair: 'покрыва́ть (НСВ)',
    options: ['покро́ет', 'покрыва́ет'],
    whyEn: 'Timeless, continuous quality of love (always happening) → Imperfective (НСВ).',
    whyRu: 'Постоянное свойство, длящийся процесс → Несовершенный вид (НСВ).',
  },
  {
    id: 'asp-5',
    sentenceWithBlank: 'Вера твоя ____ тебя; иди с миром!',
    enTranslation: 'Your faith has saved you (completed rescue); go in peace!',
    verseRef: 'Luke 7:50',
    correctForm: 'спасла́',
    correctAspect: 'SV',
    svPair: 'спасти́ (СВ)',
    nsvPair: 'спаса́ть (НСВ)',
    options: ['спасла́', 'спаса́ла'],
    whyEn: 'Healing & salvation are already accomplished right now → Perfective (СВ).',
    whyRu: 'Спасение уже совершилось (есть итог) → Совершенный вид (СВ).',
  },
  {
    id: 'asp-6',
    sentenceWithBlank: 'Каждый день пророк ____ о милости Божией.',
    enTranslation: 'Every day the prophet wrote (regular habit) about God’s mercy.',
    verseRef: 'Psalms',
    correctForm: 'писа́л',
    correctAspect: 'NSV',
    svPair: 'написа́ть (СВ)',
    nsvPair: 'писа́ть (НСВ)',
    options: ['написа́л', 'писа́л'],
    whyEn: '«Ка́ждый день» (every day) marks a regular habit → Imperfective (НСВ).',
    whyRu: '«Ка́ждый день» всегда требует процесса/повторения → Несовершенный вид (НСВ).',
  },
  {
    id: 'asp-7',
    sentenceWithBlank: 'Бог ____ нам вечную жизнь в Сыне Своём.',
    enTranslation: 'God gave (bestowed as a completed gift) us eternal life.',
    verseRef: '1 John 5:11',
    correctForm: 'дал',
    correctAspect: 'SV',
    svPair: 'дать (СВ)',
    nsvPair: 'дава́ть (НСВ)',
    options: ['дал', 'дава́л'],
    whyEn: 'A definitive, completed gift already granted → Perfective (СВ).',
    whyRu: 'Дар уже вручён окончательно → Совершенный вид (СВ).',
  },
  {
    id: 'asp-8',
    sentenceWithBlank: 'Господь каждый день ____ силы утомлённому.',
    enTranslation: 'The Lord continually gives strength to the weary every day.',
    verseRef: 'Isaiah 40:29',
    correctForm: 'даёт',
    correctAspect: 'NSV',
    svPair: 'дать (СВ)',
    nsvPair: 'дава́ть (НСВ)',
    options: ['даст', 'даёт'],
    whyEn: 'Ongoing, repeated present-tense care → Imperfective (НСВ).',
    whyRu: 'Постоянное действие в настоящем времени (СВ вообще не имеет настоящего времени!) → НСВ.',
  },
  {
    id: 'asp-9',
    sentenceWithBlank: 'Иисус ____ на гору, чтобы помолиться.',
    enTranslation: 'Jesus went up (reached the summit) on the mountain to pray.',
    verseRef: 'Luke 6:12',
    correctForm: 'взошёл',
    correctAspect: 'SV',
    svPair: 'взойти́ (СВ)',
    nsvPair: 'всходи́ть (НСВ)',
    options: ['взошёл', 'всходи́л'],
    whyEn: 'Reached the destination once → Perfective (СВ).',
    whyRu: 'Достигнута цель движения (однократный итог) → Совершенный вид (СВ).',
  },
  {
    id: 'asp-10',
    sentenceWithBlank: 'Пастырь ____ потерянную овцу и обрадовался.',
    enTranslation: 'The shepherd found (success!) the lost sheep and rejoiced.',
    verseRef: 'Luke 15:5',
    correctForm: 'нашёл',
    correctAspect: 'SV',
    svPair: 'найти́ (СВ)',
    nsvPair: 'находи́ть (НСВ)',
    options: ['нашёл', 'находи́л'],
    whyEn: 'Finding is the breakthrough result followed by rejoicing → Perfective (СВ).',
    whyRu: 'Точечный результат поиска (нашёл → и обрадовался) → Совершенный вид (СВ).',
  },
  {
    id: 'asp-11',
    sentenceWithBlank: 'Любите врагов ваших и всегда ____ их.',
    enTranslation: 'Love your enemies and continually forgive them.',
    verseRef: 'Luke 6:37',
    correctForm: 'проща́йте',
    correctAspect: 'NSV',
    svPair: 'прости́ть (СВ)',
    nsvPair: 'проща́ть (НСВ)',
    options: ['прости́те', 'проща́йте'],
    whyEn: '«Всегда́» (always) calls for a continuous way of life → Imperfective (НСВ).',
    whyRu: '«Всегда́» означает постоянный образ жизни → Несовершенный вид (НСВ).',
  },
  {
    id: 'asp-12',
    sentenceWithBlank: 'Вдруг они ____ яркий свет с неба.',
    enTranslation: 'Suddenly they saw (instant perception) a bright light from heaven.',
    verseRef: 'Acts 9:3',
    correctForm: 'уви́дели',
    correctAspect: 'SV',
    svPair: 'уви́деть (СВ)',
    nsvPair: 'ви́деть (НСВ)',
    options: ['уви́дели', 'ви́дели'],
    whyEn: '«Вдруг» (suddenly) signals a sudden moment of noticing → Perfective (СВ).',
    whyRu: 'Слово «вдруг» указывает на внезапный момент → Совершенный вид (СВ).',
  },
];

/**
 * Idea #17: Guess the Russian Translation by Greek/Hebrew Strong's Root
 */
export const STRONGS_ROOT_QUIZ_ITEMS: StrongsRootQuizItem[] = [
  {
    id: 'str-1',
    strongs: 'G3056',
    language: 'Greek',
    original: 'Λόγος',
    translit: 'Lógos',
    verseRef: 'John 1:1',
    verseSnippetEn: 'In the beginning was the ____, and the ____ was with God.',
    correctRu: 'Сло́во',
    optionsRu: ['Сло́во', 'Свет', 'Не́бо'],
    insightEn: 'Greek Lógos means both spoken Word and the living divine Reason.',
    insightRu: 'Греческое Λόγος означает не просто речь, а живой Смысл и Слово.',
  },
  {
    id: 'str-2',
    strongs: 'H7965',
    language: 'Hebrew',
    original: 'שָׁלוֹם',
    translit: 'Shālôm',
    verseRef: 'Psalm 29:11',
    verseSnippetEn: 'The Lord blesses His people with ____.',
    correctRu: 'мир',
    optionsRu: ['мир', 'ого́нь', 'хлеб'],
    insightEn: 'Hebrew Shālôm means wholeness, harmony, and flourishing peace.',
    insightRu: 'Еврейское שָׁלוֹם — это не просто отсутствие войны, а полнота мира и гармонии.',
  },
  {
    id: 'str-3',
    strongs: 'G26',
    language: 'Greek',
    original: 'Ἀγάπη',
    translit: 'Agápē',
    verseRef: '1 Corinthians 13:4',
    verseSnippetEn: '____ is patient, ____ is kind.',
    correctRu: 'любо́вь',
    optionsRu: ['любо́вь', 'му́дрость', 'си́ла'],
    insightEn: 'Agápē is selfless, covenant-keeping love chosen by the will.',
    insightRu: 'Ἀγάπη — высшая жертвенная любовь, основанная на верности.',
  },
  {
    id: 'str-4',
    strongs: 'G5457',
    language: 'Greek',
    original: 'Φῶς',
    translit: 'Phōs',
    verseRef: 'John 8:12',
    verseSnippetEn: 'I am the ____ of the world.',
    correctRu: 'свет',
    optionsRu: ['свет', 'путь', 'глас'],
    insightEn: 'Phōs (source of "photo") signifies illuminating truth and life.',
    insightRu: 'Φῶς (отсюда слово «фото») символизирует озарение, чистоту и истину.',
  },
  {
    id: 'str-5',
    strongs: 'H7307',
    language: 'Hebrew',
    original: 'רוּחַ',
    translit: 'Rûaḥ',
    verseRef: 'Genesis 1:2',
    verseSnippetEn: 'The ____ of God was hovering over the waters.',
    correctRu: 'Дух',
    optionsRu: ['Дух', 'Дождь', 'Гром'],
    insightEn: 'Hebrew Rûaḥ means wind, breath, and Spirit all in one word.',
    insightRu: 'Еврейское רוּחַ объединяет смыслы «ветер», «дыхание» и «Дух».',
  },
  {
    id: 'str-6',
    strongs: 'H2617',
    language: 'Hebrew',
    original: 'חֶסֶד',
    translit: 'Ḥesed',
    verseRef: 'Psalm 136:1',
    verseSnippetEn: 'His steadfast ____ endures forever.',
    correctRu: 'ми́лость',
    optionsRu: ['ми́лость', 'суд', 'сла́ва'],
    insightEn: 'Ḥesed is steadfast covenant love and unfailing mercy.',
    insightRu: 'חֶסֶד — верная заветная милость, которая не прекращается.',
  },
  {
    id: 'str-7',
    strongs: 'G5485',
    language: 'Greek',
    original: 'Χάρις',
    translit: 'Cháris',
    verseRef: 'Ephesians 2:8',
    verseSnippetEn: 'For by ____ you have been saved through faith.',
    correctRu: 'благода́ть',
    optionsRu: ['благода́ть', 'зако́н', 'труд'],
    insightEn: 'Cháris is unmerited favor and joyful divine gift.',
    insightRu: 'Χάρις — незаслуженный дар и добрая милость свыше.',
  },
  {
    id: 'str-8',
    strongs: 'G4102',
    language: 'Greek',
    original: 'Πίστις',
    translit: 'Pístis',
    verseRef: 'Hebrews 11:1',
    verseSnippetEn: 'Now ____ is confidence in what we hope for.',
    correctRu: 'ве́ра',
    optionsRu: ['ве́ра', 'наде́жда', 'кро́тость'],
    insightEn: 'Pístis carries both trust/faith and active faithfulness.',
    insightRu: 'Πίστις означает и доверие (веру), и верность в поступках.',
  },
  {
    id: 'str-9',
    strongs: 'G2222',
    language: 'Greek',
    original: 'Ζωή',
    translit: 'Zōḗ',
    verseRef: 'John 14:6',
    verseSnippetEn: 'I am the way and the truth and the ____.',
    correctRu: 'жизнь',
    optionsRu: ['жизнь', 'дверь', 'земля́'],
    insightEn: 'Zōḗ describes vibrant spiritual life, not merely biology (bios).',
    insightRu: 'Ζωή — полнота духовной жизни, в отличие от простого существования (bios).',
  },
  {
    id: 'str-10',
    strongs: 'G225',
    language: 'Greek',
    original: 'Ἀλήθεια',
    translit: 'Alḗtheia',
    verseRef: 'John 8:32',
    verseSnippetEn: 'You will know the ____, and the ____ will set you free.',
    correctRu: 'и́стина',
    optionsRu: ['и́стина', 'та́йна', 'при́тча'],
    insightEn: 'Alḗtheia literally means "un-hiddenness" — reality revealed.',
    insightRu: 'Ἀλήθεια буквально означает «несокрытость» — открытая реальность.',
  },
  {
    id: 'str-11',
    strongs: 'H3820',
    language: 'Hebrew',
    original: 'לֵב',
    translit: 'Lēḇ',
    verseRef: 'Proverbs 4:23',
    verseSnippetEn: 'Above all else, guard your ____, for everything you do flows from it.',
    correctRu: 'се́рдце',
    optionsRu: ['се́рдце', 'дом', 'и́мя'],
    insightEn: 'Hebrew Lēḇ is the center of mind, will, and emotions together.',
    insightRu: 'В иврите לֵב — это не только чувства, но центр ума, воли и решений.',
  },
  {
    id: 'str-12',
    strongs: 'G4678',
    language: 'Greek',
    original: 'Σοφία',
    translit: 'Sophía',
    verseRef: 'James 1:5',
    verseSnippetEn: 'If any of you lacks ____, ask God, who gives generously.',
    correctRu: 'му́дрость',
    optionsRu: ['му́дрость', 'бога́тство', 'те́рпение'],
    insightEn: 'Sophía is skill in living righteously and discerning God’s way.',
    insightRu: 'Σοφία — практическая духовная мудрость и умение жить верно.',
  },
  {
    id: 'str-13',
    strongs: 'H216',
    language: 'Hebrew',
    original: 'אוֹר',
    translit: 'ʾÔr',
    verseRef: 'Psalm 119:105',
    verseSnippetEn: 'Your word is a lamp for my feet, a ____ on my path.',
    correctRu: 'свет',
    optionsRu: ['свет', 'щит', 'ка́мень'],
    insightEn: 'Hebrew ʾÔr is the very first created reality in Genesis 1:3.',
    insightRu: 'Еврейское אוֹר — самый первый сотворённый дар в Бытии 1:3.',
  },
  {
    id: 'str-14',
    strongs: 'G1515',
    language: 'Greek',
    original: 'Εἰρήνη',
    translit: 'Eirḗnē',
    verseRef: 'John 14:27',
    verseSnippetEn: '____ I leave with you; my ____ I give you.',
    correctRu: 'мир',
    optionsRu: ['мир', 'ра́дость', 'сла́ва'],
    insightEn: 'Eirḗnē is the New Testament Greek twin of Hebrew Shālôm.',
    insightRu: 'Εἰρήνη — новозаветный греческий эквивалент еврейского «шалом».',
  },
];

/**
 * Idea #16: Smart Russian Audio Cloze Grader
 * Checks exact match, missing `ё`, stem match with wrong case ending, or spelling drift.
 */
export function gradeAudioClozeAnswer(userInput: string, expectedRaw: string): AudioClozeGrade {
  const cleanUser = stripStress(userInput).trim().toLowerCase().replace(/[^а-яё]/g, '');
  const cleanExp = stripStress(expectedRaw).trim().toLowerCase().replace(/[^а-яё]/g, '');

  if (!cleanUser) {
    return {
      exact: false,
      isAcceptable: false,
      issueType: 'spelling',
      feedbackEn: `Type the missing word: «${expectedRaw}».`,
      feedbackRu: `Введите пропущенное слово: «${expectedRaw}».`,
    };
  }

  if (cleanUser === cleanExp) {
    return {
      exact: true,
      isAcceptable: true,
      issueType: 'perfect',
      feedbackEn: 'Exact match — spelling and case ending are spot on!',
      feedbackRu: 'Точное попадание — и орфография, и падежное окончание верны!',
    };
  }

  // Missing `ё` (user typed `е` instead of `ё`)
  if (cleanUser.replace(/ё/g, 'е') === cleanExp.replace(/ё/g, 'е')) {
    return {
      exact: false,
      isAcceptable: true,
      issueType: 'yo-missing',
      feedbackEn: `Great ear! Tip: this word uses «ё» → «${expectedRaw}».`,
      feedbackRu: `Отлично на слух! Подсказка: здесь пишется «ё» → «${expectedRaw}».`,
    };
  }

  // Check if Russian stem matches (e.g. first 60% of chars) -> Case ending mismatch!
  const stemLen = Math.max(3, Math.floor(cleanExp.length * 0.65));
  if (
    cleanExp.length >= 4 &&
    cleanUser.length >= stemLen &&
    cleanUser.replace(/ё/g, 'е').slice(0, stemLen) === cleanExp.replace(/ё/g, 'е').slice(0, stemLen)
  ) {
    return {
      exact: false,
      isAcceptable: false,
      issueType: 'case-ending',
      feedbackEn: `Right root, check the Russian case ending! Expected «${expectedRaw}» (you wrote «${cleanUser}»).`,
      feedbackRu: `Корень верный, проверьте падежное окончание! Ожидалось «${expectedRaw}» (вы написали «${cleanUser}»).`,
    };
  }

  return {
    exact: false,
    isAcceptable: false,
    issueType: 'spelling',
    feedbackEn: `Close! Listen again — the verse word is «${expectedRaw}».`,
    feedbackRu: `Почти! Послушайте ещё раз — в стихе слово «${expectedRaw}».`,
  };
}

/** Merges curated homographs with 70+ RUAccent corpus homographs mined across BTI */
export function getExpandedHomographChallenges(): HomographChallenge[] {
  const auto = getCorpusHomographs();
  if (auto.length === 0) return HOMOGRAPH_CHALLENGES;
  const seen = new Set(HOMOGRAPH_CHALLENGES.map((h) => `${h.baseWord}:${h.targetStressed}`));
  const merged = [...HOMOGRAPH_CHALLENGES];
  for (let i = 0; i < auto.length; i++) {
    const a = auto[i];
    const key = `${a.base}:${a.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({
      id: `auto-hom-${i}`,
      baseWord: a.base,
      targetStressed: a.target,
      contrastStressed: a.contrast,
      sentenceRu: a.ru,
      targetMeaningEn: `Context stress: ${a.target}`,
      targetMeaningRu: `В контексте: ${a.target}`,
      contrastMeaningEn: `Alternate stress: ${a.contrast}`,
      contrastMeaningRu: `Другое ударение: ${a.contrast}`,
      verseHint: a.ref,
    });
  }
  return merged;
}
