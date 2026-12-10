import {Artifact3DId, CEFRLevel, VerseCoord} from '../types';

export interface DailyMannaItem {
  id: string;
  book: number;
  chapter: number;
  verse: number;
  refEn: string;
  ruText: string;
  enText: string;
  ruSubText?: string;
  zhText: string;
  keyWordRu: string;
  keyWordGloss: string;
  keyWordGlossRu: string;
  keyWordGlossZh: string;
  questionEn: string;
  questionRu: string;
  questionZh: string;
  optionsEn: string[];
  optionsRu: string[];
  optionsZh: string[];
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
    zhText: '光照在黑暗里，黑暗却没有胜过光。',
    keyWordRu: 'све́тит',
    keyWordGloss: 'shines (from root свет — light)',
    keyWordGlossRu: 'светит (от корня «свет»)',
    keyWordGlossZh: '照耀（源自词根 свет“光”）',
    questionEn: 'What does «све́тит» mean in this verse?',
    questionRu: 'Что означает «све́тит» в этом стихе?',
    questionZh: '«све́тит» 在这节经文中是什么意思？',
    optionsEn: ['Shines', 'Whispers', 'Builds', 'Rests'],
    optionsRu: ['Светит', 'Шепчет', 'Строит', 'Отдыхает'],
    optionsZh: ['照耀', '低语', '建造', '休息'],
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
    zhText: '要常常喜乐。',
    keyWordRu: 'ра́дуйтесь',
    keyWordGloss: 'rejoice! (imperative plural, from радость — joy)',
    keyWordGlossRu: 'радуйтесь (повелительное наклонение от «радость»)',
    keyWordGlossZh: '喜乐吧！（复数命令式，源自 радость“喜乐”）',
    questionEn: 'Which Russian word means "always" here?',
    questionRu: 'Какое слово здесь означает «всегда»?',
    questionZh: '这里哪个俄语词表示“常常 / 总是”？',
    optionsEn: ['Всегда́', 'Ра́дуйтесь', 'Тьма', 'Сло́во'],
    optionsRu: ['Всегда́', 'Ра́дуйтесь', 'Тьма', 'Сло́во'],
    optionsZh: ['Всегда́', 'Ра́дуйтесь', 'Тьма', 'Сло́во'],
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
    zhText: '没有爱心的，就不认识神，因为神就是爱。',
    keyWordRu: 'любо́вь',
    keyWordGloss: 'love (feminine noun ending in soft sign ь)',
    keyWordGlossRu: 'любовь (существительное ж. р. на мягкий знак ь)',
    keyWordGlossZh: '爱（以软音符号 ь 结尾的阴性名词）',
    questionEn: 'How do you say "God is love" in Russian?',
    questionRu: 'Как по-русски «Бог есть любовь»?',
    questionZh: '“神就是爱”用俄语怎么表达？',
    optionsEn: ['Бог есть любо́вь', 'Бог есть ми́р', 'Бог есть хле́б', 'Бог есть вре́мя'],
    optionsRu: ['Бог есть любо́вь', 'Бог есть ми́р', 'Бог есть хле́б', 'Бог есть вре́мя'],
    optionsZh: ['Бог есть любо́вь', 'Бог есть ми́р', 'Бог есть хле́б', 'Бог есть вре́мя'],
    correctIdx: 0,
  },
  {
    id: 'dm-4',
    book: 19,
    chapter: 150,
    verse: 6,
    refEn: 'Psalm 150:6',
    ruText: 'Всё дышащее да хвалит Яхве! Аллилуия.',
    enText: 'Let everything that has breath praise Yahweh! Hallelujah.',
    zhText: '凡有气息的都要赞美耶和华！哈利路亚。',
    keyWordRu: 'хва́лит',
    keyWordGloss: 'praises (from хвали́ть — to praise)',
    keyWordGlossRu: 'хвалит (от глагола «хвалить»)',
    keyWordGlossZh: '赞美（源自及物动词 хвали́ть“赞美”）',
    questionEn: 'What action does «хва́лит» describe?',
    questionRu: 'Какое действие обозначает «хва́лит»?',
    questionZh: '«хва́лит» 表示什么动作？',
    optionsEn: ['Praises', 'Listens', 'Travels', 'Writes'],
    optionsRu: ['Хвалит', 'Слушает', 'Странствует', 'Пишет'],
    optionsZh: ['赞美', '聆听', '远行', '书写'],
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
    zhText: '使人和睦的人有福了，因为他们必称为神的儿子。',
    keyWordRu: 'миротво́рцы',
    keyWordGloss: 'peacemakers (мир peace + творить make)',
    keyWordGlossRu: 'миротворцы («мир» + «творить»)',
    keyWordGlossZh: '使人和睦的人（由 мир“和平” + творить“缔造”合成）',
    questionEn: 'Which two roots form «миротво́рцы»?',
    questionRu: 'Какие два корня образуют слово «миротво́рцы»?',
    questionZh: '«миротво́рцы» 由哪两个词根组成？',
    optionsEn: ['Peace + make', 'Light + walk', 'Heart + speak', 'Truth + keep'],
    optionsRu: ['Мир + творить', 'Свет + идти', 'Сердце + говорить', 'Истина + хранить'],
    optionsZh: ['和平 + 缔造', '光明 + 行走', '心灵 + 言说', '真理 + 持守'],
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
    zhText: '我就是道路、真理、生命。',
    keyWordRu: 'и́стина',
    keyWordGloss: 'truth (accent on the first syllable)',
    keyWordGlossRu: 'истина (ударение на первый слог)',
    keyWordGlossZh: '真理（重音落在第一个音节 и）',
    questionEn: 'What does «путь и и́стина и жи́знь» mean?',
    questionRu: 'Что значит «путь и и́стина и жи́знь»?',
    questionZh: '«путь и и́стина и жи́знь» 是什么意思？',
    optionsEn: ['Way, truth, and life', 'Bread, water, and wine', 'Sky, earth, and sea', 'Faith, hope, and peace'],
    optionsRu: ['Путь, истина и жизнь', 'Хлеб, вода и вино', 'Небо, земля и море', 'Вера, надежда и мир'],
    optionsZh: ['道路、真理、生命', '饼、水、葡萄汁', '天、地、海', '信、望、平安'],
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
    zhText: '你们祈求，就给你们；寻找，就寻见；叩门，就给你们开门。',
    keyWordRu: 'ищи́те',
    keyWordGloss: 'seek! (plural command from иска́ть)',
    keyWordGlossRu: 'ищите! (повелительное наклонение от «искать»)',
    keyWordGlossZh: '寻找吧！（复数命令式，源自 иска́ть“寻找”）',
    questionEn: 'What is the meaning of «ищи́те»?',
    questionRu: 'Какое значение у глагола «ищи́те»?',
    questionZh: '动词 «ищи́те» 的意思是？',
    optionsEn: ['Seek', 'Sing', 'Sleep', 'Forgive'],
    optionsRu: ['Ищите', 'Пойте', 'Спите', 'Простите'],
    optionsZh: ['寻找', '歌唱', '沉睡', '宽恕'],
    correctIdx: 0,
  },
  {
    id: 'dm-8',
    book: 4,
    chapter: 6,
    verse: 24,
    refEn: 'Numbers 6:24',
    ruText: 'Да благословит тебя Яхве и сохранит тебя!',
    enText: 'Yahweh bless you and keep you!',
    zhText: '愿耶和华赐福给你，保护你！',
    keyWordRu: 'благослови́т',
    keyWordGloss: 'bless (благо good + слово word)',
    keyWordGlossRu: 'благословит (благо + слово)',
    keyWordGlossZh: '赐福/祝福（由 благо“美好” + слово“话语”构成）',
    questionEn: 'Literally, «благослови́ть» combines "good" + which word?',
    questionRu: 'Из какого слова и «благо» состоит глагол «благослови́ть»?',
    questionZh: '从词源上说，«благослови́ть» 是由“美好”加上哪个词合成的？',
    optionsEn: ['Word (сло́во)', 'House (дом)', 'Mountain (гора́)', 'Water (вода́)'],
    optionsRu: ['Слово (сло́во)', 'Дом (дом)', 'Гора (гора́)', 'Вода (вода́)'],
    optionsZh: ['话语 (сло́во)', '房屋 (дом)', '山岳 (гора́)', '水 (вода́)'],
    correctIdx: 0,
  },
];

export interface PlacementQuestion {
  id: string;
  targetLevel: CEFRLevel;
  promptEn: string;
  promptRuLabel: string;
  promptZh: string;
  promptRu?: string;
  options: string[];
  optionsRu?: string[];
  optionsZh?: string[];
  correctIdx: number;
  explanationEn: string;
  explanationRu: string;
  explanationZh: string;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pl-1',
    targetLevel: 'A0',
    promptEn: 'Which Cyrillic word is pronounced "mir" (peace)?',
    promptRuLabel: 'Какое слово читается как «мир»?',
    promptZh: '哪个西里尔俄语词读作 "mir"（平安 / 世界）？',
    options: ['мир', 'свет', 'дом', 'хлеб'],
    correctIdx: 0,
    explanationEn: '«Мир» (m-i-r) means both "peace" and "world" in Russian Scripture.',
    explanationRu: '«Мир» означает и спокойствие (мир), и всю вселенную.',
    explanationZh: '«Мир» 读作 mir，在圣经俄语中兼有“平安”与“世界”之意。',
  },
  {
    id: 'pl-2',
    targetLevel: 'A1',
    promptEn: 'Translate this short verse:',
    promptRuLabel: 'Выберите точный смысл этого стиха:',
    promptZh: '请选择这节短经文的准确释义：',
    promptRu: 'Всегда радуйтесь. Непрестанно молитесь.',
    options: [
      'Always rejoice. Pray without ceasing.',
      'Walk in the morning. Rest in the evening.',
      'Read the scroll. Sing a new song.',
      'Love your neighbor. Keep the path.',
    ],
    optionsRu: [
      'Всегда радуйтесь и непрестанно молитесь.',
      'Ходите утром и отдыхайте вечером.',
      'Читайте свиток и пойте новую песнь.',
      'Любите ближнего и храните путь.',
    ],
    optionsZh: [
      '要常常喜乐，不住地祷告。',
      '清晨行走，夜晚安息。',
      '诵读古卷，唱新歌。',
      '爱人如己，守住正道。',
    ],
    correctIdx: 0,
    explanationEn: '«Всегда радуйтесь» (always rejoice) and «молитесь» (pray) are core A1 verbs.',
    explanationRu: '«Всегда радуйтесь» и «молитесь» — ключевые глаголы уровня A1.',
    explanationZh: '«Всегда радуйтесь»（常常喜乐）与 «молитесь»（祷告）是 A1 阶段核心动词。',
  },
  {
    id: 'pl-3',
    targetLevel: 'A2',
    promptEn: 'What is the meaning of «В начале было Слово»?',
    promptRuLabel: 'Что означает фраза «В начале было Слово»?',
    promptZh: '«В начале было Слово» 是什么意思？',
    promptRu: 'В начале было Слово, и Слово было у Бога.',
    options: [
      'In the beginning was the Word',
      'At sunset came the shepherd',
      'Inside the temple stood a lamp',
      'Before the storm rose the wind',
    ],
    optionsRu: [
      'В самом начале существовало Слово Божие',
      'На закате пришёл пастух',
      'Внутри храма стоял светильник',
      'Перед бурей поднялся ветер',
    ],
    optionsZh: [
      '太初有道',
      '日落时分牧人归来',
      '圣殿之中立着灯台',
      '风暴之前风起云涌',
    ],
    correctIdx: 0,
    explanationEn: '«В начале» uses the Prepositional case ("in the beginning").',
    explanationRu: '«В начале» — предложный падеж со значением времени/места («в самом начале»).',
    explanationZh: '«В начале» 使用前置格（第六格），表示“在起初/太初”。',
  },
  {
    id: 'pl-4',
    targetLevel: 'B1',
    promptEn: 'Why is «сердцем» in the Instrumental case in «Блаженны чистые сердцем»?',
    promptRuLabel: 'Почему в «Блаженны чистые сердцем» слово «сердцем» стоит в творительном падеже?',
    promptZh: '在 «Блаженны чистые сердцем»（清心的人有福了）中，«сердцем» 为何用工具格？',
    promptRu: 'Блаженны чистые сердцем, ибо они Бога узрят.',
    options: [
      'It means "pure in/by heart" (characterizing the quality)',
      'It means "moving toward the heart"',
      'It marks the direct object of a verb',
      'It is plural for "hearts"',
    ],
    optionsRu: [
      'Указывает сферу качества («чистые в сердце / сердцем»)',
      'Означает движение по направлению к сердцу',
      'Обозначает прямое дополнение при переходном глаголе',
      'Это форма множественного числа слова «сердце»',
    ],
    optionsZh: [
      '表示品质所在的方面（“在心里面清净/清心”）',
      '表示朝着心脏移动的方向',
      '表示动词的直接宾语',
      '这是“心”的复数形式',
    ],
    correctIdx: 0,
    explanationEn: 'Russian uses the Instrumental case («сердцем», «духом») to specify the sphere of a quality.',
    explanationRu: 'Творительный падеж («сердцем», «духом») уточняет область проявления свойства.',
    explanationZh: '俄语常用工具格（如 сердцем“心灵上”、духом“灵里”）来限定某种品质的范畴。',
  },
  {
    id: 'pl-5',
    targetLevel: 'B2',
    promptEn: 'Which Slavic root connects «благодать», «благословение», and «благовестие»?',
    promptRuLabel: 'Какой корень объединяет слова «благодать», «благословение» и «благовестие»?',
    promptZh: '哪一个斯拉夫词根串联起 «благодать»、«благословение» 与 «благовестие»？',
    options: ['благо- (good / grace)', 'свет- (light)', 'прав- (just)', 'слав- (glory)'],
    optionsRu: ['благо- (добро / благодать)', 'свет- (свет)', 'прав- (истина / правота)', 'слав- (слава)'],
    optionsZh: ['благо-（美善 / 恩典）', 'свет-（光）', 'прав-（公义 / 真）', 'слав-（荣耀）'],
    correctIdx: 0,
    explanationEn: 'The root «благо-» (good, gracious) anchors dozens of Russian biblical words.',
    explanationRu: 'Корень «благо-» лежит в основе множества библейских понятий русского языка.',
    explanationZh: '词根 «благо-»（美善、恩慈）构成了大量俄语圣经核心词汇。',
  },
  {
    id: 'pl-6',
    targetLevel: 'C1',
    promptEn: 'In poetic Russian Scripture, what register does «у́зрят» ("they shall behold") belong to?',
    promptRuLabel: 'К какому стилю относится форма «у́зрят» («они увидят Бога»)?',
    promptZh: '在俄语诗歌体圣经中，«у́зрят»（他们必看见神）属于哪种语体？',
    promptRu: 'Блаженны чистые сердцем, ибо они Бога узрят.',
    options: [
      'Elevated Church-Slavonic / poetic literary Russian',
      'Casual everyday spoken slang',
      'Modern technical vocabulary',
      'Past-tense colloquial narrative',
    ],
    optionsRu: [
      'Высокий церковнославянский и поэтический стиль',
      'Разговорный бытовой сленг',
      'Современная техническая терминология',
      'Просторечное прошедшее время',
    ],
    optionsZh: [
      '崇高的教会斯拉夫语 / 诗意文学体俄语',
      '日常随意的口语俚语',
      '现代科技专业词汇',
      '口语化的过去时叙事体',
    ],
    correctIdx: 0,
    explanationEn: '«Узрят» (from узреть) is an elevated poetic counterpart to everyday «увидят».',
    explanationRu: '«Узрят» (от «узреть») — высокий книжный синоним обычного «увидят».',
    explanationZh: '«Узрят»（源自 узреть“瞻仰/看见”）是日常用词 «увидят» 的崇高古典文学体表达。',
  },
];

export interface LivingRootFamily {
  id: string;
  rootRu: string;
  meaningEn: string;
  meaningRu: string;
  meaningZh: string;
  color: string;
  words: Array<{
    ru: string;
    glossEn: string;
    glossRu: string;
    glossZh: string;
    posEn: string;
    posRu: string;
    posZh: string;
    verseRef: string;
  }>;
}

export const LIVING_ROOT_FAMILIES: LivingRootFamily[] = [
  {
    id: 'root-blago',
    rootRu: 'благо-',
    meaningEn: 'goodness, blessing, grace',
    meaningRu: 'добро, благословение, благодать',
    meaningZh: '美善、赐福、恩典',
    color: '#2D6A4F',
    words: [
      {ru: 'благода́ть', glossEn: 'grace', glossRu: 'благодать', glossZh: '恩典', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'John 1:14'},
      {ru: 'благослове́ние', glossEn: 'blessing', glossRu: 'благословение', glossZh: '祝福', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Num 6:24'},
      {ru: 'благове́стие', glossEn: 'good news / gospel', glossRu: 'радостная весть / Евангелие', glossZh: '福音', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Mark 1:1'},
      {ru: 'благодари́ть', glossEn: 'to give thanks', glossRu: 'благодарить', glossZh: '感恩 / 感谢', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: '1 Thess 5:18'},
    ],
  },
  {
    id: 'root-mir',
    rootRu: 'мир-',
    meaningEn: 'peace, world, harmony',
    meaningRu: 'мир, покой, гармония',
    meaningZh: '和平、世界、和睦',
    color: '#2E7D6B',
    words: [
      {ru: 'ми́р', glossEn: 'peace / world', glossRu: 'мир / покой', glossZh: '平安 / 世界', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'John 14:27'},
      {ru: 'миротво́рец', glossEn: 'peacemaker', glossRu: 'миротворец', glossZh: '使人和睦者', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Matt 5:9'},
      {ru: 'примире́ние', glossEn: 'reconciliation', glossRu: 'примирение', glossZh: '和好 / 复和', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: '2 Cor 5:18'},
      {ru: 'смире́ние', glossEn: 'humility', glossRu: 'смирение', glossZh: '谦卑', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Prov 15:33'},
    ],
  },
  {
    id: 'root-svet',
    rootRu: 'свет-',
    meaningEn: 'light, shining, radiance',
    meaningRu: 'свет, сияние, озарение',
    meaningZh: '光、照耀、光辉',
    color: '#C7791C',
    words: [
      {ru: 'све́т', glossEn: 'light', glossRu: 'свет', glossZh: '光', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Gen 1:3'},
      {ru: 'све́тит', glossEn: 'shines', glossRu: 'светит', glossZh: '照耀', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: 'John 1:5'},
      {ru: 'свети́льник', glossEn: 'lamp / lantern', glossRu: 'светильник', glossZh: '灯 / 灯台', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Matt 5:15'},
      {ru: 'просвеща́ет', glossEn: 'enlightens', glossRu: 'просвещает', glossZh: '照亮 / 启明', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: 'John 1:9'},
    ],
  },
  {
    id: 'root-slovo',
    rootRu: 'слов-',
    meaningEn: 'word, speech, message',
    meaningRu: 'слово, речь, весть',
    meaningZh: '话语、道、言词',
    color: '#3B5998',
    words: [
      {ru: 'сло́во', glossEn: 'word / Logos', glossRu: 'слово / Логос', glossZh: '道 / 话语', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'John 1:1'},
      {ru: 'благослови́ть', glossEn: 'to bless (speak good)', glossRu: 'благословить', glossZh: '祝福', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: 'Num 6:24'},
      {ru: 'посло́вица', glossEn: 'proverb', glossRu: 'пословица / притча', glossZh: '箴言 / 谚语', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Prov 1:1'},
      {ru: 'славосло́вие', glossEn: 'doxology / praise', glossRu: 'славословие', glossZh: '颂赞', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Ps 150:1'},
    ],
  },
  {
    id: 'root-lyub',
    rootRu: 'люб-',
    meaningEn: 'love, cherish, beloved',
    meaningRu: 'любовь, любимый, милосердие',
    meaningZh: '爱、珍爱、所爱的',
    color: '#B5485D',
    words: [
      {ru: 'любо́вь', glossEn: 'love', glossRu: 'любовь', glossZh: '爱', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: '1 John 4:8'},
      {ru: 'лю́бит', glossEn: 'loves', glossRu: 'любит', glossZh: '爱（第三人称单数）', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: 'John 3:16'},
      {ru: 'возлю́бленный', glossEn: 'beloved', glossRu: 'возлюбленный', glossZh: '所爱的 / 爱子', posEn: 'Adjective', posRu: 'Прил.', posZh: '形容词', verseRef: 'Matt 3:17'},
      {ru: 'братолю́бие', glossEn: 'brotherly love', glossRu: 'братолюбие', glossZh: '弟兄之爱', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Heb 13:1'},
    ],
  },
  {
    id: 'root-zhizn',
    rootRu: 'жи- / жизн-',
    meaningEn: 'life, living, dwell',
    meaningRu: 'жизнь, живой, жить',
    meaningZh: '生命、活的、生活',
    color: '#4F772D',
    words: [
      {ru: 'жи́знь', glossEn: 'life', glossRu: 'жизнь', glossZh: '生命', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'John 14:6'},
      {ru: 'живо́й', glossEn: 'living / alive', glossRu: 'живой', glossZh: '活的 / 永活', posEn: 'Adjective', posRu: 'Прил.', posZh: '形容词', verseRef: 'John 4:10'},
      {ru: 'жи́ть', glossEn: 'to live', glossRu: 'жить', glossZh: '活着 / 生活', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: 'Gal 2:20'},
      {ru: 'оживля́ет', glossEn: 'gives life / revives', glossRu: 'оживляет / животворит', glossZh: '赐生命 / 复苏', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: '2 Cor 3:6'},
    ],
  },
  {
    id: 'root-ver',
    rootRu: 'вер-',
    meaningEn: 'faith, trust, faithfulness',
    meaningRu: 'вера, доверие, верность',
    meaningZh: '信、信靠、忠信',
    color: '#6C584C',
    words: [
      {ru: 'ве́ра', glossEn: 'faith', glossRu: 'вера', glossZh: '信心 / 信仰', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Heb 11:1'},
      {ru: 'ве́рующий', glossEn: 'believer', glossRu: 'верующий', glossZh: '信的人', posEn: 'Participle', posRu: 'Прич.', posZh: '分词', verseRef: 'John 3:16'},
      {ru: 'ве́рный', glossEn: 'faithful', glossRu: 'верный', glossZh: '信实的 / 忠心的', posEn: 'Adjective', posRu: 'Прил.', posZh: '形容词', verseRef: 'Matt 25:21'},
      {ru: 'дове́рие', glossEn: 'trust', glossRu: 'доверие', glossZh: '信赖 / 托付', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Prov 3:5'},
    ],
  },
  {
    id: 'root-pravd',
    rootRu: 'прав-',
    meaningEn: 'truth, righteousness, straight',
    meaningRu: 'правда, праведность, прямой путь',
    meaningZh: '公义、真理、正直',
    color: '#7A542E',
    words: [
      {ru: 'пра́вда', glossEn: 'righteousness / truth', glossRu: 'правда / праведность', glossZh: '公义 / 真理', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Matt 5:6'},
      {ru: 'пра́ведный', glossEn: 'righteous', glossRu: 'праведный', glossZh: '义的 / 正直的', posEn: 'Adjective', posRu: 'Прил.', posZh: '形容词', verseRef: 'Ps 1:6'},
      {ru: 'оправда́ние', glossEn: 'justification', glossRu: 'оправдание', glossZh: '称义', posEn: 'Noun', posRu: 'Сущ.', posZh: '名词', verseRef: 'Rom 5:1'},
      {ru: 'направля́ет', glossEn: 'guides / directs', glossRu: 'направляет', glossZh: '指引 / 引导', posEn: 'Verb', posRu: 'Глагол', posZh: '动词', verseRef: 'Prov 3:6'},
    ],
  },
];

export interface CyrillicLetterItem {
  upper: string;
  lower: string;
  soundEn: string;
  soundRu: string;
  soundZh: string;
  exampleRu: string;
  exampleEn: string;
  exampleRuGloss: string;
  exampleZh: string;
  category: 'vowel' | 'consonant' | 'sign';
}

export const CYRILLIC_ALPHABET: CyrillicLetterItem[] = [
  {upper: 'А', lower: 'а', soundEn: 'a (as in father)', soundRu: 'а — открытый гласный [а]', soundZh: '发 a 音（近似“啊”）', exampleRu: 'Ами́нь', exampleEn: 'Amen', exampleRuGloss: 'Аминь', exampleZh: '阿们', category: 'vowel'},
  {upper: 'Б', lower: 'б', soundEn: 'b (as in bread)', soundRu: 'б — звонкий губной [б]', soundZh: '浊辅音 b（类似不送气“波”）', exampleRu: 'Благода́ть', exampleEn: 'Grace', exampleRuGloss: 'Благодать', exampleZh: '恩典', category: 'consonant'},
  {upper: 'В', lower: 'в', soundEn: 'v (as in vine)', soundRu: 'в — губно-зубной [в]', soundZh: '唇齿浊擦音 v（上齿轻触下唇）', exampleRu: 'Ве́ра', exampleEn: 'Faith', exampleRuGloss: 'Вера', exampleZh: '信心', category: 'consonant'},
  {upper: 'Г', lower: 'г', soundEn: 'g (as in garden)', soundRu: 'г — звонкий заднеязычный [г]', soundZh: '浊辅音 g（类似不送气“哥”）', exampleRu: 'Госпо́дь', exampleEn: 'Lord', exampleRuGloss: 'Господь', exampleZh: '主', category: 'consonant'},
  {upper: 'Д', lower: 'д', soundEn: 'd (as in dove)', soundRu: 'д — звонкий зубной [д]', soundZh: '浊辅音 d（舌尖抵上齿背）', exampleRu: 'Добро́', exampleEn: 'Goodness', exampleRuGloss: 'Добро', exampleZh: '良善', category: 'consonant'},
  {upper: 'Е', lower: 'е', soundEn: 'ye (as in yes)', soundRu: 'е — мягкий [йэ]', soundZh: '软元音 ye（约等于“耶”）', exampleRu: 'Ева́нгелие', exampleEn: 'Gospel', exampleRuGloss: 'Евангелие', exampleZh: '福音', category: 'vowel'},
  {upper: 'Ё', lower: 'ё', soundEn: 'yo (always stressed)', soundRu: 'ё — всегда ударный [йо]', soundZh: '重读音节标记 yo（“约”）', exampleRu: 'Найдёте', exampleEn: 'You will find', exampleRuGloss: 'Найдёте', exampleZh: '你们必寻见', category: 'vowel'},
  {upper: 'Ж', lower: 'ж', soundEn: 'zh (as in treasure)', soundRu: 'ж — всегда твёрдый [ж]', soundZh: '硬卷舌浊音 zh（舌尖后卷）', exampleRu: 'Жи́знь', exampleEn: 'Life', exampleRuGloss: 'Жизнь', exampleZh: '生命', category: 'consonant'},
  {upper: 'З', lower: 'з', soundEn: 'z (as in Zion)', soundRu: 'з — звонкий свистящий [з]', soundZh: '浊擦音 z（舌尖抵下齿背颤动）', exampleRu: 'Земля́', exampleEn: 'Earth', exampleRuGloss: 'Земля', exampleZh: '大地', category: 'consonant'},
  {upper: 'И', lower: 'и', soundEn: 'ee (as in peace)', soundRu: 'и — мягкий гласный [и]', soundZh: '前元音 i（类似“衣”）', exampleRu: 'И́стина', exampleEn: 'Truth', exampleRuGloss: 'Истина', exampleZh: '真理', category: 'vowel'},
  {upper: 'Й', lower: 'й', soundEn: 'y (short, as in joy)', soundRu: 'й — краткий неслоговой [й]', soundZh: '短半元音 y（音节尾轻滑）', exampleRu: 'До́брый', exampleEn: 'Good', exampleRuGloss: 'Добрый', exampleZh: '良善的', category: 'consonant'},
  {upper: 'К', lower: 'к', soundEn: 'k (as in king)', soundRu: 'к — глухой заднеязычный [к]', soundZh: '不送气清塞音 k', exampleRu: 'Кро́ткие', exampleEn: 'Meek', exampleRuGloss: 'Кроткие', exampleZh: '温柔的人', category: 'consonant'},
  {upper: 'Л', lower: 'л', soundEn: 'l (as in lamp)', soundRu: 'л — боковой сонорный [л]', soundZh: '边音 l（硬音舌后抬，软音舌前抵）', exampleRu: 'Любо́вь', exampleEn: 'Love', exampleRuGloss: 'Любовь', exampleZh: '爱', category: 'consonant'},
  {upper: 'М', lower: 'м', soundEn: 'm (as in mercy)', soundRu: 'м — губной носовой [м]', soundZh: '双唇鼻音 m（“摸”）', exampleRu: 'Ми́р', exampleEn: 'Peace', exampleRuGloss: 'Мир', exampleZh: '平安', category: 'consonant'},
  {upper: 'Н', lower: 'н', soundEn: 'n (as in name)', soundRu: 'н — зубной носовой [н]', soundZh: '舌尖鼻音 n（“呢”）', exampleRu: 'Наде́жда', exampleEn: 'Hope', exampleRuGloss: 'Надежда', exampleZh: '盼望', category: 'consonant'},
  {upper: 'О', lower: 'о', soundEn: 'o (stressed) / a (unstressed)', soundRu: 'о — [о] под ударением, [а] без ударения', soundZh: '重读发 o，非重读弱化接近 a', exampleRu: 'О́тче', exampleEn: 'Father', exampleRuGloss: 'Отче', exampleZh: '天父啊', category: 'vowel'},
  {upper: 'П', lower: 'п', soundEn: 'p (as in psalm)', soundRu: 'п — глухой губной [п]', soundZh: '不送气清塞音 p（近似不送气“波”）', exampleRu: 'Па́стырь', exampleEn: 'Shepherd', exampleRuGloss: 'Пастырь', exampleZh: '牧者', category: 'consonant'},
  {upper: 'Р', lower: 'р', soundEn: 'rolled r', soundRu: 'р — дрожащий вибрант [р]', soundZh: '舌尖大舌颤音 r', exampleRu: 'Ра́дость', exampleEn: 'Joy', exampleRuGloss: 'Радость', exampleZh: '喜乐', category: 'consonant'},
  {upper: 'С', lower: 'с', soundEn: 's (as in scroll)', soundRu: 'с — глухой свистящий [с]', soundZh: '清擦音 s（“思”）', exampleRu: 'Све́т', exampleEn: 'Light', exampleRuGloss: 'Свет', exampleZh: '光', category: 'consonant'},
  {upper: 'Т', lower: 'т', soundEn: 't (as in truth)', soundRu: 'т — глухой зубной [т]', soundZh: '不送气清塞音 t（“得”）', exampleRu: 'Творе́ние', exampleEn: 'Creation', exampleRuGloss: 'Творение', exampleZh: '创造', category: 'consonant'},
  {upper: 'У', lower: 'у', soundEn: 'oo (as in root)', soundRu: 'у — огубленный гласный [у]', soundZh: '圆唇元音 u（“乌”）', exampleRu: 'Уте́шение', exampleEn: 'Comfort', exampleRuGloss: 'Утешение', exampleZh: '安慰', category: 'vowel'},
  {upper: 'Ф', lower: 'ф', soundEn: 'f (as in faith)', soundRu: 'ф — глухой губно-зубной [ф]', soundZh: '唇齿清擦音 f（“夫”）', exampleRu: 'Фимиа́м', exampleEn: 'Incense', exampleRuGloss: 'Фимиам', exampleZh: '馨香', category: 'consonant'},
  {upper: 'Х', lower: 'х', soundEn: 'kh (soft breathy h)', soundRu: 'х — заднеязычный щелевой [х]', soundZh: '清擦音 h（近似“喝”）', exampleRu: 'Хле́б', exampleEn: 'Bread', exampleRuGloss: 'Хлеб', exampleZh: '饼 / 粮', category: 'consonant'},
  {upper: 'Ц', lower: 'ц', soundEn: 'ts (as in hearts)', soundRu: 'ц — всегда твёрдая аффриката [ц]', soundZh: '硬塞擦音 ts（“次”）', exampleRu: 'Ца́рство', exampleEn: 'Kingdom', exampleRuGloss: 'Царство', exampleZh: '国度', category: 'consonant'},
  {upper: 'Ч', lower: 'ч', soundEn: 'ch (as in church)', soundRu: 'ч — всегда мягкая аффриката [ч’]', soundZh: '软塞擦音 ch（接近“七”的卷舌化）', exampleRu: 'Чи́стый', exampleEn: 'Pure', exampleRuGloss: 'Чистый', exampleZh: '清净的', category: 'consonant'},
  {upper: 'Ш', lower: 'ш', soundEn: 'hard sh', soundRu: 'ш — всегда твёрдый шипящий [ш]', soundZh: '硬卷舌音 sh（不带 i 色彩）', exampleRu: 'Тишина́', exampleEn: 'Stillness', exampleRuGloss: 'Тишина', exampleZh: '宁静', category: 'consonant'},
  {upper: 'Щ', lower: 'щ', soundEn: 'soft long shch', soundRu: 'щ — всегда мягкий долгий [щ’]', soundZh: '长而软的擦音 shch（类似拉长“西”）', exampleRu: 'Ищи́те', exampleEn: 'Seek', exampleRuGloss: 'Ищите', exampleZh: '寻找吧', category: 'consonant'},
  {upper: 'Ъ', lower: 'ъ', soundEn: 'hard sign (brief pause)', soundRu: 'ъ — твёрдый знак (разделительный)', soundZh: '硬音符号（隔开前缀辅音与软元音）', exampleRu: 'Объя́ла', exampleEn: 'Overcame', exampleRuGloss: 'Объяла', exampleZh: '胜过 / 笼罩', category: 'sign'},
  {upper: 'Ы', lower: 'ы', soundEn: 'deep y (as in rhythm)', soundRu: 'ы — гласный среднего ряда [ы]', soundZh: '央元音 y（舌后拉发“衣”）', exampleRu: 'Сы́н', exampleEn: 'Son', exampleRuGloss: 'Сын', exampleZh: '儿子', category: 'vowel'},
  {upper: 'Ь', lower: 'ь', soundEn: 'soft sign (palatalizes)', soundRu: 'ь — мягкий знак (смягчает согласный)', soundZh: '软音符号（使前面辅音腭化变软）', exampleRu: 'Пу́ть', exampleEn: 'Way', exampleRuGloss: 'Путь', exampleZh: '道路', category: 'sign'},
  {upper: 'Э', lower: 'э', soundEn: 'e (as in Eden)', soundRu: 'э — чистый гласный [э]', soundZh: '硬元音 e（开口约“哀”）', exampleRu: 'Эде́м', exampleEn: 'Eden', exampleRuGloss: 'Эдем', exampleZh: '伊甸', category: 'vowel'},
  {upper: 'Ю', lower: 'ю', soundEn: 'yu (as in you)', soundRu: 'ю — мягкий [йу]', soundZh: '软元音 yu（“优”）', exampleRu: 'Лю́ди', exampleEn: 'People', exampleRuGloss: 'Люди', exampleZh: '众人 / 百姓', category: 'vowel'},
  {upper: 'Я', lower: 'я', soundEn: 'ya (as in yard)', soundRu: 'я — мягкий [йа]', soundZh: '软元音 ya（“呀”）', exampleRu: 'Ягнёнок', exampleEn: 'Lamb', exampleRuGloss: 'Ягнёнок', exampleZh: '羔羊', category: 'vowel'},
];

export interface ConfusableDrill {
  id: string;
  pairLabel: string;
  spokenWord: string;
  correctLetter: string;
  options: string[];
  hintEn: string;
  hintRu: string;
  hintZh: string;
}

export const CONFUSABLE_LETTER_DRILLS: ConfusableDrill[] = [
  {
    id: 'cd-1',
    pairLabel: 'Ш vs Щ',
    spokenWord: 'Ищите',
    correctLetter: 'Щ',
    options: ['Ш', 'Щ'],
    hintEn: '«Ищи́те» (Seek) uses the soft, longer «Щ».',
    hintRu: 'В слове «Ищи́те» звучит мягкий и долгий согласный «Щ».',
    hintZh: '«Ищи́те»（寻找吧）用的是更长、更柔和的软音 «Щ»。',
  },
  {
    id: 'cd-2',
    pairLabel: 'И vs Й',
    spokenWord: 'Добрый',
    correctLetter: 'Й',
    options: ['И', 'Й'],
    hintEn: 'The final glide in «До́брый» (Good) is short «Й».',
    hintRu: 'На конце слова «До́брый» слышится краткий звук «Й».',
    hintZh: '«До́брый»（良善的）词尾的滑音是短音 «Й»。',
  },
  {
    id: 'cd-3',
    pairLabel: 'В vs Б',
    spokenWord: 'Вера',
    correctLetter: 'В',
    options: ['В', 'Б'],
    hintEn: '«Ве́ра» (Faith) begins with «В» (v), not «Б» (b).',
    hintRu: '«Ве́ра» начинается с буквы «В» [в], а не с «Б».',
    hintZh: '«Ве́ра»（信心）开头是唇齿音 «В» (v)，不要与 «Б» (b) 混淆。',
  },
  {
    id: 'cd-4',
    pairLabel: 'Е vs Ё',
    spokenWord: 'Найдёте',
    correctLetter: 'Ё',
    options: ['Е', 'Ё'],
    hintEn: '«Найдёте» (You will find) carries the stressed «Ё» (yo).',
    hintRu: 'В «Найдёте» под ударением всегда пишется и звучит «Ё».',
    hintZh: '«Найдёте»（你们必寻见）带有永远重读的字母 «Ё» (yo)。',
  },
  {
    id: 'cd-5',
    pairLabel: 'П vs Н',
    spokenWord: 'Путь',
    correctLetter: 'П',
    options: ['П', 'Н'],
    hintEn: '«Пу́ть» (Way) begins with «П» (p), while «Н» sounds like n.',
    hintRu: '«Пу́ть» начинается с «П» [п] — не путайте по начертанию с «Н» [н].',
    hintZh: '«Пу́ть»（道路）开头是形似“门”的 «П» (p)，而 «Н» 发 n 音。',
  },
  {
    id: 'cd-6',
    pairLabel: 'Ц vs Ч',
    spokenWord: 'Царство',
    correctLetter: 'Ц',
    options: ['Ц', 'Ч'],
    hintEn: '«Ца́рство» (Kingdom) opens with «Ц» (ts).',
    hintRu: 'Слово «Ца́рство» открывается твёрдым звуком «Ц» [ц].',
    hintZh: '«Ца́рство»（国度）以清塞擦音 «Ц» (ts) 开头。',
  },
];

export interface DevotionalJourney {
  id: string;
  titleEn: string;
  titleRu: string;
  titleZh: string;
  subtitleEn: string;
  subtitleRu: string;
  subtitleZh: string;
  badgeTitleEn: string;
  badgeTitleRu: string;
  badgeTitleZh: string;
  accent: string;
  days: Array<{
    day: number;
    titleEn: string;
    titleRu: string;
    titleZh: string;
    focusWordRu: string;
    verses: VerseCoord[];
  }>;
}

export const DEVOTIONAL_JOURNEYS: DevotionalJourney[] = [
  {
    id: 'journey-psalms-peace',
    titleEn: '7 Days with Psalms of Peace',
    titleRu: '7 дней с Псалмами покоя',
    titleZh: '平安诗篇七日灵修之旅',
    subtitleEn: 'Calm verses of trust, guidance, and praise in BTI Russian',
    subtitleRu: 'Тихие стихи о доверии, водительстве и хвале в современном русском переводе',
    subtitleZh: '精选现代俄语诗篇中关于信赖、引导与赞美的安静经文',
    badgeTitleEn: 'Psalm Pilgrim',
    badgeTitleRu: 'Паломник Псалмов',
    badgeTitleZh: '诗篇朝圣者',
    accent: '#2D6A4F',
    days: [
      {day: 1, titleEn: 'The Blessed Path', titleRu: 'Путь блаженных', titleZh: '有福之路', focusWordRu: 'блаже́н', verses: [[19, 1, 1], [19, 1, 2]]},
      {day: 2, titleEn: 'Planted by Living Waters', titleRu: 'У потоков живых вод', titleZh: '栽在溪水旁', focusWordRu: 'пото́ки', verses: [[19, 1, 3], [19, 1, 6]]},
      {day: 3, titleEn: 'Refuge in Trust', titleRu: 'Прибежище в уповании', titleZh: '投靠得安稳', focusWordRu: 'упова́ют', verses: [[19, 2, 11], [19, 2, 12]]},
      {day: 4, titleEn: 'Heavens Declare Praise', titleRu: 'Небеса возвещают хвалу', titleZh: '诸天赞美主', focusWordRu: 'небеса́', verses: [[19, 148, 1], [19, 148, 3]]},
      {day: 5, titleEn: 'All Creation Sings', titleRu: 'Всякое творение поёт', titleZh: '万物齐声歌唱', focusWordRu: 'хва́лят', verses: [[19, 148, 9], [19, 148, 13]]},
      {day: 6, titleEn: 'A New Song of Joy', titleRu: 'Новая песнь радости', titleZh: '喜乐的新歌', focusWordRu: 'пе́снь', verses: [[19, 149, 1], [19, 149, 4]]},
      {day: 7, titleEn: 'Everything That Has Breath', titleRu: 'Всё дышащее да хвалит', titleZh: '凡有气息皆当赞美', focusWordRu: 'ды́шащее', verses: [[19, 150, 1], [19, 150, 6]]},
    ],
  },
  {
    id: 'journey-sermon-mount',
    titleEn: 'Sermon on the Mount',
    titleRu: 'Нагорная проповедь',
    titleZh: '登山宝训七日精读',
    subtitleEn: 'Beatitudes, salt & light, and the Lord’s Prayer in Matthew 5–7',
    subtitleRu: 'Заповеди блаженства, соль и свет мира и молитва Господня (Мф. 5–7)',
    subtitleZh: '马太福音第5–7章：八福、盐与光、主祷文与祈求',
    badgeTitleEn: 'Mount Listener',
    badgeTitleRu: 'Слушатель на горе',
    badgeTitleZh: '山上听道者',
    accent: '#C7791C',
    days: [
      {day: 1, titleEn: 'Poor in Spirit & Comforted', titleRu: 'Нищие духом и утешенные', titleZh: '虚心的人与受安慰', focusWordRu: 'блаже́нны', verses: [[40, 5, 3], [40, 5, 4]]},
      {day: 2, titleEn: 'Meekness & Mercy', titleRu: 'Кротость и милость', titleZh: '温柔与怜恤', focusWordRu: 'ми́лостивые', verses: [[40, 5, 5], [40, 5, 7]]},
      {day: 3, titleEn: 'Pure in Heart & Peacemakers', titleRu: 'Чистые сердцем и миротворцы', titleZh: '清心与使人和睦', focusWordRu: 'миротво́рцы', verses: [[40, 5, 8], [40, 5, 9]]},
      {day: 4, titleEn: 'Salt & Light of the World', titleRu: 'Соль земли и свет мира', titleZh: '世上的盐与光', focusWordRu: 'све́т', verses: [[40, 5, 13], [40, 5, 14]]},
      {day: 5, titleEn: 'Our Father in Heaven', titleRu: 'Отче наш небесный', titleZh: '我们在天上的父', focusWordRu: 'О́тче', verses: [[40, 6, 9], [40, 6, 11]]},
      {day: 6, titleEn: 'Seek First the Kingdom', titleRu: 'Ищите прежде Царства', titleZh: '先求神的国', focusWordRu: 'Ца́рство', verses: [[40, 6, 33], [40, 6, 34]]},
      {day: 7, titleEn: 'Ask, Seek, Knock', titleRu: 'Просите, ищите, стучите', titleZh: '祈求、寻找、叩门', focusWordRu: 'проси́те', verses: [[40, 7, 7], [40, 7, 8]]},
    ],
  },
  {
    id: 'journey-parables',
    titleEn: 'Parables of Jesus',
    titleRu: 'Притчи Иисуса',
    titleZh: '耶稣的比喻七日研读',
    subtitleEn: 'Stories of the Sower, Good Shepherd, Mustard Seed, and Prodigal Son',
    subtitleRu: 'Притчи о сеятеле, горчичном зерне, добром пастыре и возвращении домой',
    subtitleZh: '撒种、芥菜种、藏宝、好牧人与浪子归家的福音比喻',
    badgeTitleEn: 'Story Keeper',
    badgeTitleRu: 'Хранитель притч',
    badgeTitleZh: '天国比喻守护者',
    accent: '#3B6E8C',
    days: [
      {day: 1, titleEn: 'The Sower & Good Soil', titleRu: 'Сеятель и добрая земля', titleZh: '撒种的人与好土', focusWordRu: 'се́ятель', verses: [[40, 13, 3], [40, 13, 8]]},
      {day: 2, titleEn: 'The Mustard Seed', titleRu: 'Горчичное зерно', titleZh: '芥菜种的比喻', focusWordRu: 'зерно́', verses: [[40, 13, 31], [40, 13, 32]]},
      {day: 3, titleEn: 'Treasure Hidden in a Field', titleRu: 'Сокровище на поле', titleZh: '藏在地里的宝贝', focusWordRu: 'сокро́вище', verses: [[40, 13, 44], [40, 13, 45]]},
      {day: 4, titleEn: 'The Good Samaritan', titleRu: 'Милосердный самарянин', titleZh: '好撒玛利亚人', focusWordRu: 'бли́жний', verses: [[42, 10, 27], [42, 10, 33]]},
      {day: 5, titleEn: 'The Lost Sheep Found', titleRu: 'Потерянная и найденная овца', titleZh: '失而复得的羊', focusWordRu: 'о́вца', verses: [[42, 15, 4], [42, 15, 7]]},
      {day: 6, titleEn: 'Welcome Home', titleRu: 'Возвращение домой', titleZh: '父亲欢迎归家', focusWordRu: 'оте́ц', verses: [[42, 15, 20], [42, 15, 24]]},
      {day: 7, titleEn: 'The Good Shepherd', titleRu: 'Добрый Пастырь', titleZh: '好牧人', focusWordRu: 'па́стырь', verses: [[43, 10, 11], [43, 10, 14]]},
    ],
  },
  {
    id: 'journey-hope-love',
    titleEn: 'Words of Hope & Love',
    titleRu: 'Слова надежды и любви',
    titleZh: '盼望与仁爱书信七日读',
    subtitleEn: 'Encouraging Epistles from 1 Corinthians 13, Romans 8, and 1 John 4',
    subtitleRu: 'Вдохновляющие отрывки из 1 Кор. 13, Рим. 8 и 1 Ин. 4',
    subtitleZh: '哥林多前书13章、罗马书8章与约翰一书4章的劝勉金句',
    badgeTitleEn: 'Bearer of Hope',
    badgeTitleRu: 'Носитель надежды',
    badgeTitleZh: '盼望使者',
    accent: '#9B4D64',
    days: [
      {day: 1, titleEn: 'Love Is Patient & Kind', titleRu: 'Любовь долготерпит и милосердствует', titleZh: '爱是恒久忍耐，又有恩慈', focusWordRu: 'долготе́рпит', verses: [[46, 13, 4], [46, 13, 5]]},
      {day: 2, titleEn: 'Love Never Fails', titleRu: 'Любовь никогда не перестаёт', titleZh: '爱是永不止息', focusWordRu: 'никогда́', verses: [[46, 13, 7], [46, 13, 8]]},
      {day: 3, titleEn: 'Faith, Hope, and Love', titleRu: 'Вера, надежда и любовь', titleZh: '信、望、爱', focusWordRu: 'наде́жда', verses: [[46, 13, 13], [45, 15, 13]]},
      {day: 4, titleEn: 'Nothing Can Separate Us', titleRu: 'Ничто не отлучит от любви', titleZh: '没有什么能使我们隔绝', focusWordRu: 'любо́вь', verses: [[45, 8, 38], [45, 8, 39]]},
      {day: 5, titleEn: 'Fruit of the Spirit', titleRu: 'Плод Духа', titleZh: '圣灵所结的果子', focusWordRu: 'плод', verses: [[48, 5, 22], [48, 5, 23]]},
      {day: 6, titleEn: 'Peace That Guards Hearts', titleRu: 'Мир, хранящий сердца', titleZh: '神所赐出人意外的平安', focusWordRu: 'поко́й', verses: [[50, 4, 6], [50, 4, 7]]},
      {day: 7, titleEn: 'God Is Love', titleRu: 'Бог есть любовь', titleZh: '神就是爱', focusWordRu: 'Бог', verses: [[62, 4, 7], [62, 4, 8]]},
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
