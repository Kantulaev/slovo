import {CEFRLevel, UILanguage} from '../types';

export interface StoryQuestion {
  id: string;
  afterLineIdx: number;
  promptEn: string;
  promptRu: string;
  promptZh: string;
  optionsEn: string[];
  optionsRu: string[];
  optionsZh: string[];
  correctIndex: number;
  explainEn: string;
  explainRu: string;
  explainZh: string;
}

export interface StoryLine {
  speakerRu: string;
  speakerEn: string;
  speakerZh: string;
  speakerAvatar: string;
  ru: string;
  en: string;
  zh: string;
}

export interface StoryLessonDef {
  id: string;
  level: CEFRLevel;
  refLabel: string;
  titleEn: string;
  titleRu: string;
  titleZh: string;
  settingEn: string;
  settingRu: string;
  settingZh: string;
  lines: StoryLine[];
  questions: StoryQuestion[];
}

export interface RadioQuestion {
  id: string;
  promptEn: string;
  promptRu: string;
  promptZh: string;
  optionsEn: string[];
  optionsRu: string[];
  optionsZh: string[];
  correctIndex: number;
}

export interface RadioEpisodeDef {
  id: string;
  level: CEFRLevel;
  refLabel: string;
  hostName: string;
  titleEn: string;
  titleRu: string;
  titleZh: string;
  introEn: string;
  introRu: string;
  introZh: string;
  audioTextRu: string;
  transcriptEn: string;
  transcriptZh: string;
  keyWordsRu: string[];
  questions: RadioQuestion[];
}

export const COURSE_STORIES: Record<string, StoryLessonDef> = {
  'story-creation': {
    id: 'story-creation',
    level: 'A0',
    refLabel: 'Genesis 1:1–5 · John 1:1–4',
    titleEn: 'Let There Be Light',
    titleRu: 'Да бу́дет свет',
    titleZh: '要有光',
    settingEn: 'The silent dawn of creation and the eternal Word.',
    settingRu: 'Тишина́ у нача́ла творе́ния и ве́чное Сло́во.',
    settingZh: '创世之初的宁静与永恒之道。',
    lines: [
      {
        speakerRu: 'Расска́зчик',
        speakerEn: 'Narrator',
        speakerZh: '旁白',
        speakerAvatar: '📖',
        ru: 'В нача́ле бы́ло Сло́во, и Сло́во бы́ло с Бо́гом.',
        en: 'In the beginning was the Word, and the Word was with God.',
        zh: '太初有道，道与神同在。',
      },
      {
        speakerRu: 'Го́лос Бо́жий',
        speakerEn: 'Voice of God',
        speakerZh: '神的声音',
        speakerAvatar: '☀️',
        ru: 'Да бу́дет свет!',
        en: 'Let there be light!',
        zh: '要有光！',
      },
      {
        speakerRu: 'Расска́зчик',
        speakerEn: 'Narrator',
        speakerZh: '旁白',
        speakerAvatar: '🌅',
        ru: 'И стал свет. Свет сия́ет во тьме, и тьма не объя́ла его́.',
        en: 'And there was light. The light shines in the darkness, and the darkness did not overcome it.',
        zh: '就有了光。光照在黑暗里，黑暗却没有胜过光。',
      },
      {
        speakerRu: 'Го́лос Бо́жий',
        speakerEn: 'Voice of God',
        speakerZh: '神的声音',
        speakerAvatar: '✨',
        ru: 'Э́то хорошо́. Мир и жизнь в Сло́ве Моём.',
        en: 'This is good. Peace and life are in My Word.',
        zh: '这是好的。平安与生命都在我的话语中。',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 1,
        promptEn: 'What did God call forth first in this dialogue?',
        promptRu: 'Что Бог призва́л к бытию́ в пе́рвую о́чередь?',
        promptZh: '在这段对话中，神首先呼召出什么？',
        optionsEn: ['Light (свет)', 'Bread (хлеб)', 'Boats (ло́дки)'],
        optionsRu: ['Свет', 'Хлеб', 'Ло́дки'],
        optionsZh: ['光 (свет)', '饼 (хлеб)', '船 (ло́дки)'],
        correctIndex: 0,
        explainEn: '«Да бу́дет свет!» literally means "Let there be light!"',
        explainRu: '«Да бу́дет свет!» — пе́рвые слова́ творе́ния в кни́ге Бытия́.',
        explainZh: '“Да бу́дет свет!” 意为“要有光！”。',
      },
      {
        id: 'q2',
        afterLineIdx: 3,
        promptEn: 'According to the narrator, what could the darkness (тьма) NOT do?',
        promptRu: 'Чего́ не смогла́ сде́лать тьма по слова́м расска́зчика?',
        promptZh: '按旁白所说，黑暗（тьма）没能做什么？',
        optionsEn: ['Overcome the light', 'Create the sky', 'Find bread'],
        optionsRu: ['Поглоти́ть / объя́ть свет', 'Созда́ть не́бо', 'Найти́ хлеб'],
        optionsZh: ['胜过光', '创造天空', '找到饼'],
        correctIndex: 0,
        explainEn: '«Тьма не объя́ла его́» — darkness never overcame the light.',
        explainRu: 'Свет сия́ет во тьме, и тьма не смогла́ его́ поглоти́ть.',
        explainZh: '光照在黑暗里，黑暗却没有胜过它。',
      },
    ],
  },

  'story-shepherd': {
    id: 'story-shepherd',
    level: 'A0',
    refLabel: 'John 10:11–14 · 14:6',
    titleEn: 'The Voice of the Good Shepherd',
    titleRu: 'Го́лос До́брого Па́стыря',
    titleZh: '好牧人的声音',
    settingEn: 'Morning on the quiet hills outside Jerusalem.',
    settingRu: 'Ти́хое у́тро на па́стбище за Иерусали́мом.',
    settingZh: '耶路撒冷城外清晨安静的山坡上。',
    lines: [
      {
        speakerRu: 'Учени́к',
        speakerEn: 'Disciple',
        speakerZh: '门徒',
        speakerAvatar: '🧑',
        ru: 'Учи́тель, мы не зна́ем, куда́ идти́. Како́й наш путь?',
        en: 'Teacher, we do not know where to go. What is our way?',
        zh: '老师，我们不知道往哪里去，我们的道路在哪里？',
      },
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '🐑',
        ru: 'Я — путь, и́стина и жизнь.',
        en: 'I am the way, the truth, and the life.',
        zh: '我就是道路、真理、生命。',
      },
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '🌿',
        ru: 'Я — до́брый па́стырь. О́вцы Мои́ слу́шают го́лос Мой.',
        en: 'I am the good shepherd. My sheep listen to My voice.',
        zh: '我是好牧人，我的羊听我的声音。',
      },
      {
        speakerRu: 'Учени́к',
        speakerEn: 'Disciple',
        speakerZh: '门徒',
        speakerAvatar: '🤍',
        ru: 'В Твоём го́лосе — мир и свет для на́ших серде́ц!',
        en: 'In Your voice there is peace and light for our hearts!',
        zh: '在你的声音里，有给我们心里的平安与光明！',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 1,
        promptEn: 'How did Jesus answer the disciple asking for the way?',
        promptRu: 'Что отве́тил Иису́с ученику́, спроси́вшему о пути́?',
        promptZh: '当门徒问道路在哪里时，耶稣如何回答？',
        optionsEn: [
          '“I am the way, the truth, and the life.”',
          '“Bring bread to the gate.”',
          '“Wait until nightfall.”',
        ],
        optionsRu: [
          '«Я — путь, и́стина и жизнь»',
          '«Принеси́те хлеб к воро́там»',
          '«Жди́те наступле́ния но́чи»',
        ],
        optionsZh: ['“我就是道路、真理、生命。”', '“带饼到门口来。”', '“等到黑夜。”'],
        correctIndex: 0,
        explainEn: 'Notice the three key A0 nouns: путь (way), и́стина (truth), жизнь (life).',
        explainRu: 'Три ключевы́х слова́: путь, и́стина, жизнь.',
        explainZh: '三个核心词：путь（道路）、и́стина（真理）、жизнь（生命）。',
      },
      {
        id: 'q2',
        afterLineIdx: 3,
        promptEn: 'What do the sheep recognize according to Line 3?',
        promptRu: 'Что узнаю́т о́вцы до́брого па́стыря?',
        promptZh: '根据第3句，羊认得什么？',
        optionsEn: ['His voice (го́лос)', 'A silver coin', 'The storm'],
        optionsRu: ['Его́ го́лос', 'Сере́бряную моне́ту', 'Бу́рю'],
        optionsZh: ['他的声音 (го́лос)', '一块银币', '风暴'],
        correctIndex: 0,
        explainEn: '«Го́лос» means voice — one of the core words of Unit A0-2.',
        explainRu: '«Го́лос» — ключево́е сло́во э́того уро́ка.',
        explainZh: '“Го́лос”意思是声音。',
      },
    ],
  },

  'story-prayer': {
    id: 'story-prayer',
    level: 'A0',
    refLabel: '1 Thess 5:16–18 · Num 6:24',
    titleEn: 'Evening Song of Blessing',
    titleRu: 'Вече́рнее благослове́ние',
    titleZh: '晚间的祝福之歌',
    settingEn: 'A warm family table lit by oil lamps.',
    settingRu: 'Тёплая семе́йная тра́пеза при све́те ма́сляных свети́льников.',
    settingZh: '油灯映照下温暖的家庭餐桌旁。',
    lines: [
      {
        speakerRu: 'Ба́бушка',
        speakerEn: 'Grandmother',
        speakerZh: '祖母',
        speakerAvatar: '🕯️',
        ru: 'Да благослови́т вас Госпо́дь и сохрани́т вас!',
        en: 'May the Lord bless you and keep you!',
        zh: '愿耶和华赐福给你，保护你！',
      },
      {
        speakerRu: 'Сын',
        speakerEn: 'Son',
        speakerZh: '儿子',
        speakerAvatar: '😊',
        ru: 'Спаси́бо! В се́рдце моём всегда́ ра́дость и благодаре́ние.',
        en: 'Thank you! In my heart there is always joy and thanksgiving.',
        zh: '谢谢！我心里总有喜乐和感恩。',
      },
      {
        speakerRu: 'Ба́бушка',
        speakerEn: 'Grandmother',
        speakerZh: '祖母',
        speakerAvatar: '🙏',
        ru: 'По́мните: всегда́ ра́дуйтесь и непреста́нно моли́тесь.',
        en: 'Remember: rejoice always and pray continually.',
        zh: '请记住：要常常喜乐，不住地祷告。',
      },
      {
        speakerRu: 'Вся семья́',
        speakerEn: 'Whole Family',
        speakerZh: '全家人',
        speakerAvatar: '🤍',
        ru: 'Хвала́ Бо́гу за свет, хлеб и мир в до́ме!',
        en: 'Praise God for light, bread, and peace in our home!',
        zh: '赞美神赐给我们光、粮食和家中的平安！',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 2,
        promptEn: 'What does Grandmother remind everyone to do "always"?',
        promptRu: 'О чём про́сит по́мнить ба́бушка «всегда́» и «непреста́нно»?',
        promptZh: '祖母提醒大家“常常”和“不住地”做什么？',
        optionsEn: ['Rejoice and pray', 'Run to the sea', 'Hide the bread'],
        optionsRu: ['Ра́доваться и моли́ться', 'Бежа́ть к мо́рю', 'Спря́тать хлеб'],
        optionsZh: ['喜乐并祷告', '跑到海边', '藏起饼'],
        correctIndex: 0,
        explainEn: '«Всегда́ ра́дуйтесь, непреста́нно моли́тесь» — 1 Thessalonians 5:16–17.',
        explainRu: '«Всегда́ ра́дуйтесь» и «непреста́нно моли́тесь» (1 Фес. 5:16–17).',
        explainZh: '“要常常喜乐，不住地祷告”（帖前 5:16–17）。',
      },
    ],
  },

  'story-love': {
    id: 'story-love',
    level: 'A1',
    refLabel: 'John 13:34–35 · 1 John 4:7–8',
    titleEn: 'A New Commandment at Supper',
    titleRu: 'Но́вая за́поведь за ве́черей',
    titleZh: '晚餐时的新命令',
    settingEn: 'Inside the quiet upper room in Jerusalem.',
    settingRu: 'В ти́хой го́рнице в Иерусали́ме.',
    settingZh: '在耶路撒冷安静的楼房里。',
    lines: [
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '✨',
        ru: 'Даю́ вам но́вую за́поведь: люби́те друг дру́га!',
        en: 'I give you a new commandment: love one another!',
        zh: '我赐给你们一条新命令，乃是叫你们彼此相爱！',
      },
      {
        speakerRu: 'Иоа́нн',
        speakerEn: 'John',
        speakerZh: '约翰',
        speakerAvatar: '📖',
        ru: 'Учи́тель, как лю́ди узна́ют, что мы Твои́ ученики́?',
        en: 'Teacher, how will people know that we are Your disciples?',
        zh: '老师，人们怎么会认出我们是你的门徒呢？',
      },
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '💖',
        ru: 'Е́сли бу́дете име́ть любо́вь ме́жду собо́ю.',
        en: 'If you have love for one another.',
        zh: '你们若有彼此相爱的心。',
      },
      {
        speakerRu: 'Иоа́нн',
        speakerEn: 'John',
        speakerZh: '约翰',
        speakerAvatar: '🤍',
        ru: 'Да, бра́тья: кто не лю́бит бра́та, не позна́л Бо́га, потому́ что Бог есть любо́вь.',
        en: 'Yes, brothers: whoever does not love has not known God, because God is love.',
        zh: '是的，弟兄们：没有爱心的就不认识神，因为神就是爱。',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 2,
        promptEn: 'What marks the disciples before everyone in the world?',
        promptRu: 'По чему́ лю́ди узна́ют ученико́в Христа́?',
        promptZh: '人们凭什么认出门徒？',
        optionsEn: ['Love for one another', 'Fine silver robes', 'Loud singing at night'],
        optionsRu: ['По любви́ ме́жду собо́ю', 'По бога́той оде́жде', 'По гро́мким спо́рам'],
        optionsZh: ['彼此相爱的心', '华丽的衣袍', '高声呼喊'],
        correctIndex: 0,
        explainEn: '«Любо́вь» (love) and «люби́ть» (to love) anchor this whole A1 unit.',
        explainRu: 'Существи́тельное «любо́вь» и глаго́л «люби́ть» — гла́вная те́ма уро́ка.',
        explainZh: '“любо́вь”（爱，名词）与“люби́ть”（爱，动词）是本单元核心。',
      },
    ],
  },

  'story-calling': {
    id: 'story-calling',
    level: 'A2',
    refLabel: 'Luke 5:1–11 · Matt 4:18–20',
    titleEn: 'By the Nets of Galilee',
    titleRu: 'У сете́й Галиле́и',
    titleZh: '加利利海的渔网旁',
    settingEn: 'Dawn by Lake Gennesaret after a long night without fish.',
    settingRu: 'Рассве́т на берегу́ Геннисаре́тского о́зера по́сле до́лгой но́чи без уло́ва.',
    settingZh: '加利利海边的清晨，一整夜没有打着鱼之后。',
    lines: [
      {
        speakerRu: 'Пётр',
        speakerEn: 'Peter',
        speakerZh: '彼得',
        speakerAvatar: '🎣',
        ru: 'Наста́вник! Мы труди́лись всю ночь и ничего́ не пойма́ли.',
        en: 'Master! We worked all night and caught nothing.',
        zh: '夫子，我们整夜劳力，并没有打着什么。',
      },
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '⛵',
        ru: 'Отплы́ви на глубину́ и заки́нь се́ти в мо́ре.',
        en: 'Put out into deep water and let down your nets into the sea.',
        zh: '把船开到水深之处，下网打鱼。',
      },
      {
        speakerRu: 'Пётр',
        speakerEn: 'Peter',
        speakerZh: '彼得',
        speakerAvatar: '🐟',
        ru: 'По сло́ву Твоему́ заки́ну се́ти! Смотри́те — ско́лько ры́бы!',
        en: 'At Your word I will let down the nets! Look — so many fish!',
        zh: '但依从你的话，我就下网！快看——这么多鱼！',
      },
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '👣',
        ru: 'Не бо́йся. Сле́дуй за Мно́ю! Они́ оста́вили ло́дки и пошли́ за Ним.',
        en: 'Do not fear. Follow Me! And they left their boats and followed Him.',
        zh: '不要怕！来跟从我！他们就撇下船跟从了主。',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 2,
        promptEn: 'Why did Peter throw the nets in again despite an exhausting night?',
        promptRu: 'Почему́ Пётр сно́ва заки́нул се́ти по́сле бессо́нной но́чи?',
        promptZh: '虽然整夜劳苦没有收获，彼得为什么还是再次下网？',
        optionsEn: ['Because he trusted Jesus’s word', 'Because the storm stopped', 'Because he saw birds'],
        optionsRu: ['Он пове́рил сло́ву Иису́са', 'Потому́ что ве́тер уси́лился', 'Он иска́л коло́дец'],
        optionsZh: ['因为他相信耶稣的话', '因为风暴停了', '因为他看见飞鸟'],
        correctIndex: 0,
        explainEn: '«По сло́ву Твоему́» means "at / according to Your word".',
        explainRu: '«По сло́ву Твоему́» — я́ркий приме́р дове́рия в Ева́нгелии.',
        explainZh: '“По сло́ву Твоему́” 意为“依从你的话”。',
      },
    ],
  },

  'story-well': {
    id: 'story-well',
    level: 'A2',
    refLabel: 'John 4:6–15 · Luke 19:5–9',
    titleEn: 'Living Water at Noon',
    titleRu: 'Жива́я вода́ в по́лдень',
    titleZh: '正午的活水',
    settingEn: 'Under the noon sun beside Jacob’s ancient well in Samaria.',
    settingRu: 'Под полу́денным со́лнцем у дре́внего коло́дца Иа́кова в Сама́рии.',
    settingZh: '正午的阳光下，撒玛利亚雅各井旁。',
    lines: [
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '⛲',
        ru: 'Дай Мне попи́ть воды́.',
        en: 'Give Me a drink of water.',
        zh: '请你给我水喝。',
      },
      {
        speakerRu: 'Же́нщина',
        speakerEn: 'Samaritan Woman',
        speakerZh: '撒玛利亚妇人',
        speakerAvatar: '🏺',
        ru: 'Как Ты про́сишь пить у меня́? Коло́дец глубо́к.',
        en: 'How do You ask me for a drink? The well is deep.',
        zh: '你怎么向我讨水喝呢？这井又深。',
      },
      {
        speakerRu: 'Иису́с',
        speakerEn: 'Jesus',
        speakerZh: '耶稣',
        speakerAvatar: '💦',
        ru: 'Кто пьёт э́ту во́ду, сно́ва возжа́ждет; а кто пьёт живу́ю во́ду, не возжа́ждет вове́к.',
        en: 'Whoever drinks this water will thirst again, but whoever drinks living water will never thirst.',
        zh: '凡喝这水的还要再渴，人若喝我所赐的活水就永远不渴。',
      },
      {
        speakerRu: 'Же́нщина',
        speakerEn: 'Samaritan Woman',
        speakerZh: '撒玛利亚妇人',
        speakerAvatar: '🕊️',
        ru: 'Господи́н! Дай мне э́той живо́й воды́!',
        en: 'Sir! Give me this living water!',
        zh: '先生，请把这活水赐给我！',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 2,
        promptEn: 'What does «жива́я вода́» (living water) promise?',
        promptRu: 'Что обеща́ет «жива́я вода́»?',
        promptZh: '“活水”（жива́я вода́）应许了什么？',
        optionsEn: ['You will never thirst again', 'A deeper stone well', 'Cool shade in winter'],
        optionsRu: ['Челове́к не возжа́ждет вове́к', 'Бо́лее глубо́кий коло́дец', 'Прохла́ду на оди́н час'],
        optionsZh: ['永远不再渴', '更深的石井', '暂时的阴凉'],
        correctIndex: 0,
        explainEn: '«Не возжа́ждет вове́к» — will never thirst forever.',
        explainRu: '«Вове́к» означа́ет «навсегда́ / никогда́ бо́льше».',
        explainZh: '“не возжа́ждет вове́к”意思是永远不再渴。',
      },
    ],
  },

  'story-prodigal': {
    id: 'story-prodigal',
    level: 'B1',
    refLabel: 'Luke 15:11–24',
    titleEn: 'The Father Ran Out to Meet Him',
    titleRu: 'Возвраще́ние в до́м Отца́',
    titleZh: '父亲跑去迎接他',
    settingEn: 'Dusty road leading back to the family home at sunset.',
    settingRu: 'Пы́льная доро́га, веду́щая обра́тно к о́тчему до́му на зака́те.',
    settingZh: '黄昏时分通往父家的尘土道路上。',
    lines: [
      {
        speakerRu: 'Мла́дший сын',
        speakerEn: 'Younger Son',
        speakerZh: '小儿子',
        speakerAvatar: '🚶',
        ru: 'Вста́ну, пойду́ к отцу́ моему́ и скажу́: я не досто́ин называ́ться сы́ном твои́м.',
        en: 'I will arise and go to my father and say: I am not worthy to be called your son.',
        zh: '我要起来，到我父亲那里去，说：我不配称为你的儿子。',
      },
      {
        speakerRu: 'Расска́зчик',
        speakerEn: 'Narrator',
        speakerZh: '旁白',
        speakerAvatar: '🏃',
        ru: 'И когда́ он был ещё далеко́, уви́дел его́ оте́ц и сжали́лся, и побежа́л навстре́чу.',
        en: 'While he was still far off, his father saw him, felt compassion, and ran to meet him.',
        zh: '相离还远，他父亲看见，就动了慈心，跑去抱着他的颈项。',
      },
      {
        speakerRu: 'Оте́ц',
        speakerEn: 'The Father',
        speakerZh: '父亲',
        speakerAvatar: '🫶',
        ru: 'Э́тот сын мой был мёртв — и о́жил, пропа́л — и нашёлся! Бу́дем ра́доваться!',
        en: 'This son of mine was dead and is alive again; he was lost and is found! Let us rejoice!',
        zh: '我这个儿子是死而复活，失而又得的！让我们一起欢喜快乐！',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 1,
        promptEn: 'What did the father do as soon as he spotted his son from afar?',
        promptRu: 'Что сде́лал оте́ц, уви́дев сы́на издалека́?',
        promptZh: '父亲远远看见儿子时做了什么？',
        optionsEn: ['Felt compassion and ran to meet him', 'Locked the gate', 'Sent him to work in the fields'],
        optionsRu: ['Сжали́лся и побежа́л навстре́чу', 'Закры́л две́ри до́ма', 'Отпра́вил его́ в по́ле'],
        optionsZh: ['动了慈心并跑去迎接他', '关上大门', '打发他下田做工'],
        correctIndex: 0,
        explainEn: '«Сжали́лся и побежа́л» captures the active tenderness of mercy (милосе́рдие).',
        explainRu: '«Сжали́лся» и «побежа́л» передаю́т живо́е отцо́вское милосе́рдие.',
        explainZh: '“сжали́лся”（动了慈心）与“побежа́л”（跑去）生动展现了怜悯。',
      },
    ],
  },

  'story-emmaus': {
    id: 'story-emmaus',
    level: 'B2',
    refLabel: 'Luke 24:13–32 · 1 Cor 13',
    titleEn: 'Hearts Burning on the Road',
    titleRu: 'Доро́га в Эммау́с',
    titleZh: '以马忤斯路上的火热之心',
    settingEn: 'Evening light along the village road seven miles from Jerusalem.',
    settingRu: 'Вече́рний свет на доро́ге в селе́ние в семи́ ми́лях от Иерусали́ма.',
    settingZh: '离耶路撒冷二十五里、黄昏时分通往以马忤斯的路上。',
    lines: [
      {
        speakerRu: 'Путни́ки',
        speakerEn: 'Travelers',
        speakerZh: '两位门徒',
        speakerAvatar: '🛤️',
        ru: 'Оста́нься с на́ми, потому́ что день уже́ склони́лся к ве́черу.',
        en: 'Stay with us, for it is nearly evening and the day is almost over.',
        zh: '请你同我们住下吧，因为时候晚了，日头已经平西了。',
      },
      {
        speakerRu: 'Расска́зчик',
        speakerEn: 'Narrator',
        speakerZh: '旁白',
        speakerAvatar: '🍞',
        ru: 'Он взял хлеб, благослови́л, преломи́л и пода́л им — и откры́лись глаза́ и́х.',
        en: 'He took bread, blessed it, broke it, and gave it to them — and their eyes were opened.',
        zh: '他拿起饼来，祝谢了，擘开递给他们——他们的眼睛明亮了。',
      },
      {
        speakerRu: 'Клео́па',
        speakerEn: 'Cleopas',
        speakerZh: '革流巴',
        speakerAvatar: '🔥',
        ru: 'Не горе́ло ли в нас се́рдце на́ше, когда́ Он говори́л с на́ми на пути́?',
        en: 'Were not our hearts burning within us while He talked with us on the road?',
        zh: '在路上他和我们说话的时候，我们的心岂不是火热的吗？',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 2,
        promptEn: 'When did the travelers finally recognize Him?',
        promptRu: 'В како́й моме́нт пу́тники узна́ли Иису́са?',
        promptZh: '两位门徒在什么时候认出了他？',
        optionsEn: [
          'When He blessed and broke the bread',
          'At the city market at noon',
          'Before they left Jerusalem',
        ],
        optionsRu: [
          'Когда́ Он благослови́л и преломи́л хлеб',
          'На ры́нке в по́лдень',
          'Ещё до вы́хода из Иерусали́ма',
        ],
        optionsZh: ['当他祝谢并擘饼的时候', '正午在集市上', '离开耶路撒冷之前'],
        correctIndex: 0,
        explainEn: 'Notice the sequence of Russian past verbs: взял → благослови́л → преломи́л → пода́л.',
        explainRu: 'Цепо́чка глаго́лов: взял, благослови́л, преломи́л и пода́л.',
        explainZh: '留意一连串动词：拿起、祝谢、擘开、递给。',
      },
    ],
  },

  'story-isaiah-eagle': {
    id: 'story-isaiah-eagle',
    level: 'C1',
    refLabel: 'Isaiah 40:28–31 · Rev 21:4–5',
    titleEn: 'Wings Like Eagles, Everything Made New',
    titleRu: 'Кры́лья орло́в и но́вое не́бо',
    titleZh: '如鹰展翅与新天新地',
    settingEn: 'Elevated poetic promise spanning Isaiah and Revelation.',
    settingRu: 'Возвы́шенная проро́ческая поэ́зия Иса́ии и Открове́ния.',
    settingZh: '跨越以赛亚书与启示录的崇高诗意应许。',
    lines: [
      {
        speakerRu: 'Проро́к Иса́ия',
        speakerEn: 'Prophet Isaiah',
        speakerZh: '以赛亚先知',
        speakerAvatar: '🦅',
        ru: 'Наде́ющиеся на Го́спода обновя́т си́лы: подни́мут кры́лья, как орлы́, потеку́т — и не уста́нут.',
        en: 'Those who hope in the Lord will renew their strength: they will soar on wings like eagles, they will run and not grow weary.',
        zh: '那等候耶和华的，必从新得力。他们必如鹰展翅上腾，奔跑却不困倦。',
      },
      {
        speakerRu: 'Апо́стол Иоа́нн',
        speakerEn: 'Apostle John',
        speakerZh: '使徒约翰',
        speakerAvatar: '🌌',
        ru: 'И отрёт Бог вся́кую слезу́ с оче́й и́х, и сме́рти не бу́дет уже́.',
        en: 'And God will wipe away every tear from their eyes, and there will be no more death.',
        zh: '神要擦去他们一切的眼泪，不再有死亡。',
      },
      {
        speakerRu: 'Сидя́щий на престо́ле',
        speakerEn: 'The One on the Throne',
        speakerZh: '坐宝座的',
        speakerAvatar: '✨',
        ru: 'Се, творю́ всё но́вое! Напиши́: сии́ слова́ и́стинны и ве́рны.',
        en: 'Behold, I am making all things new! Write this down, for these words are faithful and true.',
        zh: '看哪，我将一切都更新了！你要写上，因这些话是可信的，是真实的。',
      },
    ],
    questions: [
      {
        id: 'q1',
        afterLineIdx: 2,
        promptEn: 'What does «Се, творю́ всё но́вое!» proclaim?',
        promptRu: 'О чём возвеща́ет фра́за «Се, творю́ всё но́вое!»?',
        promptZh: '“Се, творю́ всё но́вое!” 宣告了什么？',
        optionsEn: [
          '“Behold, I am making all things new!”',
          '“Gather the boats at dawn.”',
          '“Silence in the wilderness.”',
        ],
        optionsRu: [
          '«Вот, Я создаю́ всё но́вым!»',
          '«Собери́те ло́дки на рассве́те»',
          '«Тишина́ в пусты́не»',
        ],
        optionsZh: ['“看哪，我将一切都更新了！”', '“清晨聚集船只。”', '“旷野中的静默。”'],
        correctIndex: 0,
        explainEn: '«Се» is the high literary Russian equivalent of "Behold!".',
        explainRu: '«Се» — торже́ственное библе́йское сло́во «вот / взгляни́те».',
        explainZh: '“Се”是俄语高雅文学体中的“看哪！”。',
      },
    ],
  },
};

export const COURSE_RADIO_EPISODES: Record<string, RadioEpisodeDef> = {
  'radio-morning-light': {
    id: 'radio-morning-light',
    level: 'A0',
    refLabel: 'John 1:1–5 · Ps 150',
    hostName: 'Веду́щая Ли́дия (Lydia)',
    titleEn: 'Slovo Radio: Five Words of Light',
    titleRu: 'Ра́дио «Сло́во»: пять слов све́та',
    titleZh: '《道》电台：五个光明的词',
    introEn: 'Listen closely as Lydia reads a peaceful morning reflection built from your first Russian words: Сло́во, свет, жизнь, Бог, мир.',
    introRu: 'Послу́шайте коро́ткий у́тренний вы́пуск Ли́дии — узна́йте знако́мые слова́: Сло́во, свет, жизнь, Бог, мир.',
    introZh: '请仔细听主持人的晨间短讲，捕捉你刚学过的五个核心俄语词：Сло́во（道）、свет（光）、жизнь（生命）、Бог（神）、мир（平安）。',
    audioTextRu: 'До́брое у́тро, друзья́! В нача́ле бы́ло Сло́во. Бог есть свет, и в Сло́ве Его́ — жизнь и мир. Не бо́йтесь тьмы: свет сия́ет в ка́ждом се́рдце!',
    transcriptEn: 'Good morning, friends! In the beginning was the Word. God is light, and in His Word are life and peace. Do not fear darkness: light shines in every heart!',
    transcriptZh: '朋友们早安！太初有道。神就是光，在他的话语中有生命与平安。不要惧怕黑暗：光照亮每一颗心！',
    keyWordsRu: ['Сло́во', 'свет', 'жизнь', 'мир', 'се́рдце'],
    questions: [
      {
        id: 'rq1',
        promptEn: 'How did the host greet listeners at the start?',
        promptRu: 'Како́е приве́тствие прозвуча́ло в нача́ле эфи́ра?',
        promptZh: '主持人在开头是如何向听众问候的？',
        optionsEn: ['Good morning, friends! (До́брое у́тро, друзья́!)', 'Good night!', 'Peace to the sea!'],
        optionsRu: ['До́брое у́тро, друзья́!', 'Споко́йной но́чи!', 'Мир мо́рю!'],
        optionsZh: ['朋友们早安！(До́брое у́тро, друзья́!)', '晚安！', '愿海平安！'],
        correctIndex: 0,
      },
      {
        id: 'rq2',
        promptEn: 'What two gifts did Lydia say are in God’s Word?',
        promptRu: 'Что, по слова́м Ли́дии, заключено́ в Сло́ве Бо́жьем?',
        promptZh: '主持人说在神的话语中有哪两样恩赐？',
        optionsEn: ['Life and peace (жизнь и мир)', 'Gold and silver', 'Wind and storms'],
        optionsRu: ['Жизнь и мир', 'Зо́лото и серебро́', 'Ве́тер и бу́ря'],
        optionsZh: ['生命与平安 (жизнь и мир)', '金与银', '风与暴风'],
        correctIndex: 0,
      },
    ],
  },
  'radio-love-grace': {
    id: 'radio-love-grace',
    level: 'A1',
    refLabel: '1 John 4:16 · Matt 11:28',
    hostName: 'Веду́щий Дави́д (David)',
    titleEn: 'Slovo Radio: Doors of Rest & Love',
    titleRu: 'Ра́дио «Сло́во»: две́ри поко́я и любви́',
    titleZh: '《道》电台：安息与爱之门',
    introEn: 'David reads an encouraging letter for tired travelers. Listen for the words: дверь, поко́й, любо́вь, наде́жда.',
    introRu: 'Дави́д чита́ет коро́ткое посла́ние для уста́вших пу́тников. Услы́шьте слова́: дверь, поко́й, любо́вь, наде́жда.',
    introZh: '大卫为疲惫的旅人朗读一段鼓励信。请留意：дверь（门）、поко́й（安息）、любо́вь（爱）、наде́жда（盼望）。',
    audioTextRu: 'Мир до́му ва́шему! Иису́с говори́т: приди́те ко Мне все уста́вшие, и Я дам вам поко́й. Любо́вь открыва́ет дверь наде́жды для ка́ждого челове́ка.',
    transcriptEn: 'Peace to your house! Jesus says: come to Me, all who are weary, and I will give you rest. Love opens the door of hope for every person.',
    transcriptZh: '愿平安归于你们的家！耶稣说：凡劳苦担重担的人可以到我这里来，我就使你们得安息。爱为每一个人敞开盼望之门。',
    keyWordsRu: ['дом', 'поко́й', 'любо́вь', 'дверь', 'наде́жда'],
    questions: [
      {
        id: 'rq1',
        promptEn: 'What does Jesus promise to those who come to Him?',
        promptRu: 'Что обеща́ет Иису́с тем, кто прихо́дит к Нему́?',
        promptZh: '耶稣向到他那里去的人应许了什么？',
        optionsEn: ['Rest (поко́й)', 'A boat (ло́дка)', 'A vineyard'],
        optionsRu: ['Поко́й', 'Ло́дку', 'Виногра́дник'],
        optionsZh: ['安息 (поко́й)', '一条船', '葡萄园'],
        correctIndex: 0,
      },
      {
        id: 'rq2',
        promptEn: 'What opens the door of hope (дверь наде́жды)?',
        promptRu: 'Что открыва́ет дверь наде́жды для ка́ждого челове́ка?',
        promptZh: '是什么为每个人敞开盼望之门（дверь наде́жды）？',
        optionsEn: ['Love (любо́вь)', 'Fear (страх)', 'Darkness (тьма)'],
        optionsRu: ['Любо́вь', 'Страх', 'Тьма'],
        optionsZh: ['爱 (любо́вь)', '惧怕 (страх)', '黑暗 (тьма)'],
        correctIndex: 0,
      },
    ],
  },
  'radio-sea-calm': {
    id: 'radio-sea-calm',
    level: 'A2',
    refLabel: 'Mark 4:37–41',
    hostName: 'Веду́щая Ли́дия (Lydia)',
    titleEn: 'Slovo Radio: Peace on the Stormy Sea',
    titleRu: 'Ра́дио «Сло́во»: тишина́ на мо́ре',
    titleZh: '《道》电台：风暴海面上的平静',
    introEn: 'Hear a short dramatic news report from Lake Galilee! Catch past-tense verbs and sea vocabulary.',
    introRu: 'Коро́ткий репорта́ж с Галиле́йского мо́ря. Обрати́те внима́ние на глаго́лы проше́дшего вре́мени.',
    introZh: '收听来自加利利海的简短播报，捕捉过去时动词和海洋词汇。',
    audioTextRu: 'Ве́чером на мо́ре подняла́сь си́льная бу́ря, и ве́тер би́л в ло́дку. Но Учи́тель встал, сказа́л ве́тру: замо́лкни! — и наста́ла глубо́кая тишина́.',
    transcriptEn: 'In the evening a strong storm arose on the sea, and the wind beat against the boat. But the Teacher stood up, said to the wind: "Be still!" — and a deep calm fell.',
    transcriptZh: '傍晚时分海面起了大风浪，风猛烈吹打着小船。但老师站起来对风说：“住了吧！”——海面顿时风平浪静。',
    keyWordsRu: ['мо́ре', 'бу́ря', 'ве́тер', 'ло́дка', 'тишина́'],
    questions: [
      {
        id: 'rq1',
        promptEn: 'When did the storm arise on the sea?',
        promptRu: 'Когда́ подняла́сь бу́ря на мо́ре?',
        promptZh: '海上的风暴是什么时候起来的？',
        optionsEn: ['In the evening (ве́чером)', 'At noon', 'In the morning'],
        optionsRu: ['Ве́чером', 'В по́лдень', 'У́тром'],
        optionsZh: ['在傍晚 (ве́чером)', '在正午', '在清晨'],
        correctIndex: 0,
      },
      {
        id: 'rq2',
        promptEn: 'What happened right after the Teacher spoke to the wind?',
        promptRu: 'Что произошло́ сра́зу по́сле слов Учи́теля ве́тру?',
        promptZh: '老师对风说话之后立刻发生了什么？',
        optionsEn: ['A deep calm fell (тишина́)', 'More rain fell', 'They sailed away'],
        optionsRu: ['Наста́ла глубо́кая тишина́', 'Пошёл си́льный снег', 'Ло́дка уплыла́'],
        optionsZh: ['顿时风平浪静 (тишина́)', '雨下得更大了', '他们划船离开了'],
        correctIndex: 0,
      },
    ],
  },
  'radio-proverbs-wisdom': {
    id: 'radio-proverbs-wisdom',
    level: 'B1',
    refLabel: 'Prov 15:1 · Prov 4:23 · Ps 1',
    hostName: 'Веду́щий Дави́д (David)',
    titleEn: 'Slovo Radio: Gentle Answers & Wise Hearts',
    titleRu: 'Ра́дио «Сло́во»: му́дрость мя́гкого сло́ва',
    titleZh: '《道》电台：柔和回答的智慧',
    introEn: 'David reflects on Proverbs about speech, guarding the heart, and friendship.',
    introRu: 'Размышле́ние Дави́да о при́тчах Соломо́на: как сло́во ле́чит ду́шу и храни́т дру́жбу.',
    introZh: '大卫分享箴言关于言语、保守内心与友谊的智慧。',
    audioTextRu: 'Друзья́, по́мните слова́ при́тчи: мя́гкий отве́т отвраща́ет гнев, а до́брое сло́во весели́т се́рдце. Храни́те ум и доверя́йте ве́рному дру́гу.',
    transcriptEn: 'Friends, remember the words of the proverb: a gentle answer turns away wrath, and a kind word cheers the heart. Guard your mind and trust a faithful friend.',
    transcriptZh: '朋友们，请记住箴言的话：回答柔和，使怒消退；良言一句使人心欢喜。要保守心思，并珍惜忠信的朋友。',
    keyWordsRu: ['отве́т', 'му́дрость', 'се́рдце', 'храни́ть', 'друг'],
    questions: [
      {
        id: 'rq1',
        promptEn: 'According to the broadcast, what does a gentle answer (мя́гкий отве́т) do?',
        promptRu: 'Что де́лает «мя́гкий отве́т»?',
        promptZh: '播报中说“柔和的回答”能产生什么果效？',
        optionsEn: ['Turns away wrath', 'Creates fear', 'Brings silence only'],
        optionsRu: ['Отвраща́ет гнев', 'Вызыва́ет страх', 'Разруша́ет дом'],
        optionsZh: ['使怒消退', '制造惧怕', '拆毁房屋'],
        correctIndex: 0,
      },
    ],
  },
  'radio-paul-philippi': {
    id: 'radio-paul-philippi',
    level: 'B2',
    refLabel: '1 Cor 13 · Phil 4:8',
    hostName: 'Веду́щая А́нна (Anna)',
    titleEn: 'Slovo Radio: Faith, Hope, Love & Focus',
    titleRu: 'Ра́дио «Сло́во»: ве́ра, наде́жда и благода́ть',
    titleZh: '《道》电台：信、望、爱与专注',
    introEn: 'Listen to Anna’s B2 reflection connecting 1 Corinthians 13 and Philippians 4.',
    introRu: 'Слу́шайте эссе́ А́нны о терпе́нии, благода́ти и благода́рности в посла́ниях Па́вла.',
    introZh: '收听安娜把哥林多前书13章和腓立比书4章连接起来的 B2 级别短评。',
    audioTextRu: 'Любо́вь долготе́рпит, не горди́тся и никогда́ не перестаёт. Поэтому́ размышля́йте о том, что и́стинно и чи́сто, и бу́дьте благода́рны всегда́.',
    transcriptEn: 'Love is patient, does not boast, and never ends. Therefore think about whatever is true and pure, and be thankful always.',
    transcriptZh: '爱是恒久忍耐，不自夸，永不止息。因此，凡是真实的、清洁的，你们都要思念，并常常心存感恩。',
    keyWordsRu: ['долготерпе́ть', 'благода́рность', 'чи́стый', 'благода́ть'],
    questions: [
      {
        id: 'rq1',
        promptEn: 'Which qualities did Anna tell listeners to reflect on?',
        promptRu: 'О чём призвала́ размышля́ть веду́щая А́нна?',
        promptZh: '安娜劝听众要思念什么样的事物？',
        optionsEn: ['Whatever is true and pure (и́стинно и чи́сто)', 'Ancient coins', 'Storm clouds'],
        optionsRu: ['О том, что и́стинно и чи́сто', 'О дре́вних моне́тах', 'О бу́рях'],
        optionsZh: ['凡是真实的、清洁的 (и́стинно и чи́сто)', '古老的银币', '风暴乌云'],
        correctIndex: 0,
      },
    ],
  },
  'radio-celestial-word': {
    id: 'radio-celestial-word',
    level: 'C1',
    refLabel: 'Isa 55:8–12 · Heb 11:1 · Rev 22',
    hostName: 'Веду́щий Илья́ (Elijah)',
    titleEn: 'Slovo Radio: Literary Horizons of Scripture',
    titleRu: 'Ра́дио «Сло́во»: горизо́нты проро́честв',
    titleZh: '《道》电台：先知与启示文学视野',
    introEn: 'A rich C1 meditation blending Isaiah, Hebrews, and Revelation imagery.',
    introRu: 'Литерату́рное размышле́ние у́ровня C1 о прему́дрости, пусты́не и ве́чном исто́чнике.',
    introZh: '一段结合以赛亚书、希伯来书和启示录意象的 C1 级别文学沉思。',
    audioTextRu: 'Как не́бо вы́ше земли́, так пу́ти Бо́жьи вы́ше путе́й на́ших. Ве́ра есть уве́ренность в неви́димом, а жа́ждущий при́мет во́ду жи́зни да́ром.',
    transcriptEn: 'As the heavens are higher than the earth, so are God’s ways higher than our ways. Faith is assurance in what is unseen, and the thirsty will receive the water of life freely.',
    transcriptZh: '天怎样高过地，照样神的道路高过我们的道路。信就是未见之事的确据，口渴的人要白白取生命的水喝。',
    keyWordsRu: ['прему́дрость', 'неви́димое', 'исто́чник', 'ве́чный'],
    questions: [
      {
        id: 'rq1',
        promptEn: 'How does the broadcast define faith (ве́ра)?',
        promptRu: 'Как в переда́че определена́ ве́ра?',
        promptZh: '节目中如何定义信心（ве́ра）？',
        optionsEn: ['Assurance in what is unseen', 'Earthly wisdom alone', 'Waiting in silence'],
        optionsRu: ['Уве́ренность в неви́димом', 'Земна́я нау́ка', 'Ожида́ние в тишине́'],
        optionsZh: ['未见之事的确据', '属地的聪明', '静默等待'],
        correctIndex: 0,
      },
    ],
  },
};

const NODE_STORY_MAP: Record<string, string> = {
  'a0-0': 'story-creation',
  'a0-1': 'story-creation',
  'a0-2': 'story-shepherd',
  'a0-3': 'story-prayer',
  'a0-4': 'story-prayer',
  'a1-1': 'story-creation',
  'a1-2': 'story-love',
  'a1-3': 'story-shepherd',
  'a1-4': 'story-love',
  'a2-1': 'story-calling',
  'a2-2': 'story-calling',
  'a2-3': 'story-well',
  'a2-4': 'story-love',
  'b1-1': 'story-prodigal',
  'b1-2': 'story-prodigal',
  'b1-3': 'story-prayer',
  'b1-4': 'story-prodigal',
  'b1-5': 'story-calling',
  'b1-6': 'story-well',
  'b2-1': 'story-emmaus',
  'b2-2': 'story-emmaus',
  'b2-3': 'story-prodigal',
  'b2-4': 'story-emmaus',
  'b2-5': 'story-love',
  'c1-1': 'story-isaiah-eagle',
  'c1-2': 'story-isaiah-eagle',
  'c1-3': 'story-emmaus',
  'c1-4': 'story-isaiah-eagle',
  'c1-5': 'story-isaiah-eagle',
};

const NODE_RADIO_MAP: Record<string, string> = {
  'a0-0': 'radio-morning-light',
  'a0-1': 'radio-morning-light',
  'a0-2': 'radio-morning-light',
  'a0-3': 'radio-morning-light',
  'a0-4': 'radio-morning-light',
  'a1-1': 'radio-love-grace',
  'a1-2': 'radio-love-grace',
  'a1-3': 'radio-love-grace',
  'a1-4': 'radio-love-grace',
  'a2-1': 'radio-sea-calm',
  'a2-2': 'radio-sea-calm',
  'a2-3': 'radio-sea-calm',
  'a2-4': 'radio-sea-calm',
  'b1-1': 'radio-proverbs-wisdom',
  'b1-2': 'radio-proverbs-wisdom',
  'b1-3': 'radio-proverbs-wisdom',
  'b1-4': 'radio-proverbs-wisdom',
  'b1-5': 'radio-proverbs-wisdom',
  'b1-6': 'radio-proverbs-wisdom',
  'b2-1': 'radio-paul-philippi',
  'b2-2': 'radio-paul-philippi',
  'b2-3': 'radio-paul-philippi',
  'b2-4': 'radio-paul-philippi',
  'b2-5': 'radio-paul-philippi',
  'c1-1': 'radio-celestial-word',
  'c1-2': 'radio-celestial-word',
  'c1-3': 'radio-celestial-word',
  'c1-4': 'radio-celestial-word',
  'c1-5': 'radio-celestial-word',
};

export function getStoryForNode(nodeId: string): StoryLessonDef {
  const storyKey = NODE_STORY_MAP[nodeId] ?? 'story-creation';
  return COURSE_STORIES[storyKey] ?? COURSE_STORIES['story-creation'];
}

export function getRadioForNode(nodeId: string): RadioEpisodeDef {
  const radioKey = NODE_RADIO_MAP[nodeId] ?? 'radio-morning-light';
  return COURSE_RADIO_EPISODES[radioKey] ?? COURSE_RADIO_EPISODES['radio-morning-light'];
}

export function getStepKindLabel(
  kind: 'lesson' | 'story' | 'radio' | 'practice' | 'review',
  lang: UILanguage
): string {
  switch (kind) {
    case 'lesson':
      return lang === 'ru' ? 'Уро́к' : lang === 'zh' ? '核心课' : 'Lesson';
    case 'story':
      return lang === 'ru' ? 'Исто́рия' : lang === 'zh' ? '圣经故事' : 'Story';
    case 'radio':
      return lang === 'ru' ? 'Ра́дио' : lang === 'zh' ? '听力电台' : 'Radio';
    case 'practice':
      return lang === 'ru' ? 'Пра́ктика' : lang === 'zh' ? '强化练习' : 'Practice';
    case 'review':
      return lang === 'ru' ? 'Обзо́р ю́нита' : lang === 'zh' ? '单元总复习' : 'Unit Review';
  }
}
