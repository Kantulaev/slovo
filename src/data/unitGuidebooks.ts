import {CEFRLevel, UILanguage} from '../types';

export interface UnitGuidebook {
  level: CEFRLevel;
  titleEn: string;
  titleRu: string;
  titleZh: string;
  overviewEn: string;
  overviewRu: string;
  overviewZh: string;
  grammarTitleEn: string;
  grammarTitleRu: string;
  grammarTitleZh: string;
  grammarExplainEn: string;
  grammarExplainRu: string;
  grammarExplainZh: string;
  grammarExamples: Array<{
    ru: string;
    glossEn: string;
    glossRu: string;
    glossZh: string;
    highlightEn: string;
    highlightRu: string;
    highlightZh: string;
  }>;
  stressTipEn: string;
  stressTipRu: string;
  stressTipZh: string;
  keyVocab: Array<{ru: string; en: string; zh: string; ruNote?: string}>;
  commonPitfallEn: string;
  commonPitfallRu: string;
  commonPitfallZh: string;
  culturalNoteEn: string;
  culturalNoteRu: string;
  culturalNoteZh: string;
}

export const UNIT_GUIDEBOOKS: Record<CEFRLevel, UnitGuidebook> = {
  A0: {
    level: 'A0',
    titleEn: 'First Light · Cyrillic & Living Rhythm',
    titleRu: 'Пе́рвый свет · Кири́ллица и ритм ударе́ний',
    titleZh: '初光 · 西里尔字母与重音节奏',
    overviewEn:
      'Start with short, luminous Gospel phrases. Focus on hearing where the stressed syllable lands — in Russian, unstressed "о" softens toward a relaxed "a" (а́канье).',
    overviewRu:
      'Начните с коротких евангельских фраз. Слушайте, куда падает ударение: безударная «о» звучит мягко, как «а» (а́канье).',
    overviewZh:
      '从简短明亮的福音短句开始，重在听辨重音所在音节——俄语中非重读的“о”会弱化读作柔和的“a”（称为元音弱化）。',
    grammarTitleEn: 'Word Stress & Zero-Verb "To Be" in the Present',
    grammarTitleRu: 'Ударе́ние и пропу́ск глаго́ла «быть» в настоя́щем вре́мени',
    grammarTitleZh: '词重音与现在时省略系动词“是”',
    grammarExplainEn:
      'Russian skips "is / are" in present-tense statements: «Бог есть любо́вь» (God is love) or simply «Госпо́дь — мой Па́стырь» (The Lord [is] my Shepherd). Notice the dash replacing "is".',
    grammarExplainRu:
      'В настоящем времени русский язык обычно опускает глагол «есть»: «Госпо́дь — мой Па́стырь». Тире заменяет связку «is / 是».',
    grammarExplainZh:
      '俄语在现在时陈述句中通常省略系动词“是”：例如 «Госпо́дь — мой Па́стырь»（主是我牧者），常用破折号代替“是”。',
    grammarExamples: [
      {
        ru: 'Бог есть любо́вь.',
        glossEn: 'God is love.',
        glossRu: 'Бог есть любовь.',
        glossZh: '神就是爱。',
        highlightEn: '1 John 4:8',
        highlightRu: '1 Ин. 4:8',
        highlightZh: '约一 4:8',
      },
      {
        ru: 'Всегда́ ра́дуйтесь.',
        glossEn: 'Rejoice always.',
        glossRu: 'Всегда радуйтесь.',
        glossZh: '要常常喜乐。',
        highlightEn: '1 Thess 5:16',
        highlightRu: '1 Фес. 5:16',
        highlightZh: '帖前 5:16',
      },
      {
        ru: 'Сле́зы наверну́лись на глаза́ Иису́са.',
        glossEn: 'Jesus wept.',
        glossRu: 'Иисус прослезился.',
        glossZh: '耶稣哭了。',
        highlightEn: 'John 11:35',
        highlightRu: 'Ин. 11:35',
        highlightZh: '约 11:35',
      },
    ],
    stressTipEn:
      'Every Russian word has one strong stressed vowel. Notice how «на глаза́» (onto the eyes, plural) stresses the end, while «из гла́за» (from one eye) stresses the first syllable.',
    stressTipRu:
      'В каждом слове только одно ударное гласное. Сравните: «на глаза́» (мн. ч.) и «из гла́за» (ед. ч.) — ударение меняет смысл!',
    stressTipZh:
      '每个俄语词通常只有一个强重音。注意 «на глаза́»（复数，向眼睛）重音在末尾，而 «из гла́за»（单数，从一只眼）重音在第一个音节。',
    keyVocab: [
      {ru: 'Сло́во', en: 'Word', zh: '道 / 话语', ruNote: 'Божье Слово'},
      {ru: 'свет', en: 'light', zh: '光', ruNote: 'сияние истины'},
      {ru: 'любо́вь', en: 'love', zh: '爱', ruNote: 'высшая любовь'},
      {ru: 'мир', en: 'peace / world', zh: '平安 / 世界', ruNote: 'покой или земля'},
      {ru: 'жизнь', en: 'life', zh: '生命', ruNote: 'живое дыхание'},
      {ru: 'ра́дость', en: 'joy', zh: '喜乐', ruNote: 'радость сердца'},
    ],
    commonPitfallEn:
      'Watch the 6 Cyrillic False Friends: В sounds like V (not B), Н = N (not H), Р = R (not P), С = S (not C), У = OO (not Y), Х = KH (not X).',
    commonPitfallRu:
      '6 коварных букв кириллицы: В = [в], Н = [н], Р = [р], С = [с], У = [у], Х = [х] — они похожи на латинские, но читаются иначе!',
    commonPitfallZh:
      '谨记 6 个长相像拉丁字母但发音完全不同的“假朋友”：В=V，Н=N，Р=R（大舌颤音），С=S，У=U(oo)，Х=KH（清擦音）。',
    culturalNoteEn:
      'The modern Russian BTI translation (Kulakov) keeps crystal-clear natural syntax while honoring timeless Russian literary rhythm.',
    culturalNoteRu:
      'Современный перевод БТИ (под ред. Кулакова) сочетает живой естественный язык и классическую ритмику.',
    culturalNoteZh:
      '现代俄语 BTI 译本语法自然清晰，同时保留了俄语经典文学的节奏美感。',
  },
  A1: {
    level: 'A1',
    titleEn: 'Daily Bread · Core Nouns, Gender & Prepositions',
    titleRu: 'Хлеб насу́щный · Род имён и предло́ги',
    titleZh: '每日食粮 · 词性、名词变化与介词',
    overviewEn:
      'Build comfort with everyday nouns, pronouns, and prepositions («в», «с», «на», «от») that reshape the endings of Russian nouns.',
    overviewRu:
      'Осваивайте существительные, род (м./ж./ср.) и предлоги «в», «с», «на», меняющие окончания слов.',
    overviewZh:
      '熟悉日常名词、词性（阳性/阴性/中性），以及决定词尾变化的常见介词 «в», «с», «на», «от»。',
    grammarTitleEn: 'Prepositional & Instrumental Case in Action',
    grammarTitleRu: 'Предло́жный и твори́тельный падежи́ в стиха́х',
    grammarTitleZh: '前置格与工具格实战',
    grammarExplainEn:
      'Watch how the preposition tells you which ending comes next: «в нача́ле» (in the beginning — Prepositional -е) vs «с Бо́гом» (with God — Instrumental -ом).',
    grammarExplainRu:
      'Предлог подсказывает окончание: «в нача́ле» (где/когда? — предложный падеж на -е) и «с Бо́гом» (с кем? — творительный падеж на -ом).',
    grammarExplainZh:
      '留意介词如何提示词尾：«в нача́ле»（在起初——前置格词尾 -е）对比 «с Бо́гом»（与神同在——工具格词尾 -ом）。',
    grammarExamples: [
      {
        ru: 'В нача́ле всего́ бы́ло Сло́во.',
        glossEn: 'In the beginning was the Word.',
        glossRu: 'В начале всего было Слово.',
        glossZh: '太初有道。',
        highlightEn: 'в + Prepositional (-е)',
        highlightRu: 'в + предложный (-е)',
        highlightZh: 'в + 前置格 (-е)',
      },
      {
        ru: 'Сло́во бы́ло с Бо́гом.',
        glossEn: 'The Word was with God.',
        glossRu: 'Слово было с Богом.',
        glossZh: '道与神同在。',
        highlightEn: 'с + Instrumental (-ом)',
        highlightRu: 'с + творительный (-ом)',
        highlightZh: 'с + 工具格 (-ом)',
      },
      {
        ru: 'Свет све́тит во тьме.',
        glossEn: 'The light shines in the darkness.',
        glossRu: 'Свет светит во тьме.',
        glossZh: '光照在黑暗里。',
        highlightEn: 'во + Prepositional (-е)',
        highlightRu: 'во + предложный (-е)',
        highlightZh: 'во + 前置格 (-е)',
      },
    ],
    stressTipEn:
      'Pronouns like «его́», «него́», «всего́», «само́», «оно́» are pronounced with a soft "v" sound for «г» (ye-VO, v-sye-VO) and always stress the final syllable.',
    stressTipRu:
      'В словах «его́», «него́», «всего́» буква «г» читается как [в]: е-ВО, все-ВО, и ударение всегда на последнем слоге.',
    stressTipZh:
      '注意 «его́», «него́», «всего́» 中的 «г» 永远读作 V（ye-VO, vsye-VO），且重音都在最后一个音节。',
    keyVocab: [
      {ru: 'нача́ло', en: 'beginning', zh: '起初 / 开端', ruNote: 'ср. род'},
      {ru: 'се́рдце', en: 'heart', zh: '心', ruNote: 'ср. род'},
      {ru: 'путь', en: 'way / path', zh: '道路', ruNote: 'муж. род на -ь'},
      {ru: 'и́стина', en: 'truth', zh: '真理', ruNote: 'жен. род'},
      {ru: 'ве́ра', en: 'faith', zh: '信心', ruNote: 'жен. род'},
      {ru: 'наде́жда', en: 'hope', zh: '盼望', ruNote: 'жен. род'},
    ],
    commonPitfallEn:
      'Don’t search for Russian words for "the" or "a" — Russian has no articles! Instead, let the last letter of a noun show its gender and case role.',
    commonPitfallRu:
      'В русском языке нет артиклей (the / a). Роль слова в предложении показывают именно падежные окончания.',
    commonPitfallZh:
      '俄语完全没有冠词（没有“the / a”）！词尾字母直接表明这个名词的词性与在句中的格位。',
    culturalNoteEn:
      'Russian uses «мир» for both "peace" and "world" — context in the Gospels often echoes both meanings together.',
    culturalNoteRu:
      'Русское слово «мир» объединяет два понятия: внутренний покой (peace) и весь сотворённый мир (world).',
    culturalNoteZh:
      '俄语单词 «мир» 同时表示“平安”与“世界”，在《圣经》语境里常有奇妙的双关意涵。',
  },
  A2: {
    level: 'A2',
    titleEn: 'Living Parables · Past Tense & Imperatives',
    titleRu: 'Живы́е при́тчи · Проше́дшее вре́мя и повеле́ние',
    titleZh: '生动比喻 · 过去时与祈使句',
    overviewEn:
      'Step into Gospel stories and Psalms. Learn how Russian past tense changes by gender (-л / -ла / -ло / -ли) and how invitations/commands sound.',
    overviewRu:
      'Погружайтесь в евангельские истории: прошедшее время по родам (-л/-ла/-ло/-ли) и мягкие повелительные формы (-йте / -ите).',
    overviewZh:
      '进入福音叙事与诗篇，掌握按词性/复数变化的过去时（-л/-ла/-ло/-ли）及祈使句。',
    grammarTitleEn: 'Past Tense Gender & Friendly Imperatives',
    grammarTitleRu: 'Род в проше́дшем вре́мени и повели́тельное наклоне́ние',
    grammarTitleZh: '过去时的性数变化与祈使句重音',
    grammarExplainEn:
      'Past verbs match the subject gender: «Иису́с сказа́л» (m.), «тьма не поглоти́ла» (f.), «Сло́во бы́ло» (n.), «сле́зы наверну́лись» (pl.). Plural imperatives often end in «-ите / -йте».',
    grammarExplainRu:
      'Прошедшее время зависит от рода подлежащего: сказа́л (м.), поглоти́ла (ж.), бы́ло (ср.), пошли́ (мн.). Повелительное наклонение: люби́те, проща́йте.',
    grammarExplainZh:
      '过去时动词随主语的性数变化：сказа́л（阳性），поглоти́ла（阴性），бы́ло（中性），пошли́（复数）。复数祈使句常以 -ите / -йте 结尾。',
    grammarExamples: [
      {
        ru: 'Люби́те враго́в ва́ших.',
        glossEn: 'Love your enemies.',
        glossRu: 'Любите врагов ваших.',
        glossZh: '要爱你们的仇敌。',
        highlightEn: 'Imperative: люби́те',
        highlightRu: 'Повелительное: люби́те',
        highlightZh: '祈使句：люби́те（尾重音）',
      },
      {
        ru: 'Е́сли вы лю́бите Меня́...',
        glossEn: 'If you love Me...',
        glossRu: 'Если вы любите Меня...',
        glossZh: '你们若爱我……',
        highlightEn: 'Present 2pl: лю́бите',
        highlightRu: 'Настоящее время: лю́бите',
        highlightZh: '现在时：лю́бите（词根重音）',
      },
      {
        ru: 'Не бо́йтесь, и́бо Я с ва́ми.',
        glossEn: 'Do not fear, for I am with you.',
        glossRu: 'Не бойтесь, ибо Я с вами.',
        glossZh: '不要害怕，因为我与你们同在。',
        highlightEn: 'Imperative: бо́йтесь',
        highlightRu: 'Повелительное: бо́йтесь',
        highlightZh: '祈使句：бо́йтесь',
      },
    ],
    stressTipEn:
      'Listen closely to the stress contrast in «вы лю́бите» (you love) versus «люби́те!» (Love!). One shift in stress changes a statement into a call to action.',
    stressTipRu:
      'Обратите внимание на сдвиг ударения: «вы лю́бите» (факт) и «люби́те!» (призыв). Один шаг ударения меняет смысл!',
    stressTipZh:
      '仔细分辨重音对比：«вы лю́бите»（你们爱，陈述）vs «люби́те!»（要爱！祈使），重音一移动句子语气完全改变。',
    keyVocab: [
      {ru: 'сказа́л', en: 'said (m.)', zh: '说了（阳）'},
      {ru: 'уви́дел', en: 'saw (m.)', zh: '看见了（阳）'},
      {ru: 'прости́те', en: 'forgive!', zh: '饶恕吧！'},
      {ru: 'благодари́те', en: 'give thanks!', zh: '感恩吧！'},
      {ru: 'па́стырь', en: 'shepherd', zh: '牧人'},
      {ru: 'доро́га', en: 'road', zh: '道路'},
    ],
    commonPitfallEn:
      'Past tense verbs NEVER change for I / you / he — only for gender & plural (-л / -ла / -ло / -ли). And after «нет» ("there is no"), always switch the noun to Genitive («нет стра́ха»).',
    commonPitfallRu:
      'Прошедшее время не меняется по лицам (я/ты/он) — только по роду и числу! А после «нет» всегда идёт родительный падеж («нет стра́ха»).',
    commonPitfallZh:
      '俄语过去时不分“我/你/他”，只分阴阳性与复数！此外在 «нет»（没有）之后名词必须变第二格（нет стра́ха）。',
    culturalNoteEn:
      'Psalms in Russian rely on poetic parallelism — reading two halves of a verse aloud trains your ear for natural phrasing and intonation.',
    culturalNoteRu:
      'Русская Псалтирь строится на поэтическом параллелизме: чтение вслух двух частей стиха прекрасно тренирует интонацию.',
    culturalNoteZh:
      '俄语《诗篇》富有平行对称的诗意节奏，大声朗读上下半句最能培养纯正的俄语语调。',
  },
  B1: {
    level: 'B1',
    titleEn: 'Sermon & Letters · Verbal Aspect & Genitive Chains',
    titleRu: 'При́тчи и посла́ния · Ви́ды глаго́ла',
    titleZh: '宝训与书信 · 动词体与所有格连缀',
    overviewEn:
      'Transition from single clauses to rich multi-clause wisdom from the Sermon on the Mount and New Testament letters.',
    overviewRu:
      'Переходим от простых фраз к сложным предложениям мудрости из Нагорной проповеди, Притч и Посланий.',
    overviewZh:
      '从简单短句进阶到《登山宝训》《箴言》与书信中的丰富复句，全面掌握俄语动词体。',
    grammarTitleEn: 'Imperfective (Ongoing) vs Perfective (Completed) Verbs',
    grammarTitleRu: 'Несоверше́нный (НСВ) и соверше́нный (СВ) вид глаго́ла',
    grammarTitleZh: '未完成体（持续）vs 完成体（达成结果）',
    grammarExplainEn:
      'Russian pairs verbs by aspect: «иска́ть» (to keep seeking) vs «найти́» (to find once); «проси́ть» (to ask continually) vs «получи́ть» (to receive).',
    grammarExplainRu:
      'Глаголы живут парами: «иска́ть» (процесс) ↔ «найти́» (результат); «слу́шать» ↔ «услы́шать».',
    grammarExplainZh:
      '俄语动词成对出现：«иска́ть»（持续寻找）vs «найти́»（最终找到）；«проси́ть»（祈求）vs «получи́ть»（得着）。',
    grammarExamples: [
      {
        ru: 'Проси́те, и дано́ бу́дет вам.',
        glossEn: 'Ask, and it will be given to you.',
        glossRu: 'Просите, и дано будет вам.',
        glossZh: '你们祈求，就给你们。',
        highlightEn: 'Imperfective ongoing action',
        highlightRu: 'НСВ: постоянная молитва',
        highlightZh: '未完成体：持续祈求',
      },
      {
        ru: 'Ищи́те пре́жде Ца́рства Бо́жьего.',
        glossEn: 'Seek first the Kingdom of God.',
        glossRu: 'Ищите прежде Царства Божьего.',
        glossZh: '你们要先求神的国。',
        highlightEn: 'Genitive: Ца́рства Бо́жьего',
        highlightRu: 'Род. падеж: Ца́рства Бо́жьего',
        highlightZh: '第二格：神的国',
      },
      {
        ru: 'Блаже́нны миротво́рцы.',
        glossEn: 'Blessed are the peacemakers.',
        glossRu: 'Блаженны миротворцы.',
        glossZh: '使人和睦的人有福了。',
        highlightEn: 'Short adjective: блаже́нны',
        highlightRu: 'Краткое прил.: блаже́нны',
        highlightZh: '短尾形容词：有福了',
      },
    ],
    stressTipEn:
      'Abstract nouns ending in «-е́ние / -а́ние» (спасе́ние, терпе́ние, упова́ние, дарова́ние) consistently stress the vowel right before «-ние».',
    stressTipRu:
      'Абстрактные слова на «-е́ние / -а́ние» (спасе́ние, терпе́ние, проще́ние) почти всегда имеют ударение прямо перед «-ние».',
    stressTipZh:
      '以 «-е́ние / -а́ние» 结尾的抽象名词（спасе́ние 救恩、терпе́ние 忍耐）重音几乎总落在 «-ние» 前面的元音上。',
    keyVocab: [
      {ru: 'благода́ть', en: 'grace', zh: '恩典'},
      {ru: 'милосе́рдие', en: 'mercy', zh: '怜悯'},
      {ru: 'пра́ведность', en: 'righteousness', zh: '公义'},
      {ru: 'терпе́ние', en: 'patience', zh: '忍耐'},
      {ru: 'спасе́ние', en: 'salvation', zh: '救恩'},
      {ru: 'за́поведь', en: 'commandment', zh: '诫命'},
    ],
    commonPitfallEn:
      'English speakers often use Imperfective verbs for single completed actions. Ask yourself: "Is this an ongoing process/habit (иска́ть) or one completed result (найти́)?"',
    commonPitfallRu:
      'Всегда спрашивайте себя: действие длится как процесс (иска́ть — НСВ) или уже достигло результата (найти́ — СВ)?',
    commonPitfallZh:
      '常见误区是用未完成体表示一次性完成的结果。请记住先判断：这是持续过程（иска́ть）还是一次达成结果（найти́）？',
    culturalNoteEn:
      'Notice Slavic compound words like «миротво́рец» (мир + твори́ть = peacemaker) and «благода́ть» (благо + дать = grace) — knowing one root unlocks dozens of words.',
    culturalNoteRu:
      'Обратите внимание на сложные славянские корни: «миротво́рец» (мир + творить) и «благода́ть» (благо + дать).',
    culturalNoteZh:
      '留意斯拉夫复合词规律：«миротво́рец»（平安+创造=使人和睦者）、«благода́ть»（美善+赐予=恩典），掌握词根能举一反三。',
  },
  B2: {
    level: 'B2',
    titleEn: 'Deep Waters · Participles & Subordinate Clauses',
    titleRu: 'На глубине́ · Прича́стия и сло́жные сою́зы',
    titleZh: '水深之处 · 形动词与复杂从句',
    overviewEn:
      'Master Russian participles («ве́рующий», «существу́ющий», «жа́ждущий») and expressive conjunctions («и́бо», «что́бы», «хотя́», «да́же е́сли»).',
    overviewRu:
      'Изучайте русские причастия («ве́рующий», «лю́бящий») и союзы «и́бо», «что́бы», «хотя́».',
    overviewZh:
      '掌握俄语形动词（如 «ве́рующий» 信的人、«жа́ждущий» 口渴的人）和重要连词（«и́бо», «что́бы», «хотя́»）。',
    grammarTitleEn: 'Active Participles as "The One Who..."',
    grammarTitleRu: 'Прича́стия как лакони́чное «тот, кто…»',
    grammarTitleZh: '用形动词简洁表达“那……的人”',
    grammarExplainEn:
      'Where English says "the one who believes", Russian packs the whole phrase into one crisp participle: «ве́рующий» (believing / the believer) or «лю́бящий» (the one who loves).',
    grammarExplainRu:
      'Вместо целого придаточного предложения русский язык ставит одно причастие: «ве́рующий» = тот, кто верит; «лю́бящий» = тот, кто любит.',
    grammarExplainZh:
      '英语用 “the one who believes”，中文说“信他的人”，而俄语只需一个浓缩的形动词 «ве́рующий» 就能精准表达！',
    grammarExamples: [
      {
        ru: 'Вся́кий ве́рующий в Него́ не поги́бнет.',
        glossEn: 'Everyone who believes in Him shall not perish.',
        glossRu: 'Всякий верующий в Него не погибнет.',
        glossZh: '叫一切信他的，不致灭亡。',
        highlightEn: 'Participle: ве́рующий',
        highlightRu: 'Причастие: ве́рующий',
        highlightZh: '形动词：ве́рующий',
      },
      {
        ru: 'Ничто́ из существу́ющего не появи́лось.',
        glossEn: 'Nothing that exists came into being.',
        glossRu: 'Ничто из существующего не появилось.',
        glossZh: '凡被造的，没有一样不是藉着他造的。',
        highlightEn: 'Genitive participle',
        highlightRu: 'Род. падеж причастия',
        highlightZh: '形动词第二格',
      },
      {
        ru: 'Блаже́нны а́лчущие и жа́ждущие пра́вды.',
        glossEn: 'Blessed are those who hunger and thirst for righteousness.',
        glossRu: 'Блаженны алчущие и жаждущие правды.',
        glossZh: '饥渴慕义的人有福了。',
        highlightEn: 'Plural participles',
        highlightRu: 'Причастия мн. числа',
        highlightZh: '复数形动词',
      },
    ],
    stressTipEn:
      'Active present participles ending in «-ущий / -ющий» usually keep the stress of the 3rd-person plural verb: «существу́ют → существу́ющий», «ве́руют → ве́рующий».',
    stressTipRu:
      'Действительные причастия на «-ущий / -ющий» сохраняют ударение формы 3-го лица мн. ч.: «ве́руют → ве́рующий».',
    stressTipZh:
      '现在时主动形动词（-ущий/-ющий）通常继承动词第三人称复数的重音位置：ве́руют → ве́рующий。',
    keyVocab: [
      {ru: 'ве́рующий', en: 'believer / believing', zh: '信的人'},
      {ru: 'пребыва́ть', en: 'to abide / remain', zh: '常在 / 居住'},
      {ru: 'смире́ние', en: 'humility', zh: '谦卑'},
      {ru: 'открове́ние', en: 'revelation', zh: '启示'},
      {ru: 'насле́довать', en: 'to inherit', zh: '承受'},
      {ru: 'утеша́ть', en: 'to comfort', zh: '安慰'},
    ],
    commonPitfallEn:
      'After «что́бы» with a new subject ("so that you may know"), Russian always uses the PAST tense form («что́бы вы зна́ли») — never present or future!',
    commonPitfallRu:
      'После союза «что́бы» при новом подлежащем всегда ставится глагол в форме прошедшего времени: «что́бы вы зна́ли».',
    commonPitfallZh:
      '注意连词 «что́бы»（为了使……）接新主语时，后面的动词必须用过去时形式（如 что́бы вы зна́ли），绝不用现在或将来时！',
    culturalNoteEn:
      'Try enabling "Compare 2nd RU: SYNOD" in the Bible tab at B2 level to see how modern BTI phrasing compares with 19th-century Synodal Russian.',
    culturalNoteRu:
      'Попробуйте включить в Библии второй русский перевод (SYNOD), чтобы сравнивать современный БТИ и классический Синодальный стиль.',
    culturalNoteZh:
      '在 B2 阶段可以在圣经阅读页开启第二俄语对照（SYNOD），对比现代 BTI 译本与经典的俄语和合本韵味。',
  },
  C1: {
    level: 'C1',
    titleEn: 'High Register · Poetic & Theological Russian',
    titleRu: 'Высо́кий стиль · Поэ́тика и богосло́вие',
    titleZh: '高阶文学 · 诗歌与神学俄语',
    overviewEn:
      'Read elevated literary prose, Epistles, and prophetic poetry with native cadence, subtle nuance, and confident word-order intuition.',
    overviewRu:
      'Читайте высокую поэзию пророков и глубокие послания с тонким чувством стиля и интонации.',
    overviewZh:
      '以母语般的语感欣赏先知诗歌与使徒书信中的俄语高雅散文与韵律。',
    grammarTitleEn: 'Expressive Word Order & High-Register Connectors',
    grammarTitleRu: 'Смыслово́е ударе́ние и высо́кие сою́зы',
    grammarTitleZh: '俄语表达性语序与高雅连词',
    grammarExplainEn:
      'Russian puts the emotional focus at the end of a clause and uses concise connectors («и́бо», «отны́не», «пои́стине», «вове́ки») to create dignified cadence.',
    grammarExplainRu:
      'В русском языке главная смысловая вершина выносится в конец фразы, а союзы «и́бо», «отны́не», «пои́стине» придают речи торжественность.',
    grammarExplainZh:
      '俄语习惯把全句最重要的信息放在句尾以突出强调，并常用 «и́бо»（因为）、«отны́не»（从今以后）、«пои́стине»（实实在在）营造庄严节奏。',
    grammarExamples: [
      {
        ru: 'Пои́стине, сло́во Бо́жье живо́ и де́йственно.',
        glossEn: 'Truly, the word of God is living and active.',
        glossRu: 'Поистине, слово Божье живо и действенно.',
        glossZh: '神的道实在是活泼的，是有功效的。',
        highlightEn: 'Short predicate adjectives',
        highlightRu: 'Краткие прилагательные',
        highlightZh: '短尾形容词作谓语',
      },
      {
        ru: 'Любо́вь долготе́рпит, милосе́рдствует.',
        glossEn: 'Love is patient and kind.',
        glossRu: 'Любовь долготерпит и милосердствует.',
        glossZh: '爱是恒久忍耐，又有恩慈。',
        highlightEn: 'Compound elevated verbs',
        highlightRu: 'Высокие сложные глаголы',
        highlightZh: '高雅复合动词',
      },
      {
        ru: 'Сло́во от нача́ла уже́ бы́ло с Бо́гом.',
        glossEn: 'The Word was with God from the beginning.',
        glossRu: 'Слово от начала уже было с Богом.',
        glossZh: '道太初就与神同在。',
        highlightEn: 'Homograph mastery',
        highlightRu: 'Различение омографов',
        highlightZh: '同形异音重音掌握',
      },
    ],
    stressTipEn:
      'At C1, shadow entire verses at 1.0× speed and compare your recording directly against the native speaker to refine Russian vowel melody and phrase pauses.',
    stressTipRu:
      'На уровне C1 повторяйте стихи целиком на скорости 1.0×, сверяя паузы и мелодику интонации с диктором.',
    stressTipZh:
      '在 C1 阶段请以 1.0 倍速整句跟读并录制自检，细腻打磨俄语的元音韵律与诗意停顿。',
    keyVocab: [
      {ru: 'пои́стине', en: 'truly / indeed', zh: '实实在在'},
      {ru: 'благогове́ние', en: 'reverence / awe', zh: '敬畏'},
      {ru: 'соверше́нный', en: 'complete / perfect', zh: '完全的'},
      {ru: 'непреста́нно', en: 'unceasingly', zh: '不住地'},
      {ru: 'вове́ки', en: 'forever', zh: '直到永远'},
      {ru: 'прему́дрость', en: 'divine wisdom', zh: '至高智慧'},
    ],
    commonPitfallEn:
      'Don’t read Russian word order literally left-to-right like English — Russian places the most emotionally important revelation at the END of the clause.',
    commonPitfallRu:
      'Не переводите порядок слов дословно: в русском языке самое важное слово-откровение почти всегда стоит в самом конце фразы.',
    commonPitfallZh:
      '不要按英语/汉语死板的语序逐字理解俄语——俄语最核心、最触动心灵的焦点词往往落在句尾。',
    culturalNoteEn:
      'Classic Russian literature (Dostoevsky, Tolstoy, Pushkin) draws constantly from Biblical Russian idioms — reaching C1 here opens the door to all of Russian literary culture.',
    culturalNoteRu:
      'Пушкин, Достоевский и Толстой насквозь пропитаны библейскими идиомами — достигнув C1, вы открываете для себя всю великую русскую литературу.',
    culturalNoteZh:
      '托尔斯泰、陀思妥耶夫斯基和普希金的作品充满《圣经》俄语典故——学到 C1 就等于推开了俄国经典文学殿堂的大门。',
  },
};

export function pickGuidebookLang(
  guide: UnitGuidebook,
  lang: UILanguage
) {
  return {
    title: lang === 'ru' ? guide.titleRu : lang === 'zh' ? guide.titleZh : guide.titleEn,
    overview: lang === 'ru' ? guide.overviewRu : lang === 'zh' ? guide.overviewZh : guide.overviewEn,
    grammarTitle: lang === 'ru' ? guide.grammarTitleRu : lang === 'zh' ? guide.grammarTitleZh : guide.grammarTitleEn,
    grammarExplain:
      lang === 'ru' ? guide.grammarExplainRu : lang === 'zh' ? guide.grammarExplainZh : guide.grammarExplainEn,
    stressTip: lang === 'ru' ? guide.stressTipRu : lang === 'zh' ? guide.stressTipZh : guide.stressTipEn,
    commonPitfall:
      lang === 'ru' ? guide.commonPitfallRu : lang === 'zh' ? guide.commonPitfallZh : guide.commonPitfallEn,
    culturalNote:
      lang === 'ru' ? guide.culturalNoteRu : lang === 'zh' ? guide.culturalNoteZh : guide.culturalNoteEn,
  };
}
