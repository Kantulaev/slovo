import {CEFRLevel} from '../types';

export interface BreakthroughExample {
  ru: string;
  phonetic: string;
  en: string;
  noteEn: string;
}

export interface RussianBreakthrough {
  nodeId: string;
  level: CEFRLevel;
  badgeEn: string;
  titleEn: string;
  trapEn: string;
  ruleEn: string;
  examples: BreakthroughExample[];
  quickCheck: {
    promptEn: string;
    options: string[];
    correctIndex: number;
    explainEn: string;
  };
}

/**
 * Targeted Russian-Learner Mastery Breakthroughs (A0 -> C1).
 * Addresses the exact top hurdles English speakers encounter from absolute zero to literary fluency,
 * embedded interactively right inside each course circle and lesson.
 */
export const RUSSIAN_BREAKTHROUGHS: Record<string, RussianBreakthrough> = {
  // ==================== A0: ABSOLUTE ZERO BREAKTHROUGHS ====================
  'a0-0': {
    nodeId: 'a0-0',
    level: 'A0',
    badgeEn: 'A0 · Hurdle #1: Cyrillic False Friends',
    titleEn: 'Decode the 6 Tricky Look-Alike Letters (В, Н, Р, С, У, Х)',
    trapEn:
      'English eyes read «Слово» as "Chobo" or «мир» as "mup" because Cyrillic В, Н, Р, С, У, Х look like Latin B, H, P, C, Y, X — yet sound completely different!',
    ruleEn:
      'Memorize these 6 sound swaps once and 60% of beginner reading friction vanishes: В = V, Н = N, Р = rolled R, С = S, У = OO, Х = KH (like Bach).',
    examples: [
      {ru: 'Сло́во', phonetic: 'SLO-va', en: 'Word', noteEn: 'С = S, В = V, unstressed final о → "a"'},
      {ru: 'мир', phonetic: 'meer', en: 'peace / world', noteEn: 'Р = rolled R (not P!)'},
      {ru: 'хлеб', phonetic: 'khlyep', en: 'bread', noteEn: 'Х = soft throat KH, final б devoices to p'},
    ],
    quickCheck: {
      promptEn: 'How is the Russian word «СВЕТ» (light) pronounced?',
      options: ['svyet (С=S, В=V)', 'kbyet (C=K, B=B)', 'chvet (С=CH, В=V)'],
      correctIndex: 0,
      explainEn: 'Spot on! С is always "S" and В is always "V" — so «СВЕТ» sounds like "svyet".',
    },
  },
  'a0-1': {
    nodeId: 'a0-1',
    level: 'A0',
    badgeEn: 'A0 · Hurdle #2: Vowel Reduction (А́канье)',
    titleEn: 'Why Unstressed «О» Sounds Like «А» + Zero "To Be"',
    trapEn:
      'Beginners pronounce every written «о» as a hard "oh" (SLO-VO), which immediately sounds unnatural in spoken Russian.',
    ruleEn:
      'Only the STRESSED «о́» sounds like "oh". Unstressed «о» relaxes toward "a" (Сло́во → SLO-va). Also, Russian drops "is / are" in the present: «Бог — свет» (God [is] light).',
    examples: [
      {ru: 'Сло́во бы́ло с Бо́гом.', phonetic: 'SLO-va BY-la s BO-gam', en: 'The Word was with God.', noteEn: 'Every unstressed о softens to "a"'},
      {ru: 'Бог есть свет.', phonetic: 'Bokh yestʹ svyet', en: 'God is light.', noteEn: 'Notice final г in «Бог» sounds like soft kh'},
    ],
    quickCheck: {
      promptEn: 'In «Сло́во» (Word), which «о» keeps its clear "oh" sound?',
      options: ['Only the first stressed «о́» (SLO-va)', 'Both «о» vowels equally (SLO-VO)', 'Only the final «о»'],
      correctIndex: 0,
      explainEn: 'Yes! Stressed «о́» stays crisp "oh", while the unstressed final «о» softens into "a".',
    },
  },
  'a0-2': {
    nodeId: 'a0-2',
    level: 'A0',
    badgeEn: 'A0 · Hurdle #3: The Soft Sign (Ь)',
    titleEn: 'Hearing Soft Consonants (Палатализа́ция) & «Ь»',
    trapEn:
      'English speakers often ignore the silent soft sign «ь» at the end of «путь» (way) or «жизнь» (life) — yet in Russian, softness changes word meaning!',
    ruleEn:
      '«Ь» has no sound of its own: it lifts the middle of your tongue gently toward the roof of your mouth (like a whisper of "y") on the consonant right before it.',
    examples: [
      {ru: 'путь', phonetic: 'pootʹ', en: 'way / path', noteEn: 'Soft «ть» vs hard «т»'},
      {ru: 'жизнь', phonetic: 'zheeznʹ', en: 'life', noteEn: 'Soft «нь» at the end'},
      {ru: 'па́стырь', phonetic: 'PAS-tyrʹ', en: 'shepherd', noteEn: 'Deep «ы» followed by soft «рь»'},
    ],
    quickCheck: {
      promptEn: 'What does the letter «ь» do at the end of «путь» (path)?',
      options: [
        'Softens (palatalizes) the preceding «т»',
        'Adds a separate "ee" syllable at the end',
        'Makes the «т» completely silent',
      ],
      correctIndex: 0,
      explainEn: 'Exactly right! «Ь» softens the consonant right before it without adding a new syllable.',
    },
  },
  'a0-3': {
    nodeId: 'a0-3',
    level: 'A0',
    badgeEn: 'A0 · Hurdle #4: Hidden «Г → В» & Stress Melody',
    titleEn: 'Reading «Его́» as "ye-VO" & Flowing Beatitudes',
    trapEn:
      'Almost every learner reads «его́» (his/him) or «всего́» (of all) with a hard "G" sound — but native Russians NEVER say "ye-go"!',
    ruleEn:
      'In masculine/neuter genitive endings «-ого / -его» (его́, него́, всего́, Бо́жьего), the written «г» is ALWAYS pronounced like "V"!',
    examples: [
      {ru: 'и́мя Его́', phonetic: 'EE-mya ye-VO', en: 'His name', noteEn: '«Его́» = ye-VO (never ye-go!)'},
      {ru: 'Ца́рство Небе́сное', phonetic: 'TSAR-stva nye-BYES-na-ye', en: 'Kingdom of Heaven', noteEn: 'Natural vowel flow'},
    ],
    quickCheck: {
      promptEn: 'How do native Russian speakers pronounce «его́» (him / his)?',
      options: ['ye-VO', 'ye-GO', 'e-KHO'],
      correctIndex: 0,
      explainEn: 'Perfect! In «его́», «него́», and «-ого/-его» endings, written «г» is spoken as "v".',
    },
  },
  'a0-4': {
    nodeId: 'a0-4',
    level: 'A0',
    badgeEn: 'A0 · Hurdle #5: Reflexive Imperatives',
    titleEn: 'Warm Commands Ending in «-йте / -йтесь»',
    trapEn:
      'Long words like «ра́дуйтесь» (rejoice!) look intimidating until you see the two simple building blocks snapped onto the end.',
    ruleEn:
      '«-йте» or «-ите» addresses a group warmly ("all of you, do X!"), and «-сь» at the very end means "yourself / within your heart".',
    examples: [
      {ru: 'Всегда́ ра́дуйтесь!', phonetic: 'fsyeg-DA RA-duy-tyesʹ', en: 'Rejoice always!', noteEn: 'ра́дуй + те (pl.) + сь (inner joy)'},
      {ru: 'Непреста́нно моли́тесь.', phonetic: 'nye-pryes-TAN-na ma-LEE-tyesʹ', en: 'Pray continually.', noteEn: 'Notice stress on «и́» in моли́тесь'},
    ],
    quickCheck: {
      promptEn: 'What does the ending «-те» in «ра́дуйтесь» signal?',
      options: [
        'Addressing more than one person (or polite plural)',
        'Past tense action that already finished',
        'A question mark in Russian',
      ],
      correctIndex: 0,
      explainEn: 'Yes! «-те» turns an invitation or command into plural/polite form.',
    },
  },

  // ==================== A1: CORE NOUNS, GENDER & CASES ====================
  'a1-1': {
    nodeId: 'a1-1',
    level: 'A1',
    badgeEn: 'A1 · Hurdle #6: Grammatical Gender',
    titleEn: 'Spot Masculine, Feminine & Neuter in 1 Second (No "The/A"!)',
    trapEn:
      'English has no noun gender, so learners try to memorize gender randomly — when Russian actually prints the gender right on the last letter!',
    ruleEn:
      'Consonant ending = Masculine (день, Бог, свет). «-а / -я» = Feminine (земля́, вода́). «-о / -е» = Neuter (не́бо, сло́во, мо́ре). Russian has NO words for "the" or "a".',
    examples: [
      {ru: 'свет', phonetic: 'svyet', en: 'light (masc.)', noteEn: 'Ends in a consonant → masculine'},
      {ru: 'земля́', phonetic: 'zyem-LYA', en: 'earth (fem.)', noteEn: 'Ends in -я → feminine'},
      {ru: 'не́бо', phonetic: 'NYE-ba', en: 'sky / heaven (neut.)', noteEn: 'Ends in -о → neuter'},
    ],
    quickCheck: {
      promptEn: 'Based on its ending, what gender is «сло́во» (word)?',
      options: ['Neuter (ends in -о)', 'Masculine', 'Feminine'],
      correctIndex: 0,
      explainEn: 'Spot on! Nouns ending in «-о» or «-е» (сло́во, не́бо, се́рдце) are neuter.',
    },
  },
  'a1-2': {
    nodeId: 'a1-2',
    level: 'A1',
    badgeEn: 'A1 · Hurdle #7: Accusative Direct Objects',
    titleEn: 'Why «и́стина» Becomes «и́стину» & «Бог» Becomes «Бо́га»',
    trapEn:
      'Learners are startled when the exact same Russian word changes its last letter mid-sentence. That ending tells you WHO acts and WHO receives the action!',
    ruleEn:
      'In the Accusative case (direct object): feminine «-а → -у» (знать и́стину — know the truth), and living masculine nouns add «-а» (люби́ть Бо́га — love God). Inanimate masculine nouns stay unchanged (ви́деть свет).',
    examples: [
      {ru: 'люби́ть Бо́га', phonetic: 'lyu-BEETʹ BO-ga', en: 'to love God', noteEn: 'Animate masculine adds -а'},
      {ru: 'знать и́стину', phonetic: 'znatʹ EES-tee-nu', en: 'to know the truth', noteEn: 'Feminine и́стина → и́стину'},
    ],
    quickCheck: {
      promptEn: 'How does feminine «ве́ра» (faith) change as a direct object ("keep the faith")?',
      options: ['ве́ру (-а → -у)', 'ве́ра (no change)', 'ве́рой'],
      correctIndex: 0,
      explainEn: 'Yes! Feminine nouns ending in «-а» change to «-у» as direct objects (Accusative).',
    },
  },
  'a1-3': {
    nodeId: 'a1-3',
    level: 'A1',
    badgeEn: 'A1 · Hurdle #8: Location vs. Motion (В / НА)',
    titleEn: '«В до́ме» (Inside) vs. «В дом» (Into)',
    trapEn:
      'English uses two prepositions ("in" vs "into"). Russian uses ONE preposition («в» or «на») and changes the NOUN ENDING instead!',
    ruleEn:
      'Being AT/IN a place → Prepositional case («-е»: в до́ме, на земле́, в пути́). Moving INTO/ONTO a place → Accusative case (в дом, на зе́млю).',
    examples: [
      {ru: 'в до́ме Отца́', phonetic: 'v DO-mye at-TSA', en: 'in the Father’s house', noteEn: 'Location → -е (Prepositional)'},
      {ru: 'войти́ в дом', phonetic: 'vay-TEE v dom', en: 'to enter into the house', noteEn: 'Direction → Accusative'},
    ],
    quickCheck: {
      promptEn: 'Which phrase means "in the beginning" (location in time, Prepositional case)?',
      options: ['в нача́ле (-е ending)', 'в нача́ло', 'с нача́лом'],
      correctIndex: 0,
      explainEn: 'Right! «в нача́ле» uses the Prepositional «-е» ending to anchor location.',
    },
  },
  'a1-4': {
    nodeId: 'a1-4',
    level: 'A1',
    badgeEn: 'A1 · Hurdle #9: Double Negatives & «Ты / Вы»',
    titleEn: 'Why Russian Loves Double Negatives («Ничто́ не...»)',
    trapEn:
      'In English, "nothing cannot" is wrong. In Russian, dropping the second «не» sounds ungrammatical!',
    ruleEn:
      'Whenever you use «никто́» (no one), «ничто́» (nothing), or «никогда́» (never), ALWAYS keep «не» right before the verb: «Ничто́ не отлучи́т нас».',
    examples: [
      {ru: 'Ничто́ не отлучи́т нас.', phonetic: 'neesh-TO nye at-lu-CHEET nas', en: 'Nothing will separate us.', noteEn: 'ничто́ + не before verb'},
      {ru: 'Не бо́йся, Я с тобо́й.', phonetic: 'nye BOY-sya, ya s ta-BOY', en: 'Do not fear, I am with you.', noteEn: 'Intimate singular «ты / с тобо́й»'},
    ],
    quickCheck: {
      promptEn: 'Which Russian sentence correctly says "No one knows"?',
      options: ['Никто́ не зна́ет.', 'Никто́ зна́ет.', 'Кто не зна́ет.'],
      correctIndex: 0,
      explainEn: 'Exactly! Russian requires «не» before the verb whenever «никто́ / ничто́» is used.',
    },
  },

  // ==================== A2: LIVING GRAMMAR & THE 6 CASES ====================
  'a2-1': {
    nodeId: 'a2-1',
    level: 'A2',
    badgeEn: 'A2 · Hurdle #10: Past Tense by Gender',
    titleEn: 'Past Tense Ignores "I / You / He" — It Tracks Gender!',
    trapEn:
      'Learners expect 6 verb conjugations in the past tense like Spanish or French. Good news: Russian past tense only has 4 simple endings!',
    ruleEn:
      'Drop «-ть» and add: «-л» (masc: он сказа́л), «-ла» (fem: она́ сказа́ла), «-ло» (neut: Сло́во бы́ло), or «-ли» (plural: они́ пошли́).',
    examples: [
      {ru: 'Иису́с сказа́л им.', phonetic: 'ee-ee-SOOS ska-ZAL eem', en: 'Jesus said to them.', noteEn: 'Masculine -л'},
      {ru: 'Тьма не поглоти́ла его́.', phonetic: 'tʹma nye pa-gla-TEE-la ye-VO', en: 'Darkness did not overcome it.', noteEn: 'Feminine тьма → -ла'},
      {ru: 'Они́ пошли́ за Ним.', phonetic: 'a-NEE pash-LEE za neem', en: 'They followed Him.', noteEn: 'Plural → -ли'},
    ],
    quickCheck: {
      promptEn: 'Why does «Сло́во бы́ло» (the Word was) end in «-ло»?',
      options: [
        'Because «сло́во» is neuter',
        'Because it is plural',
        'Because it is future tense',
      ],
      correctIndex: 0,
      explainEn: 'Yes! Past tense verbs match the grammatical gender of the subject (neuter → -ло).',
    },
  },
  'a2-2': {
    nodeId: 'a2-2',
    level: 'A2',
    badgeEn: 'A2 · Hurdle #11: Genitive of Possession & Absence',
    titleEn: 'Mastering «Нет» + Genitive & "Of" Without "Of"',
    trapEn:
      'English says "the Word of God" and "there is no fear." Russian has NO word for "of" — it bends the second noun into the Genitive case instead!',
    ruleEn:
      'Genitive expresses "of / from / without / there is no": masculine/neuter add «-а/-я» (сло́во Бо́га, нет стра́ха), feminine changes «-а → -ы/-и» (из ло́дки — from the boat).',
    examples: [
      {ru: 'В любви́ нет стра́ха.', phonetic: 'v lyub-VEE nyet STRA-kha', en: 'There is no fear in love.', noteEn: 'нет + Genitive стра́ха'},
      {ru: 'у мо́ря', phonetic: 'u MO-rya', en: 'by the sea', noteEn: 'Preposition «у» always triggers Genitive'},
    ],
    quickCheck: {
      promptEn: 'After «нет» (there is no...), which form of «страх» (fear) is used?',
      options: ['стра́ха (Genitive)', 'страх (Nominative)', 'стра́хом (Instrumental)'],
      correctIndex: 0,
      explainEn: 'Right! «Нет» always puts the missing thing into the Genitive case: «нет стра́ха».',
    },
  },
  'a2-3': {
    nodeId: 'a2-3',
    level: 'A2',
    badgeEn: 'A2 · Hurdle #12: Dative Recipient',
    titleEn: 'Giving "To Someone" Without "To" (Dative Case)',
    trapEn:
      'Learners try to insert a Russian preposition for "to" before a person ("say to him"). Russian simply puts the person in the Dative case!',
    ruleEn:
      'Dative answers "to whom?": мне (to me), тебе́ (to you), ему́ (to him), ей (to her), нам (to us), им (to them). Nouns take «-у/-ю» (masc/neut) or «-е» (fem).',
    examples: [
      {ru: 'Он сказа́л ей.', phonetic: 'on ska-ZAL yey', en: 'He said to her.', noteEn: 'ей = to her (no preposition!)'},
      {ru: 'Дано́ бу́дет вам.', phonetic: 'da-NO BOO-dyet vam', en: 'It will be given to you.', noteEn: 'вам = to you (pl.)'},
    ],
    quickCheck: {
      promptEn: 'How do you say "He said to him" naturally in Russian?',
      options: ['Он сказа́л ему́.', 'Он сказа́л в он.', 'Он сказа́л с ним.'],
      correctIndex: 0,
      explainEn: 'Spot on! «Ему́» is the Dative form of «он» and means "to him" directly.',
    },
  },
  'a2-4': {
    nodeId: 'a2-4',
    level: 'A2',
    badgeEn: 'A2 · Hurdle #13: Instrumental Case («С» & Means)',
    titleEn: 'Walking «С Бо́гом» & Acting "With / By"',
    trapEn:
      'Seeing «Бо́гом», «ра́достью», or «водо́й» can confuse beginners who only know the dictionary form — those endings are the Instrumental case!',
    ruleEn:
      'Use Instrumental after «с» (with) or to show the tool/manner: masculine/neuter add «-ом/-ем» (с Бо́гом, ка́мнем), feminine «-а → -ой» (водо́й), «-ь → -ью» (с любо́вью).',
    examples: [
      {ru: 'Сло́во бы́ло с Бо́гом.', phonetic: 'SLO-va BY-la s BO-gam', en: 'The Word was with God.', noteEn: 'с + Бо́гом (Instrumental)'},
      {ru: 'с ра́достью', phonetic: 's RA-das-tʹyu', en: 'with joy', noteEn: 'Feminine -ь → -ью'},
    ],
    quickCheck: {
      promptEn: 'Which ending turns «любо́вь» (love) into "with love" (с ...)?',
      options: ['с любо́вью', 'с любо́ви', 'с любо́ве'],
      correctIndex: 0,
      explainEn: 'Yes! Feminine nouns ending in «-ь» take «-ью» in the Instrumental: «с любо́вью».',
    },
  },

  // ==================== B1: VERBAL ASPECT & LIVING STORYTELLING ====================
  'b1-1': {
    nodeId: 'b1-1',
    level: 'B1',
    badgeEn: 'B1 · #1 Russian Hurdle: Verbal Aspect',
    titleEn: 'Imperfective (Process/Habit) vs. Perfective (Completed Result)',
    trapEn:
      'English relies on tenses ("was seeking" vs "found"). Russian pairs almost EVERY verb into TWO twins: one for ongoing process, one for completed outcome!',
    ruleEn:
      'Imperfective = ongoing, repeated, or habitual action (иска́ть — keep seeking; говори́ть — speak). Perfective = single completed result (найти́ — find; сказа́ть — say once).',
    examples: [
      {ru: 'иска́ть / найти́', phonetic: 'ees-KATʹ / nay-TEE', en: 'to seek (impf.) / to find (pf.)', noteEn: 'Process vs result'},
      {ru: 'се́ять / посе́ять', phonetic: 'SYE-yatʹ / pa-SYE-yatʹ', en: 'to sow (ongoing) / to have sown (completed)', noteEn: 'Prefix по- often creates Perfective'},
    ],
    quickCheck: {
      promptEn: 'Which verb expresses a SINGLE completed outcome ("he found the pearl")?',
      options: ['нашёл (Perfective of найти́)', 'иска́л (Imperfective of иска́ть)', 'и́щет (Present Imperfective)'],
      correctIndex: 0,
      explainEn: 'Brilliant! «Нашёл» (Perfective) zooms in on the completed moment of discovery.',
    },
  },
  'b1-2': {
    nodeId: 'b1-2',
    level: 'B1',
    badgeEn: 'B1 · Hurdle #15: Russian Verbs of Motion',
    titleEn: '«Идти́» (Going Right Now) vs. «Ходи́ть» (Walking Around / Habit)',
    trapEn:
      'English uses one verb "go / walk." Russian splits motion into ONE-DIRECTION right now (идти́) vs. MULTI-DIRECTION / habitual (ходи́ть), then adds directional prefixes!',
    ruleEn:
      'Prefixes transform «идти́» with razor precision: при-йти́ (arrive), у-йти́ (leave), во-йти́ (enter), вы́-йти (go out), про-йти́ (pass by).',
    examples: [
      {ru: 'Кто идёт за Мной...', phonetic: 'kto ee-DYOT za mnoy', en: 'Whoever follows Me right now...', noteEn: 'Unidirectional идти́'},
      {ru: '...не бу́дет ходи́ть во тьме.', phonetic: 'nye BOO-dyet kha-DEETʹ va tʹmye', en: '...will not walk around in darkness.', noteEn: 'Habitual/general ходи́ть'},
    ],
    quickCheck: {
      promptEn: 'What does the prefix «при-» add in «прийти́» (from идти́)?',
      options: ['Arrival ("to come / arrive")', 'Leaving ("to walk away")', 'Walking in circles'],
      correctIndex: 0,
      explainEn: 'Yes! «При-» marks arrival/approach, while «у-» (уйти́) marks departure.',
    },
  },
  'b1-3': {
    nodeId: 'b1-3',
    level: 'B1',
    badgeEn: 'B1 · Hurdle #16: Reflexive «-ся / -сь» Verbs',
    titleEn: 'Inner Voice & Emotional Verbs Ending in «-ся»',
    trapEn:
      'Learners think «-ся» only means "oneself" (wash oneself). In Russian Scripture and daily speech, it often expresses inner feelings or natural states!',
    ruleEn:
      'Use «-ся» after consonants (ра́доваться, наде́яться, боя́ться) and «-сь» after vowels (ра́дуюсь, бою́сь). Notice they are never used with a direct Accusative object.',
    examples: [
      {ru: 'Я наде́юсь на Го́спода.', phonetic: 'ya na-DYE-yusʹ na GOS-pa-da', en: 'I hope/trust in the Lord.', noteEn: 'Vowel + -сь'},
      {ru: 'Се́рдце моё ра́дуется.', phonetic: 'SYER-tse ma-YO RA-du-yet-sya', en: 'My heart rejoices.', noteEn: 'Consonant + -ся'},
    ],
    quickCheck: {
      promptEn: 'Why does «ра́дуюсь» (I rejoice) end in «-сь» instead of «-ся»?',
      options: [
        'Because «-сь» follows a vowel («ю»), while «-ся» follows a consonant',
        'Because it is feminine',
        'Because it is past tense',
      ],
      correctIndex: 0,
      explainEn: 'Exact! After a vowel use «-сь»; after a consonant or «ь» use «-ся».',
    },
  },
  'b1-4': {
    nodeId: 'b1-4',
    level: 'B1',
    badgeEn: 'B1 · Hurdle #17: Comparatives & Short Adjectives',
    titleEn: 'Crisp Proverb Power: «Лу́чше», «Доро́же», «Блаже́нны»',
    trapEn:
      'Russian Proverbs love compact short adjectives («мудр», «прав», «блаже́н») and 1-word comparatives («лу́чше», «сла́ще») that don’t change by case!',
    ruleEn:
      'Short adjectives serve as predicates ("X IS wise/blessed"): «мудр» (m), «мудра́» (f), «му́дро» (n), «му́дры» (pl). One-word comparatives («лу́чше» better, «доро́же» more precious) take Genitive for "than": «доро́же зо́лота».',
    examples: [
      {ru: 'Му́дрость доро́же же́мчуга.', phonetic: 'MOOD-rastʹ da-RO-zhe ZHEM-chu-ga', en: 'Wisdom is more precious than pearls.', noteEn: 'Comparative + Genitive (no "чем" needed!)'},
      {ru: 'Кро́ткий отве́т отвраща́ет гнев.', phonetic: 'KROT-keey at-VYET at-vra-SHCHA-yet gnyef', en: 'A gentle answer turns away wrath.', noteEn: 'Full adjective before noun'},
    ],
    quickCheck: {
      promptEn: 'In «лу́чше зо́лота» (better than gold), how does Russian express "than"?',
      options: [
        'By putting «зо́лото» into the Genitive case (зо́лота)',
        'By adding the preposition «от»',
        'By repeating the word «лу́чше»',
      ],
      correctIndex: 0,
      explainEn: 'Spot on! A comparative + Genitive noun directly translates "more X than Y".',
    },
  },
  'b1-5': {
    nodeId: 'b1-5',
    level: 'B1',
    badgeEn: 'B1 · Hurdle #18: Genitive Plural & Counting',
    titleEn: 'Cracking the Famous Genitive Plural («Слов», «Дел», «Друзе́й»)',
    trapEn:
      'Even intermediate learners hesitate on Genitive Plural because neuter/feminine nouns drop their ending completely («сло́во → слов», «де́ло → дел»)!',
    ruleEn:
      'Three core patterns cover 90% of words: (1) Hard masc → «-ов» (плодо́в, враго́в); (2) Soft/hushing → «-ей» (друзе́й, люде́й, дне́й); (3) Feminine -а & Neuter -о → ZERO ending (слов, дел, рук, глаз).',
    examples: [
      {ru: 'мно́го добрых дел', phonetic: 'MNO-ga DOB-rykh dyel', en: 'many good deeds', noteEn: 'де́ло → zero ending «дел»'},
      {ru: 'ве́рность друзе́й', phonetic: 'VYER-nastʹ dru-ZYEY', en: 'faithfulness of friends', noteEn: 'друзья́ → друзе́й'},
    ],
    quickCheck: {
      promptEn: 'What is the Genitive Plural of «сло́во» (word) in "many words"?',
      options: ['мно́го слов (zero ending)', 'мно́го сло́вов', 'мно́го слове́й'],
      correctIndex: 0,
      explainEn: 'Nailed it! Neuter «-о» nouns like «сло́во» and «де́ло» drop the ending in Genitive Plural: «слов», «дел».',
    },
  },
  'b1-6': {
    nodeId: 'b1-6',
    level: 'B1',
    badgeEn: 'B1 · Mastery Lab: Aspect Pairs in Dialogue',
    titleEn: 'Choosing Between «Проси́ть / Попроси́ть» & «Слы́шать / Услы́шать»',
    trapEn:
      'One subtle swap — «вы лю́бите» vs «люби́те», or «слу́шать» (listen) vs «услы́шать» (hear & grasp) — completely shifts the emotional depth of a Russian verse.',
    ruleEn:
      'Imperfective describes the posture of life (проси́те — keep asking, слу́шайте — keep listening). Perfective captures the breakthrough moment (услы́шал — heard & answered, уви́дел — beheld).',
    examples: [
      {ru: 'слу́шать / услы́шать', phonetic: 'SLOO-shatʹ / u-SLY-shatʹ', en: 'to listen (impf.) / to hear & receive (pf.)', noteEn: 'Effort vs breakthrough'},
      {ru: 'проси́ть / получи́ть', phonetic: 'pra-SEETʹ / pa-lu-CHEETʹ', en: 'to keep asking / to receive', noteEn: 'Matthew 7:7 aspect contrast'},
      {ru: 'ви́деть / уви́деть', phonetic: 'VEE-dyetʹ / u-VEE-dyetʹ', en: 'to see (state) / to catch sight of (moment)', noteEn: 'Prefix у- completes perception'},
    ],
    quickCheck: {
      promptEn: 'Why does «Проси́те, и дано́ бу́дет вам» use Imperfective «проси́те»?',
      options: [
        'It encourages continual, ongoing asking ("keep on asking")',
        'It means asking only once in the past',
        'Imperfective verbs cannot be used as commands',
      ],
      correctIndex: 0,
      explainEn: 'Exactly! Imperfective imperatives invite an ongoing, persistent habit of heart.',
    },
  },

  // ==================== B2: COMPLEX SYNTAX & LITERARY RUSSIAN ====================
  'b2-1': {
    nodeId: 'b2-1',
    level: 'B2',
    badgeEn: 'B2 · Hurdle #19: Impersonal & Infinitive Style',
    titleEn: 'Expressing Necessity & Seasons Without a Subject',
    trapEn:
      'English always needs a dummy "it" ("It is time to plant"). Russian drops "it" completely and links crisp infinitives directly to «вре́мя», «ну́жно», «мо́жно».',
    ruleEn:
      'Pair a state word + Dative person + Infinitive: «всему́ своё вре́мя» (to everything its own time), «нам ну́жно люби́ть» (we need to love).',
    examples: [
      {ru: 'Вре́мя се́ять и вре́мя собира́ть.', phonetic: 'VRYE-mya SYE-yatʹ ee VRYE-mya sa-bee-RATʹ', en: 'A time to plant and a time to harvest.', noteEn: 'Pure infinitive rhythm'},
      {ru: 'Всему́ своё вре́мя под не́бом.', phonetic: 'fsye-MOO sva-YO VRYE-mya pad NYE-bam', en: 'For everything there is a season under heaven.', noteEn: 'Dative всему́ + reflexive свой'},
    ],
    quickCheck: {
      promptEn: 'Why is «всему́» in the Dative case in «Всему́ своё вре́мя»?',
      options: [
        'It means "TO / FOR everything there is its own time"',
        'It is the direct object of a verb',
        'It indicates plural number',
      ],
      correctIndex: 0,
      explainEn: 'Spot on! Russian uses Dative «всему́» to express "for everything" cleanly without a preposition.',
    },
  },
  'b2-2': {
    nodeId: 'b2-2',
    level: 'B2',
    badgeEn: 'B2 · Hurdle #20: Active & Passive Participles',
    titleEn: 'Compressing "The One Who..." Into One Word («Ве́рующий»)',
    trapEn:
      'Participles look like terrifying 12-letter adjectives until you spot their 4 signature suffixes — they are simply verbs dressed as adjectives!',
    ruleEn:
      'Present Active «-ущий / -ющий / -ащий / -ящий» = "who is doing" (ве́рующий — who believes, лю́бящий — who loves). Past Passive «-нный / -тый» = "which was done" (напи́санный — written, откры́тый — opened).',
    examples: [
      {ru: 'вся́кий ве́рующий', phonetic: 'FSYA-keey VYE-ru-yu-shcheey', en: 'everyone who believes', noteEn: 'ве́ровать → ве́рующий'},
      {ru: 'напи́санное сло́во', phonetic: 'na-PEE-sa-na-ye SLO-va', en: 'the written word', noteEn: 'Past passive participle -нный'},
    ],
    quickCheck: {
      promptEn: 'What does the participle «лю́бящий» mean in Russian?',
      options: [
        '"Loving / the one who loves" (Present Active)',
        '"Was loved" (Past Passive)',
        '"In order to love"',
      ],
      correctIndex: 0,
      explainEn: 'Yes! «-ящий» marks a Present Active participle ("who is loving").',
    },
  },
  'b2-3': {
    nodeId: 'b2-3',
    level: 'B2',
    badgeEn: 'B2 · Hurdle #21: Verbal Adverbs (Дееприча́стия)',
    titleEn: 'Saying "While Doing / Having Done" in One Graceful Word',
    trapEn:
      'English uses "while walking" or "having received." Literary Russian turns the secondary verb into an unchanging adverb ending in «-я/-а» or «-в/-вши»!',
    ruleEn:
      'Imperfective verbal adverb («-я / -а»: любя́, ви́дя, благода́ря) = "while doing X". Perfective verbal adverb («-в / -вшись»: приня́в, услы́шав) = "having done X". They NEVER change endings!',
    examples: [
      {ru: 'благодаря́ Бо́га', phonetic: 'bla-ga-da-RYA BO-ga', en: 'while thanking God', noteEn: 'Simultaneous action (-я)'},
      {ru: 'услы́шав сло́во', phonetic: 'u-SLY-shaf SLO-va', en: 'having heard the word', noteEn: 'Completed prior action (-в)'},
    ],
    quickCheck: {
      promptEn: 'What is the difference between «ви́дя» and «уви́дев»?',
      options: [
        '«ви́дя» = while seeing (ongoing); «уви́дев» = having seen (completed first)',
        '«ви́дя» is masculine; «уви́дев» is feminine',
        'They mean the exact same thing',
      ],
      correctIndex: 0,
      explainEn: 'Bravo! Verbal adverbs carry aspect directly: ongoing simultaneous (-я) vs completed first (-в).',
    },
  },
  'b2-4': {
    nodeId: 'b2-4',
    level: 'B2',
    badgeEn: 'B2 · Hurdle #22: Subjunctive «Что́бы» + Past Tense',
    titleEn: 'Why Russian Uses Past Tense Inside "So That..." Wishes!',
    trapEn:
      'English says "so that you MAY know." Russian says «что́бы вы зна́ли» — literally using the PAST tense form «зна́ли» to talk about the future!',
    ruleEn:
      'Whenever the subject changes after «что́бы» (in order that someone else do X), Russian ALWAYS uses «что́бы + Past Tense» («что́бы вы име́ли мир»). If the subject is the same, use Infinitive («пришёл, что́бы служи́ть»).',
    examples: [
      {ru: 'что́бы вы зна́ли', phonetic: 'SHTO-by vy ZNA-lee', en: 'so that you may know', noteEn: 'Different subject → что́бы + Past'},
      {ru: 'что́бы принести́ плод', phonetic: 'SHTO-by pree-nyes-TEE plot', en: 'in order to bear fruit', noteEn: 'Same subject → что́бы + Infinitive'},
    ],
    quickCheck: {
      promptEn: 'Which sentence correctly says "I wrote this so that you may rejoice"?',
      options: [
        'Я написа́л э́то, что́бы вы ра́довались.',
        'Я написа́л э́то, что́бы вы ра́дуетесь.',
        'Я написа́л э́то, что́бы вы бу́дете ра́доваться.',
      ],
      correctIndex: 0,
      explainEn: 'Perfect! After «что́бы» with a new subject («вы»), Russian always uses the past-tense form.',
    },
  },
  'b2-5': {
    nodeId: 'b2-5',
    level: 'B2',
    badgeEn: 'B2 · Hurdle #23: Everyday vs. Church-Slavonic Doublets',
    titleEn: 'Unlocking Russian Literature: «Го́лос / Глас» & «Го́род / Град»',
    trapEn:
      'Reading Russian Bibles, Dostoevsky, or poetry suddenly introduces lofty twin words («глас», «град», «о́ко», «зла́то») alongside everyday Russian («го́лос», «го́род», «глаз», «зо́лото»).',
    ruleEn:
      'Spot the famous East-Slavic vs. Church-Slavonic sound shift: everyday «-оло- / -оро-» pairs with poetic «-ла- / -ра-» (го́лос/глас, го́род/град, зо́лото/зла́то, де́рево/дре́во)!',
    examples: [
      {ru: 'го́лос → глас', phonetic: 'GO-las → glas', en: 'voice (everyday → solemn/poetic)', noteEn: '«глас вопию́щего»'},
      {ru: 'го́род → град', phonetic: 'GO-rat → grat', en: 'city (everyday → poetic/Jerusalem)', noteEn: 'Used in «Петрогра́д», «небе́сный град»'},
      {ru: 'глаз → о́ко', phonetic: 'glas → O-ka', en: 'eye (everyday → poetic)', noteEn: 'Root of «окно́» (window)!'},
    ],
    quickCheck: {
      promptEn: 'Using the «-оро- → -ра-» Church-Slavonic pattern, what everyday word pairs with poetic «храни́ть» / «град»?',
      options: ['го́род (city)', 'гора́ (mountain)', 'грудь (chest)'],
      correctIndex: 0,
      explainEn: 'Spot on! Everyday «го́род» (with -оро-) corresponds to poetic «град» (with -ра-).',
    },
  },

  // ==================== C1: LITERARY MASTERY & POETIC NUANCE ====================
  'c1-1': {
    nodeId: 'c1-1',
    level: 'C1',
    badgeEn: 'C1 · Hurdle #24: Poetic Word Order & Rheme Focus',
    titleEn: 'Why Russian Moves the Most Important Word to the End',
    trapEn:
      'English relies on strict Subject–Verb–Object word order. In elevated Russian (Job, Psalms, Pushkin), swapping word order changes the emotional spotlight without changing who did what!',
    ruleEn:
      'In Russian, known context comes first (Theme) and the dramatic new revelation lands at the END (Rheme): «В нача́ле бы́ло Сло́во» puts solemn spotlight on «Сло́во»!',
    examples: [
      {ru: 'В нача́ле бы́ло Сло́во.', phonetic: 'v na-CHA-lye BY-la SLO-va', en: 'In the beginning was the WORD.', noteEn: 'Climax lands on «Сло́во»'},
      {ru: 'Где был ты, когда́ Я полага́л основа́ния земли́?', phonetic: 'gdye byl ty...', en: 'Where were YOU when I laid the earth’s foundations?', noteEn: 'Inversion «был ты» emphasizes «ты»'},
    ],
    quickCheck: {
      promptEn: 'In Russian prose and poetry, where does the strongest emotional emphasis naturally fall?',
      options: [
        'At the end of the clause (Rheme position)',
        'Always on the very first word',
        'Word order cannot change emphasis in Russian',
      ],
      correctIndex: 0,
      explainEn: 'Yes! Because case endings show grammar, Russian frees word order to place emotional climax at the end.',
    },
  },
  'c1-2': {
    nodeId: 'c1-2',
    level: 'C1',
    badgeEn: 'C1 · Hurdle #25: Elevated Slavic Prefixes',
    titleEn: 'Decoding «Воз-», «Пре-», and «Ис-» Like a Native',
    trapEn:
      'High-register Russian verbs and nouns look dense until you recognize three royal prefixes that carry vivid spatial imagery.',
    ruleEn:
      '«воз- / вос-» = upward / renewal (возвы́сить — lift up, восста́ть — rise); «пре-» = supreme / beyond (прему́дрость — supreme wisdom, преобрази́ться — be transfigured); «из- / ис-» = out from within (исто́чник — spring/source, исцели́ть — heal completely).',
    examples: [
      {ru: 'прему́дрость', phonetic: 'prye-MOOD-rastʹ', en: 'supreme wisdom', noteEn: 'пре- (supreme) + му́дрость'},
      {ru: 'исто́чник воды́ живо́й', phonetic: 'ees-TOCH-neek va-DY zhee-VOY', en: 'spring of living water', noteEn: 'ис- (out of) + ток (flow)'},
    ],
    quickCheck: {
      promptEn: 'What shade of meaning does the prefix «воз- / вос-» add to «возвы́сить» (to exalt)?',
      options: [
        'Upward movement / elevation',
        'Negation or reversal',
        'Splitting into pieces',
      ],
      correctIndex: 0,
      explainEn: 'Exactly! «Воз- / вос-» adds upward lift or renewal (возвы́сить, воскре́снуть, восто́к).',
    },
  },
  'c1-3': {
    nodeId: 'c1-3',
    level: 'C1',
    badgeEn: 'C1 · Hurdle #26: Rhetorical Connectors & Argument Flow',
    titleEn: 'Following Paul’s Logic: «И́бо», «Одна́ко», «Не то́лько... но и»',
    trapEn:
      'Long Epistles like Romans chain 3–4 clauses together. Missing one crisp connector flips cause into contrast!',
    ruleEn:
      'Track the logical signposts: «и́бо» = for/because (elevated «потому́ что»); «ита́к» = therefore; «одна́ко» = however; «не то́лько... но и» = not only... but also.',
    examples: [
      {ru: 'Ита́к, оправда́вшись ве́рой, мы име́ем мир с Бо́гом.', phonetic: 'ee-TAK, a-prav-DAV-sheesʹ VYE-ray...', en: 'Therefore, having been justified by faith, we have peace with God.', noteEn: 'ита́к + past verbal adverb'},
      {ru: 'И́бо я уве́рен...', phonetic: 'EE-ba ya u-VYE-ryen', en: 'For I am convinced...', noteEn: 'High-register «и́бо»'},
    ],
    quickCheck: {
      promptEn: 'What does the elevated Russian conjunction «и́бо» mean?',
      options: ['"For / because" (literary equivalent of потому́ что)', '"Although / even though"', '"Until"'],
      correctIndex: 0,
      explainEn: 'Spot on! «И́бо» introduces a deep reason or ground, matching English "for".',
    },
  },
  'c1-4': {
    nodeId: 'c1-4',
    level: 'C1',
    badgeEn: 'C1 · Hurdle #27: Subtle Literary Verbs & Aspect',
    titleEn: 'Nuance Between «Жить / Пребыва́ть» & «Смотре́ть / Взира́ть»',
    trapEn:
      'At C1, you already understand the literal plot — mastery comes from feeling the tonal register between everyday speech and dignified literary prose.',
    ruleEn:
      'Compare pairs: «жить» (live) vs «пребыва́ть» (abide steadfastly); «наде́яться» (hope) vs «упова́ть» (place deep trust in); «смотре́ть» (look) vs «взира́ть» (gaze intently upon).',
    examples: [
      {ru: 'Пребыва́йте в любви́ Мое́й.', phonetic: 'prye-by-VAY-tye v lyub-VEE ma-YEY', en: 'Abide in My love.', noteEn: 'Steadfast, enduring dwelling'},
      {ru: 'Си́ла Моя́ соверша́ется в не́мощи.', phonetic: 'SEE-la ma-YA sa-vyer-SHA-yet-sya...', en: 'My power is made perfect in weakness.', noteEn: 'Reflexive passive соверша́ется'},
    ],
    quickCheck: {
      promptEn: 'How does «пребыва́ть» differ in nuance from everyday «жить»?',
      options: [
        'It conveys steadfast, enduring abiding or remaining in a state',
        'It means to travel quickly',
        'It is informal slang',
      ],
      correctIndex: 0,
      explainEn: 'Yes! «Пребыва́ть» carries solemn permanence ("to abide / dwell steadfastly").',
    },
  },
  'c1-5': {
    nodeId: 'c1-5',
    level: 'C1',
    badgeEn: 'C1 · Hurdle #28: Native Melody & Poetic Cadence',
    titleEn: 'Reading Russian Aloud With Native Intonation (ИК-1 to ИК-3)',
    trapEn:
      'Even fluent readers sound slightly foreign if they use English pitch rises at the end of Russian statements or miss poetic pause rhythms.',
    ruleEn:
      'Russian statements drop pitch decisively on the final stressed syllable (ИК-1), while poetic lists gently rise on each phrase before resting on the climax. Shadow Revelation 21–22 at 1.0× speed to internalize this cadence!',
    examples: [
      {ru: 'Се, творю́ всё но́вое.', phonetic: 'sye, tva-RYU fsyo NO-va-ye', en: 'Behold, I am making all things new.', noteEn: 'Crisp declarative fall on «но́вое»'},
      {ru: 'Благода́ть Го́спода на́шего со все́ми ва́ми.', phonetic: 'bla-ga-DATʹ GOS-pa-da...', en: 'The grace of our Lord be with you all.', noteEn: 'Warm benediction cadence'},
    ],
    quickCheck: {
      promptEn: 'Where does the decisive pitch drop occur in a calm Russian declarative statement?',
      options: [
        'On the stressed syllable of the final focal word',
        'Always on the first syllable of the sentence',
        'Russian stays completely monotone',
      ],
      correctIndex: 0,
      explainEn: 'Wonderful! Dropping cleanly on the final stressed focal syllable gives your spoken Russian authentic warmth.',
    },
  },
};

export function getBreakthroughForNode(nodeId: string, level: CEFRLevel): RussianBreakthrough {
  if (RUSSIAN_BREAKTHROUGHS[nodeId]) return RUSSIAN_BREAKTHROUGHS[nodeId];
  const byLevel = Object.values(RUSSIAN_BREAKTHROUGHS).find((b) => b.level === level);
  return byLevel ?? RUSSIAN_BREAKTHROUGHS['a0-1'];
}
