import {Artifact3DId, CEFRLevel, VerseCoord} from '../types';

export interface DailyMannaItem {
  id: string;
  book: number;
  chapter: number;
  verse: number;
  refEn: string;
  ruText: string;
  enText: string;
  keyWordRu: string;
  keyWordGloss: string;
  questionEn: string;
  optionsEn: string[];
  correctIdx: number;
}

export const DAILY_MANNA_ITEMS: DailyMannaItem[] = [
  {
    id: 'dm-1',
    book: 43,
    chapter: 1,
    verse: 5,
    refEn: 'John 1:5',
    ruText: 'Свет во тьме светит, и тьма не объяла его.',
    enText: 'The Light shines in the darkness, and the darkness has not overcome it.',
    keyWordRu: 'све́тит',
    keyWordGloss: 'shines (from root свет — light)',
    questionEn: 'What does «све́тит» mean in this verse?',
    optionsEn: ['Shines', 'Whispers', 'Builds', 'Rests'],
    correctIdx: 0,
  },
  {
    id: 'dm-2',
    book: 52,
    chapter: 5,
    verse: 16,
    refEn: '1 Thessalonians 5:16',
    ruText: 'Всегда радуйтесь.',
    enText: 'Rejoice at all times.',
    keyWordRu: 'ра́дуйтесь',
    keyWordGloss: 'rejoice! (imperative plural, from радость — joy)',
    questionEn: 'Which Russian word means "always" here?',
    optionsEn: ['Всегда́', 'Ра́дуйтесь', 'Тьма', 'Сло́во'],
    correctIdx: 0,
  },
  {
    id: 'dm-3',
    book: 62,
    chapter: 4,
    verse: 8,
    refEn: '1 John 4:8',
    ruText: 'Кто не любит, тот не познал Бога, потому что Бог есть любовь.',
    enText: 'Whoever does not love does not know God, because God is love.',
    keyWordRu: 'любо́вь',
    keyWordGloss: 'love (feminine noun ending in soft sign ь)',
    questionEn: 'How do you say "God is love" in Russian?',
    optionsEn: ['Бог есть любо́вь', 'Бог есть ми́р', 'Бог есть хле́б', 'Бог есть вре́мя'],
    correctIdx: 0,
  },
  {
    id: 'dm-4',
    book: 19,
    chapter: 150,
    verse: 6,
    refEn: 'Psalm 150:6',
    ruText: 'Всё дышащее да хвалит Господа! Аллилуия.',
    enText: 'Let everything that has breath praise the LORD! Hallelujah.',
    keyWordRu: 'хва́лит',
    keyWordGloss: 'praises (from хвали́ть — to praise)',
    questionEn: 'What action does «хва́лит» describe?',
    optionsEn: ['Praises', 'Listens', 'Travels', 'Writes'],
    correctIdx: 0,
  },
  {
    id: 'dm-5',
    book: 40,
    chapter: 5,
    verse: 9,
    refEn: 'Matthew 5:9',
    ruText: 'Блаженны миротворцы, ибо они будут наречены сынами Божиими.',
    enText: 'Blessed are the peacemakers, for they will be called sons of God.',
    keyWordRu: 'миротво́рцы',
    keyWordGloss: 'peacemakers (мир peace + творить make)',
    questionEn: 'Which two roots form «миротво́рцы»?',
    optionsEn: ['Peace + make', 'Light + walk', 'Heart + speak', 'Truth + keep'],
    correctIdx: 0,
  },
  {
    id: 'dm-6',
    book: 43,
    chapter: 14,
    verse: 6,
    refEn: 'John 14:6',
    ruText: 'Я есмь путь и истина и жизнь.',
    enText: 'I am the way and the truth and the life.',
    keyWordRu: 'и́стина',
    keyWordGloss: 'truth (accent on the first syllable)',
    questionEn: 'What does «путь и и́стина и жи́знь» mean?',
    optionsEn: ['Way, truth, and life', 'Bread, water, and wine', 'Sky, earth, and sea', 'Faith, hope, and peace'],
    correctIdx: 0,
  },
  {
    id: 'dm-7',
    book: 40,
    chapter: 7,
    verse: 7,
    refEn: 'Matthew 7:7',
    ruText: 'Просите, и дано будет вам; ищите, и найдёте; стучите, и отворят вам.',
    enText: 'Ask, and it will be given to you; seek, and you will find; knock, and the door will be opened.',
    keyWordRu: 'ищи́те',
    keyWordGloss: 'seek! (plural command from иска́ть)',
    questionEn: 'What is the English meaning of «ищи́те»?',
    optionsEn: ['Seek', 'Sing', 'Sleep', 'Forgive'],
    correctIdx: 0,
  },
  {
    id: 'dm-8',
    book: 4,
    chapter: 6,
    verse: 24,
    refEn: 'Numbers 6:24',
    ruText: 'Да благословит тебя Господь и сохранит тебя!',
    enText: 'The LORD bless you and keep you!',
    keyWordRu: 'благослови́т',
    keyWordGloss: 'bless (благо good + слово word)',
    questionEn: 'Literally, «благослови́ть» combines "good" + which word?',
    optionsEn: ['Word (сло́во)', 'House (дом)', 'Mountain (гора́)', 'Water (вода́)'],
    correctIdx: 0,
  },
];

export interface PlacementQuestion {
  id: string;
  targetLevel: CEFRLevel;
  promptEn: string;
  promptRu?: string;
  options: string[];
  correctIdx: number;
  explanationEn: string;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pl-1',
    targetLevel: 'A0',
    promptEn: 'Which Cyrillic word is pronounced "mir" (peace)?',
    options: ['мир', 'свет', 'дом', 'хлеб'],
    correctIdx: 0,
    explanationEn: '«Мир» (m-i-r) means both "peace" and "world" in Russian Scripture.',
  },
  {
    id: 'pl-2',
    targetLevel: 'A1',
    promptEn: 'Translate this short verse:',
    promptRu: 'Всегда радуйтесь. Непрестанно молитесь.',
    options: [
      'Always rejoice. Pray without ceasing.',
      'Walk in the morning. Rest in the evening.',
      'Read the scroll. Sing a new song.',
      'Love your neighbor. Keep the path.',
    ],
    correctIdx: 0,
    explanationEn: '«Всегда радуйтесь» (always rejoice) and «молитесь» (pray) are core A1 verbs.',
  },
  {
    id: 'pl-3',
    targetLevel: 'A2',
    promptEn: 'What is the meaning of «В начале было Слово»?',
    promptRu: 'В начале было Слово, и Слово было у Бога.',
    options: [
      'In the beginning was the Word',
      'At sunset came the shepherd',
      'Inside the temple stood a lamp',
      'Before the storm rose the wind',
    ],
    correctIdx: 0,
    explanationEn: '«В начале» uses the Prepositional case ("in the beginning").',
  },
  {
    id: 'pl-4',
    targetLevel: 'B1',
    promptEn: 'Why is «сердцем» in the Instrumental case in «Блаженны чистые сердцем»?',
    promptRu: 'Блаженны чистые сердцем, ибо они Бога узрят.',
    options: [
      'It means "pure in/by heart" (characterizing the quality)',
      'It means "moving toward the heart"',
      'It marks the direct object of a verb',
      'It is plural for "hearts"',
    ],
    correctIdx: 0,
    explanationEn: 'Russian uses the Instrumental case («сердцем», «духом») to specify the sphere of a quality.',
  },
  {
    id: 'pl-5',
    targetLevel: 'B2',
    promptEn: 'Which Slavic root connects «благодать», «благословение», and «благовестие»?',
    options: ['благо- (good / grace)', 'свет- (light)', 'прав- (just)', 'слав- (glory)'],
    correctIdx: 0,
    explanationEn: 'The root «благо-» (good, gracious) anchors dozens of Russian biblical words.',
  },
  {
    id: 'pl-6',
    targetLevel: 'C1',
    promptEn: 'In poetic Russian Scripture, what register does «у́зрят» ("they shall behold") belong to?',
    promptRu: 'Блаженны чистые сердцем, ибо они Бога узрят.',
    options: [
      'Elevated Church-Slavonic / poetic literary Russian',
      'Casual everyday spoken slang',
      'Modern technical vocabulary',
      'Past-tense colloquial narrative',
    ],
    correctIdx: 0,
    explanationEn: '«Узрят» (from узреть) is an elevated poetic counterpart to everyday «увидят».',
  },
];

export interface LivingRootFamily {
  id: string;
  rootRu: string;
  meaningEn: string;
  color: string;
  words: Array<{
    ru: string;
    glossEn: string;
    posEn: string;
    verseRef: string;
  }>;
}

export const LIVING_ROOT_FAMILIES: LivingRootFamily[] = [
  {
    id: 'root-blago',
    rootRu: 'благо-',
    meaningEn: 'goodness, blessing, grace',
    color: '#2D6A4F',
    words: [
      {ru: 'благода́ть', glossEn: 'grace', posEn: 'Noun', verseRef: 'John 1:14'},
      {ru: 'благослове́ние', glossEn: 'blessing', posEn: 'Noun', verseRef: 'Num 6:24'},
      {ru: 'благове́стие', glossEn: 'good news / gospel', posEn: 'Noun', verseRef: 'Mark 1:1'},
      {ru: 'благодари́ть', glossEn: 'to give thanks', posEn: 'Verb', verseRef: '1 Thess 5:18'},
    ],
  },
  {
    id: 'root-mir',
    rootRu: 'мир-',
    meaningEn: 'peace, world, harmony',
    color: '#2E7D6B',
    words: [
      {ru: 'ми́р', glossEn: 'peace / world', posEn: 'Noun', verseRef: 'John 14:27'},
      {ru: 'миротво́рец', glossEn: 'peacemaker', posEn: 'Noun', verseRef: 'Matt 5:9'},
      {ru: 'примире́ние', glossEn: 'reconciliation', posEn: 'Noun', verseRef: '2 Cor 5:18'},
      {ru: 'смире́ние', glossEn: 'humility', posEn: 'Noun', verseRef: 'Prov 15:33'},
    ],
  },
  {
    id: 'root-svet',
    rootRu: 'свет-',
    meaningEn: 'light, shining, radiance',
    color: '#C7791C',
    words: [
      {ru: 'све́т', glossEn: 'light', posEn: 'Noun', verseRef: 'Gen 1:3'},
      {ru: 'све́тит', glossEn: 'shines', posEn: 'Verb', verseRef: 'John 1:5'},
      {ru: 'свети́льник', glossEn: 'lamp / lantern', posEn: 'Noun', verseRef: 'Matt 5:15'},
      {ru: 'просвеща́ет', glossEn: 'enlightens', posEn: 'Verb', verseRef: 'John 1:9'},
    ],
  },
  {
    id: 'root-slovo',
    rootRu: 'слов-',
    meaningEn: 'word, speech, message',
    color: '#3B5998',
    words: [
      {ru: 'сло́во', glossEn: 'word / Logos', posEn: 'Noun', verseRef: 'John 1:1'},
      {ru: 'благослови́ть', glossEn: 'to bless (speak good)', posEn: 'Verb', verseRef: 'Num 6:24'},
      {ru: 'посло́вица', glossEn: 'proverb', posEn: 'Noun', verseRef: 'Prov 1:1'},
      {ru: 'славосло́вие', glossEn: 'doxology / praise', posEn: 'Noun', verseRef: 'Ps 150:1'},
    ],
  },
  {
    id: 'root-lyub',
    rootRu: 'люб-',
    meaningEn: 'love, cherish, beloved',
    color: '#B5485D',
    words: [
      {ru: 'любо́вь', glossEn: 'love', posEn: 'Noun', verseRef: '1 John 4:8'},
      {ru: 'лю́бит', glossEn: 'loves', posEn: 'Verb', verseRef: 'John 3:16'},
      {ru: 'возлю́бленный', glossEn: 'beloved', posEn: 'Adjective', verseRef: 'Matt 3:17'},
      {ru: 'братолю́бие', glossEn: 'brotherly love', posEn: 'Noun', verseRef: 'Heb 13:1'},
    ],
  },
  {
    id: 'root-zhizn',
    rootRu: 'жи- / жизн-',
    meaningEn: 'life, living, dwell',
    color: '#4F772D',
    words: [
      {ru: 'жи́знь', glossEn: 'life', posEn: 'Noun', verseRef: 'John 14:6'},
      {ru: 'живо́й', glossEn: 'living / alive', posEn: 'Adjective', verseRef: 'John 4:10'},
      {ru: 'жи́ть', glossEn: 'to live', posEn: 'Verb', verseRef: 'Gal 2:20'},
      {ru: 'оживля́ет', glossEn: 'gives life / revives', posEn: 'Verb', verseRef: '2 Cor 3:6'},
    ],
  },
  {
    id: 'root-ver',
    rootRu: 'вер-',
    meaningEn: 'faith, trust, faithfulness',
    color: '#6C584C',
    words: [
      {ru: 'ве́ра', glossEn: 'faith', posEn: 'Noun', verseRef: 'Heb 11:1'},
      {ru: 'ве́рующий', glossEn: 'believer', posEn: 'Participle', verseRef: 'John 3:16'},
      {ru: 'ве́рный', glossEn: 'faithful', posEn: 'Adjective', verseRef: 'Matt 25:21'},
      {ru: 'дове́рие', glossEn: 'trust', posEn: 'Noun', verseRef: 'Prov 3:5'},
    ],
  },
  {
    id: 'root-pravd',
    rootRu: 'прав-',
    meaningEn: 'truth, righteousness, straight',
    color: '#7A542E',
    words: [
      {ru: 'пра́вда', glossEn: 'righteousness / truth', posEn: 'Noun', verseRef: 'Matt 5:6'},
      {ru: 'пра́ведный', glossEn: 'righteous', posEn: 'Adjective', verseRef: 'Ps 1:6'},
      {ru: 'оправда́ние', glossEn: 'justification', posEn: 'Noun', verseRef: 'Rom 5:1'},
      {ru: 'направля́ет', glossEn: 'guides / directs', posEn: 'Verb', verseRef: 'Prov 3:6'},
    ],
  },
];

export interface CyrillicLetterItem {
  upper: string;
  lower: string;
  soundEn: string;
  exampleRu: string;
  exampleEn: string;
  category: 'vowel' | 'consonant' | 'sign';
}

export const CYRILLIC_ALPHABET: CyrillicLetterItem[] = [
  {upper: 'А', lower: 'а', soundEn: 'a (as in father)', exampleRu: 'Ами́нь', exampleEn: 'Amen', category: 'vowel'},
  {upper: 'Б', lower: 'б', soundEn: 'b (as in bread)', exampleRu: 'Благода́ть', exampleEn: 'Grace', category: 'consonant'},
  {upper: 'В', lower: 'в', soundEn: 'v (as in vine)', exampleRu: 'Ве́ра', exampleEn: 'Faith', category: 'consonant'},
  {upper: 'Г', lower: 'г', soundEn: 'g (as in garden)', exampleRu: 'Госпо́дь', exampleEn: 'Lord', category: 'consonant'},
  {upper: 'Д', lower: 'д', soundEn: 'd (as in dove)', exampleRu: 'Добро́', exampleEn: 'Goodness', category: 'consonant'},
  {upper: 'Е', lower: 'е', soundEn: 'ye (as in yes)', exampleRu: 'Ева́нгелие', exampleEn: 'Gospel', category: 'vowel'},
  {upper: 'Ё', lower: 'ё', soundEn: 'yo (always stressed)', exampleRu: 'Найдёте', exampleEn: 'You will find', category: 'vowel'},
  {upper: 'Ж', lower: 'ж', soundEn: 'zh (as in treasure)', exampleRu: 'Жи́знь', exampleEn: 'Life', category: 'consonant'},
  {upper: 'З', lower: 'з', soundEn: 'z (as in Zion)', exampleRu: 'Земля́', exampleEn: 'Earth', category: 'consonant'},
  {upper: 'И', lower: 'и', soundEn: 'ee (as in peace)', exampleRu: 'И́стина', exampleEn: 'Truth', category: 'vowel'},
  {upper: 'Й', lower: 'й', soundEn: 'y (short, as in joy)', exampleRu: 'До́брый', exampleEn: 'Good', category: 'consonant'},
  {upper: 'К', lower: 'к', soundEn: 'k (as in king)', exampleRu: 'Кро́ткие', exampleEn: 'Meek', category: 'consonant'},
  {upper: 'Л', lower: 'л', soundEn: 'l (as in lamp)', exampleRu: 'Любо́вь', exampleEn: 'Love', category: 'consonant'},
  {upper: 'М', lower: 'м', soundEn: 'm (as in mercy)', exampleRu: 'Ми́р', exampleEn: 'Peace', category: 'consonant'},
  {upper: 'Н', lower: 'н', soundEn: 'n (as in name)', exampleRu: 'Наде́жда', exampleEn: 'Hope', category: 'consonant'},
  {upper: 'О', lower: 'о', soundEn: 'o (stressed) / a (unstressed)', exampleRu: 'О́тче', exampleEn: 'Father', category: 'vowel'},
  {upper: 'П', lower: 'п', soundEn: 'p (as in psalm)', exampleRu: 'Па́стырь', exampleEn: 'Shepherd', category: 'consonant'},
  {upper: 'Р', lower: 'р', soundEn: 'rolled r', exampleRu: 'Ра́дость', exampleEn: 'Joy', category: 'consonant'},
  {upper: 'С', lower: 'с', soundEn: 's (as in scroll)', exampleRu: 'Све́т', exampleEn: 'Light', category: 'consonant'},
  {upper: 'Т', lower: 'т', soundEn: 't (as in truth)', exampleRu: 'Творе́ние', exampleEn: 'Creation', category: 'consonant'},
  {upper: 'У', lower: 'у', soundEn: 'oo (as in root)', exampleRu: 'Уте́шение', exampleEn: 'Comfort', category: 'vowel'},
  {upper: 'Ф', lower: 'ф', soundEn: 'f (as in faith)', exampleRu: 'Фимиа́м', exampleEn: 'Incense', category: 'consonant'},
  {upper: 'Х', lower: 'х', soundEn: 'kh (soft breathy h)', exampleRu: 'Хле́б', exampleEn: 'Bread', category: 'consonant'},
  {upper: 'Ц', lower: 'ц', soundEn: 'ts (as in hearts)', exampleRu: 'Ца́рство', exampleEn: 'Kingdom', category: 'consonant'},
  {upper: 'Ч', lower: 'ч', soundEn: 'ch (as in church)', exampleRu: 'Чи́стый', exampleEn: 'Pure', category: 'consonant'},
  {upper: 'Ш', lower: 'ш', soundEn: 'hard sh', exampleRu: 'Тишина́', exampleEn: 'Stillness', category: 'consonant'},
  {upper: 'Щ', lower: 'щ', soundEn: 'soft long shch', exampleRu: 'Ищи́те', exampleEn: 'Seek', category: 'consonant'},
  {upper: 'Ъ', lower: 'ъ', soundEn: 'hard sign (brief pause)', exampleRu: 'Объя́ла', exampleEn: 'Overcame', category: 'sign'},
  {upper: 'Ы', lower: 'ы', soundEn: 'deep y (as in rhythm)', exampleRu: 'Сы́н', exampleEn: 'Son', category: 'vowel'},
  {upper: 'Ь', lower: 'ь', soundEn: 'soft sign (palatalizes)', exampleRu: 'Пу́ть', exampleEn: 'Way', category: 'sign'},
  {upper: 'Э', lower: 'э', soundEn: 'e (as in Eden)', exampleRu: 'Эде́м', exampleEn: 'Eden', category: 'vowel'},
  {upper: 'Ю', lower: 'ю', soundEn: 'yu (as in you)', exampleRu: 'Лю́ди', exampleEn: 'People', category: 'vowel'},
  {upper: 'Я', lower: 'я', soundEn: 'ya (as in yard)', exampleRu: 'Ягнёнок', exampleEn: 'Lamb', category: 'vowel'},
];

export interface ConfusableDrill {
  id: string;
  pairLabel: string;
  spokenWord: string;
  correctLetter: string;
  options: string[];
  hintEn: string;
}

export const CONFUSABLE_LETTER_DRILLS: ConfusableDrill[] = [
  {
    id: 'cd-1',
    pairLabel: 'Ш vs Щ',
    spokenWord: 'Ищите',
    correctLetter: 'Щ',
    options: ['Ш', 'Щ'],
    hintEn: '«Ищи́те» (Seek) uses the soft, longer «Щ».',
  },
  {
    id: 'cd-2',
    pairLabel: 'И vs Й',
    spokenWord: 'Добрый',
    correctLetter: 'Й',
    options: ['И', 'Й'],
    hintEn: 'The final glide in «До́брый» (Good) is short «Й».',
  },
  {
    id: 'cd-3',
    pairLabel: 'В vs Б',
    spokenWord: 'Вера',
    correctLetter: 'В',
    options: ['В', 'Б'],
    hintEn: '«Ве́ра» (Faith) begins with «В» (v), not «Б» (b).',
  },
  {
    id: 'cd-4',
    pairLabel: 'Е vs Ё',
    spokenWord: 'Найдёте',
    correctLetter: 'Ё',
    options: ['Е', 'Ё'],
    hintEn: '«Найдёте» (You will find) carries the stressed «Ё» (yo).',
  },
  {
    id: 'cd-5',
    pairLabel: 'П vs Н',
    spokenWord: 'Путь',
    correctLetter: 'П',
    options: ['П', 'Н'],
    hintEn: '«Пу́ть» (Way) begins with «П» (p), while «Н» sounds like n.',
  },
  {
    id: 'cd-6',
    pairLabel: 'Ц vs Ч',
    spokenWord: 'Царство',
    correctLetter: 'Ц',
    options: ['Ц', 'Ч'],
    hintEn: '«Ца́рство» (Kingdom) opens with «Ц» (ts).',
  },
];

export interface DevotionalJourney {
  id: string;
  titleEn: string;
  subtitleEn: string;
  badgeTitleEn: string;
  accent: string;
  days: Array<{
    day: number;
    titleEn: string;
    focusWordRu: string;
    verses: VerseCoord[];
  }>;
}

export const DEVOTIONAL_JOURNEYS: DevotionalJourney[] = [
  {
    id: 'journey-psalms-peace',
    titleEn: '7 Days with Psalms of Peace',
    subtitleEn: 'Calm verses of trust, guidance, and praise in BTI Russian',
    badgeTitleEn: 'Psalm Pilgrim',
    accent: '#2D6A4F',
    days: [
      {day: 1, titleEn: 'The Blessed Path', focusWordRu: 'блаже́н', verses: [[19, 1, 1], [19, 1, 2]]},
      {day: 2, titleEn: 'Planted by Living Waters', focusWordRu: 'пото́ки', verses: [[19, 1, 3], [19, 1, 6]]},
      {day: 3, titleEn: 'Refuge in Trust', focusWordRu: 'упова́ют', verses: [[19, 2, 11], [19, 2, 12]]},
      {day: 4, titleEn: 'Heavens Declare Praise', focusWordRu: 'небеса́', verses: [[19, 148, 1], [19, 148, 3]]},
      {day: 5, titleEn: 'All Creation Sings', focusWordRu: 'хва́лят', verses: [[19, 148, 9], [19, 148, 13]]},
      {day: 6, titleEn: 'A New Song of Joy', focusWordRu: 'пе́снь', verses: [[19, 149, 1], [19, 149, 4]]},
      {day: 7, titleEn: 'Everything That Has Breath', focusWordRu: 'ды́шащее', verses: [[19, 150, 1], [19, 150, 6]]},
    ],
  },
  {
    id: 'journey-sermon-mount',
    titleEn: 'Sermon on the Mount',
    subtitleEn: 'Beatitudes, salt & light, and the Lord’s Prayer in Matthew 5–7',
    badgeTitleEn: 'Mount Listener',
    accent: '#C7791C',
    days: [
      {day: 1, titleEn: 'Poor in Spirit & Comforted', focusWordRu: 'блаже́нны', verses: [[40, 5, 3], [40, 5, 4]]},
      {day: 2, titleEn: 'Meekness & Mercy', focusWordRu: 'ми́лостивые', verses: [[40, 5, 5], [40, 5, 7]]},
      {day: 3, titleEn: 'Pure in Heart & Peacemakers', focusWordRu: 'миротво́рцы', verses: [[40, 5, 8], [40, 5, 9]]},
      {day: 4, titleEn: 'Salt & Light of the World', focusWordRu: 'све́т', verses: [[40, 5, 13], [40, 5, 14]]},
      {day: 5, titleEn: 'Our Father in Heaven', focusWordRu: 'О́тче', verses: [[40, 6, 9], [40, 6, 11]]},
      {day: 6, titleEn: 'Seek First the Kingdom', focusWordRu: 'Ца́рство', verses: [[40, 6, 33], [40, 6, 34]]},
      {day: 7, titleEn: 'Ask, Seek, Knock', focusWordRu: 'проси́те', verses: [[40, 7, 7], [40, 7, 8]]},
    ],
  },
  {
    id: 'journey-parables',
    titleEn: 'Parables of Jesus',
    subtitleEn: 'Stories of the Sower, Good Shepherd, Mustard Seed, and Prodigal Son',
    badgeTitleEn: 'Story Keeper',
    accent: '#3B6E8C',
    days: [
      {day: 1, titleEn: 'The Sower & Good Soil', focusWordRu: 'се́ятель', verses: [[40, 13, 3], [40, 13, 8]]},
      {day: 2, titleEn: 'The Mustard Seed', focusWordRu: 'зерно́', verses: [[40, 13, 31], [40, 13, 32]]},
      {day: 3, titleEn: 'Treasure Hidden in a Field', focusWordRu: 'сокро́вище', verses: [[40, 13, 44], [40, 13, 45]]},
      {day: 4, titleEn: 'The Good Samaritan', focusWordRu: 'бли́жний', verses: [[42, 10, 27], [42, 10, 33]]},
      {day: 5, titleEn: 'The Lost Sheep Found', focusWordRu: 'о́вца', verses: [[42, 15, 4], [42, 15, 7]]},
      {day: 6, titleEn: 'Welcome Home', focusWordRu: 'оте́ц', verses: [[42, 15, 20], [42, 15, 24]]},
      {day: 7, titleEn: 'The Good Shepherd', focusWordRu: 'па́стырь', verses: [[43, 10, 11], [43, 10, 14]]},
    ],
  },
  {
    id: 'journey-hope-love',
    titleEn: 'Words of Hope & Love',
    subtitleEn: 'Encouraging Epistles from 1 Corinthians 13, Romans 8, and 1 John 4',
    badgeTitleEn: 'Bearer of Hope',
    accent: '#9B4D64',
    days: [
      {day: 1, titleEn: 'Love Is Patient & Kind', focusWordRu: 'долготе́рпит', verses: [[46, 13, 4], [46, 13, 5]]},
      {day: 2, titleEn: 'Love Never Fails', focusWordRu: 'никогда́', verses: [[46, 13, 7], [46, 13, 8]]},
      {day: 3, titleEn: 'Faith, Hope, and Love', focusWordRu: 'наде́жда', verses: [[46, 13, 13], [45, 15, 13]]},
      {day: 4, titleEn: 'Nothing Can Separate Us', focusWordRu: 'любо́вь', verses: [[45, 8, 38], [45, 8, 39]]},
      {day: 5, titleEn: 'Fruit of the Spirit', focusWordRu: 'плод', verses: [[48, 5, 22], [48, 5, 23]]},
      {day: 6, titleEn: 'Peace That Guards Hearts', focusWordRu: 'поко́й', verses: [[50, 4, 6], [50, 4, 7]]},
      {day: 7, titleEn: 'God Is Love', focusWordRu: 'Бог', verses: [[62, 4, 7], [62, 4, 8]]},
    ],
  },
];

export interface Artifact3DDef {
  id: Artifact3DId;
  nameEn: string;
  descEn: string;
  unlockXp: number;
}

export const ARTIFACTS_3D: Artifact3DDef[] = [
  {
    id: 'olive_wreath',
    nameEn: 'Olive Wreath',
    descEn: 'Emerald olive leaves crowning the sanctuary ring',
    unlockXp: 0,
  },
  {
    id: 'psalm_scroll',
    nameEn: 'Psalm Scroll Stand',
    descEn: 'An ornate wooden lectern holding the Psalms of David',
    unlockXp: 80,
  },
  {
    id: 'golden_menorah',
    nameEn: 'Golden Lampstand',
    descEn: 'Seven warm golden sanctuary flames of Scripture light',
    unlockXp: 200,
  },
  {
    id: 'bethlehem_stars',
    nameEn: 'Bethlehem Star Halo',
    descEn: 'Soft golden stars arching peacefully above your companions',
    unlockXp: 400,
  },
];
