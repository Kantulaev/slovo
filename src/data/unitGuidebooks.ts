import {CEFRLevel} from '../types';

export interface UnitGuidebook {
  level: CEFRLevel;
  titleEn: string;
  overviewEn: string;
  grammarTitleEn: string;
  grammarExplainEn: string;
  grammarExamples: Array<{ru: string; glossEn: string; highlightEn: string}>;
  stressTipEn: string;
  keyVocab: Array<{ru: string; en: string}>;
  commonPitfallEn: string;
  culturalNoteEn: string;
}

export const UNIT_GUIDEBOOKS: Record<CEFRLevel, UnitGuidebook> = {
  A0: {
    level: 'A0',
    titleEn: 'First Light · Cyrillic & Living Rhythm',
    overviewEn:
      'Start with short, luminous Gospel phrases. Focus on hearing where the stressed syllable lands — in Russian, unstressed "о" softens toward a relaxed "a" (а́канье).',
    grammarTitleEn: 'Word Stress & Zero-Verb "To Be" in the Present',
    grammarExplainEn:
      'Russian skips "is / are" in present-tense statements: «Бог есть любо́вь» (God is love) or simply «Госпо́дь — мой Па́стырь» (The Lord [is] my Shepherd). Notice the dash replacing "is".',
    grammarExamples: [
      {ru: 'Бог есть любо́вь.', glossEn: 'God is love.', highlightEn: '1 John 4:8'},
      {ru: 'Всегда́ ра́дуйтесь.', glossEn: 'Rejoice always.', highlightEn: '1 Thess 5:16'},
      {ru: 'Сле́зы наверну́лись на глаза́ Иису́са.', glossEn: 'Jesus wept.', highlightEn: 'John 11:35'},
    ],
    stressTipEn:
      'Every Russian word has one strong stressed vowel. Notice how «на глаза́» (onto the eyes, plural) stresses the end, while «из гла́за» (from one eye) stresses the first syllable.',
    keyVocab: [
      {ru: 'Сло́во', en: 'Word'},
      {ru: 'свет', en: 'light'},
      {ru: 'любо́вь', en: 'love'},
      {ru: 'мир', en: 'peace / world'},
      {ru: 'жизнь', en: 'life'},
      {ru: 'ра́дость', en: 'joy'},
    ],
    commonPitfallEn:
      'Watch the 6 Cyrillic False Friends: В sounds like V (not B), Н = N (not H), Р = R (not P), С = S (not C), У = OO (not Y), Х = KH (not X).',
    culturalNoteEn:
      'The modern Russian BTI translation (Kulakov) keeps crystal-clear natural syntax while honoring timeless Russian literary rhythm.',
  },
  A1: {
    level: 'A1',
    titleEn: 'Daily Bread · Core Nouns, Gender & Prepositions',
    overviewEn:
      'Build comfort with everyday nouns, pronouns, and prepositions («в», «с», «на», «от») that reshape the endings of Russian nouns.',
    grammarTitleEn: 'Prepositional & Instrumental Case in Action',
    grammarExplainEn:
      'Watch how the preposition tells you which ending comes next: «в нача́ле» (in the beginning — Prepositional -е) vs «с Бо́гом» (with God — Instrumental -ом).',
    grammarExamples: [
      {ru: 'В нача́ле всего́ бы́ло Сло́во.', glossEn: 'In the beginning was the Word.', highlightEn: 'в + Prepositional (-е)'},
      {ru: 'Сло́во бы́ло с Бо́гом.', glossEn: 'The Word was with God.', highlightEn: 'с + Instrumental (-ом)'},
      {ru: 'Свет све́тит во тьме.', glossEn: 'The light shines in the darkness.', highlightEn: 'во + Prepositional (-е)'},
    ],
    stressTipEn:
      'Pronouns like «его́», «него́», «всего́», «само́», «оно́» are pronounced with a soft "v" sound for «г» (ye-VO, v-sye-VO) and always stress the final syllable.',
    keyVocab: [
      {ru: 'нача́ло', en: 'beginning'},
      {ru: 'се́рдце', en: 'heart'},
      {ru: 'путь', en: 'way / path'},
      {ru: 'и́стина', en: 'truth'},
      {ru: 'ве́ра', en: 'faith'},
      {ru: 'наде́жда', en: 'hope'},
    ],
    commonPitfallEn:
      'Don’t search for Russian words for "the" or "a" — Russian has no articles! Instead, let the last letter of a noun show its gender and case role.',
    culturalNoteEn:
      'Russian uses «мир» for both "peace" and "world" — context in the Gospels often echoes both meanings together.',
  },
  A2: {
    level: 'A2',
    titleEn: 'Living Parables · Past Tense & Imperatives',
    overviewEn:
      'Step into Gospel stories and Psalms. Learn how Russian past tense changes by gender (-л / -ла / -ло / -ли) and how invitations/commands sound.',
    grammarTitleEn: 'Past Tense Gender & Friendly Imperatives',
    grammarExplainEn:
      'Past verbs match the subject gender: «Иису́с сказа́л» (m.), «тьма не поглоти́ла» (f.), «Сло́во бы́ло» (n.), «сле́зы наверну́лись» (pl.). Plural imperatives often end in «-ите / -йте».',
    grammarExamples: [
      {ru: 'Люби́те враго́в ва́ших.', glossEn: 'Love your enemies.', highlightEn: 'Imperative: люби́те (final stress)'},
      {ru: 'Е́сли вы лю́бите Меня́...', glossEn: 'If you love Me...', highlightEn: 'Present 2pl: лю́бите (root stress)'},
      {ru: 'Не бо́йтесь, и́бо Я с ва́ми.', glossEn: 'Do not fear, for I am with you.', highlightEn: 'Imperative: бо́йтесь'},
    ],
    stressTipEn:
      'Listen closely to the stress contrast in «вы лю́бите» (you love) versus «люби́те!» (Love!). One shift in stress changes a statement into a call to action.',
    keyVocab: [
      {ru: 'сказа́л', en: 'said (m.)'},
      {ru: 'уви́дел', en: 'saw (m.)'},
      {ru: 'прости́те', en: 'forgive!'},
      {ru: 'благодари́те', en: 'give thanks!'},
      {ru: 'па́стырь', en: 'shepherd'},
      {ru: 'доро́га', en: 'road'},
    ],
    commonPitfallEn:
      'Past tense verbs NEVER change for I / you / he — only for gender & plural (-л / -ла / -ло / -ли). And after «нет» ("there is no"), always switch the noun to Genitive («нет стра́ха»).',
    culturalNoteEn:
      'Psalms in Russian rely on poetic parallelism — reading two halves of a verse aloud trains your ear for natural phrasing and intonation.',
  },
  B1: {
    level: 'B1',
    titleEn: 'Sermon & Letters · Verbal Aspect & Genitive Chains',
    overviewEn:
      'Transition from single clauses to rich multi-clause wisdom from the Sermon on the Mount and New Testament letters.',
    grammarTitleEn: 'Imperfective (Ongoing) vs Perfective (Completed) Verbs',
    grammarExplainEn:
      'Russian pairs verbs by aspect: «иска́ть» (to keep seeking) vs «найти́» (to find once); «проси́ть» (to ask continually) vs «получи́ть» (to receive).',
    grammarExamples: [
      {ru: 'Проси́те, и дано́ бу́дет вам.', glossEn: 'Ask, and it will be given to you.', highlightEn: 'Imperfective ongoing action'},
      {ru: 'Ищи́те пре́жде Ца́рства Бо́жьего.', glossEn: 'Seek first the Kingdom of God.', highlightEn: 'Genitive: Ца́рства Бо́жьего'},
      {ru: 'Блаже́нны миротво́рцы.', glossEn: 'Blessed are the peacemakers.', highlightEn: 'Short adjective: блаже́нны'},
    ],
    stressTipEn:
      'Abstract nouns ending in «-е́ние / -а́ние» (спасе́ние, терпе́ние, упова́ние, дарова́ние) consistently stress the vowel right before «-ние».',
    keyVocab: [
      {ru: 'благода́ть', en: 'grace'},
      {ru: 'милосе́рдие', en: 'mercy'},
      {ru: 'пра́ведность', en: 'righteousness'},
      {ru: 'терпе́ние', en: 'patience'},
      {ru: 'спасе́ние', en: 'salvation'},
      {ru: 'за́поведь', en: 'commandment'},
    ],
    commonPitfallEn:
      'English speakers often use Imperfective verbs for single completed actions. Ask yourself: "Is this an ongoing process/habit (иска́ть) or one completed result (найти́)?"',
    culturalNoteEn:
      'Notice Slavic compound words like «миротво́рец» (мир + твори́ть = peacemaker) and «благода́ть» (благо + дать = grace) — knowing one root unlocks dozens of words.',
  },
  B2: {
    level: 'B2',
    titleEn: 'Deep Waters · Participles & Subordinate Clauses',
    overviewEn:
      'Master Russian participles («ве́рующий», «существу́ющий», «жа́ждущий») and expressive conjunctions («и́бо», «что́бы», «хотя́», «да́же е́сли»).',
    grammarTitleEn: 'Active Participles as "The One Who..."',
    grammarExplainEn:
      'Where English says "the one who believes", Russian packs the whole phrase into one crisp participle: «ве́рующий» (believing / the believer) or «лю́бящий» (the one who loves).',
    grammarExamples: [
      {ru: 'Вся́кий ве́рующий в Него́ не поги́бнет.', glossEn: 'Everyone who believes in Him shall not perish.', highlightEn: 'Participle: ве́рующий'},
      {ru: 'Ничто́ из существу́ющего не появи́лось.', glossEn: 'Nothing that exists came into being.', highlightEn: 'Genitive participle: существу́ющего'},
      {ru: 'Блаже́нны а́лчущие и жа́ждущие пра́вды.', glossEn: 'Blessed are those who hunger and thirst for righteousness.', highlightEn: 'Plural participles'},
    ],
    stressTipEn:
      'Active present participles ending in «-ущий / -ющий» usually keep the stress of the 3rd-person plural verb: «существу́ют → существу́ющий», «ве́руют → ве́рующий».',
    keyVocab: [
      {ru: 'ве́рующий', en: 'believer / believing'},
      {ru: 'пребыва́ть', en: 'to abide / remain'},
      {ru: 'смире́ние', en: 'humility'},
      {ru: 'открове́ние', en: 'revelation'},
      {ru: 'насле́довать', en: 'to inherit'},
      {ru: 'утеша́ть', en: 'to comfort'},
    ],
    commonPitfallEn:
      'After «что́бы» with a new subject ("so that you may know"), Russian always uses the PAST tense form («что́бы вы зна́ли») — never present or future!',
    culturalNoteEn:
      'Try enabling "Compare 2nd RU: SYNOD" in the Bible tab at B2 level to see how modern BTI phrasing compares with 19th-century Synodal Russian.',
  },
  C1: {
    level: 'C1',
    titleEn: 'High Register · Poetic & Theological Russian',
    overviewEn:
      'Read elevated literary prose, Epistles, and prophetic poetry with native cadence, subtle nuance, and confident word-order intuition.',
    grammarTitleEn: 'Expressive Word Order & High-Register Connectors',
    grammarExplainEn:
      'Russian puts the emotional focus at the end of a clause and uses concise connectors («и́бо», «отны́не», «пои́стине», «вове́ки») to create dignified cadence.',
    grammarExamples: [
      {ru: 'Пои́стине, сло́во Бо́жье живо́ и де́йственно.', glossEn: 'Truly, the word of God is living and active.', highlightEn: 'Short predicate adjectives'},
      {ru: 'Любо́вь долготе́рпит, милосе́рдствует.', glossEn: 'Love is patient and kind.', highlightEn: 'High-register compound verbs'},
      {ru: 'Сло́во от нача́ла уже́ бы́ло с Бо́гом.', glossEn: 'The Word was with God from the beginning.', highlightEn: 'Homograph mastery: нача́ла & уже́'},
    ],
    stressTipEn:
      'At C1, shadow entire verses at 1.0× speed and compare your recording directly against the native speaker to refine Russian vowel melody and phrase pauses.',
    keyVocab: [
      {ru: 'пои́стине', en: 'truly / indeed'},
      {ru: 'благогове́ние', en: 'reverence / awe'},
      {ru: 'соверше́нный', en: 'complete / perfect'},
      {ru: 'непреста́нно', en: 'unceasingly'},
      {ru: 'вове́ки', en: 'forever'},
      {ru: 'прему́дрость', en: 'divine wisdom'},
    ],
    commonPitfallEn:
      'Don’t read Russian word order literally left-to-right like English — Russian places the most emotionally important revelation at the END of the clause.',
    culturalNoteEn:
      'Classic Russian literature (Dostoevsky, Tolstoy, Pushkin) draws constantly from Biblical Russian idioms — reaching C1 here opens the door to all of Russian literary culture.',
  },
};
