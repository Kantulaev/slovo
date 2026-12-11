export type CEFRLevel = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type UILanguage = 'en' | 'ru' | 'zh';
export type AppTab = 'course' | 'reader' | 'cards' | 'games' | 'map' | 'updates' | 'friends' | 'profile' | 'settings';
export type ProfileSection = 'overview' | 'fellowship' | 'settings';

export type MiniGameId =
  | 'verse-mosaic'
  | 'audio-echo'
  | 'meaning-flash'
  | 'memory-pairs'
  | 'scroll-cloze'
  | 'root-tree'
  | 'scribe-spelling'
  | 'stress-hunter'
  | 'word-catcher'
  | 'context-detective'
  | 'aspect-duel'
  | 'audio-cloze'
  | 'strongs-match'
  | 'blitz-60'
  | 'survival-3'
  | 'case-architect'
  | 'chronicle-timeline'
  | 'parable-riddle'
  | 'word-tower'
  | 'maze-escape'
  | 'mini-crossword'
  | 'word-alchemy'
  | 'falling-words'
  | 'word-battleship'
  | 'emoji-clue';

export interface ToughWordEntry {
  word: string;
  stressed: string;
  count: number;
  lastRef: string;
  hint: string;
  strongs?: string;
  lastTappedAt: number;
}

export type Companion3DId = 'david' | 'scribe' | 'dove';
export type CompanionMood = 'idle' | 'celebrate' | 'encourage';
export type Artifact3DId = 'olive_wreath' | 'psalm_scroll' | 'golden_menorah' | 'bethlehem_stars';
export type AmbientSoundType = 'off' | 'harp' | 'rain' | 'sanctuary';
export type HighlightColor = 'gold' | 'green' | 'sky';
export type EncouragementType = 'praying' | 'keep_going' | 'amen';

export type VerseCoord = [book: number, chapter: number, verse: number];

export interface ParsedWordToken {
  raw: string;
  clean: string;
  leadingPunct: string;
  trailingPunct: string;
  strongs?: string;
}

export interface BibleVerseItem {
  book: number;
  chapter: number;
  verse: number;
  ruText: string;
  ruRawHtml?: string;
  ruTokens: ParsedWordToken[];
  parallelText: string;
  parallelDir?: 'rtl' | 'ltr';
}

export interface BollsTranslationMeta {
  short_name: string;
  full_name: string;
  language: string;
  updated: number;
  dir?: 'rtl' | 'ltr';
}

export interface BollsDictEntry {
  topic: string;
  definition: string;
  lexeme?: string;
  transliteration?: string;
  pronunciation?: string;
  short_definition?: string;
}

export type AvatarStyleId =
  | 'classic'
  | 'adventurer'
  | 'lorelei'
  | 'avataaars'
  | 'personas'
  | 'toonHead'
  | 'pixelArt';

export interface AvatarConfig {
  character: string;
  robe: string;
  frame: string;
  accessory: string;
  style?: AvatarStyleId;
  seed?: string;
  aura?: string;
  pet?: string;
  bgColor?: string;
  hairColor?: string;
  skinColor?: string;
  titleId?: string;
}

export interface AvatarItem {
  id: string;
  category: 'character' | 'robe' | 'frame' | 'accessory' | 'aura' | 'pet';
  nameRu: string;
  nameEn: string;
  unlockHintRu: string;
  unlockLevel?: number;
  talentCost?: number;
  rarity?: 'common' | 'rare' | 'epic' | 'mythic';
  colorPrimary: string;
  colorSecondary: string;
}

export type CourseSectionId = 'sec-1' | 'sec-2' | 'sec-3' | 'sec-4' | 'sec-5';

export type PathStepKind = 'lesson' | 'story' | 'radio' | 'practice' | 'review';

export interface CourseVocabItem {
  ru: string;
  en: string;
  zh: string;
  ruNote?: string;
  icon: string;
  pos: 'noun' | 'verb' | 'adj' | 'phrase' | 'adv';
  phonetic?: string;
  clauseRu?: string;
  clauseEn?: string;
  clauseZh?: string;
}

export interface CourseSectionDef {
  id: CourseSectionId;
  order: number;
  cefr: CEFRLevel[];
  titleEn: string;
  titleRu: string;
  titleZh: string;
  goalEn: string;
  goalRu: string;
  goalZh: string;
  accent: string;
}

export interface CourseNodeDef {
  id: string;
  sectionId?: CourseSectionId;
  level: CEFRLevel;
  titleRu: string;
  titleEn: string;
  titleZh?: string;
  subtitleEn: string;
  subtitleRu?: string;
  subtitleZh?: string;
  goalEn?: string;
  goalRu?: string;
  goalZh?: string;
  keyWordsRu: string[];
  lessonsCount: 3 | 4 | 5;
  stepKinds?: PathStepKind[];
  themeIcon: string;
  rewardType: 'grace_shield' | 'avatar_accessory' | 'avatar_frame' | 'avatar_robe' | 'avatar_char';
  rewardId: string;
  verses: VerseCoord[];
}

export interface MistakeItem {
  id: string;
  coordKey: string;
  book: number;
  chapter: number;
  verse: number;
  promptRu: string;
  expectedAnswer: string;
  parallelHint: string;
  gameId: MiniGameId;
  correctCount: number;
  createdAt: number;
  lastAttemptAt: number;
}

export interface SrsCard {
  id: string;
  type: 'verse' | 'word';
  frontRu: string;
  backTranslation: string;
  contextRef?: string;
  strongs?: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: number;
  createdAt: number;
}

export interface CustomFlashcard {
  id: string;
  front: string;
  back: string;
  thirdLang?: string;
  note?: string;
  deckName?: string;
  correctCount: number;
  reviewCount: number;
  mastered: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface GameStat {
  gameId: MiniGameId;
  bestScore: number;
  plays: number;
  lastPlayedAt: number;
}

export interface VerseAnnotation {
  coordKey: string; // e.g. "43:1:1"
  book: number;
  chapter: number;
  verse: number;
  highlight: HighlightColor | null;
  note: string;
  favorite: boolean;
  updatedAt: number;
}

export interface ReadingCircleMember {
  uid: string;
  displayName: string;
  streak: number;
  weeklyVerses: number;
  encouragementsReceived: number;
}

export interface ReadingCircleEncouragement {
  id: string;
  fromName: string;
  toName: string;
  type: EncouragementType;
  createdAt: number;
}

export interface ReadingCircle {
  id: string;
  name: string;
  inviteCode: string;
  focusTheme: string;
  weeklyVerseGoal: number;
  members: ReadingCircleMember[];
  recentEncouragements: ReadingCircleEncouragement[];
  createdAt: number;
}

export interface FriendRecord {
  uid: string;
  friendCode: string;
  displayName: string;
  xp: number;
  streak: number;
  avatar: AvatarConfig;
  status: 'accepted' | 'incoming' | 'outgoing';
  requestId?: string;
  isDemo?: boolean;
  updatedAt: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  uiLang: UILanguage;
  ruTranslation: string;       // Default 'BTI'
  secondaryRuTranslation: string; // Optional 2nd Russian translation ('', 'SYNOD', 'NRT')
  parallelTranslation: string; // Default 'BSB'
  thirdTranslation: string;    // Optional 3rd parallel language ('', 'CUV', 'CNV', 'BSB', ...)
  readerMode: 'columns' | 'stacked';
  showStressMarks: boolean;
  showPhonetics: boolean;
  showChinesePinyin: boolean;
  soundEffects: boolean;
  ambientSound: AmbientSoundType;
  ambientVolume: number;
  ttsRate: number;
  ttsVoiceName: string;
  dailyXpGoal: number;
  reminderEnabled: boolean;
  reminderTime: string; // "08:30"
  ruFontFamily: string;
  ruFontSize: number;
  parallelFontFamily: string;
  parallelFontSize: number;
  thirdFontFamily: string;
  thirdFontSize: number;
  uiScale: 'normal' | 'comfortable' | 'large';
  selectedCompanion3D: Companion3DId;
  equippedArtifacts: Artifact3DId[];

  // Persisted Bible Reader toggles & appearance
  readerPalette: 'parchment' | 'scroll' | 'emerald' | 'sinai';
  scholarMode: boolean;
  showOriginalColumn: boolean;
  syllableMode: boolean;
  dimKnownWords: boolean;
  onlyAnnotated: boolean;
  chapterSpeed: 0.75 | 1 | 1.15;
  loopVerse: boolean;
  showToughWords: boolean;
  grammarMode: boolean;
  grammarLayer: 'all' | 'cases' | 'verbs' | 'preps';
  showPassageContext: boolean;

  // Persisted Bible Map languages, typography, toggles & active filters
  mapPrimaryTr: string;
  mapSecondaryTr: string;
  mapShowStress: boolean;
  mapFontFamily: 'serif' | 'sans';
  mapFontSize: number;
  mapShowJourneys: boolean;
  mapEra: 'all' | 'ot' | 'patriarchs' | 'exodus' | 'jesus' | 'paul';
  mapActiveJourneyId: string;
  mapVerseScope: 'all' | 'ot' | 'nt';
  mapSelectedPlaceId: string;
  mapSelectedBook: number;

  cardLangCount: 1 | 2 | 3;
  cardShowLang1: boolean;
  cardShowLang2: boolean;
  cardShowLang3: boolean;

  settingsUpdatedAt: number;
}

export interface PlayerStatsCounters {
  lessonsCompleted: number;
  audioPlayed: number;
  gamesPlayed: number;
  perfectLessons: number;
  maxCombo: number;
  chaptersRead: number;
}

export interface UserProfile {
  uid: string;
  isGuest: boolean;
  displayName: string;
  email?: string;
  friendCode: string;
  xp: number;
  todayXp: number;
  todayDate: string;
  talents?: number;
  streak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  activeDates: string[];
  shieldedDates: string[];
  graceShields: number;
  avatar: AvatarConfig;
  unlockedAvatarItems: string[];
  completedRounds: Record<string, number[]>;
  nodeLastPracticedAt: Record<string, number>;
  claimedChests: string[];
  claimedAchievements?: string[];
  claimedDailyQuests?: Record<string, string[]>;
  stats?: PlayerStatsCounters;
  dailyMixCompletedDate: string | null;
  dailyMannaCompletedDate: string | null;
  placementLevel: CEFRLevel | null;
  journeyProgress: Record<string, number[]>; // journeyId -> completed day numbers (1..7)
  lastReadRef?: string | null; // "book:chapter:verse:updatedAt" synced across devices
  updatedAt: number;
}
