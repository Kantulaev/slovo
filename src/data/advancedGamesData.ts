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

export interface CaseArchitectChallenge {
  id: string;
  lemmaRu: string;
  lemmaEn: string;
  caseNameRu: string;
  caseNameEn: string;
  questionRu: string;
  sentenceWithBlank: string;
  enTranslation: string;
  verseRef: string;
  correctForm: string;
  options: [string, string, string, string];
  clueRu: string;
  clueEn: string;
}

export interface ChronicleTimelineChallenge {
  id: string;
  themeRu: string;
  themeEn: string;
  events: Array<{
    order: number;
    titleRu: string;
    titleEn: string;
    snippetRu: string;
    ref: string;
  }>;
}

export interface ParableRiddleChallenge {
  id: string;
  metaphorRu: string;
  metaphorEn: string;
  riddleRu: string;
  riddleEn: string;
  verseQuoteRu: string;
  verseRef: string;
  correctMeaningRu: string;
  correctMeaningEn: string;
  optionsRu: [string, string, string, string];
  optionsEn: [string, string, string, string];
  clueRu: string;
  clueEn: string;
}

export const CASE_ARCHITECT_CHALLENGES: CaseArchitectChallenge[] = [
  {
    id: 'case-1',
    lemmaRu: 'свет (м.р.)',
    lemmaEn: 'light (masc.)',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    questionRu: 'Кем? Чем?',
    sentenceWithBlank: 'Господь одевается ____, как ризою.',
    enTranslation: 'The Lord wraps Himself in light as with a garment.',
    verseRef: 'Псалом 103:2',
    correctForm: 'све́том',
    options: ['све́том', 'све́та', 'све́ту', 'све́те'],
    clueRu: 'Глагол «одеваться (чем?)» требует Творительного падежа с окончанием -ОМ.',
    clueEn: 'The verb "одеваться (with what?)" governs the Instrumental case ending -ОМ.',
  },
  {
    id: 'case-2',
    lemmaRu: 'вера (ж.р.)',
    lemmaEn: 'faith (fem.)',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    questionRu: 'Кем? Чем? (Каким образом?)',
    sentenceWithBlank: 'Мы ходим ____, а не видением.',
    enTranslation: 'For we walk by faith, not by sight.',
    verseRef: '2 Коринфянам 5:7',
    correctForm: 'ве́рою',
    options: ['ве́рою', 'ве́ру', 'ве́ры', 'ве́ре'],
    clueRu: '«Ходить (чем? каким образом?)» — Творительный падеж женского рода (-ОЙ / -ОЮ).',
    clueEn: '"Walk (by what means?)" takes the Instrumental feminine ending (-ОЙ / -ОЮ).',
  },
  {
    id: 'case-3',
    lemmaRu: 'начало (ср.р.)',
    lemmaEn: 'beginning (neut.)',
    caseNameRu: 'Предложный падеж (Пр. п.)',
    caseNameEn: 'Prepositional Case',
    questionRu: 'В чём? Когда?',
    sentenceWithBlank: 'В ____ сотворил Бог небо и землю.',
    enTranslation: 'In the beginning God created the heavens and the earth.',
    verseRef: 'Бытие 1:1',
    correctForm: 'нача́ле',
    options: ['нача́ле', 'нача́ло', 'нача́ла', 'нача́лом'],
    clueRu: 'Предлог «В (чём? где? когда?)» требует Предложного падежа с окончанием -Е.',
    clueEn: 'Preposition "В (in what/when?)" requires the Prepositional case ending -Е.',
  },
  {
    id: 'case-4',
    lemmaRu: 'сердце (ср.р.)',
    lemmaEn: 'heart (neut.)',
    caseNameRu: 'Родительный падеж (Род. п.)',
    caseNameEn: 'Genitive Case',
    questionRu: 'Чего?',
    sentenceWithBlank: 'От избытка ____ говорят уста.',
    enTranslation: 'Out of the overflow of the heart the mouth speaks.',
    verseRef: 'Матфея 12:34',
    correctForm: 'се́рдца',
    options: ['се́рдца', 'се́рдцу', 'се́рдцем', 'сердца́х'],
    clueRu: 'Существительное «избыток (чего?)» требует Родительного падежа единственного числа (-А).',
    clueEn: '"Overflow (of what?)" governs the Genitive singular ending -А.',
  },
  {
    id: 'case-5',
    lemmaRu: 'мир (м.р.)',
    lemmaEn: 'world (masc.)',
    caseNameRu: 'Дательный падеж (Дат. п.)',
    caseNameEn: 'Dative Case',
    questionRu: 'Кому? Чему?',
    sentenceWithBlank: 'Вы — свет ____. Не может укрыться город, стоящий на верху горы.',
    enTranslation: 'You are the light of/for the world.',
    verseRef: 'Матфея 5:14',
    correctForm: 'ми́ру',
    options: ['ми́ру', 'ми́ром', 'ми́ре', 'ми́ры'],
    clueRu: 'В библейском русском «свет (кому? чему?) ми́ру» выражает предназначение через Дательный падеж (-У).',
    clueEn: 'Biblical Russian uses the Dative case "свет ми́ру" (light unto the world) with ending -У.',
  },
  {
    id: 'case-6',
    lemmaRu: 'истина (ж.р.)',
    lemmaEn: 'truth (fem.)',
    caseNameRu: 'Винительный падеж (Вин. п.)',
    caseNameEn: 'Accusative Case',
    questionRu: 'Кого? Что?',
    sentenceWithBlank: 'И познаете ____, и истина сделает вас свободными.',
    enTranslation: 'And you will know the truth, and the truth will set you free.',
    verseRef: 'Иоанна 8:32',
    correctForm: 'и́стину',
    options: ['и́стину', 'и́стина', 'и́стине', 'и́стиной'],
    clueRu: 'Прямое дополнение при глаголе «познаете (что?)» ставится в Винительный падеж (-У).',
    clueEn: 'Direct object of "you will know (what?)" takes the Accusative feminine ending -У.',
  },
  {
    id: 'case-7',
    lemmaRu: 'слово (ср.р.)',
    lemmaEn: 'word (neut.)',
    caseNameRu: 'Дательный падеж (Дат. п.)',
    caseNameEn: 'Dative Case',
    questionRu: 'По чему?',
    sentenceWithBlank: 'По ____ Твоему закину сеть.',
    enTranslation: 'At Your word I will let down the nets.',
    verseRef: 'Луки 5:5',
    correctForm: 'сло́ву',
    options: ['сло́ву', 'сло́вом', 'сло́ва', 'сло́ве'],
    clueRu: 'Предлог «ПО (чему?)» в значении согласия и основания всегда требует Дательного падежа (-У).',
    clueEn: 'Preposition "ПО (according to what?)" governs the Dative case ending -У.',
  },
  {
    id: 'case-8',
    lemmaRu: 'хлеб (м.р.)',
    lemmaEn: 'bread (masc.)',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    questionRu: 'Чем?',
    sentenceWithBlank: 'Не ____ одним будет жить человек, но всяким словом Божиим.',
    enTranslation: 'Man shall not live by bread alone, but by every word of God.',
    verseRef: 'Матфея 4:4',
    correctForm: 'хле́бом',
    options: ['хле́бом', 'хле́ба', 'хле́бу', 'хле́бе'],
    clueRu: '«Жить (чем?)» — источник и средство жизни выражаются Творительным падежом (-ОМ).',
    clueEn: '"Live (by what means?)" takes the Instrumental masculine ending -ОМ.',
  },
  {
    id: 'case-9',
    lemmaRu: 'гора (ж.р.)',
    lemmaEn: 'mountain (fem.)',
    caseNameRu: 'Винительный падеж движения (Вин. п.)',
    caseNameEn: 'Accusative of Motion',
    questionRu: 'Куда? На что?',
    sentenceWithBlank: 'Увидев народ, Он взошёл на ____.',
    enTranslation: 'Seeing the crowds, He went up on the mountain.',
    verseRef: 'Матфея 5:1',
    correctForm: 'го́ру',
    options: ['го́ру', 'горе́', 'горо́й', 'го́ры'],
    clueRu: 'Движение «взошёл НА (куда? на что?)» требует Винительного падежа (-У) со сдвигом ударения на корень: го́ру.',
    clueEn: 'Motion "went up ONTO (where to?)" takes Accusative (-У) with stress shifting to the stem: го́ру.',
  },
  {
    id: 'case-10',
    lemmaRu: 'благодать (ж.р., 3-е скл.)',
    lemmaEn: 'grace (fem. 3rd decl.)',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    questionRu: 'Чем?',
    sentenceWithBlank: 'Ибо ____ вы спасены через веру.',
    enTranslation: 'For by grace you have been saved through faith.',
    verseRef: 'Ефесянам 2:8',
    correctForm: 'благода́тью',
    options: ['благода́тью', 'благода́ти', 'благода́ть', 'благода́тям'],
    clueRu: 'Существительные женского рода на -Ь в Творительном падеже имеют окончание -ЬЮ.',
    clueEn: 'Feminine 3rd-declension nouns ending in -Ь take -ЬЮ in the Instrumental case.',
  },
];

export const CHRONICLE_TIMELINE_CHALLENGES: ChronicleTimelineChallenge[] = [
  {
    id: 'chron-genesis',
    themeRu: 'От Сотворения мира до Завета с Авраамом',
    themeEn: 'From Creation to the Abrahamic Covenant',
    events: [
      {
        order: 1,
        titleRu: 'Да будет свет!',
        titleEn: 'Let There Be Light!',
        snippetRu: 'В начале сотворил Бог небо и землю... И сказал Бог: да будет свет.',
        ref: 'Бытие 1:1–3',
      },
      {
        order: 2,
        titleRu: 'Насаждение сада в Эдеме',
        titleEn: 'Planting of the Garden of Eden',
        snippetRu: 'И насадил Господь Бог рай в Эдеме на востоке и поместил там человека.',
        ref: 'Бытие 2:8',
      },
      {
        order: 3,
        titleRu: 'Ковчег Ноя и радуга Завета',
        titleEn: "Noah's Ark & Rainbow Covenant",
        snippetRu: 'Я полагаю радугу Мою в облаке, чтоб она была знамением завета.',
        ref: 'Бытие 9:13',
      },
      {
        order: 4,
        titleRu: 'Призвание Авраама из Харрана',
        titleEn: 'Call of Abraham',
        snippetRu: 'Пойди из земли твоей... в землю, которую Я укажу тебе.',
        ref: 'Бытие 12:1',
      },
    ],
  },
  {
    id: 'chron-exodus',
    themeRu: 'Исход и путь к Земле Обетованной',
    themeEn: 'The Exodus to the Promised Land',
    events: [
      {
        order: 1,
        titleRu: 'Неопалимая купина у горы Хорив',
        titleEn: 'The Burning Bush at Horeb',
        snippetRu: 'Куст горит огнём, но куст не сгорает.',
        ref: 'Исход 3:2',
      },
      {
        order: 2,
        titleRu: 'Переход через Чермное море',
        titleEn: 'Crossing the Red Sea',
        snippetRu: 'И пошли сыны Израилевы среди моря по суше: воды же были им стеною.',
        ref: 'Исход 14:22',
      },
      {
        order: 3,
        titleRu: 'Дарование Десяти Заповедей на Синае',
        titleEn: 'Ten Commandments on Mount Sinai',
        snippetRu: 'Господь сошёл на гору Синай... и изрёк Бог все слова сии.',
        ref: 'Исход 19:20; 20:1',
      },
      {
        order: 4,
        titleRu: 'Падение стен Иерихона при Иисусе Навине',
        titleEn: 'Walls of Jericho Fall under Joshua',
        snippetRu: 'Народ воскликнул громким голосом, и обрушилась стена города.',
        ref: 'Иисус Навин 6:19',
      },
    ],
  },
  {
    id: 'chron-kings',
    themeRu: 'Эпоха Царей и Пророков',
    themeEn: 'Era of Kings & Prophets',
    events: [
      {
        order: 1,
        titleRu: 'Победа юного Давида над Голиафом',
        titleEn: 'David Defeats Goliath',
        snippetRu: 'Ты идёшь против меня с мечом и копьём, а я иду во имя Господа Саваофа.',
        ref: '1 Царств 17:45',
      },
      {
        order: 2,
        titleRu: 'Освящение Храма царём Соломоном',
        titleEn: 'Solomon Dedicates the Temple',
        snippetRu: 'Слава Господня наполнила храм Господень.',
        ref: '3 Царств 8:11',
      },
      {
        order: 3,
        titleRu: 'Молитва Илии и огонь с неба на горе Кармил',
        titleEn: 'Elijah on Mount Carmel',
        snippetRu: 'И ниспал огонь Господень и пожрал всесожжение и дрова и камни.',
        ref: '3 Царств 18:38',
      },
      {
        order: 4,
        titleRu: 'Возвращение из плена и восстановление стен при Неемии',
        titleEn: 'Nehemiah Rebuilds the Walls of Jerusalem',
        snippetRu: 'Стена была совершена в пятьдесят два дня.',
        ref: 'Неемия 6:15',
      },
    ],
  },
  {
    id: 'chron-gospels',
    themeRu: 'Земной путь Господа Иисуса Христа',
    themeEn: 'Earthly Ministry of Jesus Christ',
    events: [
      {
        order: 1,
        titleRu: 'Рождество в Вифлееме и песнь ангелов',
        titleEn: 'Nativity in Bethlehem',
        snippetRu: 'Слава в вышних Богу, и на земле мир, в человеках благоволение!',
        ref: 'Луки 2:14',
      },
      {
        order: 2,
        titleRu: 'Крещение в Иордане',
        titleEn: 'Baptism in the Jordan River',
        snippetRu: 'Сей есть Сын Мой Возлюбленный, в Котором Моё благоволение.',
        ref: 'Матфея 3:17',
      },
      {
        order: 3,
        titleRu: 'Нагорная проповедь о блаженствах',
        titleEn: 'Sermon on the Mount',
        snippetRu: 'Блаженны чистые сердцем, ибо они Бога узрят.',
        ref: 'Матфея 5:8',
      },
      {
        order: 4,
        titleRu: 'Славное Воскресение: «Его нет здесь — Он воскрес!»',
        titleEn: 'The Resurrection Morning',
        snippetRu: 'Что вы ищете живого между мёртвыми? Его нет здесь: Он воскрес.',
        ref: 'Луки 24:5–6',
      },
    ],
  },
  {
    id: 'chron-acts',
    themeRu: 'Рождение Церкви и миссия Апостолов',
    themeEn: 'Birth of the Church & Apostolic Mission',
    events: [
      {
        order: 1,
        titleRu: 'Сошествие Святого Духа в день Пятидесятницы',
        titleEn: 'Day of Pentecost in Jerusalem',
        snippetRu: 'И исполнились все Духа Святого, и начали говорить на иных языках.',
        ref: 'Деяния 2:4',
      },
      {
        order: 2,
        titleRu: 'Обращение Савла на пути в Дамаск',
        titleEn: 'Conversion of Saul on the Road to Damascus',
        snippetRu: 'Внезапно осиял его свет с неба.',
        ref: 'Деяния 9:3',
      },
      {
        order: 3,
        titleRu: 'Речь апостола Павла в Афинском Ареопаге',
        titleEn: "Paul's Address at the Areopagus in Athens",
        snippetRu: 'Бог, сотворивший мир и всё, что в нём... недалеко от каждого из нас.',
        ref: 'Деяния 17:24, 27',
      },
      {
        order: 4,
        titleRu: 'Видение нового неба и новой земли на Патмосе',
        titleEn: 'New Heaven & New Earth in Revelation',
        snippetRu: 'Се, творю всё новое... И отрёт Бог всякую слезу с очей их.',
        ref: 'Откровение 21:4–5',
      },
    ],
  },
];

export const PARABLE_RIDDLE_CHALLENGES: ParableRiddleChallenge[] = [
  {
    id: 'par-salt',
    metaphorRu: '«Соль земли́»',
    metaphorEn: '"Salt of the Earth"',
    riddleRu: 'В древности она хранила пищу от порчи и придавала ей вкус. Кем назвал Иисус Своих учеников в Нагорной проповеди?',
    riddleEn: 'In antiquity it preserved food from decay and gave flavor. What does this metaphor signify for disciples?',
    verseQuoteRu: 'Вы — соль земли́. Если же соль потеряет силу, то чем сделаешь её солёною?',
    verseRef: 'Матфея 5:13',
    correctMeaningRu: 'Призвание хранить мир от нравственного распада и нести духовную чистоту',
    correctMeaningEn: 'Preserving the world from moral decay through faithful, pure witness',
    optionsRu: [
      'Призвание хранить мир от нравственного распада и нести духовную чистоту',
      'Богатство и торговля на берегах Мёртвого моря',
      'Скрытая жизнь вдали от общества и людей',
      'Строгое соблюдение кулинарных обычаев древности',
    ],
    optionsEn: [
      'Preserving the world from moral decay through faithful, pure witness',
      'Material wealth gathered from Dead Sea trade',
      'A hidden monastic life isolated from society',
      'Observing ancient culinary customs',
    ],
    clueRu: 'Соль мала по объёму, но изменяет и сохраняет всё, к чему прикасается.',
    clueEn: 'Salt is small in quantity yet transforms and preserves everything it touches.',
  },
  {
    id: 'par-mustard',
    metaphorRu: '«Го́рчичное зерно́»',
    metaphorEn: '"The Mustard Seed"',
    riddleRu: 'Оно меньше всех семян на поле, но, когда вырастает, становится деревом, в ветвях которого укрываются птицы небесные.',
    riddleEn: 'Smallest of garden seeds, yet when full-grown it becomes a tree where birds of the air nest.',
    verseQuoteRu: 'Царство Небесное подобно зе́рну горчи́чному, которое человек взял и посеял на поле своём.',
    verseRef: 'Матфея 13:31–32',
    correctMeaningRu: 'Великий рост Царства Божия и живой веры из самого малого и незаметного начала',
    correctMeaningEn: 'Mighty growth of God’s Kingdom and living faith from humble beginnings',
    optionsRu: [
      'Великий рост Царства Божия и живой веры из самого малого и незаметного начала',
      'Необходимость сеять только в каменистую почву',
      'Горький вкус испытаний и скорбей в жизни',
      'Быстрое увядание земной славы',
    ],
    optionsEn: [
      'Mighty growth of God’s Kingdom and living faith from humble beginnings',
      'Sowing grain only on rocky soil',
      'The bitter taste of earthly trials',
      'The rapid fading of worldly fame',
    ],
    clueRu: 'Контраст между крошечным семенем в начале и раскидистым деревом в итоге.',
    clueEn: 'Contrast between the tiny seed at the start and the sheltering tree at the end.',
  },
  {
    id: 'par-pearl',
    metaphorRu: '«Драгоце́нная жемчу́жина»',
    metaphorEn: '"Pearl of Great Price"',
    riddleRu: 'Купец искал красивые жемчужины и, найдя одну драгоценную, пошёл и продал всё, что имел, и купил её.',
    riddleEn: 'A merchant seeking fine pearls found one of supreme value, sold all he had, and bought it.',
    verseQuoteRu: 'Ещё подобно Царство Небесное купцу, ищущему хороших жемчужин.',
    verseRef: 'Матфея 13:45–46',
    correctMeaningRu: 'Высшая ценность Царства Божия, ради которой человек с радостью оставляет всё второстепенное',
    correctMeaningEn: 'The supreme worth of God’s Kingdom, surpassing every earthly possession',
    optionsRu: [
      'Высшая ценность Царства Божия, ради которой человек с радостью оставляет всё второстепенное',
      'Совет вкладывать серебро в морскую торговлю',
      'Украшение царских одежд в древнем мире',
      'Тайна, которую невозможно найти человеку',
    ],
    optionsEn: [
      'The supreme worth of God’s Kingdom, surpassing every earthly possession',
      'Advice on investing silver in maritime commerce',
      'Ornamentation of royal garments in antiquity',
      'A mystery impossible for humanity to discover',
    ],
    clueRu: 'Когда находишь главное сокровище жизни, всё остальное теряет прежнюю цену.',
    clueEn: 'Once the ultimate treasure of life is found, everything else pales in comparison.',
  },
  {
    id: 'par-sower',
    metaphorRu: '«Се́ятель и до́брая земля́»',
    metaphorEn: '"The Sower & Good Soil"',
    riddleRu: 'Одно и то же чистое семя упало при дороге, на камень, в терние и на добрую почву — и дало плод в сто крат.',
    riddleEn: 'The exact same seed fell along the path, on rock, among thorns, and on good soil yielding a hundredfold.',
    verseQuoteRu: 'А упавшее на добрую землю — это те, которые, услышав слово, хранят его в добром и чистом сердце.',
    verseRef: 'Луки 8:15',
    correctMeaningRu: 'Разное состояние человеческого сердца, принимающего или заглушающего Слово Божие',
    correctMeaningEn: 'Different conditions of the human heart receiving or choking God’s Word',
    optionsRu: [
      'Разное состояние человеческого сердца, принимающего или заглушающего Слово Божие',
      'Различие между сортами пшеницы и ячменя в Галилее',
      'Зависимость урожая только от дождей и ветра',
      'Сравнение земледельцев и пастухов',
    ],
    optionsEn: [
      'Different conditions of the human heart receiving or choking God’s Word',
      'Botanical differences between Galilean wheat and barley',
      'Dependence of harvest solely on seasonal wind',
      'Comparison between farmers and shepherds',
    ],
    clueRu: 'Семя — это Слово Божие, а четыре вида почвы — четыре отклика сердца.',
    clueEn: 'The seed is the Word of God, and the four soils are four responses of the heart.',
  },
  {
    id: 'par-house-rock',
    metaphorRu: '«Дом на ка́мне»',
    metaphorEn: '"House Built on the Rock"',
    riddleRu: 'Пошёл дождь, разлились реки, подули ветры и устремились на тот дом — и он не упал.',
    riddleEn: 'The rain fell, the floods came, and the winds blew and beat on that house, yet it did not fall.',
    verseQuoteRu: 'Всякого, кто слушает слова Мои сии и исполняет их, уподоблю мужу благоразумному, который построил дом свой на ка́мне.',
    verseRef: 'Матфея 7:24–25',
    correctMeaningRu: 'Жизнь, основанная не только на слушании, но и на деятельном исполнении слов Христа',
    correctMeaningEn: 'A life anchored not merely in hearing, but in actively practicing Christ’s words',
    optionsRu: [
      'Жизнь, основанная не только на слушании, но и на деятельном исполнении слов Христа',
      'Строительство крепостей в горной Иудее',
      'Отказ от путешествий во время зимних бурь',
      'Умение предсказывать погоду по облакам',
    ],
    optionsEn: [
      'A life anchored not merely in hearing, but in actively practicing Christ’s words',
      'Architectural stone masonry in highland Judea',
      'Avoiding travel during winter tempests',
      'Predicting weather patterns from clouds',
    ],
    clueRu: 'Оба строителя слышали Слово, но только один воплотил его в деле.',
    clueEn: 'Both builders heard the Word, but only one put it into practice.',
  },
  {
    id: 'par-vine',
    metaphorRu: '«И́стинная виногра́дная лоза́»',
    metaphorEn: '"The True Vine & Branches"',
    riddleRu: 'Как ветвь не может приносить плода сама собою, если не будет на стволе, так и ученик без живой связи с Учителем.',
    riddleEn: 'Just as a branch cannot bear fruit by itself unless it abides in the trunk, so is the disciple.',
    verseQuoteRu: 'Я есмь лоза́, а вы — ве́тви; кто пребывает во Мне, и Я в нём, тот приносит много плода.',
    verseRef: 'Иоанна 15:5',
    correctMeaningRu: 'Непрерывное духовное единение со Христом как единственный источник духовного плода',
    correctMeaningEn: 'Abiding in living communion with Christ as the source of all spiritual fruit',
    optionsRu: [
      'Непрерывное духовное единение со Христом как единственный источник духовного плода',
      'Традиция сбора винограда в осенние праздники',
      'Внешняя принадлежность к общине без внутренней веры',
      'Соревнование ветвей за солнечный свет',
    ],
    optionsEn: [
      'Abiding in living communion with Christ as the source of all spiritual fruit',
      'Autumn grape harvesting customs',
      'External membership without inward faith',
      'Branches competing for sunlight',
    ],
    clueRu: 'Ключевое русское слово этой притчи — «пребыва́ть» (оставаться в живом союзе).',
    clueEn: 'The key Russian verb in this parable is "пребыва́ть" (to abide/remain connected).',
  },
];

