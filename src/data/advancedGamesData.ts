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
  targetMeaningZh?: string;
  contrastMeaningEn: string;
  contrastMeaningRu: string;
  contrastMeaningZh?: string;
  verseHint: string;
}

export interface VerbAspectChallenge {
  id: string;
  sentenceWithBlank: string;
  enTranslation: string;
  zhTranslation?: string;
  verseRef: string;
  correctForm: string;
  correctAspect: 'SV' | 'NSV';
  svPair: string;
  nsvPair: string;
  options: [string, string];
  whyEn: string;
  whyRu: string;
  whyZh?: string;
}

export interface StrongsRootQuizItem {
  id: string;
  strongs: string;
  language: 'Greek' | 'Hebrew';
  original: string;
  translit: string;
  verseRef: string;
  verseSnippetEn: string;
  verseSnippetZh?: string;
  correctRu: string;
  optionsRu: [string, string, string];
  insightEn: string;
  insightRu: string;
  insightZh?: string;
}

export interface AudioClozeGrade {
  exact: boolean;
  isAcceptable: boolean;
  issueType: 'perfect' | 'yo-missing' | 'case-ending' | 'spelling';
  feedbackEn: string;
  feedbackRu: string;
  feedbackZh: string;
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
    zhTranslation: '起初，神创造（已完成的创造）天地。',
    verseRef: 'Genesis 1:1',
    correctForm: 'сотвори́л',
    correctAspect: 'SV',
    svPair: 'сотвори́ть (СВ)',
    nsvPair: 'твори́ть (НСВ)',
    options: ['сотвори́л', 'твори́л'],
    whyEn: 'A single completed creation act with a finished result → Perfective (СВ).',
    whyRu: 'Единый завершённый акт с результатом → Совершенный вид (СВ).',
    whyZh: '单一且已完成的创造行动并带有成果 → 完成体 (СВ)。',
  },
  {
    id: 'asp-2',
    sentenceWithBlank: 'Иисус часто ____ с учениками притчами.',
    enTranslation: 'Jesus often spoke (repeated/ongoing habit) to the disciples in parables.',
    zhTranslation: '耶稣常常用比喻向门徒讲道（反复/持续的动作）。',
    verseRef: 'Matthew 13:34',
    correctForm: 'говори́л',
    correctAspect: 'NSV',
    svPair: 'сказа́ть (СВ)',
    nsvPair: 'говори́ть (НСВ)',
    options: ['сказа́л', 'говори́л'],
    whyEn: '«ча́сто» (often) signals a repeated ongoing action → Imperfective (НСВ).',
    whyRu: 'Слово «ча́сто» указывает на повторяющееся действие → Несовершенный вид (НСВ).',
    whyZh: '«ча́сто»（常常）表示反复或持续进行的动作 → 未完成体 (НСВ)。',
  },
  {
    id: 'asp-3',
    sentenceWithBlank: 'И ____ Бог: «Да будет свет!» — и стал свет.',
    enTranslation: 'And God said (one decisive utterance): "Let there be light!"',
    zhTranslation: '神说（一次果断的话语）：“要有光！”就有了光。',
    verseRef: 'Genesis 1:3',
    correctForm: 'сказа́л',
    correctAspect: 'SV',
    svPair: 'сказа́ть (СВ)',
    nsvPair: 'говори́ть (НСВ)',
    options: ['сказа́л', 'говори́л'],
    whyEn: 'One decisive spoken command leading immediately to a result → Perfective (СВ).',
    whyRu: 'Одно конкретное речевое действие, вызвавшее результат → Совершенный вид (СВ).',
    whyZh: '一次决定性的话语并立即产生结果 → 完成体 (СВ)。',
  },
  {
    id: 'asp-4',
    sentenceWithBlank: 'Любовь долготерпит, милосердствует и всё ____.',
    enTranslation: 'Love is patient, kind, and continually bears/endures all things.',
    zhTranslation: '爱是恒久忍耐，又有恩慈，凡事包容（恒常持续的特质）。',
    verseRef: '1 Corinthians 13:7',
    correctForm: 'покрыва́ет',
    correctAspect: 'NSV',
    svPair: 'покры́ть (СВ)',
    nsvPair: 'покрыва́ть (НСВ)',
    options: ['покро́ет', 'покрыва́ет'],
    whyEn: 'Timeless, continuous quality of love (always happening) → Imperfective (НСВ).',
    whyRu: 'Постоянное свойство, длящийся процесс → Несовершенный вид (НСВ).',
    whyZh: '爱永恒持续的特质（现在时持续进行）→ 未完成体 (НСВ)。',
  },
  {
    id: 'asp-5',
    sentenceWithBlank: 'Вера твоя ____ тебя; иди с миром!',
    enTranslation: 'Your faith has saved you (completed rescue); go in peace!',
    zhTranslation: '你的信救了你（已经完成的拯救）；平平安安地去吧！',
    verseRef: 'Luke 7:50',
    correctForm: 'спасла́',
    correctAspect: 'SV',
    svPair: 'спасти́ (СВ)',
    nsvPair: 'спаса́ть (НСВ)',
    options: ['спасла́', 'спаса́ла'],
    whyEn: 'Healing & salvation are already accomplished right now → Perfective (СВ).',
    whyRu: 'Спасение уже совершилось (есть итог) → Совершенный вид (СВ).',
    whyZh: '医治与拯救此时已经完成 → 完成体 (СВ)。',
  },
  {
    id: 'asp-6',
    sentenceWithBlank: 'Каждый день пророк ____ о милости Божией.',
    enTranslation: 'Every day the prophet wrote (regular habit) about God’s mercy.',
    zhTranslation: '先知每天都书写（规律的习惯）关于神怜悯的话语。',
    verseRef: 'Psalms',
    correctForm: 'писа́л',
    correctAspect: 'NSV',
    svPair: 'написа́ть (СВ)',
    nsvPair: 'писа́ть (НСВ)',
    options: ['написа́л', 'писа́л'],
    whyEn: '«Ка́ждый день» (every day) marks a regular habit → Imperfective (НСВ).',
    whyRu: '«Ка́ждый день» всегда требует процесса/повторения → Несовершенный вид (НСВ).',
    whyZh: '«Ка́ждый день»（每天）表示规律性重复动作 → 未完成体 (НСВ)。',
  },
  {
    id: 'asp-7',
    sentenceWithBlank: 'Бог ____ нам вечную жизнь в Сыне Своём.',
    enTranslation: 'God gave (bestowed as a completed gift) us eternal life.',
    zhTranslation: '神在祂儿子里赐给我们永生（已经赐下的恩赐）。',
    verseRef: '1 John 5:11',
    correctForm: 'дал',
    correctAspect: 'SV',
    svPair: 'дать (СВ)',
    nsvPair: 'дава́ть (НСВ)',
    options: ['дал', 'дава́л'],
    whyEn: 'A definitive, completed gift already granted → Perfective (СВ).',
    whyRu: 'Дар уже вручён окончательно → Совершенный вид (СВ).',
    whyZh: '已经明确赐下的完整恩赐 → 完成体 (СВ)。',
  },
  {
    id: 'asp-8',
    sentenceWithBlank: 'Господь каждый день ____ силы утомлённому.',
    enTranslation: 'The Lord continually gives strength to the weary every day.',
    zhTranslation: '主每天持续赐力量给疲乏的人（现在时反复动作）。',
    verseRef: 'Isaiah 40:29',
    correctForm: 'даёт',
    correctAspect: 'NSV',
    svPair: 'дать (СВ)',
    nsvPair: 'дава́ть (НСВ)',
    options: ['даст', 'даёт'],
    whyEn: 'Ongoing, repeated present-tense care → Imperfective (НСВ).',
    whyRu: 'Постоянное действие в настоящем времени (СВ вообще не имеет настоящего времени!) → НСВ.',
    whyZh: '现在时的持续性关怀（完成体没有现在时！）→ 未完成体 (НСВ)。',
  },
  {
    id: 'asp-9',
    sentenceWithBlank: 'Иисус ____ на гору, чтобы помолиться.',
    enTranslation: 'Jesus went up (reached the summit) on the mountain to pray.',
    zhTranslation: '耶稣上了山去祷告（已经到达山顶）。',
    verseRef: 'Luke 6:12',
    correctForm: 'взошёл',
    correctAspect: 'SV',
    svPair: 'взойти́ (СВ)',
    nsvPair: 'всходи́ть (НСВ)',
    options: ['взошёл', 'всходи́л'],
    whyEn: 'Reached the destination once → Perfective (СВ).',
    whyRu: 'Достигнута цель движения (однократный итог) → Совершенный вид (СВ).',
    whyZh: '一次到达目的地并达成结果 → 完成体 (СВ)。',
  },
  {
    id: 'asp-10',
    sentenceWithBlank: 'Пастырь ____ потерянную овцу и обрадовался.',
    enTranslation: 'The shepherd found (success!) the lost sheep and rejoiced.',
    zhTranslation: '牧羊人找着了迷失的羊，就欢喜了（找到的结果）。',
    verseRef: 'Luke 15:5',
    correctForm: 'нашёл',
    correctAspect: 'SV',
    svPair: 'найти́ (СВ)',
    nsvPair: 'находи́ть (НСВ)',
    options: ['нашёл', 'находи́л'],
    whyEn: 'Finding is the breakthrough result followed by rejoicing → Perfective (СВ).',
    whyRu: 'Точечный результат поиска (нашёл → и обрадовался) → Совершенный вид (СВ).',
    whyZh: '寻找达成了结果，紧接着欢喜 → 完成体 (СВ)。',
  },
  {
    id: 'asp-11',
    sentenceWithBlank: 'Любите врагов ваших и всегда ____ их.',
    enTranslation: 'Love your enemies and continually forgive them.',
    zhTranslation: '要爱你们的仇敌，并且常常饶恕他们（持续的行为准则）。',
    verseRef: 'Luke 6:37',
    correctForm: 'проща́йте',
    correctAspect: 'NSV',
    svPair: 'прости́ть (СВ)',
    nsvPair: 'проща́ть (НСВ)',
    options: ['прости́те', 'проща́йте'],
    whyEn: '«Всегда́» (always) calls for a continuous way of life → Imperfective (НСВ).',
    whyRu: '«Всегда́» означает постоянный образ жизни → Несовершенный вид (НСВ).',
    whyZh: '«Всегда́»（总是）表示持续的生活方式 → 未完成体 (НСВ)。',
  },
  {
    id: 'asp-12',
    sentenceWithBlank: 'Вдруг они ____ яркий свет с неба.',
    enTranslation: 'Suddenly they saw (instant perception) a bright light from heaven.',
    zhTranslation: '忽然他们看见（瞬间的感知）从天上发出大光。',
    verseRef: 'Acts 9:3',
    correctForm: 'уви́дели',
    correctAspect: 'SV',
    svPair: 'уви́деть (СВ)',
    nsvPair: 'ви́деть (НСВ)',
    options: ['уви́дели', 'ви́дели'],
    whyEn: '«Вдруг» (suddenly) signals a sudden moment of noticing → Perfective (СВ).',
    whyRu: 'Слово «вдруг» указывает на внезапный момент → Совершенный вид (СВ).',
    whyZh: '«Вдруг»（忽然）标志着突然看到的那一刻 → 完成体 (СВ)。',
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
    verseSnippetZh: '太初有 ____，____ 与神同在。',
    correctRu: 'Сло́во',
    optionsRu: ['Сло́во', 'Свет', 'Не́бо'],
    insightEn: 'Greek Lógos means both spoken Word and the living divine Reason.',
    insightRu: 'Греческое Λόγος означает не просто речь, а живой Смысл и Слово.',
    insightZh: '希腊语 Λόγος 既指说出之言，也指活生生的神圣真理与道。',
  },
  {
    id: 'str-2',
    strongs: 'H7965',
    language: 'Hebrew',
    original: 'שָׁלוֹם',
    translit: 'Shālôm',
    verseRef: 'Psalm 29:11',
    verseSnippetEn: 'The Lord blesses His people with ____.',
    verseSnippetZh: '耶和华必赐 ____ 的福给他的百姓。',
    correctRu: 'мир',
    optionsRu: ['мир', 'ого́нь', 'хлеб'],
    insightEn: 'Hebrew Shālôm means wholeness, harmony, and flourishing peace.',
    insightRu: 'Еврейское שָׁלוֹם — это не просто отсутствие войны, а полнота мира и гармонии.',
    insightZh: '希伯来语 שָׁלוֹם 指整全、和谐与丰盛的平安。',
  },
  {
    id: 'str-3',
    strongs: 'G26',
    language: 'Greek',
    original: 'Ἀγάπη',
    translit: 'Agápē',
    verseRef: '1 Corinthians 13:4',
    verseSnippetEn: '____ is patient, ____ is kind.',
    verseSnippetZh: '____ 是恒久忍耐，又有恩慈。',
    correctRu: 'любо́вь',
    optionsRu: ['любо́вь', 'му́дрость', 'си́ла'],
    insightEn: 'Agápē is selfless, covenant-keeping love chosen by the will.',
    insightRu: 'Ἀγάπη — высшая жертвенная любовь, основанная на верности.',
    insightZh: 'Ἀγάπη 是无私、守约且甘愿舍己的崇高之爱。',
  },
  {
    id: 'str-4',
    strongs: 'G5457',
    language: 'Greek',
    original: 'Φῶς',
    translit: 'Phōs',
    verseRef: 'John 8:12',
    verseSnippetEn: 'I am the ____ of the world.',
    verseSnippetZh: '我是世界的 ____。',
    correctRu: 'свет',
    optionsRu: ['свет', 'путь', 'глас'],
    insightEn: 'Phōs (source of "photo") signifies illuminating truth and life.',
    insightRu: 'Φῶς (отсюда слово «фото») символизирует озарение, чистоту и истину.',
    insightZh: 'Φῶς（英文 photo 的词源）象征照亮心灵的真理与生命之光。',
  },
  {
    id: 'str-5',
    strongs: 'H7307',
    language: 'Hebrew',
    original: 'רוּחַ',
    translit: 'Rûaḥ',
    verseRef: 'Genesis 1:2',
    verseSnippetEn: 'The ____ of God was hovering over the waters.',
    verseSnippetZh: '神的 ____ 运行在水面上。',
    correctRu: 'Дух',
    optionsRu: ['Дух', 'Дождь', 'Гром'],
    insightEn: 'Hebrew Rûaḥ means wind, breath, and Spirit all in one word.',
    insightRu: 'Еврейское רוּחַ объединяет смыслы «ветер», «дыхание» и «Дух».',
    insightZh: '希伯来语 רוּחַ 一词同时包含“风”、“气息”与“灵”三层含义。',
  },
  {
    id: 'str-6',
    strongs: 'H2617',
    language: 'Hebrew',
    original: 'חֶסֶד',
    translit: 'Ḥesed',
    verseRef: 'Psalm 136:1',
    verseSnippetEn: 'His steadfast ____ endures forever.',
    verseSnippetZh: '因祂的 ____ 永远长存。',
    correctRu: 'ми́лость',
    optionsRu: ['ми́лость', 'суд', 'сла́ва'],
    insightEn: 'Ḥesed is steadfast covenant love and unfailing mercy.',
    insightRu: 'חֶסֶד — верная заветная милость, которая не прекращается.',
    insightZh: 'חֶסֶד 指坚定不移、守约施慈爱的怜悯。',
  },
  {
    id: 'str-7',
    strongs: 'G5485',
    language: 'Greek',
    original: 'Χάρις',
    translit: 'Cháris',
    verseRef: 'Ephesians 2:8',
    verseSnippetEn: 'For by ____ you have been saved through faith.',
    verseSnippetZh: '你们得救是本乎 ____，也因着信。',
    correctRu: 'благода́ть',
    optionsRu: ['благода́ть', 'зако́н', 'труд'],
    insightEn: 'Cháris is unmerited favor and joyful divine gift.',
    insightRu: 'Χάρις — незаслуженный дар и добрая милость свыше.',
    insightZh: 'Χάρις 指白白赐下、充满喜乐的神圣恩典。',
  },
  {
    id: 'str-8',
    strongs: 'G4102',
    language: 'Greek',
    original: 'Πίστις',
    translit: 'Pístis',
    verseRef: 'Hebrews 11:1',
    verseSnippetEn: 'Now ____ is confidence in what we hope for.',
    verseSnippetZh: '____ 就是所望之事的实底。',
    correctRu: 'ве́ра',
    optionsRu: ['ве́ра', 'наде́жда', 'кро́тость'],
    insightEn: 'Pístis carries both trust/faith and active faithfulness.',
    insightRu: 'Πίστις означает и доверие (веру), и верность в поступках.',
    insightZh: 'Πίστις 兼有“信靠（信心）”与“忠信（坚守）”两重意涵。',
  },
  {
    id: 'str-9',
    strongs: 'G2222',
    language: 'Greek',
    original: 'Ζωή',
    translit: 'Zōḗ',
    verseRef: 'John 14:6',
    verseSnippetEn: 'I am the way and the truth and the ____.',
    verseSnippetZh: '我就是道路、真理、____。',
    correctRu: 'жизнь',
    optionsRu: ['жизнь', 'дверь', 'земля́'],
    insightEn: 'Zōḗ describes vibrant spiritual life, not merely biology (bios).',
    insightRu: 'Ζωή — полнота духовной жизни, в отличие от простого существования (bios).',
    insightZh: 'Ζωή 指充满属灵丰盛的生命，而非仅指生物层面的生存（bios）。',
  },
  {
    id: 'str-10',
    strongs: 'G225',
    language: 'Greek',
    original: 'Ἀλήθεια',
    translit: 'Alḗtheia',
    verseRef: 'John 8:32',
    verseSnippetEn: 'You will know the ____, and the ____ will set you free.',
    verseSnippetZh: '你们必晓得 ____，____ 必叫你们得以自由。',
    correctRu: 'и́стина',
    optionsRu: ['и́стина', 'та́йна', 'при́тча'],
    insightEn: 'Alḗtheia literally means "un-hiddenness" — reality revealed.',
    insightRu: 'Ἀλήθεια буквально означает «несокрытость» — открытая реальность.',
    insightZh: 'Ἀλήθεια 原意为“毫不遮蔽的揭示”——显明出来的真理。',
  },
  {
    id: 'str-11',
    strongs: 'H3820',
    language: 'Hebrew',
    original: 'לֵב',
    translit: 'Lēḇ',
    verseRef: 'Proverbs 4:23',
    verseSnippetEn: 'Above all else, guard your ____, for everything you do flows from it.',
    verseSnippetZh: '你要保守你的 ____，胜过保守一切，因为一生的果效是由心发出。',
    correctRu: 'се́рдце',
    optionsRu: ['се́рдце', 'дом', 'и́мя'],
    insightEn: 'Hebrew Lēḇ is the center of mind, will, and emotions together.',
    insightRu: 'В иврите לֵב — это не только чувства, но центр ума, воли и решений.',
    insightZh: '希伯来语 לֵב 不仅是情感，更是思想、意志与抉择的中心。',
  },
  {
    id: 'str-12',
    strongs: 'G4678',
    language: 'Greek',
    original: 'Σοφία',
    translit: 'Sophía',
    verseRef: 'James 1:5',
    verseSnippetEn: 'If any of you lacks ____, ask God, who gives generously.',
    verseSnippetZh: '你们中间若有缺少 ____ 的，应当求那厚赐与众人的神。',
    correctRu: 'му́дрость',
    optionsRu: ['му́дрость', 'бога́тство', 'те́рпение'],
    insightEn: 'Sophía is skill in living righteously and discerning God’s way.',
    insightRu: 'Σοφία — практическая духовная мудрость и умение жить верно.',
    insightZh: 'Σοφία 指践行公义并辨明神心意的属灵智慧。',
  },
  {
    id: 'str-13',
    strongs: 'H216',
    language: 'Hebrew',
    original: 'אוֹר',
    translit: 'ʾÔr',
    verseRef: 'Psalm 119:105',
    verseSnippetEn: 'Your word is a lamp for my feet, a ____ on my path.',
    verseSnippetZh: '你的话是我脚前的灯，是我路上的 ____。',
    correctRu: 'свет',
    optionsRu: ['свет', 'щит', 'ка́мень'],
    insightEn: 'Hebrew ʾÔr is the very first created reality in Genesis 1:3.',
    insightRu: 'Еврейское אוֹר — самый первый сотворённый дар в Бытии 1:3.',
    insightZh: '希伯来语 אוֹר 是创世记 1:3 最先被创造出的光。',
  },
  {
    id: 'str-14',
    strongs: 'G1515',
    language: 'Greek',
    original: 'Εἰρήνη',
    translit: 'Eirḗnē',
    verseRef: 'John 14:27',
    verseSnippetEn: '____ I leave with you; my ____ I give you.',
    verseSnippetZh: '我留下 ____ 给你们，我将我的 ____ 赐给你们。',
    correctRu: 'мир',
    optionsRu: ['мир', 'ра́дость', 'сла́ва'],
    insightEn: 'Eirḗnē is the New Testament Greek twin of Hebrew Shālôm.',
    insightRu: 'Εἰρήνη — новозаветный греческий эквивалент еврейского «шалом».',
    insightZh: 'Εἰρήνη 是新约希腊语中对应希伯来语“沙龙（平安）”的词。',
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
      feedbackZh: `请输入缺失的单词：「${expectedRaw}」。`,
    };
  }

  if (cleanUser === cleanExp) {
    return {
      exact: true,
      isAcceptable: true,
      issueType: 'perfect',
      feedbackEn: 'Exact match — spelling and case ending are spot on!',
      feedbackRu: 'Точное попадание — и орфография, и падежное окончание верны!',
      feedbackZh: '完全正确——拼写和词尾变格都非常准确！',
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
      feedbackZh: `听得很准！提示：这个词需用字母 «ё» → «${expectedRaw}»。`,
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
      feedbackZh: `词根正确，请检查俄语格位词尾！应为 «${expectedRaw}»（你输入了 «${cleanUser}»）。`,
    };
  }

  return {
    exact: false,
    isAcceptable: false,
    issueType: 'spelling',
    feedbackEn: `Close! Listen again — the verse word is «${expectedRaw}».`,
    feedbackRu: `Почти! Послушайте ещё раз — в стихе слово «${expectedRaw}».`,
    feedbackZh: `差一点！请再听一遍——经文中的词是 «${expectedRaw}»。`,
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
  lemmaZh?: string;
  caseNameRu: string;
  caseNameEn: string;
  caseNameZh?: string;
  questionRu: string;
  sentenceWithBlank: string;
  enTranslation: string;
  zhTranslation?: string;
  verseRef: string;
  correctForm: string;
  options: [string, string, string, string];
  clueRu: string;
  clueEn: string;
  clueZh?: string;
}

export interface ChronicleTimelineChallenge {
  id: string;
  themeRu: string;
  themeEn: string;
  themeZh?: string;
  events: Array<{
    order: number;
    titleRu: string;
    titleEn: string;
    titleZh?: string;
    snippetRu: string;
    ref: string;
  }>;
}

export interface ParableRiddleChallenge {
  id: string;
  metaphorRu: string;
  metaphorEn: string;
  metaphorZh?: string;
  riddleRu: string;
  riddleEn: string;
  riddleZh?: string;
  verseQuoteRu: string;
  verseRef: string;
  correctMeaningRu: string;
  correctMeaningEn: string;
  correctMeaningZh?: string;
  optionsRu: [string, string, string, string];
  optionsEn: [string, string, string, string];
  optionsZh?: [string, string, string, string];
  clueRu: string;
  clueEn: string;
  clueZh?: string;
}

export const CASE_ARCHITECT_CHALLENGES: CaseArchitectChallenge[] = [
  {
    id: 'case-1',
    lemmaRu: 'свет (м.р.)',
    lemmaEn: 'light (masc.)',
    lemmaZh: '光（阳性）',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    caseNameZh: '第五格 · 工具格',
    questionRu: 'Кем? Чем?',
    sentenceWithBlank: 'Господь одевается ____, как ризою.',
    enTranslation: 'The Lord wraps Himself in light as with a garment.',
    zhTranslation: '耶和华披上亮光，如披外袍。',
    verseRef: 'Псалом 103:2',
    correctForm: 'све́том',
    options: ['све́том', 'све́та', 'све́ту', 'све́те'],
    clueRu: 'Глагол «одеваться (чем?)» требует Творительного падежа с окончанием -ОМ.',
    clueEn: 'The verb "одеваться (with what?)" governs the Instrumental case ending -ОМ.',
    clueZh: '动词 «одеваться»（披戴什么？）支配工具格，词尾用 -ОМ。',
  },
  {
    id: 'case-2',
    lemmaRu: 'вера (ж.р.)',
    lemmaEn: 'faith (fem.)',
    lemmaZh: '信心（阴性）',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    caseNameZh: '第五格 · 工具格',
    questionRu: 'Кем? Чем? (Каким образом?)',
    sentenceWithBlank: 'Мы ходим ____, а не видением.',
    enTranslation: 'For we walk by faith, not by sight.',
    zhTranslation: '因我们行事为人是凭着信心，不是凭着眼见。',
    verseRef: '2 Коринфянам 5:7',
    correctForm: 'ве́рою',
    options: ['ве́рою', 'ве́ру', 'ве́ры', 'ве́ре'],
    clueRu: '«Ходить (чем? каким образом?)» — Творительный падеж женского рода (-ОЙ / -ОЮ).',
    clueEn: '"Walk (by what means?)" takes the Instrumental feminine ending (-ОЙ / -ОЮ).',
    clueZh: '«Ходить»（凭着什么方式行走？）要求阴性工具格词尾 (-ОЙ / -ОЮ)。',
  },
  {
    id: 'case-3',
    lemmaRu: 'начало (ср.р.)',
    lemmaEn: 'beginning (neut.)',
    lemmaZh: '起初（中性）',
    caseNameRu: 'Предложный падеж (Пр. п.)',
    caseNameEn: 'Prepositional Case',
    caseNameZh: '第六格 · 前置格',
    questionRu: 'В чём? Когда?',
    sentenceWithBlank: 'В ____ сотворил Бог небо и землю.',
    enTranslation: 'In the beginning God created the heavens and the earth.',
    zhTranslation: '起初，神创造天地。',
    verseRef: 'Бытие 1:1',
    correctForm: 'нача́ле',
    options: ['нача́ле', 'нача́ло', 'нача́ла', 'нача́лом'],
    clueRu: 'Предлог «В (чём? где? когда?)» требует Предложного падежа с окончанием -Е.',
    clueEn: 'Preposition "В (in what/when?)" requires the Prepositional case ending -Е.',
    clueZh: '前置词 «В»（在何时/何处？）支配前置格，词尾用 -Е。',
  },
  {
    id: 'case-4',
    lemmaRu: 'сердце (ср.р.)',
    lemmaEn: 'heart (neut.)',
    lemmaZh: '心（中性）',
    caseNameRu: 'Родительный падеж (Род. п.)',
    caseNameEn: 'Genitive Case',
    caseNameZh: '第二格 · 属格',
    questionRu: 'Чего?',
    sentenceWithBlank: 'От избытка ____ говорят уста.',
    enTranslation: 'Out of the overflow of the heart the mouth speaks.',
    zhTranslation: '因为心里所充满的，口里就说出来。',
    verseRef: 'Матфея 12:34',
    correctForm: 'се́рдца',
    options: ['се́рдца', 'се́рдцу', 'се́рдцем', 'сердца́х'],
    clueRu: 'Существительное «избыток (чего?)» требует Родительного падежа единственного числа (-А).',
    clueEn: '"Overflow (of what?)" governs the Genitive singular ending -А.',
    clueZh: '名词 «избыток»（……的充满）支配单数属格，词尾用 -А。',
  },
  {
    id: 'case-5',
    lemmaRu: 'мир (м.р.)',
    lemmaEn: 'world (masc.)',
    lemmaZh: '世人/世界（阳性）',
    caseNameRu: 'Дательный падеж (Дат. п.)',
    caseNameEn: 'Dative Case',
    caseNameZh: '第三格 · 与格',
    questionRu: 'Кому? Чему?',
    sentenceWithBlank: 'Вы — свет ____. Не может укрыться город, стоящий на верху горы.',
    enTranslation: 'You are the light of/for the world.',
    zhTranslation: '你们是世上的光。城造在山上是不能隐藏的。',
    verseRef: 'Матфея 5:14',
    correctForm: 'ми́ру',
    options: ['ми́ру', 'ми́ром', 'ми́ре', 'ми́ры'],
    clueRu: 'В библейском русском «свет (кому? чему?) ми́ру» выражает предназначение через Дательный падеж (-У).',
    clueEn: 'Biblical Russian uses the Dative case "свет ми́ру" (light unto the world) with ending -У.',
    clueZh: '圣经俄语中 «свет ми́ру»（照亮世界的光）使用与格词尾 -У。',
  },
  {
    id: 'case-6',
    lemmaRu: 'истина (ж.р.)',
    lemmaEn: 'truth (fem.)',
    lemmaZh: '真理（阴性）',
    caseNameRu: 'Винительный падеж (Вин. п.)',
    caseNameEn: 'Accusative Case',
    caseNameZh: '第四格 · 宾格',
    questionRu: 'Кого? Что?',
    sentenceWithBlank: 'И познаете ____, и истина сделает вас свободными.',
    enTranslation: 'And you will know the truth, and the truth will set you free.',
    zhTranslation: '你们必晓得真理，真理必叫你们得以自由。',
    verseRef: 'Иоанна 8:32',
    correctForm: 'и́стину',
    options: ['и́стину', 'и́стина', 'и́стине', 'и́стиной'],
    clueRu: 'Прямое дополнение при глаголе «познаете (что?)» ставится в Винительный падеж (-У).',
    clueEn: 'Direct object of "you will know (what?)" takes the Accusative feminine ending -У.',
    clueZh: '动词 «познаете»（认识什么？）的直接宾语用阴性宾格词尾 -У。',
  },
  {
    id: 'case-7',
    lemmaRu: 'слово (ср.р.)',
    lemmaEn: 'word (neut.)',
    lemmaZh: '话语（中性）',
    caseNameRu: 'Дательный падеж (Дат. п.)',
    caseNameEn: 'Dative Case',
    caseNameZh: '第三格 · 与格',
    questionRu: 'По чему?',
    sentenceWithBlank: 'По ____ Твоему закину сеть.',
    enTranslation: 'At Your word I will let down the nets.',
    zhTranslation: '但依从你的话，我就下网。',
    verseRef: 'Луки 5:5',
    correctForm: 'сло́ву',
    options: ['сло́ву', 'сло́вом', 'сло́ва', 'сло́ве'],
    clueRu: 'Предлог «ПО (чему?)» в значении согласия и основания всегда требует Дательного падежа (-У).',
    clueEn: 'Preposition "ПО (according to what?)" governs the Dative case ending -У.',
    clueZh: '前置词 «ПО»（依从/照着……）始终支配与格，词尾用 -У。',
  },
  {
    id: 'case-8',
    lemmaRu: 'хлеб (м.р.)',
    lemmaEn: 'bread (masc.)',
    lemmaZh: '食物/饼（阳性）',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    caseNameZh: '第五格 · 工具格',
    questionRu: 'Чем?',
    sentenceWithBlank: 'Не ____ одним будет жить человек, но всяким словом Божиим.',
    enTranslation: 'Man shall not live by bread alone, but by every word of God.',
    zhTranslation: '人活着，不是单靠食物，乃是靠神口里所出的一切话。',
    verseRef: 'Матфея 4:4',
    correctForm: 'хле́бом',
    options: ['хле́бом', 'хле́ба', 'хле́бу', 'хле́бе'],
    clueRu: '«Жить (чем?)» — источник и средство жизни выражаются Творительным падежом (-ОМ).',
    clueEn: '"Live (by what means?)" takes the Instrumental masculine ending -ОМ.',
    clueZh: '«Жить»（靠什么活着？）使用工具格阳性词尾 -ОМ。',
  },
  {
    id: 'case-9',
    lemmaRu: 'гора (ж.р.)',
    lemmaEn: 'mountain (fem.)',
    lemmaZh: '山（阴性）',
    caseNameRu: 'Винительный падеж движения (Вин. п.)',
    caseNameEn: 'Accusative of Motion',
    caseNameZh: '第四格 · 方向宾格',
    questionRu: 'Куда? На что?',
    sentenceWithBlank: 'Увидев народ, Он взошёл на ____.',
    enTranslation: 'Seeing the crowds, He went up on the mountain.',
    zhTranslation: '耶稣看见这许多的人，就上了山。',
    verseRef: 'Матфея 5:1',
    correctForm: 'го́ру',
    options: ['го́ру', 'горе́', 'горо́й', 'го́ры'],
    clueRu: 'Движение «взошёл НА (куда? на что?)» требует Винительного падежа (-У) со сдвигом ударения на корень: го́ру.',
    clueEn: 'Motion "went up ONTO (where to?)" takes Accusative (-У) with stress shifting to the stem: го́ру.',
    clueZh: '表示趋向动作 «взошёл НА»（往何处去？）要求宾格 (-У)，重音前移到词根：го́ру。',
  },
  {
    id: 'case-10',
    lemmaRu: 'благодать (ж.р., 3-е скл.)',
    lemmaEn: 'grace (fem. 3rd decl.)',
    lemmaZh: '恩典（阴性第三变格）',
    caseNameRu: 'Творительный падеж (Тв. п.)',
    caseNameEn: 'Instrumental Case',
    caseNameZh: '第五格 · 工具格',
    questionRu: 'Чем?',
    sentenceWithBlank: 'Ибо ____ вы спасены через веру.',
    enTranslation: 'For by grace you have been saved through faith.',
    zhTranslation: '你们得救是本乎恩，也因着信。',
    verseRef: 'Ефесянам 2:8',
    correctForm: 'благода́тью',
    options: ['благода́тью', 'благода́ти', 'благода́ть', 'благода́тям'],
    clueRu: 'Существительные женского рода на -Ь в Творительном падеже имеют окончание -ЬЮ.',
    clueEn: 'Feminine 3rd-declension nouns ending in -Ь take -ЬЮ in the Instrumental case.',
    clueZh: '以 -Ь 结尾的阴性第三变格名词，其工具格词尾为 -ЬЮ。',
  },
];

export const CHRONICLE_TIMELINE_CHALLENGES: ChronicleTimelineChallenge[] = [
  {
    id: 'chron-genesis',
    themeRu: 'От Сотворения мира до Завета с Авраамом',
    themeEn: 'From Creation to the Abrahamic Covenant',
    themeZh: '从创世到亚伯拉罕之约',
    events: [
      {
        order: 1,
        titleRu: 'Да будет свет!',
        titleEn: 'Let There Be Light!',
        titleZh: '神说：要有光！',
        snippetRu: 'В начале сотворил Бог небо и землю... И сказал Бог: да будет свет.',
        ref: 'Бытие 1:1–3',
      },
      {
        order: 2,
        titleRu: 'Насаждение сада в Эдеме',
        titleEn: 'Planting of the Garden of Eden',
        titleZh: '在东方的伊甸立了一个园子',
        snippetRu: 'И насадил Господь Бог рай в Эдеме на востоке и поместил там человека.',
        ref: 'Бытие 2:8',
      },
      {
        order: 3,
        titleRu: 'Ковчег Ноя и радуга Завета',
        titleEn: "Noah's Ark & Rainbow Covenant",
        titleZh: '挪亚方舟与立约的彩虹',
        snippetRu: 'Я полагаю радугу Мою в облаке, чтоб она была знамением завета.',
        ref: 'Бытие 9:13',
      },
      {
        order: 4,
        titleRu: 'Призвание Авраама из Харрана',
        titleEn: 'Call of Abraham',
        titleZh: '亚伯拉罕蒙召离开哈兰',
        snippetRu: 'Пойди из земли твоей... в землю, которую Я укажу тебе.',
        ref: 'Бытие 12:1',
      },
    ],
  },
  {
    id: 'chron-exodus',
    themeRu: 'Исход и путь к Земле Обетованной',
    themeEn: 'The Exodus to the Promised Land',
    themeZh: '出埃及与前往应许之地',
    events: [
      {
        order: 1,
        titleRu: 'Неопалимая купина у горы Хорив',
        titleEn: 'The Burning Bush at Horeb',
        titleZh: '何烈山烧而不毁的荆棘',
        snippetRu: 'Куст горит огнём, но куст не сгорает.',
        ref: 'Исход 3:2',
      },
      {
        order: 2,
        titleRu: 'Переход через Чермное море',
        titleEn: 'Crossing the Red Sea',
        titleZh: '走干地过红海',
        snippetRu: 'И пошли сыны Израилевы среди моря по суше: воды же были им стеною.',
        ref: 'Исход 14:22',
      },
      {
        order: 3,
        titleRu: 'Дарование Десяти Заповедей на Синае',
        titleEn: 'Ten Commandments on Mount Sinai',
        titleZh: '在西奈山颁布十诫',
        snippetRu: 'Господь сошёл на гору Синай... и изрёк Бог все слова сии.',
        ref: 'Исход 19:20; 20:1',
      },
      {
        order: 4,
        titleRu: 'Падение стен Иерихона при Иисусе Навине',
        titleEn: 'Walls of Jericho Fall under Joshua',
        titleZh: '约书亚攻破耶利哥城墙',
        snippetRu: 'Народ воскликнул громким голосом, и обрушилась стена города.',
        ref: 'Иисус Навин 6:19',
      },
    ],
  },
  {
    id: 'chron-kings',
    themeRu: 'Эпоха Царей и Пророков',
    themeEn: 'Era of Kings & Prophets',
    themeZh: '列王与先知时代',
    events: [
      {
        order: 1,
        titleRu: 'Победа юного Давида над Голиафом',
        titleEn: 'David Defeats Goliath',
        titleZh: '少年大卫战胜歌利亚',
        snippetRu: 'Ты идёшь против меня с мечом и копьём, а я иду во имя Господа Саваофа.',
        ref: '1 Царств 17:45',
      },
      {
        order: 2,
        titleRu: 'Освящение Храма царём Соломоном',
        titleEn: 'Solomon Dedicates the Temple',
        titleZh: '所罗门王奉献圣殿',
        snippetRu: 'Слава Господня наполнила храм Господень.',
        ref: '3 Царств 8:11',
      },
      {
        order: 3,
        titleRu: 'Молитва Илии и огонь с неба на горе Кармил',
        titleEn: 'Elijah on Mount Carmel',
        titleZh: '以利亚在迦密山求告天降圣火',
        snippetRu: 'И ниспал огонь Господень и пожрал всесожжение и дрова и камни.',
        ref: '3 Царств 18:38',
      },
      {
        order: 4,
        titleRu: 'Возвращение из плена и восстановление стен при Неемии',
        titleEn: 'Nehemiah Rebuilds the Walls of Jerusalem',
        titleZh: '尼希米重建耶路撒冷城墙',
        snippetRu: 'Стена была совершена в пятьдесят два дня.',
        ref: 'Неемия 6:15',
      },
    ],
  },
  {
    id: 'chron-gospels',
    themeRu: 'Земной путь Господа Иисуса Христа',
    themeEn: 'Earthly Ministry of Jesus Christ',
    themeZh: '主耶稣基督的地上侍奉',
    events: [
      {
        order: 1,
        titleRu: 'Рождество в Вифлееме и песнь ангелов',
        titleEn: 'Nativity in Bethlehem',
        titleZh: '伯利恒降生与天使赞歌',
        snippetRu: 'Слава в вышних Богу, и на земле мир, в человеках благоволение!',
        ref: 'Луки 2:14',
      },
      {
        order: 2,
        titleRu: 'Крещение в Иордане',
        titleEn: 'Baptism in the Jordan River',
        titleZh: '在约旦河受洗',
        snippetRu: 'Сей есть Сын Мой Возлюбленный, в Котором Моё благоволение.',
        ref: 'Матфея 3:17',
      },
      {
        order: 3,
        titleRu: 'Нагорная проповедь о блаженствах',
        titleEn: 'Sermon on the Mount',
        titleZh: '登山宝训与八福',
        snippetRu: 'Блаженны чистые сердцем, ибо они Бога узрят.',
        ref: 'Матфея 5:8',
      },
      {
        order: 4,
        titleRu: 'Славное Воскресение: «Его нет здесь — Он воскрес!»',
        titleEn: 'The Resurrection Morning',
        titleZh: '荣耀复活：“他不在这里，已经复活了！”',
        snippetRu: 'Что вы ищете живого между мёртвыми? Его нет здесь: Он воскрес.',
        ref: 'Луки 24:5–6',
      },
    ],
  },
  {
    id: 'chron-acts',
    themeRu: 'Рождение Церкви и миссия Апостолов',
    themeEn: 'Birth of the Church & Apostolic Mission',
    themeZh: '教会的建立与使徒宣教',
    events: [
      {
        order: 1,
        titleRu: 'Сошествие Святого Духа в день Пятидесятницы',
        titleEn: 'Day of Pentecost in Jerusalem',
        titleZh: '五旬节圣灵降临',
        snippetRu: 'И исполнились все Духа Святого, и начали говорить на иных языках.',
        ref: 'Деяния 2:4',
      },
      {
        order: 2,
        titleRu: 'Обращение Савла на пути в Дамаск',
        titleEn: 'Conversion of Saul on the Road to Damascus',
        titleZh: '扫罗在大马士革路上归主',
        snippetRu: 'Внезапно осиял его свет с неба.',
        ref: 'Деяния 9:3',
      },
      {
        order: 3,
        titleRu: 'Речь апостола Павла в Афинском Ареопаге',
        titleEn: "Paul's Address at the Areopagus in Athens",
        titleZh: '保罗在雅典亚略巴古讲道',
        snippetRu: 'Бог, сотворивший мир и всё, что в нём... недалеко от каждого из нас.',
        ref: 'Деяния 17:24, 27',
      },
      {
        order: 4,
        titleRu: 'Видение нового неба и новой земли на Патмосе',
        titleEn: 'New Heaven & New Earth in Revelation',
        titleZh: '拔摩海岛上新天新地的异象',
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
    metaphorZh: '“世上的盐”',
    riddleRu: 'В древности она хранила пищу от порчи и придавала ей вкус. Кем назвал Иисус Своих учеников в Нагорной проповеди?',
    riddleEn: 'In antiquity it preserved food from decay and gave flavor. What does this metaphor signify for disciples?',
    riddleZh: '古代它用来防止食物腐坏并增添滋味。耶稣在登山宝训中用它比喻门徒的什么使命？',
    verseQuoteRu: 'Вы — соль земли́. Если же соль потеряет силу, то чем сделаешь её солёною?',
    verseRef: 'Матфея 5:13',
    correctMeaningRu: 'Призвание хранить мир от нравственного распада и нести духовную чистоту',
    correctMeaningEn: 'Preserving the world from moral decay through faithful, pure witness',
    correctMeaningZh: '以忠信圣洁的见证保守世界免于败坏并带来正面影响',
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
    optionsZh: [
      '以忠信圣洁的见证保守世界免于败坏并带来正面影响',
      '死海沿岸贸易所积累的物质财富',
      '远离人群、隐居修行的生活',
      '严格遵守古代饮食烹调习俗',
    ],
    clueRu: 'Соль мала по объёму, но изменяет и сохраняет всё, к чему прикасается.',
    clueEn: 'Salt is small in quantity yet transforms and preserves everything it touches.',
    clueZh: '盐虽微少，却能改变并保守它所接触的一切。',
  },
  {
    id: 'par-mustard',
    metaphorRu: '«Го́рчичное зерно́»',
    metaphorEn: '"The Mustard Seed"',
    metaphorZh: '“一粒芥菜种”',
    riddleRu: 'Оно меньше всех семян на поле, но, когда вырастает, становится деревом, в ветвях которого укрываются птицы небесные.',
    riddleEn: 'Smallest of garden seeds, yet when full-grown it becomes a tree where birds of the air nest.',
    riddleZh: '它在百种里原是最小的，长起来却成了大树，连天上的飞鸟也来宿在它的枝上。它象征什么？',
    verseQuoteRu: 'Царство Небесное подобно зе́рну горчи́чному, которое человек взял и посеял на поле своём.',
    verseRef: 'Матфея 13:31–32',
    correctMeaningRu: 'Великий рост Царства Божия и живой веры из самого малого и незаметного начала',
    correctMeaningEn: 'Mighty growth of God’s Kingdom and living faith from humble beginnings',
    correctMeaningZh: '神的国与活的信心虽起初微末，却必蓬勃成长壮大',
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
    optionsZh: [
      '神的国与活的信心虽起初微末，却必蓬勃成长壮大',
      '必须只在石地里播种',
      '生命中试炼与愁苦的辛辣滋味',
      '世上荣华迅速凋谢',
    ],
    clueRu: 'Контраст между крошечным семенем в начале и раскидистым деревом в итоге.',
    clueEn: 'Contrast between the tiny seed at the start and the sheltering tree at the end.',
    clueZh: '起初微小如籽粒，终成枝繁叶茂的荫庇大树。',
  },
  {
    id: 'par-pearl',
    metaphorRu: '«Драгоце́нная жемчу́жина»',
    metaphorEn: '"Pearl of Great Price"',
    metaphorZh: '“重价的珠子”',
    riddleRu: 'Купец искал красивые жемчужины и, найдя одну драгоценную, пошёл и продал всё, что имел, и купил её.',
    riddleEn: 'A merchant seeking fine pearls found one of supreme value, sold all he had, and bought it.',
    riddleZh: '买卖人寻找好珠子，遇见一颗极贵的，就去变卖他一切所有的买了这颗珠子。这比喻说明了什么？',
    verseQuoteRu: 'Ещё подобно Царство Небесное купцу, ищущему хороших жемчужин.',
    verseRef: 'Матфея 13:45–46',
    correctMeaningRu: 'Высшая ценность Царства Божия, ради которой человек с радостью оставляет всё второстепенное',
    correctMeaningEn: 'The supreme worth of God’s Kingdom, surpassing every earthly possession',
    correctMeaningZh: '天国至高无上的价值，胜过世上一切次要之物',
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
    optionsZh: [
      '天国至高无上的价值，胜过世上一切次要之物',
      '建议将银钱投入海上贸易',
      '古代王室袍服的华美装饰',
      '人类永远无法寻获的奥秘',
    ],
    clueRu: 'Когда находишь главное сокровище жизни, всё остальное теряет прежнюю цену.',
    clueEn: 'Once the ultimate treasure of life is found, everything else pales in comparison.',
    clueZh: '一旦寻见生命中最宝贵的至宝，其余一切都会甘心舍弃。',
  },
  {
    id: 'par-sower',
    metaphorRu: '«Се́ятель и до́брая земля́»',
    metaphorEn: '"The Sower & Good Soil"',
    metaphorZh: '“撒种与好土”',
    riddleRu: 'Одно и то же чистое семя упало при дороге, на камень, в терние и на добрую почву — и дало плод в сто крат.',
    riddleEn: 'The exact same seed fell along the path, on rock, among thorns, and on good soil yielding a hundredfold.',
    riddleZh: '同样的好种子落在路旁、磐石、荆棘与好土里，惟独好土结实百倍。四样田地代表什么？',
    verseQuoteRu: 'А упавшее на добрую землю — это те, которые, услышав слово, хранят его в добром и чистом сердце.',
    verseRef: 'Луки 8:15',
    correctMeaningRu: 'Разное состояние человеческого сердца, принимающего или заглушающего Слово Божие',
    correctMeaningEn: 'Different conditions of the human heart receiving or choking God’s Word',
    correctMeaningZh: '人听见神道时内心截然不同的领受与回应状态',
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
    optionsZh: [
      '人听见神道时内心截然不同的领受与回应状态',
      '加利利小麦与大麦品种的植物学差异',
      '收成完全取决于季节雨水与风向',
      '农夫与牧羊人的工作比较',
    ],
    clueRu: 'Семя — это Слово Божие, а четыре вида почвы — четыре отклика сердца.',
    clueEn: 'The seed is the Word of God, and the four soils are four responses of the heart.',
    clueZh: '种子代表神的道，四种土壤象征人心的四种光景。',
  },
  {
    id: 'par-house-rock',
    metaphorRu: '«Дом на ка́мне»',
    metaphorEn: '"House Built on the Rock"',
    metaphorZh: '“盖在磐石上的房子”',
    riddleRu: 'Пошёл дождь, разлились реки, подули ветры и устремились на тот дом — и он не упал.',
    riddleEn: 'The rain fell, the floods came, and the winds blew and beat on that house, yet it did not fall.',
    riddleZh: '雨淋、水冲、风吹撞着那房子，房子总不倒塌，因为根基立在磐石上。它比喻什么？',
    verseQuoteRu: 'Всякого, кто слушает слова Мои сии и исполняет их, уподоблю мужу благоразумному, который построил дом свой на ка́мне.',
    verseRef: 'Матфея 7:24–25',
    correctMeaningRu: 'Жизнь, основанная не только на слушании, но и на деятельном исполнении слов Христа',
    correctMeaningEn: 'A life anchored not merely in hearing, but in actively practicing Christ’s words',
    correctMeaningZh: '不仅听见基督的话，而且切实去行的稳固生命根基',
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
    optionsZh: [
      '不仅听见基督的话，而且切实去行的稳固生命根基',
      '犹大山区石筑要塞的建筑技艺',
      '冬季暴风雨期间避免外出旅行',
      '观察云象以预测天气变化',
    ],
    clueRu: 'Оба строителя слышали Слово, но только один воплотил его в деле.',
    clueEn: 'Both builders heard the Word, but only one put it into practice.',
    clueZh: '两人都听见了真理，唯有聪明人将话语付诸行动。',
  },
  {
    id: 'par-vine',
    metaphorRu: '«И́стинная виногра́дная лоза́»',
    metaphorEn: '"The True Vine & Branches"',
    metaphorZh: '“真葡萄树与枝子”',
    riddleRu: 'Как ветвь не может приносить плода сама собою, если не будет на стволе, так и ученик без живой связи с Учителем.',
    riddleEn: 'Just as a branch cannot bear fruit by itself unless it abides in the trunk, so is the disciple.',
    riddleZh: '枝子若不常在葡萄树上，自己就不能结果子；门徒若不与主联合也是如此。重点词是什么？',
    verseQuoteRu: 'Я есмь лоза́, а вы — ве́тви; кто пребывает во Мне, и Я в нём, тот приносит много плода.',
    verseRef: 'Иоанна 15:5',
    correctMeaningRu: 'Непрерывное духовное единение со Христом как единственный источник духовного плода',
    correctMeaningEn: 'Abiding in living communion with Christ as the source of all spiritual fruit',
    correctMeaningZh: '时刻常在基督里面与祂联合，是一切属灵果子的源泉',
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
    optionsZh: [
      '时刻常在基督里面与祂联合，是一切属灵果子的源泉',
      '秋收节期采摘葡萄的传统习俗',
      '只有外在群体的身份却无内在信心',
      '枝条之间彼此争夺阳光',
    ],
    clueRu: 'Ключевое русское слово этой притчи — «пребыва́ть» (оставаться в живом союзе).',
    clueEn: 'The key Russian verb in this parable is "пребыва́ть" (to abide/remain connected).',
    clueZh: '这段比喻的核心俄语动词是 «пребыва́ть»（常在、保持紧密连结）。',
  },
];

