import React, {createContext, useContext, useEffect, useState, useCallback, useMemo, useRef} from 'react';
import {
  AppSettings,
  AppTab,
  Artifact3DId,
  AvatarConfig,
  CEFRLevel,
  CustomFlashcard,
  EncouragementType,
  FriendRecord,
  GameStat,
  HighlightColor,
  MiniGameId,
  MistakeItem,
  ProfileSection,
  ReadingCircle,
  SrsCard,
  ToughWordEntry,
  UserProfile,
  VerseAnnotation,
} from '../types';
import {
  ACHIEVEMENTS_CATALOG,
  AVATAR_CATALOG,
  DEFAULT_AVATAR,
  FREE_STARTER_AVATAR_IDS,
  getDailyQuestsForDate,
  getLevelInfo,
} from '../data/progression';
import {AvatarItem} from '../types';
import {setAudioPlayedListener, setSpeechIssueListener} from '../services/speechService';
import {I18nKey, pickL, translate} from '../utils/i18n';
import {fireLessonConfetti} from '../utils/celebrationFx';
import {stripStress} from '../utils/russianLinguistics';
import {loadRussianStressDictionary} from '../utils/russianStressDict';
import {
  DEFAULT_SETTINGS,
  pickNewerSettings,
  readCachedSettingsSync,
  sanitizeAppSettings,
  writeCachedSettingsSync,
} from '../utils/settingsStorage';
import {ensureDefaultFlashcardBundleSeeded, isUntouchedBuiltInCard} from '../utils/defaultFlashcardBundle';
import {cardMatchesDeckSelection} from '../utils/flashcardFolders';
import {AnkiGrade, applyAnkiReview, applyGameWordOutcome} from '../utils/flashcardAnkiEngine';
import {db, loadStoredProfile, loadStoredSettings, saveStoredProfile, saveStoredSettings} from '../db/dexieDb';
import {
  applyStreakActivity,
  createSrsCard,
  generateFriendCode,
  getTodayKey,
  scheduleSrsCard,
  SrsQuality,
} from '../utils/srsAlgorithm';
import {
  acceptCloudFriendRequest,
  deleteCloudFriendRequest,
  deleteCustomFlashcardFromFirestore,
  findCloudUserByFriendCode,
  formatLastReadRef,
  isFirebaseConfigured,
  loadCustomFlashcardsFromFirestore,
  loadStateFromFirestore,
  parseLastReadRef,
  pickNewerLastReadRef,
  resetFirebaseSyncCache,
  sendCloudFriendRequest,
  signInWithGoogleCloud,
  signOutCloud,
  subscribeAuthChanges,
  subscribeIncomingFriendRequests,
  subscribeUserLastReadRef,
  syncStateToFirestore,
  testFirestoreConnection,
  trackLearningEvent,
  upsertCustomFlashcardsToFirestore,
} from '../services/firebaseService';
import {
  playChestOpenSound,
  playLessonCompleteFanfare,
  setSoundEffectsEnabled,
} from '../utils/soundEffects';
import {setAmbientVolume, startAmbientSound, stopAmbientSound} from '../utils/ambientAudio';
import {AuthContext, ProgressContext, SettingsContext} from './domainHooks';

export interface ToastMsg {
  id: string;
  text: string;
  tone?: 'info' | 'success' | 'gold';
}

const DEMO_COMPANIONS: FriendRecord[] = [
  {
    uid: 'demo-anna',
    friendCode: 'SLOVO-DEMO-ANNA',
    displayName: 'Anna · Madrid',
    xp: 640,
    streak: 9,
    avatar: {character: 'char_pilgrim', robe: 'robe_linen', frame: 'frame_olive', accessory: 'acc_lamp'},
    status: 'accepted',
    isDemo: true,
    updatedAt: Date.now(),
  },
  {
    uid: 'demo-mark',
    friendCode: 'SLOVO-DEMO-MARK',
    displayName: 'Mark · Tokyo',
    xp: 310,
    streak: 4,
    avatar: {character: 'char_scribe', robe: 'robe_shepherd', frame: 'frame_scroll', accessory: 'acc_scroll'},
    status: 'accepted',
    isDemo: true,
    updatedAt: Date.now(),
  },
  {
    uid: 'demo-luka',
    friendCode: 'SLOVO-DEMO-LUKA',
    displayName: 'Luke · Cairo',
    xp: 980,
    streak: 14,
    avatar: {character: 'char_fisherman', robe: 'robe_crimson', frame: 'frame_gold', accessory: 'acc_lyre'},
    status: 'incoming',
    isDemo: true,
    updatedAt: Date.now(),
  },
];

function createDefaultCircle(userDisplayName: string): ReadingCircle {
  return {
    id: 'circle-morning-psalms',
    name: 'Morning Psalm Circle',
    inviteCode: 'PSALM-23',
    focusTheme: 'Psalms of Peace & Daily Grace',
    weeklyVerseGoal: 21,
    createdAt: Date.now() - 86400000 * 3,
    members: [
      {
        uid: 'self',
        displayName: userDisplayName,
        streak: 1,
        weeklyVerses: 4,
        encouragementsReceived: 2,
      },
      {
        uid: 'demo-anna',
        displayName: 'Anna · Madrid',
        streak: 9,
        weeklyVerses: 7,
        encouragementsReceived: 5,
      },
      {
        uid: 'demo-mark',
        displayName: 'Mark · Tokyo',
        streak: 4,
        weeklyVerses: 5,
        encouragementsReceived: 3,
      },
    ],
    recentEncouragements: [
      {
        id: 'enc-seed-1',
        fromName: 'Anna · Madrid',
        toName: userDisplayName,
        type: 'praying',
        createdAt: Date.now() - 3600000 * 4,
      },
    ],
  };
}

function createFreshProfile(): UserProfile {
  const today = getTodayKey();
  return {
    uid: `guest-${Math.random().toString(36).slice(2, 10)}`,
    isGuest: true,
    displayName: 'Faithful Pilgrim',
    friendCode: generateFriendCode(),
    xp: 0,
    todayXp: 0,
    todayDate: today,
    talents: 120,
    streak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    activeDates: [],
    shieldedDates: [],
    graceShields: 2,
    avatar: DEFAULT_AVATAR,
    unlockedAvatarItems: FREE_STARTER_AVATAR_IDS,
    completedRounds: {},
    nodeLastPracticedAt: {},
    claimedChests: [],
    claimedAchievements: [],
    claimedDailyQuests: {},
    stats: {
      lessonsCompleted: 0,
      audioPlayed: 0,
      gamesPlayed: 0,
      perfectLessons: 0,
      maxCombo: 0,
      chaptersRead: 0,
    },
    dailyMixCompletedDate: null,
    dailyMannaCompletedDate: null,
    placementLevel: null,
    journeyProgress: {},
    lastReadRef:
      typeof localStorage !== 'undefined' ? localStorage.getItem('slovo_last_read_ref') : null,
    updatedAt: Date.now(),
  };
}

const ENCOURAGEMENT_LABELS: Record<EncouragementType, string> = {
  praying: 'Praying for you',
  keep_going: 'Keep going!',
  amen: 'Amen!',
};

export interface LevelUpEvent {
  level: number;
  rankTitleRu: string;
  rankTitleEn: string;
  rankColor: string;
  talentsBonus: number;
  newlyUnlocked: AvatarItem[];
}

interface AppContextValue {
  ready: boolean;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  profileSection: ProfileSection;
  setProfileSection: (section: ProfileSection) => void;
  profile: UserProfile;
  settings: AppSettings;
  t: (key: I18nKey) => string;
  mistakes: MistakeItem[];
  srsCards: SrsCard[];
  customFlashcards: CustomFlashcard[];
  addCustomFlashcards: (
    drafts: Array<{front: string; back: string; thirdLang?: string; note?: string; deckName?: string}>
  ) => number;
  updateCustomFlashcard: (
    id: string,
    patch: Partial<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note' | 'deckName' | 'mastered'>>
  ) => void;
  batchUpdateCustomFlashcards: (
    updates: Array<{
      id: string;
      patch: Partial<Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note' | 'deckName' | 'mastered'>>;
    }>
  ) => number;
  removeCustomFlashcard: (id: string) => void;
  recordCustomFlashcardReview: (id: string, gradeOrBool: AnkiGrade | boolean) => void;
  recordCustomFlashcardGameResult: (cardId: string, correct: boolean, gameId: MiniGameId) => void;
  clearCustomFlashcards: (deckName?: string) => void;
  gameStats: Record<MiniGameId, GameStat>;
  friends: FriendRecord[];
  annotations: Record<string, VerseAnnotation>;
  circles: ReadingCircle[];
  toughWords: ToughWordEntry[];
  recordWordLookup: (params: {
    word: string;
    stressed: string;
    verseRef: string;
    hint?: string;
    strongs?: string;
  }) => void;
  removeToughWord: (word: string) => void;
  importToughWordsToSrs: () => number;
  toasts: ToastMsg[];
  levelUpEvent: LevelUpEvent | null;
  dismissLevelUpEvent: () => void;
  notify: (text: string, tone?: 'info' | 'success' | 'gold') => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateDisplayName: (name: string) => void;
  updateAvatar: (avatar: AvatarConfig) => void;
  awardXp: (amount: number, reason?: string, talentsBonus?: number) => void;
  claimAchievement: (achievementId: string) => void;
  claimDailyQuest: (questId: string) => void;
  unlockAvatarItemWithTalents: (itemId: string) => boolean;
  buyGraceShieldWithTalents: () => boolean;
  recordCombo: (combo: number) => void;
  recordPerfectLesson: () => void;
  completeCourseRound: (nodeId: string, roundIndex: number, xpEarned: number) => void;
  claimNodeChest: (nodeId: string, rewardType: string, rewardId: string) => void;
  claimMilestoneChest: (milestoneId: string, bonusXp: number) => void;
  completeDailyManna: (xpEarned: number) => void;
  savePlacementLevel: (level: CEFRLevel) => void;
  completeJourneyDay: (journeyId: string, dayNum: number, xpEarned: number) => void;
  toggleArtifact3D: (artifactId: Artifact3DId) => void;
  recordGameResult: (gameId: MiniGameId, score: number, xpEarned: number) => void;
  markDailyMixDone: () => void;
  addMistake: (item: Omit<MistakeItem, 'id' | 'correctCount' | 'createdAt' | 'lastAttemptAt'>) => void;
  resolveMistakeAttempt: (id: string, isCorrect: boolean) => void;
  addOrUpdateSrsCard: (params: {
    id: string;
    type: 'verse' | 'word';
    frontRu: string;
    backTranslation: string;
    contextRef?: string;
    strongs?: string;
  }) => void;
  reviewSrsCard: (id: string, quality: SrsQuality) => void;
  saveVerseAnnotation: (params: {
    coordKey: string;
    book: number;
    chapter: number;
    verse: number;
    highlight?: HighlightColor | null;
    note?: string;
    favorite?: boolean;
  }) => void;
  removeVerseAnnotation: (coordKey: string) => void;
  createReadingCircle: (name: string, focusTheme: string) => ReadingCircle;
  joinReadingCircle: (code: string) => boolean;
  logCircleProgress: (circleId: string) => void;
  sendCircleEncouragement: (circleId: string, memberUid: string, type: EncouragementType) => void;
  sendFriendEncouragement: (friendName: string, type: EncouragementType) => void;
  sendFriendRequest: (code: string) => Promise<void>;
  acceptFriend: (uid: string) => void;
  removeFriend: (uid: string) => void;
  readerTarget: {bookId: number; chapter: number; verse?: number} | null;
  jumpToBibleChapter: (bookId: number, chapter: number, verse?: number) => void;
  clearReaderTarget: () => void;
  updateLastReadPosition: (bookId: number, chapter: number, verse: number) => void;
  handleGoogleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  isCloudEnabled: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

const LAST_ACTIVE_TAB_KEY = 'slovo_active_tab_v1';
const VALID_APP_TABS: AppTab[] = [
  'course',
  'reader',
  'cards',
  'map',
  'games',
  'profile',
  'friends',
  'updates',
  'settings',
];

function readSavedActiveTab(): AppTab {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LAST_ACTIVE_TAB_KEY) as AppTab | null;
      if (saved && VALID_APP_TABS.includes(saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage error
  }
  return 'reader';
}

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTabRaw] = useState<AppTab>(() => {
    const initial = readSavedActiveTab();
    if (initial === 'friends' || initial === 'updates' || initial === 'settings') {
      return 'profile';
    }
    return initial;
  });
  const [profileSection, setProfileSection] = useState<ProfileSection>(() => {
    const initial = readSavedActiveTab();
    if (initial === 'friends') return 'fellowship';
    if (initial === 'updates' || initial === 'settings') return 'settings';
    return 'overview';
  });
  const [profile, setProfile] = useState<UserProfile>(createFreshProfile);

  const setActiveTab = useCallback((tab: AppTab) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LAST_ACTIVE_TAB_KEY, tab);
      }
    } catch {
      // Ignore storage error
    }
    if (tab === 'friends') {
      setProfileSection('fellowship');
      setActiveTabRaw('profile');
      return;
    }
    if (tab === 'updates' || tab === 'settings') {
      setProfileSection('settings');
      setActiveTabRaw('profile');
      return;
    }
    if (tab === 'profile') {
      setProfileSection('overview');
    }
    setActiveTabRaw(tab);
  }, []);
  const [settings, setSettings] = useState<AppSettings>(() => readCachedSettingsSync() ?? DEFAULT_SETTINGS);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [srsCards, setSrsCards] = useState<SrsCard[]>([]);
  const [customFlashcards, setCustomFlashcards] = useState<CustomFlashcard[]>([]);
  const [gameStats, setGameStats] = useState<Record<MiniGameId, GameStat>>({} as Record<MiniGameId, GameStat>);
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [annotations, setAnnotations] = useState<Record<string, VerseAnnotation>>({});
  const [circles, setCircles] = useState<ReadingCircle[]>([]);
  const [toughWords, setToughWords] = useState<ToughWordEntry[]>(() => {
    try {
      const raw = localStorage.getItem('slovo_tough_words_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [levelUpEvent, setLevelUpEvent] = useState<LevelUpEvent | null>(null);
  const [readerTarget, setReaderTarget] = useState<{bookId: number; chapter: number; verse?: number} | null>(null);
  const dismissLevelUpEvent = useCallback(() => setLevelUpEvent(null), []);

  const syncTimer = useRef<number | null>(null);
  const pendingSyncProfileRef = useRef<UserProfile | null>(null);
  const latestProfileRef = useRef<UserProfile>(profile);
  latestProfileRef.current = profile;
  const latestCustomFlashcardsRef = useRef<CustomFlashcard[]>(customFlashcards);
  latestCustomFlashcardsRef.current = customFlashcards;
  const latestMistakesRef = useRef<MistakeItem[]>(mistakes);
  latestMistakesRef.current = mistakes;
  const latestSrsCardsRef = useRef<SrsCard[]>(srsCards);
  latestSrsCardsRef.current = srsCards;
  const latestFriendsRef = useRef<FriendRecord[]>(friends);
  latestFriendsRef.current = friends;
  const latestAnnotationsRef = useRef<Record<string, VerseAnnotation>>(annotations);
  latestAnnotationsRef.current = annotations;
  const latestCirclesRef = useRef<ReadingCircle[]>(circles);
  latestCirclesRef.current = circles;
  const latestGameStatsRef = useRef<Record<MiniGameId, GameStat>>(gameStats);
  latestGameStatsRef.current = gameStats;
  const latestSyncExtrasRef = useRef<{
    gameStats: GameStat[];
    mistakes: MistakeItem[];
    srsCards: SrsCard[];
    settings: AppSettings;
  }>({gameStats: [], mistakes: [], srsCards: [], settings});
  latestSyncExtrasRef.current = {
    gameStats: Object.values(gameStats),
    mistakes,
    srsCards,
    settings,
  };

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'gold' = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-2), {id, text, tone}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    void loadRussianStressDictionary();
    (async () => {
      try {
        const [p, s, m, cards, customCards, stats, fr, annRows, circleRows] = await Promise.all([
          loadStoredProfile().catch(() => null),
          loadStoredSettings().catch(() => null),
          db.mistakes.toArray().catch(() => [] as MistakeItem[]),
          db.srsCards.toArray().catch(() => [] as SrsCard[]),
          db.customFlashcards.toArray().catch(() => [] as CustomFlashcard[]),
          db.gameStats.toArray().catch(() => [] as GameStat[]),
          db.friends.toArray().catch(() => [] as FriendRecord[]),
          db.annotations.toArray().catch(() => [] as VerseAnnotation[]),
          db.readingCircles.toArray().catch(() => [] as ReadingCircle[]),
        ]);

      const today = getTodayKey();
      const fresh = createFreshProfile();
      const baseProfile: UserProfile = p
        ? {
            ...fresh,
            ...p,
            talents: typeof p.talents === 'number' ? p.talents : 120,
            unlockedAvatarItems: Array.from(
              new Set([...(p.unlockedAvatarItems ?? []), ...FREE_STARTER_AVATAR_IDS])
            ),
            claimedAchievements: p.claimedAchievements ?? [],
            claimedDailyQuests: p.claimedDailyQuests ?? {},
            stats: {
              lessonsCompleted: p.stats?.lessonsCompleted ?? 0,
              audioPlayed: p.stats?.audioPlayed ?? 0,
              gamesPlayed: p.stats?.gamesPlayed ?? 0,
              perfectLessons: p.stats?.perfectLessons ?? 0,
              maxCombo: p.stats?.maxCombo ?? 0,
              chaptersRead: p.stats?.chaptersRead ?? 0,
            },
            nodeLastPracticedAt: p.nodeLastPracticedAt ?? {},
            dailyMannaCompletedDate: p.dailyMannaCompletedDate ?? null,
            placementLevel: p.placementLevel ?? null,
            journeyProgress: p.journeyProgress ?? {},
          }
        : fresh;

      if (baseProfile.displayName === 'Странник Слова') {
        baseProfile.displayName = 'Faithful Pilgrim';
      }
      if (baseProfile.todayDate !== today) {
        baseProfile.todayDate = today;
        baseProfile.todayXp = 0;
      }

      const mergedSettings = pickNewerSettings(readCachedSettingsSync(), s);

      setProfile(baseProfile);
      setSettings(mergedSettings);
      writeCachedSettingsSync(mergedSettings);
      setSoundEffectsEnabled(mergedSettings.soundEffects);
      setMistakes(m);
      setSrsCards(cards);
      setCustomFlashcards(customCards.sort((a, b) => b.createdAt - a.createdAt));

      void ensureDefaultFlashcardBundleSeeded(customCards, async (toPersist) => {
        await db.customFlashcards.bulkPut(toPersist).catch(() => {});
      }).then((seededList) => {
        if (seededList) {
          setCustomFlashcards((prev) => {
            const merged = new Map<string, CustomFlashcard>();
            for (const item of seededList) merged.set(item.id, item);
            for (const item of prev) merged.set(item.id, item);
            return Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
          });
        }
      });

      const statMap = {} as Record<MiniGameId, GameStat>;
      for (const st of stats) statMap[st.gameId] = st;
      setGameStats(statMap);

      const annMap: Record<string, VerseAnnotation> = {};
      for (const a of annRows) annMap[a.coordKey] = a;
      setAnnotations(annMap);

      if (fr.length === 0) {
        await db.friends.bulkPut(DEMO_COMPANIONS);
        setFriends(DEMO_COMPANIONS);
      } else {
        setFriends(fr);
      }

      if (circleRows.length === 0) {
        const seedCircle = createDefaultCircle(baseProfile.displayName);
        await db.readingCircles.put(seedCircle).catch(() => {});
        setCircles([seedCircle]);
      } else {
        setCircles(circleRows);
      }

        if (!p) await saveStoredProfile(baseProfile).catch(() => {});
        await saveStoredSettings(mergedSettings).catch(() => {});
      } catch {
        // Fallback safely to cached/default state if IndexedDB is restricted (e.g. Safari Private mode)
        const cached = readCachedSettingsSync() ?? sanitizeAppSettings(null);
        setSettings(cached);
        setSoundEffectsEnabled(cached.soundEffects);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    root.dir = 'ltr';
    root.lang = settings.uiLang;
    root.dataset.uiScale = settings.uiScale ?? 'normal';
    setSoundEffectsEnabled(settings.soundEffects);
  }, [settings.theme, settings.uiLang, settings.uiScale, settings.soundEffects]);

  const t = useCallback((key: I18nKey) => translate(settings.uiLang, key), [settings.uiLang]);

  // Ambient sanctuary audio lifecycle
  useEffect(() => {
    if (!ready) return;
    if (settings.ambientSound === 'off') {
      stopAmbientSound();
    } else {
      startAmbientSound(settings.ambientSound, settings.ambientVolume);
    }
  }, [ready, settings.ambientSound]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (settings.ambientSound !== 'off') {
      setAmbientVolume(settings.ambientVolume);
    }
  }, [settings.ambientVolume, settings.ambientSound]);

  useEffect(() => {
    return () => {
      stopAmbientSound();
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const unsubAuth = subscribeAuthChanges(async (fbUser) => {
      if (!fbUser) return;

      testFirestoreConnection().catch(() => {});

      try {
        const cloud = await loadStateFromFirestore(fbUser.uid);
        const mergedCloudSettings = pickNewerSettings(
          latestSyncExtrasRef.current.settings,
          cloud?.settings
        );
        if (mergedCloudSettings.settingsUpdatedAt !== latestSyncExtrasRef.current.settings.settingsUpdatedAt || cloud?.settings) {
          latestSyncExtrasRef.current = {...latestSyncExtrasRef.current, settings: mergedCloudSettings};
          setSettings(mergedCloudSettings);
          writeCachedSettingsSync(mergedCloudSettings);
          await saveStoredSettings(mergedCloudSettings);
          setSoundEffectsEnabled(mergedCloudSettings.soundEffects);
        }
        const liveProfile = latestProfileRef.current;
        const bestReadRef = pickNewerLastReadRef(
          pickNewerLastReadRef(
            liveProfile.lastReadRef,
            typeof localStorage !== 'undefined' ? localStorage.getItem('slovo_last_read_ref') : null
          ),
          cloud?.profile?.lastReadRef
        );
        if (bestReadRef && typeof localStorage !== 'undefined') {
          try {
            localStorage.setItem('slovo_last_read_ref', bestReadRef);
          } catch {
            // Ignore
          }
        }
        if (cloud?.profile && (cloud.profile.xp ?? 0) >= liveProfile.xp) {
          const merged: UserProfile = {
            ...liveProfile,
            ...cloud.profile,
            uid: fbUser.uid,
            isGuest: false,
            email: fbUser.email ?? undefined,
            displayName: fbUser.displayName || cloud.profile.displayName || liveProfile.displayName,
            avatar: cloud.profile.avatar ?? liveProfile.avatar,
            nodeLastPracticedAt: liveProfile.nodeLastPracticedAt ?? {},
            dailyMannaCompletedDate: liveProfile.dailyMannaCompletedDate ?? null,
            placementLevel: liveProfile.placementLevel ?? null,
            journeyProgress: liveProfile.journeyProgress ?? {},
            lastReadRef: bestReadRef,
            updatedAt: Date.now(),
          };
          setProfile(merged);
          await saveStoredProfile(merged);
          if (cloud.srsCards) {
            await db.srsCards.bulkPut(cloud.srsCards);
            setSrsCards(cloud.srsCards);
          }
          if (cloud.mistakes) {
            await db.mistakes.bulkPut(cloud.mistakes);
            setMistakes(cloud.mistakes);
          }
          if (mergedCloudSettings.settingsUpdatedAt > (cloud.settings?.settingsUpdatedAt ?? 0)) {
            syncStateToFirestore({
              uid: merged.uid,
              profile: merged,
              gameStats: cloud.gameStats ?? Object.values(gameStats),
              mistakes: cloud.mistakes ?? mistakes,
              srsCards: cloud.srsCards ?? srsCards,
              settings: mergedCloudSettings,
            }).catch(() => {});
          }
          notify('Cloud progress synced seamlessly', 'success');
        } else {
          setProfile((prev) => {
            const upgraded: UserProfile = {
              ...prev,
              uid: fbUser.uid,
              isGuest: false,
              email: fbUser.email ?? undefined,
              displayName: fbUser.displayName || prev.displayName,
              lastReadRef: pickNewerLastReadRef(prev.lastReadRef, bestReadRef),
            };
            saveStoredProfile(upgraded);
            syncStateToFirestore({
              uid: upgraded.uid,
              profile: upgraded,
              gameStats: Object.values(gameStats),
              mistakes,
              srsCards,
              settings: mergedCloudSettings,
            }).catch(() => {});
            return upgraded;
          });
        }
        // Always union-merge permanent custom flashcards between local IndexedDB and Firestore account
        try {
          const [localCards, cloudCards] = await Promise.all([
            db.customFlashcards.toArray().catch(() => [] as CustomFlashcard[]),
            loadCustomFlashcardsFromFirestore(fbUser.uid),
          ]);
          const byId = new Map<string, CustomFlashcard>();
          const byPair = new Set<string>();
          for (const cc of cloudCards) {
            byId.set(cc.id, cc);
            byPair.add(`${(cc.deckName ?? '').toLowerCase()}::${cc.front.toLowerCase()}::${cc.back.toLowerCase()}`);
          }
          const toPushCloud: CustomFlashcard[] = [];
          for (const lc of localCards) {
            const pairKey = `${(lc.deckName ?? '').toLowerCase()}::${lc.front.toLowerCase()}::${lc.back.toLowerCase()}`;
            const existingCloud = byId.get(lc.id);
            const pushAllowed = !isUntouchedBuiltInCard(lc);
            if (existingCloud) {
              if (lc.updatedAt > existingCloud.updatedAt) {
                byId.set(lc.id, lc);
                if (pushAllowed) toPushCloud.push(lc);
              }
            } else if (!byPair.has(pairKey)) {
              byId.set(lc.id, lc);
              byPair.add(pairKey);
              if (pushAllowed) toPushCloud.push(lc);
            }
          }
          const mergedCustom = Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
          if (mergedCustom.length > 0) {
            await db.customFlashcards.bulkPut(mergedCustom).catch(() => {});
          }
          setCustomFlashcards(mergedCustom);
          if (toPushCloud.length > 0) {
            upsertCustomFlashcardsToFirestore(fbUser.uid, toPushCloud).catch(() => {});
          }
        } catch {
          // Non-blocking sync for custom flashcards
        }
      } catch {
        // Keep working smoothly with local IndexedDB cache
      }
    });

    return () => {
      unsubAuth();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Spark free-tier protection: only attach real-time friend request listener when signed in,
  // viewing the Fellowship section inside Profile, and page is visible (zero idle background reads!).
  useEffect(() => {
    if (!isFirebaseConfigured || profile.isGuest || !(activeTab === 'profile' && profileSection === 'fellowship')) return;
    let unsub: (() => void) | null = null;

    const attach = () => {
      if (document.visibilityState !== 'visible' || unsub) return;
      unsub = subscribeIncomingFriendRequests(profile.uid, (reqs) => {
        if (reqs.length === 0) return;
        const current = latestFriendsRef.current;
        const newRecords: FriendRecord[] = [];
        for (const r of reqs) {
          if (!current.some((f) => f.uid === r.fromUid) && !newRecords.some((f) => f.uid === r.fromUid)) {
            newRecords.push({
              uid: r.fromUid,
              friendCode: r.fromCode,
              displayName: r.fromName,
              xp: 0,
              streak: 0,
              avatar: DEFAULT_AVATAR,
              status: 'incoming',
              requestId: r.requestId,
              updatedAt: Date.now(),
            });
          }
        }
        if (newRecords.length === 0) return;
        db.friends.bulkPut(newRecords).catch(() => {});
        setFriends((prev) => {
          const filtered = newRecords.filter((rec) => !prev.some((f) => f.uid === rec.uid));
          return filtered.length > 0 ? [...filtered, ...prev] : prev;
        });
      });
    };

    const detach = () => {
      unsub?.();
      unsub = null;
    };

    attach();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') attach();
      else detach();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      detach();
    };
  }, [activeTab, profileSection, profile.isGuest, profile.uid]);

  // Live multi-device Bible reading bookmark sync (phone <-> PC) when signed in & tab visible
  useEffect(() => {
    if (!isFirebaseConfigured || profile.isGuest || !profile.uid) return;
    let unsub: (() => void) | null = null;
    const attach = () => {
      if (document.visibilityState !== 'visible' || unsub) return;
      unsub = subscribeUserLastReadRef(
        profile.uid,
        (remoteRaw) => {
          const parsedRemote = parseLastReadRef(remoteRaw);
          if (!parsedRemote) return;
          setProfile((prev) => {
            const parsedLocal = parseLastReadRef(prev.lastReadRef);
            if (parsedLocal && parsedLocal.updatedAt >= parsedRemote.updatedAt) {
              return prev;
            }
            try {
              localStorage.setItem('slovo_last_read_ref', remoteRaw);
            } catch {
              // Ignore
            }
            const updated: UserProfile = {...prev, lastReadRef: remoteRaw, updatedAt: Date.now()};
            saveStoredProfile(updated);
            return updated;
          });
        },
        (remoteSettings) => {
          const remoteClean = sanitizeAppSettings(remoteSettings);
          setSettings((prev) => {
            if (remoteClean.settingsUpdatedAt <= prev.settingsUpdatedAt) {
              return prev;
            }
            writeCachedSettingsSync(remoteClean);
            saveStoredSettings(remoteClean);
            setSoundEffectsEnabled(remoteClean.soundEffects);
            latestSyncExtrasRef.current = {
              ...latestSyncExtrasRef.current,
              settings: remoteClean,
            };
            return remoteClean;
          });
        }
      );
    };
    const detach = () => {
      unsub?.();
      unsub = null;
    };
    attach();
    const onVis = () => {
      if (document.visibilityState === 'visible') attach();
      else detach();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      detach();
    };
  }, [profile.isGuest, profile.uid]);

  const flushPendingCloudSync = useCallback(() => {
    const pending = pendingSyncProfileRef.current;
    if (!pending || !isFirebaseConfigured || pending.isGuest) return;
    pendingSyncProfileRef.current = null;
    if (syncTimer.current) {
      window.clearTimeout(syncTimer.current);
      syncTimer.current = null;
    }
    const extras = latestSyncExtrasRef.current;
    syncStateToFirestore({
      uid: pending.uid,
      profile: pending,
      gameStats: extras.gameStats,
      mistakes: extras.mistakes,
      srsCards: extras.srsCards,
      settings: extras.settings,
    }).catch(() => {});
  }, []);

  // Flush any coalesced cloud write when the user switches apps or closes the tab (Safari-safe pagehide!)
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushPendingCloudSync();
    };
    const onPageHide = () => flushPendingCloudSync();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [flushPendingCloudSync]);

  const scheduleCloudSync = useCallback(
    (nextProfile: UserProfile, delayMs = 8000) => {
      if (!isFirebaseConfigured || nextProfile.isGuest) return;
      pendingSyncProfileRef.current = nextProfile;
      if (syncTimer.current) window.clearTimeout(syncTimer.current);
      // Coalesce burst updates (lessons, XP ticks, sliders) into 1 Spark write
      syncTimer.current = window.setTimeout(() => {
        flushPendingCloudSync();
      }, delayMs);
    },
    [flushPendingCloudSync]
  );

  const persistProfile = useCallback(
    (updater: (prev: UserProfile) => UserProfile): UserProfile => {
      const prev = latestProfileRef.current;
      const next = {...updater(prev), updatedAt: Date.now()};
      const {level} = getLevelInfo(next.xp);
      const unlocked = new Set([...(next.unlockedAvatarItems ?? []), ...FREE_STARTER_AVATAR_IDS]);
      for (const item of AVATAR_CATALOG) {
        if (item.unlockLevel && level >= item.unlockLevel) unlocked.add(item.id);
      }
      next.unlockedAvatarItems = Array.from(unlocked);
      latestProfileRef.current = next;
      setProfile(next);
      saveStoredProfile(next).catch(() => {});
      scheduleCloudSync(next);
      return next;
    },
    [scheduleCloudSync]
  );

  useEffect(() => {
    setAudioPlayedListener(() => {
      persistProfile((prev) => ({
        ...prev,
        stats: {
          lessonsCompleted: prev.stats?.lessonsCompleted ?? 0,
          audioPlayed: (prev.stats?.audioPlayed ?? 0) + 1,
          gamesPlayed: prev.stats?.gamesPlayed ?? 0,
          perfectLessons: prev.stats?.perfectLessons ?? 0,
          maxCombo: prev.stats?.maxCombo ?? 0,
          chaptersRead: prev.stats?.chaptersRead ?? 0,
        },
      }));
    });
    return () => setAudioPlayedListener(null);
  }, [persistProfile]);

  useEffect(() => {
    setSpeechIssueListener((reason) => {
      const uiLang = latestSyncExtrasRef.current.settings.uiLang;
      if (reason === 'no-voice') {
        notify(
          pickL(
            uiLang,
            'No sound? Check device volume or install a Russian voice in Settings.',
            'Нет звука? Включите громкость на телефоне или проверьте русский голос в настройках.',
            '听不到声音？请调大设备音量或在系统设置中开启俄语语音包。'
          ),
          'gold'
        );
      } else {
        notify(
          pickL(
            uiLang,
            'No sound detected — turn up volume & switch off Silent Mode to hear Russian audio.',
            'Нет звука — включите звук и выключите беззвучный режим на телефоне.',
            '当前处于静音或无声状态 — 请调大手机音量并关闭静音模式。'
          ),
          'gold'
        );
      }
    });
    return () => setSpeechIssueListener(null);
  }, [notify]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = sanitizeAppSettings({
          ...prev,
          ...patch,
          settingsUpdatedAt: Date.now(),
        });
        writeCachedSettingsSync(next);
        saveStoredSettings(next);
        latestSyncExtrasRef.current = {...latestSyncExtrasRef.current, settings: next};
        return next;
      });
      if (!latestProfileRef.current.isGuest) {
        scheduleCloudSync(latestProfileRef.current, 1800);
      }
    },
    [scheduleCloudSync]
  );

  const updateDisplayName = useCallback(
    (name: string) => {
      const trimmed = name.trim().slice(0, 80);
      if (!trimmed) return;
      persistProfile((p) => ({...p, displayName: trimmed}));
    },
    [persistProfile]
  );

  const updateAvatar = useCallback(
    (avatar: AvatarConfig) => {
      persistProfile((p) => ({...p, avatar}));
    },
    [persistProfile]
  );

  const awardXp = useCallback(
    (amount: number, reason?: string, talentsBonus = 0) => {
      if (amount <= 0 && talentsBonus <= 0) return;
      const today = getTodayKey();
      const prev = latestProfileRef.current;
      const oldLevel = getLevelInfo(prev.xp).level;
      const {updated, usedShields} = applyStreakActivity(prev, today);
      const nextXp = updated.xp + amount;
      const newInfo = getLevelInfo(nextXp);
      const levelUpBonus = newInfo.level > oldLevel ? 50 * (newInfo.level - oldLevel) : 0;
      let levelUpPayload: LevelUpEvent | null = null;
      if (newInfo.level > oldLevel) {
        const newlyUnlocked = AVATAR_CATALOG.filter(
          (it) =>
            it.unlockLevel &&
            it.unlockLevel > oldLevel &&
            it.unlockLevel <= newInfo.level &&
            !prev.unlockedAvatarItems.includes(it.id)
        );
        levelUpPayload = {
          level: newInfo.level,
          rankTitleRu: newInfo.rank.titleRu,
          rankTitleEn: newInfo.rank.titleEn,
          rankColor: newInfo.rank.badgeColor,
          talentsBonus: levelUpBonus,
          newlyUnlocked,
        };
      }
      const todayXp = updated.todayDate === today ? updated.todayXp + amount : amount;

      persistProfile(() => ({
        ...updated,
        xp: nextXp,
        todayXp,
        todayDate: today,
        talents: (updated.talents ?? 120) + talentsBonus + levelUpBonus,
      }));

      if (levelUpPayload) {
        setLevelUpEvent(levelUpPayload);
        playLessonCompleteFanfare();
        fireLessonConfetti();
      } else if (usedShields > 0) {
        notify(`Grace Shield protected your streak (${usedShields}d)`, 'gold');
      } else if (reason) {
        const tLabel = talentsBonus > 0 ? ` · +${talentsBonus} Талантов` : '';
        notify(`+${amount} XP${tLabel} · ${reason}`, 'success');
      }
    },
    [persistProfile, notify]
  );

  const claimAchievement = useCallback(
    (achievementId: string) => {
      const def = ACHIEVEMENTS_CATALOG.find((a) => a.id === achievementId);
      if (!def) return;
      const prev = latestProfileRef.current;
      const list = prev.claimedAchievements ?? [];
      if (list.includes(achievementId)) return;
      persistProfile((cur) => ({
        ...cur,
        claimedAchievements: [...(cur.claimedAchievements ?? []), achievementId],
      }));
      playChestOpenSound();
      fireLessonConfetti();
      awardXp(def.xpReward, `Достижение: ${def.titleRu}`, def.talentReward);
    },
    [persistProfile, awardXp]
  );

  const claimDailyQuest = useCallback(
    (questId: string) => {
      const today = getTodayKey();
      const quests = getDailyQuestsForDate(today);
      const def = quests.find((q) => q.id === questId);
      if (!def) return;
      const prev = latestProfileRef.current;
      const claimedMap = prev.claimedDailyQuests ?? {};
      const todayClaimed = claimedMap[today] ?? [];
      if (todayClaimed.includes(questId)) return;
      persistProfile((cur) => {
        const curMap = cur.claimedDailyQuests ?? {};
        const curDay = curMap[today] ?? [];
        return {
          ...cur,
          claimedDailyQuests: {
            ...curMap,
            [today]: [...curDay, questId],
          },
        };
      });
      playChestOpenSound();
      fireLessonConfetti();
      awardXp(def.xpReward, `Задание дня: ${def.titleRu}`, def.talentReward);
    },
    [persistProfile, awardXp]
  );

  const unlockAvatarItemWithTalents = useCallback(
    (itemId: string): boolean => {
      const item = AVATAR_CATALOG.find((i) => i.id === itemId);
      if (!item) return false;
      const cost = item.talentCost ?? 40;
      const prev = latestProfileRef.current;
      if (prev.unlockedAvatarItems.includes(itemId)) {
        playChestOpenSound();
        notify(`Открыт предмет «${item.nameRu}»!`, 'gold');
        return true;
      }
      const curTalents = prev.talents ?? 0;
      if (curTalents < cost) {
        notify(`Нужно ${cost} Талантов для открытия`, 'info');
        return false;
      }
      persistProfile((cur) => ({
        ...cur,
        talents: (cur.talents ?? 0) - cost,
        unlockedAvatarItems: [...cur.unlockedAvatarItems, itemId],
      }));
      playChestOpenSound();
      notify(`Открыт предмет «${item.nameRu}»!`, 'gold');
      return true;
    },
    [persistProfile, notify]
  );

  const buyGraceShieldWithTalents = useCallback((): boolean => {
    const cost = 50;
    const prev = latestProfileRef.current;
    if (prev.graceShields >= 5 || (prev.talents ?? 0) < cost) {
      notify('Нужно 50 Талантов (и меньше 5 щитов)', 'info');
      return false;
    }
    persistProfile((cur) => ({
      ...cur,
      talents: (cur.talents ?? 0) - cost,
      graceShields: Math.min(5, cur.graceShields + 1),
    }));
    playChestOpenSound();
    notify('Приобретён Щит Благодати (+1)!', 'gold');
    return true;
  }, [persistProfile, notify]);

  const recordCombo = useCallback(
    (combo: number) => {
      if (combo <= 0) return;
      persistProfile((prev) => ({
        ...prev,
        stats: {
          lessonsCompleted: prev.stats?.lessonsCompleted ?? 0,
          audioPlayed: prev.stats?.audioPlayed ?? 0,
          gamesPlayed: prev.stats?.gamesPlayed ?? 0,
          perfectLessons: prev.stats?.perfectLessons ?? 0,
          maxCombo: Math.max(prev.stats?.maxCombo ?? 0, combo),
          chaptersRead: prev.stats?.chaptersRead ?? 0,
        },
      }));
    },
    [persistProfile]
  );

  const recordPerfectLesson = useCallback(() => {
    persistProfile((prev) => ({
      ...prev,
      stats: {
        lessonsCompleted: prev.stats?.lessonsCompleted ?? 0,
        audioPlayed: prev.stats?.audioPlayed ?? 0,
        gamesPlayed: prev.stats?.gamesPlayed ?? 0,
        perfectLessons: (prev.stats?.perfectLessons ?? 0) + 1,
        maxCombo: prev.stats?.maxCombo ?? 0,
        chaptersRead: prev.stats?.chaptersRead ?? 0,
      },
    }));
  }, [persistProfile]);

  const completeCourseRound = useCallback(
    (nodeId: string, roundIndex: number, xpEarned: number) => {
      playLessonCompleteFanfare();
      trackLearningEvent('lesson_complete', {nodeId, lessonIndex: roundIndex + 1, xpEarned});
      persistProfile((prev) => {
        const existing = new Set(prev.completedRounds[nodeId] ?? []);
        existing.add(roundIndex);
        return {
          ...prev,
          completedRounds: {
            ...prev.completedRounds,
            [nodeId]: Array.from(existing).sort((a, b) => a - b),
          },
          nodeLastPracticedAt: {
            ...(prev.nodeLastPracticedAt ?? {}),
            [nodeId]: Date.now(),
          },
          stats: {
            lessonsCompleted: (prev.stats?.lessonsCompleted ?? 0) + 1,
            audioPlayed: prev.stats?.audioPlayed ?? 0,
            gamesPlayed: prev.stats?.gamesPlayed ?? 0,
            perfectLessons: prev.stats?.perfectLessons ?? 0,
            maxCombo: prev.stats?.maxCombo ?? 0,
            chaptersRead: prev.stats?.chaptersRead ?? 0,
          },
        };
      });
      // Gently increment user's weekly verse count inside reading circles
      const nextCircles = latestCirclesRef.current.map((c) => ({
        ...c,
        members: c.members.map((m) =>
          m.uid === 'self' ? {...m, weeklyVerses: m.weeklyVerses + 1} : m
        ),
      }));
      latestCirclesRef.current = nextCircles;
      setCircles(nextCircles);
      if (nextCircles.length > 0) {
        db.readingCircles.bulkPut(nextCircles).catch(() => {});
      }
      awardXp(xpEarned, `Lesson ${roundIndex + 1} completed`, 20);
    },
    [persistProfile, awardXp]
  );

  const claimNodeChest = useCallback(
    (nodeId: string, rewardType: string, rewardId: string) => {
      playChestOpenSound();
      trackLearningEvent('chest_claimed', {nodeId, rewardType});
      persistProfile((prev) => {
        if (prev.claimedChests.includes(nodeId)) return prev;
        const unlocked = new Set(prev.unlockedAvatarItems);
        let shields = prev.graceShields;
        if (rewardType === 'grace_shield') {
          shields = Math.min(5, shields + 1);
        } else {
          unlocked.add(rewardId);
        }
        return {
          ...prev,
          graceShields: shields,
          unlockedAvatarItems: Array.from(unlocked),
          claimedChests: [...prev.claimedChests, nodeId],
        };
      });
      awardXp(45, 'Blessing Chest opened', 35);
    },
    [persistProfile, awardXp]
  );

  const claimMilestoneChest = useCallback(
    (milestoneId: string, bonusXp: number) => {
      playChestOpenSound();
      persistProfile((prev) => {
        if (prev.claimedChests.includes(milestoneId)) return prev;
        return {
          ...prev,
          graceShields: Math.min(5, prev.graceShields + 1),
          claimedChests: [...prev.claimedChests, milestoneId],
        };
      });
      awardXp(bonusXp, 'Trail Milestone Blessing + 1 Grace Shield', 40);
    },
    [persistProfile, awardXp]
  );

  const completeDailyManna = useCallback(
    (xpEarned: number) => {
      const today = getTodayKey();
      playLessonCompleteFanfare();
      persistProfile((prev) => ({
        ...prev,
        dailyMannaCompletedDate: today,
      }));
      awardXp(xpEarned, 'Daily Manna completed', 15);
    },
    [persistProfile, awardXp]
  );

  const savePlacementLevel = useCallback(
    (level: CEFRLevel) => {
      persistProfile((prev) => ({
        ...prev,
        placementLevel: level,
      }));
      awardXp(25, `Placement complete · Recommended ${level}`);
    },
    [persistProfile, awardXp]
  );

  const completeJourneyDay = useCallback(
    (journeyId: string, dayNum: number, xpEarned: number) => {
      playLessonCompleteFanfare();
      persistProfile((prev) => {
        const cur = new Set(prev.journeyProgress?.[journeyId] ?? []);
        cur.add(dayNum);
        return {
          ...prev,
          journeyProgress: {
            ...(prev.journeyProgress ?? {}),
            [journeyId]: Array.from(cur).sort((a, b) => a - b),
          },
        };
      });
      awardXp(xpEarned, `Journey Day ${dayNum} complete`);
    },
    [persistProfile, awardXp]
  );

  const toggleArtifact3D = useCallback(
    (artifactId: Artifact3DId) => {
      setSettings((prev) => {
        const current = new Set(prev.equippedArtifacts ?? []);
        if (current.has(artifactId)) current.delete(artifactId);
        else current.add(artifactId);
        const next = sanitizeAppSettings({
          ...prev,
          equippedArtifacts: Array.from(current),
          settingsUpdatedAt: Date.now(),
        });
        writeCachedSettingsSync(next);
        saveStoredSettings(next);
        latestSyncExtrasRef.current = {...latestSyncExtrasRef.current, settings: next};
        return next;
      });
      if (!latestProfileRef.current.isGuest) {
        scheduleCloudSync(latestProfileRef.current, 1800);
      }
    },
    [scheduleCloudSync]
  );

  const recordGameResult = useCallback(
    (gameId: MiniGameId, score: number, xpEarned: number) => {
      trackLearningEvent('mini_game_complete', {gameId, score});
      const prevMap = latestGameStatsRef.current;
      const cur = prevMap[gameId] ?? {gameId, bestScore: 0, plays: 0, lastPlayedAt: 0};
      const updated: GameStat = {
        gameId,
        bestScore: Math.max(cur.bestScore, score),
        plays: cur.plays + 1,
        lastPlayedAt: Date.now(),
      };
      const nextMap = {...prevMap, [gameId]: updated};
      latestGameStatsRef.current = nextMap;
      setGameStats(nextMap);
      db.gameStats.put(updated).catch(() => {});
      persistProfile((prev) => ({
        ...prev,
        stats: {
          lessonsCompleted: prev.stats?.lessonsCompleted ?? 0,
          audioPlayed: prev.stats?.audioPlayed ?? 0,
          gamesPlayed: (prev.stats?.gamesPlayed ?? 0) + 1,
          perfectLessons: prev.stats?.perfectLessons ?? 0,
          maxCombo: prev.stats?.maxCombo ?? 0,
          chaptersRead: prev.stats?.chaptersRead ?? 0,
        },
      }));
      if (xpEarned > 0) awardXp(xpEarned, 'Mini-game complete', 12);
    },
    [awardXp, persistProfile]
  );

  const markDailyMixDone = useCallback(() => {
    playLessonCompleteFanfare();
    const today = getTodayKey();
    persistProfile((p) => ({...p, dailyMixCompletedDate: today}));
    awardXp(60, 'Daily Mix Bonus', 25);
  }, [persistProfile, awardXp]);

  const addMistake = useCallback(
    (item: Omit<MistakeItem, 'id' | 'correctCount' | 'createdAt' | 'lastAttemptAt'>) => {
      const id = `${item.coordKey}:${item.gameId}`;
      const record: MistakeItem = {
        ...item,
        id,
        correctCount: 0,
        createdAt: Date.now(),
        lastAttemptAt: Date.now(),
      };
      db.mistakes.put(record).catch(() => {});
      setMistakes((prev) => [record, ...prev.filter((m) => m.id !== id)]);
    },
    []
  );

  const resolveMistakeAttempt = useCallback(
    (id: string, isCorrect: boolean) => {
      const prev = latestMistakesRef.current;
      const found = prev.find((m) => m.id === id);
      if (!found) return;
      if (isCorrect) {
        const nextCount = found.correctCount + 1;
        if (nextCount >= 2) {
          const nextMistakes = prev.filter((m) => m.id !== id);
          latestMistakesRef.current = nextMistakes;
          setMistakes(nextMistakes);
          db.mistakes.delete(id).catch(() => {});
          const card = createSrsCard({
            id: `verse:${found.coordKey}`,
            type: 'verse',
            frontRu: found.expectedAnswer,
            backTranslation: found.parallelHint,
            contextRef: found.coordKey,
          });
          db.srsCards.put(card).catch(() => {});
          setSrsCards((cards) => [card, ...cards.filter((c) => c.id !== card.id)]);
          notify('Mastered! Moved gently into your SRS deck', 'success');
          awardXp(15);
          return;
        }
        const updated = {...found, correctCount: nextCount, lastAttemptAt: Date.now()};
        const nextMistakes = prev.map((m) => (m.id === id ? updated : m));
        latestMistakesRef.current = nextMistakes;
        setMistakes(nextMistakes);
        db.mistakes.put(updated).catch(() => {});
        awardXp(10);
      } else {
        const updated = {...found, lastAttemptAt: Date.now()};
        const nextMistakes = prev.map((m) => (m.id === id ? updated : m));
        latestMistakesRef.current = nextMistakes;
        setMistakes(nextMistakes);
        db.mistakes.put(updated).catch(() => {});
      }
    },
    [awardXp, notify]
  );

  const addOrUpdateSrsCard = useCallback(
    (params: {
      id: string;
      type: 'verse' | 'word';
      frontRu: string;
      backTranslation: string;
      contextRef?: string;
      strongs?: string;
    }) => {
      const prev = latestSrsCardsRef.current;
      if (!prev.some((c) => c.id === params.id)) {
        const card = createSrsCard(params);
        const next = [card, ...prev];
        latestSrsCardsRef.current = next;
        setSrsCards(next);
        db.srsCards.put(card).catch(() => {});
      }
      notify('Saved to Spaced Repetition (SRS)', 'info');
    },
    [notify]
  );

  const reviewSrsCard = useCallback(
    (id: string, quality: SrsQuality) => {
      const prev = latestSrsCardsRef.current;
      const target = prev.find((c) => c.id === id);
      if (!target) return;
      const updated = scheduleSrsCard(target, quality);
      const next = prev.map((c) => (c.id === id ? updated : c));
      latestSrsCardsRef.current = next;
      setSrsCards(next);
      db.srsCards.put(updated).catch(() => {});
      if (quality >= 3) awardXp(8);
    },
    [awardXp]
  );

  const saveVerseAnnotation = useCallback(
    (params: {
      coordKey: string;
      book: number;
      chapter: number;
      verse: number;
      highlight?: HighlightColor | null;
      note?: string;
      favorite?: boolean;
    }) => {
      const prev = latestAnnotationsRef.current;
      const cur = prev[params.coordKey];
      const next: VerseAnnotation = {
        coordKey: params.coordKey,
        book: params.book,
        chapter: params.chapter,
        verse: params.verse,
        highlight: params.highlight !== undefined ? params.highlight : (cur?.highlight ?? null),
        note: params.note !== undefined ? params.note : (cur?.note ?? ''),
        favorite: params.favorite !== undefined ? params.favorite : (cur?.favorite ?? false),
        updatedAt: Date.now(),
      };
      if (!next.highlight && !next.note.trim() && !next.favorite) {
        const copy = {...prev};
        delete copy[params.coordKey];
        latestAnnotationsRef.current = copy;
        setAnnotations(copy);
        db.annotations.delete(params.coordKey).catch(() => {});
      } else {
        const nextMap = {...prev, [params.coordKey]: next};
        latestAnnotationsRef.current = nextMap;
        setAnnotations(nextMap);
        db.annotations.put(next).catch(() => {});
      }
    },
    []
  );

  const removeVerseAnnotation = useCallback((coordKey: string) => {
    db.annotations.delete(coordKey).catch(() => {});
    setAnnotations((prev) => {
      const copy = {...prev};
      delete copy[coordKey];
      latestAnnotationsRef.current = copy;
      return copy;
    });
  }, []);

  const createReadingCircle = useCallback(
    (name: string, focusTheme: string): ReadingCircle => {
      const cleanName = name.trim().slice(0, 60) || 'Grace Reading Circle';
      const cleanTheme = focusTheme.trim().slice(0, 80) || 'Daily Gospel Reading';
      const inviteCode = `SLV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const circle: ReadingCircle = {
        id: `circle-${Date.now().toString(36)}`,
        name: cleanName,
        inviteCode,
        focusTheme: cleanTheme,
        weeklyVerseGoal: 14,
        createdAt: Date.now(),
        members: [
          {
            uid: 'self',
            displayName: profile.displayName,
            streak: Math.max(1, profile.streak),
            weeklyVerses: 1,
            encouragementsReceived: 0,
          },
        ],
        recentEncouragements: [],
      };
      db.readingCircles.put(circle).catch(() => {});
      setCircles((prev) => [circle, ...prev]);
      notify(`Created circle "${cleanName}" (${inviteCode})`, 'success');
      return circle;
    },
    [profile.displayName, profile.streak, notify]
  );

  const joinReadingCircle = useCallback(
    (rawCode: string): boolean => {
      const code = rawCode.trim().toUpperCase();
      if (code.length < 4) {
        notify('Please enter a valid circle invite code', 'info');
        return false;
      }
      if (circles.some((c) => c.inviteCode === code)) {
        notify('You are already part of this Reading Circle', 'info');
        return false;
      }
      const joined: ReadingCircle = {
        id: `circle-${code.toLowerCase()}`,
        name: `Fellowship Circle · ${code}`,
        inviteCode: code,
        focusTheme: 'Shared Scripture & Russian Practice',
        weeklyVerseGoal: 21,
        createdAt: Date.now(),
        members: [
          {
            uid: 'self',
            displayName: profile.displayName,
            streak: Math.max(1, profile.streak),
            weeklyVerses: 2,
            encouragementsReceived: 1,
          },
          {
            uid: `host-${code}`,
            displayName: `Circle Host (${code.slice(-4)})`,
            streak: 7,
            weeklyVerses: 6,
            encouragementsReceived: 4,
          },
        ],
        recentEncouragements: [
          {
            id: `enc-join-${Date.now()}`,
            fromName: `Circle Host (${code.slice(-4)})`,
            toName: profile.displayName,
            type: 'amen',
            createdAt: Date.now(),
          },
        ],
      };
      db.readingCircles.put(joined).catch(() => {});
      setCircles((prev) => [joined, ...prev]);
      notify(`Joined "${joined.name}"!`, 'success');
      return true;
    },
    [circles, profile.displayName, profile.streak, notify]
  );

  const logCircleProgress = useCallback(
    (circleId: string) => {
      const updatedList: ReadingCircle[] = [];
      let changed = false;
      for (const c of latestCirclesRef.current) {
        if (c.id !== circleId) {
          updatedList.push(c);
          continue;
        }
        changed = true;
        const updated: ReadingCircle = {
          ...c,
          members: c.members.map((m) =>
            m.uid === 'self' ? {...m, weeklyVerses: m.weeklyVerses + 1} : m
          ),
        };
        db.readingCircles.put(updated).catch(() => {});
        updatedList.push(updated);
      }
      if (changed) {
        latestCirclesRef.current = updatedList;
        setCircles(updatedList);
      }
      awardXp(5, 'Reading Circle check-in');
    },
    [awardXp]
  );

  const jumpToBibleChapter = useCallback((bookId: number, chapter: number, verse?: number) => {
    setReaderTarget({bookId, chapter, verse});
    setActiveTab('reader');
  }, [setActiveTab]);

  const clearReaderTarget = useCallback(() => {
    setReaderTarget(null);
  }, []);

  const updateLastReadPosition = useCallback(
    (bookId: number, chapter: number, verse: number) => {
      const prev = latestProfileRef.current;
      const prevParsed = parseLastReadRef(prev.lastReadRef);
      if (
        prevParsed &&
        prevParsed.bookId === bookId &&
        prevParsed.chapter === chapter &&
        prevParsed.verse === verse
      ) {
        return;
      }
      const nextRef = formatLastReadRef(bookId, chapter, verse, Date.now());
      try {
        localStorage.setItem('slovo_last_read_ref', nextRef);
      } catch {
        // Ignore storage error
      }
      const next: UserProfile = {
        ...prev,
        lastReadRef: nextRef,
        updatedAt: Date.now(),
      };
      latestProfileRef.current = next;
      setProfile(next);
      saveStoredProfile(next).catch(() => {});
      scheduleCloudSync(next);
    },
    [scheduleCloudSync]
  );

  const sendCircleEncouragement = useCallback(
    (circleId: string, memberUid: string, type: EncouragementType) => {
      const targetCircle = latestCirclesRef.current.find((c) => c.id === circleId);
      const targetMember = targetCircle?.members.find((m) => m.uid === memberUid);
      if (!targetCircle || !targetMember) return;
      const updatedCircle: ReadingCircle = {
        ...targetCircle,
        members: targetCircle.members.map((m) =>
          m.uid === memberUid ? {...m, encouragementsReceived: m.encouragementsReceived + 1} : m
        ),
        recentEncouragements: [
          {
            id: `enc-${Date.now().toString(36)}`,
            fromName: latestProfileRef.current.displayName,
            toName: targetMember.displayName,
            type,
            createdAt: Date.now(),
          },
          ...targetCircle.recentEncouragements.slice(0, 9),
        ],
      };
      const nextCircles = latestCirclesRef.current.map((c) =>
        c.id === circleId ? updatedCircle : c
      );
      latestCirclesRef.current = nextCircles;
      setCircles(nextCircles);
      db.readingCircles.put(updatedCircle).catch(() => {});
      notify(`Sent "${ENCOURAGEMENT_LABELS[type]}" to ${targetMember.displayName}`, 'gold');
    },
    [notify]
  );

  const sendFriendEncouragement = useCallback(
    (friendName: string, type: EncouragementType) => {
      notify(`Sent "${ENCOURAGEMENT_LABELS[type]}" to ${friendName}`, 'gold');
    },
    [notify]
  );

  const sendFriendRequest = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code || code.length < 6) {
        notify('Please enter a valid friend code (at least 6 characters)', 'info');
        return;
      }
      if (code === profile.friendCode) {
        notify('That is your own friend code!', 'info');
        return;
      }
      if (friends.some((f) => f.friendCode === code)) {
        notify('This learner is already in your friends or requests list', 'info');
        return;
      }

      let cloudMatch: FriendRecord | null = null;
      if (!profile.isGuest) {
        try {
          cloudMatch = await findCloudUserByFriendCode(code);
          if (cloudMatch) {
            const reqId = await sendCloudFriendRequest(profile, cloudMatch.uid);
            if (reqId) cloudMatch.requestId = reqId;
          }
        } catch {
          cloudMatch = null;
        }
      }

      const record: FriendRecord = cloudMatch ?? {
        uid: `local-${code}`,
        friendCode: code,
        displayName: `Friend (${code.slice(-4)})`,
        xp: Math.floor(150 + Math.random() * 500),
        streak: Math.floor(2 + Math.random() * 10),
        avatar: {character: 'char_shepherd', robe: 'robe_linen', frame: 'frame_olive', accessory: 'acc_lamp'},
        status: 'outgoing',
        isDemo: profile.isGuest,
        updatedAt: Date.now(),
      };

      await db.friends.put(record);
      setFriends((prev) => [record, ...prev]);
      notify(`Invitation sent to ${record.displayName}`, 'success');
    },
    [friends, profile, notify]
  );

  const acceptFriend = useCallback(
    (uid: string) => {
      const target = latestFriendsRef.current.find((f) => f.uid === uid);
      if (!target) return;
      if (target.requestId && !latestProfileRef.current.isGuest) {
        acceptCloudFriendRequest(target.requestId).catch(() => {});
      }
      const nextRec: FriendRecord = {...target, status: 'accepted'};
      const nextFriends = latestFriendsRef.current.map((f) => (f.uid === uid ? nextRec : f));
      latestFriendsRef.current = nextFriends;
      setFriends(nextFriends);
      db.friends.put(nextRec).catch(() => {});
      notify('Friend added to your leaderboard!', 'success');
    },
    [notify]
  );

  const removeFriend = useCallback(
    (uid: string) => {
      const target = friends.find((f) => f.uid === uid);
      if (target?.requestId && !profile.isGuest) {
        deleteCloudFriendRequest(target.requestId).catch(() => {});
      }
      db.friends.delete(uid);
      setFriends((prev) => prev.filter((f) => f.uid !== uid));
    },
    [friends, profile.isGuest]
  );

  const handleGoogleSignIn = useCallback(async () => {
    try {
      await signInWithGoogleCloud();
      notify('Signed in with Google', 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not sign in with Google', 'info');
    }
  }, [notify]);

  const handleSignOut = useCallback(async () => {
    flushPendingCloudSync();
    resetFirebaseSyncCache();
    await signOutCloud();
    persistProfile((p) => ({...p, isGuest: true, email: undefined}));
    notify('Switched to local offline mode', 'info');
  }, [flushPendingCloudSync, persistProfile, notify]);

  const recordWordLookup = useCallback(
    (params: {word: string; stressed: string; verseRef: string; hint?: string; strongs?: string}) => {
      const norm = params.word.replace(/\u0301/g, '').trim().toLowerCase();
      if (norm.length < 2 || !/[а-яё]/.test(norm)) return;
      setToughWords((prev) => {
        const existing = prev.find((w) => w.word === norm);
        let next: ToughWordEntry[];
        if (existing) {
          next = prev.map((w) =>
            w.word === norm
              ? {
                  ...w,
                  stressed: params.stressed || w.stressed,
                  count: w.count + 1,
                  lastRef: params.verseRef || w.lastRef,
                  hint: params.hint || w.hint,
                  strongs: params.strongs || w.strongs,
                  lastTappedAt: Date.now(),
                }
              : w
          );
        } else {
          next = [
            {
              word: norm,
              stressed: params.stressed || norm,
              count: 1,
              lastRef: params.verseRef,
              hint: params.hint || '',
              strongs: params.strongs,
              lastTappedAt: Date.now(),
            },
            ...prev,
          ].slice(0, 80);
        }
        next.sort((a, b) => b.count - a.count || b.lastTappedAt - a.lastTappedAt);
        try {
          localStorage.setItem('slovo_tough_words_v1', JSON.stringify(next));
        } catch {
          // Ignore quota error
        }
        return next;
      });
    },
    []
  );

  const removeToughWord = useCallback((word: string) => {
    const norm = word.toLowerCase();
    setToughWords((prev) => {
      const next = prev.filter((w) => w.word !== norm);
      try {
        localStorage.setItem('slovo_tough_words_v1', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const addCustomFlashcards = useCallback(
    (
      drafts: Array<{front: string; back: string; thirdLang?: string; note?: string; deckName?: string}>
    ): number => {
      const now = Date.now();
      const cardDedupKey = (deckName?: string, front?: string, back?: string) =>
        `${(deckName?.trim() || '__default__').toLowerCase()}::${stripStress(front || '').trim().toLowerCase()}::${stripStress(back || '').trim().toLowerCase()}`;
      const currentCards = latestCustomFlashcardsRef.current;
      const existingPairs = new Set(
        currentCards.map((c) => cardDedupKey(c.deckName, c.front, c.back))
      );
      const created: CustomFlashcard[] = [];
      let seq = 0;
      for (const d of drafts) {
        const front = d.front.trim().slice(0, 300);
        const back = d.back.trim().slice(0, 300);
        if (!front || !back) continue;
        const pairKey = cardDedupKey(d.deckName, front, back);
        if (existingPairs.has(pairKey)) continue;
        existingPairs.add(pairKey);
        seq += 1;
        created.push({
          id: `cf_${now.toString(36)}_${seq}_${Math.random().toString(36).slice(2, 7)}`,
          front,
          back,
          thirdLang: d.thirdLang?.trim() ? d.thirdLang.trim().slice(0, 300) : undefined,
          note: d.note?.trim() ? d.note.trim().slice(0, 300) : undefined,
          deckName: d.deckName?.trim() ? d.deckName.trim().slice(0, 140) : undefined,
          correctCount: 0,
          reviewCount: 0,
          mastered: false,
          createdAt: now + seq,
          updatedAt: now + seq,
        });
      }
      if (created.length === 0) return 0;
      const nextCards = [...created.reverse(), ...currentCards];
      latestCustomFlashcardsRef.current = nextCards;
      setCustomFlashcards(nextCards);
      db.customFlashcards.bulkPut(created).catch(() => {});
      const liveUser = latestProfileRef.current;
      if (!liveUser.isGuest && liveUser.uid) {
        upsertCustomFlashcardsToFirestore(liveUser.uid, created).catch(() => {});
      }
      return created.length;
    },
    []
  );

  const updateCustomFlashcard = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note' | 'deckName' | 'mastered'>
      >
    ) => {
      const prev = latestCustomFlashcardsRef.current;
      let updatedCard: CustomFlashcard | null = null;
      const next = prev.map((c) => {
        if (c.id !== id) return c;
        updatedCard = {
          ...c,
          front: patch.front !== undefined ? patch.front.trim().slice(0, 300) || c.front : c.front,
          back: patch.back !== undefined ? patch.back.trim().slice(0, 300) || c.back : c.back,
          thirdLang:
            patch.thirdLang !== undefined
              ? patch.thirdLang.trim()
                ? patch.thirdLang.trim().slice(0, 300)
                : undefined
              : c.thirdLang,
          note: patch.note !== undefined ? (patch.note.trim() ? patch.note.trim().slice(0, 300) : undefined) : c.note,
          deckName:
            patch.deckName !== undefined
              ? patch.deckName.trim()
                ? patch.deckName.trim().slice(0, 140)
                : undefined
              : c.deckName,
          mastered: patch.mastered !== undefined ? patch.mastered : c.mastered,
          updatedAt: Date.now(),
        };
        return updatedCard;
      });
      if (!updatedCard) return;
      latestCustomFlashcardsRef.current = next;
      setCustomFlashcards(next);
      db.customFlashcards.put(updatedCard).catch(() => {});
      const liveUser = latestProfileRef.current;
      if (!liveUser.isGuest && liveUser.uid) {
        upsertCustomFlashcardsToFirestore(liveUser.uid, [updatedCard]).catch(() => {});
      }
    },
    []
  );

  const batchUpdateCustomFlashcards = useCallback(
    (
      updates: Array<{
        id: string;
        patch: Partial<
          Pick<CustomFlashcard, 'front' | 'back' | 'thirdLang' | 'note' | 'deckName' | 'mastered'>
        >;
      }>
    ): number => {
      if (updates.length === 0) return 0;
      const patchMap = new Map(updates.map((u) => [u.id, u.patch]));
      const prev = latestCustomFlashcardsRef.current;
      const changed: CustomFlashcard[] = [];
      const now = Date.now();
      const next = prev.map((c) => {
        const patch = patchMap.get(c.id);
        if (!patch) return c;
        const updated: CustomFlashcard = {
          ...c,
          front: patch.front !== undefined ? patch.front.trim().slice(0, 300) || c.front : c.front,
          back: patch.back !== undefined ? patch.back.trim().slice(0, 300) || c.back : c.back,
          thirdLang:
            patch.thirdLang !== undefined
              ? patch.thirdLang.trim()
                ? patch.thirdLang.trim().slice(0, 300)
                : undefined
              : c.thirdLang,
          note:
            patch.note !== undefined
              ? patch.note.trim()
                ? patch.note.trim().slice(0, 300)
                : undefined
              : c.note,
          deckName:
            patch.deckName !== undefined
              ? patch.deckName.trim()
                ? patch.deckName.trim().slice(0, 140)
                : undefined
              : c.deckName,
          mastered: patch.mastered !== undefined ? patch.mastered : c.mastered,
          updatedAt: now,
        };
        changed.push(updated);
        return updated;
      });
      if (changed.length === 0) return 0;
      latestCustomFlashcardsRef.current = next;
      setCustomFlashcards(next);
      db.customFlashcards.bulkPut(changed).catch(() => {});
      const liveUser = latestProfileRef.current;
      if (!liveUser.isGuest && liveUser.uid) {
        upsertCustomFlashcardsToFirestore(liveUser.uid, changed).catch(() => {});
      }
      return changed.length;
    },
    []
  );

  const removeCustomFlashcard = useCallback((id: string) => {
    db.customFlashcards.delete(id).catch(() => {});
    setCustomFlashcards((prev) => {
      const next = prev.filter((c) => c.id !== id);
      latestCustomFlashcardsRef.current = next;
      return next;
    });
    const liveUser = latestProfileRef.current;
    if (!liveUser.isGuest && liveUser.uid) {
      deleteCustomFlashcardFromFirestore(liveUser.uid, id).catch(() => {});
    }
  }, []);

  const recordCustomFlashcardReview = useCallback(
    (id: string, gradeOrBool: AnkiGrade | boolean) => {
      const grade: AnkiGrade =
        typeof gradeOrBool === 'boolean' ? (gradeOrBool ? 'good' : 'again') : gradeOrBool;
      const knewIt = grade !== 'again';
      const prev = latestCustomFlashcardsRef.current;
      const target = prev.find((c) => c.id === id);
      if (target) {
        const res = applyAnkiReview(target, grade);
        const nextCorrect = knewIt ? target.correctCount + 1 : Math.max(0, target.correctCount - 1);
        const updatedCard: CustomFlashcard = {
          ...target,
          correctCount: nextCorrect,
          reviewCount: target.reviewCount + 1,
          mastered: res.nextPct >= 90,
          updatedAt: Date.now(),
        };
        const next = prev.map((c) => (c.id === id ? updatedCard : c));
        latestCustomFlashcardsRef.current = next;
        setCustomFlashcards(next);
        db.customFlashcards.put(updatedCard).catch(() => {});
        const liveUser = latestProfileRef.current;
        if (!liveUser.isGuest && liveUser.uid) {
          upsertCustomFlashcardsToFirestore(liveUser.uid, [updatedCard]).catch(() => {});
        }
      }
      if (grade === 'easy') awardXp(7);
      else if (grade === 'good') awardXp(5);
      else if (grade === 'hard') awardXp(3);
    },
    [awardXp]
  );

  const recordCustomFlashcardGameResult = useCallback(
    (cardId: string, correct: boolean, gameId: MiniGameId) => {
      if (!cardId) return;
      const prev = latestCustomFlashcardsRef.current;
      const target = prev.find((c) => c.id === cardId);
      if (!target) return;
      const res = applyGameWordOutcome(target, correct, gameId);
      const nextCorrect = correct ? target.correctCount + 1 : target.correctCount;
      const updatedCard: CustomFlashcard = {
        ...target,
        correctCount: nextCorrect,
        reviewCount: target.reviewCount + 1,
        mastered: res.nextPct >= 90,
        updatedAt: Date.now(),
      };
      const next = prev.map((c) => (c.id === cardId ? updatedCard : c));
      latestCustomFlashcardsRef.current = next;
      setCustomFlashcards(next);
      db.customFlashcards.put(updatedCard).catch(() => {});
      const liveUser = latestProfileRef.current;
      if (!liveUser.isGuest && liveUser.uid) {
        upsertCustomFlashcardsToFirestore(liveUser.uid, [updatedCard]).catch(() => {});
      }
    },
    []
  );

  const clearCustomFlashcards = useCallback((deckName?: string) => {
    const currentCards = latestCustomFlashcardsRef.current;
    const toDelete = deckName
      ? currentCards.filter((c) => {
          if (deckName.startsWith('FOLDER:')) {
            return cardMatchesDeckSelection(c, deckName);
          }
          const cleanDeck = c.deckName?.trim() || '';
          if (deckName === '__DEFAULT__' || deckName === 'Общая колода') {
            return !cleanDeck || cleanDeck === 'Общая колода';
          }
          return cleanDeck === deckName;
        })
      : currentCards;
    if (toDelete.length === 0) return;
    const ids = toDelete.map((c) => c.id);
    const idSet = new Set(ids);
    const next = currentCards.filter((c) => !idSet.has(c.id));
    latestCustomFlashcardsRef.current = next;
    setCustomFlashcards(next);
    db.customFlashcards.bulkDelete(ids).catch(() => {});
    const liveUser = latestProfileRef.current;
    if (!liveUser.isGuest && liveUser.uid) {
      for (const id of ids) {
        deleteCustomFlashcardFromFirestore(liveUser.uid, id).catch(() => {});
      }
    }
  }, []);

  const importToughWordsToSrs = useCallback(() => {
    const existingIds = new Set(srsCards.map((c) => c.id));
    let added = 0;
    for (const tw of toughWords.slice(0, 15)) {
      const id = `word:${tw.word}`;
      if (existingIds.has(id)) continue;
      const card = createSrsCard({
        id,
        type: 'word',
        frontRu: tw.stressed,
        backTranslation: tw.hint || tw.lastRef || 'Biblical Russian word',
        contextRef: tw.lastRef,
        strongs: tw.strongs,
      });
      db.srsCards.put(card);
      setSrsCards((prev) => [card, ...prev.filter((c) => c.id !== id)]);
      added++;
    }
    if (added > 0) {
      notify(`Added ${added} tough word(s) to your SRS Review Deck!`, 'success');
    } else {
      notify('All your tough words are already in your SRS Deck.', 'info');
    }
    return added;
  }, [toughWords, srsCards, notify]);

  const authValue = useMemo(
    () => ({
      ready,
      isCloudEnabled: isFirebaseConfigured,
      isGuest: profile.isGuest,
      uid: profile.uid,
      handleGoogleSignIn,
      handleSignOut,
    }),
    [ready, profile.isGuest, profile.uid, handleGoogleSignIn, handleSignOut]
  );

  const settingsValue = useMemo(
    () => ({
      settings,
      activeTab,
      setActiveTab,
      profileSection,
      setProfileSection,
      updateSettings,
      t,
    }),
    [settings, activeTab, setActiveTab, profileSection, updateSettings, t]
  );

  const progressValue = useMemo(
    () => ({
      profile,
      mistakes,
      srsCards,
      gameStats,
      friends,
      annotations,
      circles,
      toughWords,
      awardXp,
      completeCourseRound,
      addOrUpdateSrsCard,
      reviewSrsCard,
      recordGameResult,
      saveVerseAnnotation,
      removeVerseAnnotation,
      updateDisplayName,
      updateAvatar,
      savePlacementLevel,
      completeDailyManna,
      toggleArtifact3D,
      createReadingCircle,
      joinReadingCircle,
      logCircleProgress,
      sendCircleEncouragement,
    }),
    [
      profile,
      mistakes,
      srsCards,
      gameStats,
      friends,
      annotations,
      circles,
      toughWords,
      awardXp,
      completeCourseRound,
      addOrUpdateSrsCard,
      reviewSrsCard,
      recordGameResult,
      saveVerseAnnotation,
      removeVerseAnnotation,
      updateDisplayName,
      updateAvatar,
      savePlacementLevel,
      completeDailyManna,
      toggleArtifact3D,
      createReadingCircle,
      joinReadingCircle,
      logCircleProgress,
      sendCircleEncouragement,
    ]
  );

  const appContextValue = useMemo(
    () => ({
      ready,
      activeTab,
      setActiveTab,
      profileSection,
      setProfileSection,
      profile,
      settings,
      t,
      mistakes,
      srsCards,
      customFlashcards,
      addCustomFlashcards,
      updateCustomFlashcard,
      batchUpdateCustomFlashcards,
      removeCustomFlashcard,
      recordCustomFlashcardReview,
      recordCustomFlashcardGameResult,
      clearCustomFlashcards,
      gameStats,
      friends,
      annotations,
      circles,
      toughWords,
      recordWordLookup,
      removeToughWord,
      importToughWordsToSrs,
      toasts,
      levelUpEvent,
      dismissLevelUpEvent,
      notify,
      updateSettings,
      updateDisplayName,
      updateAvatar,
      awardXp,
      claimAchievement,
      claimDailyQuest,
      unlockAvatarItemWithTalents,
      buyGraceShieldWithTalents,
      recordCombo,
      recordPerfectLesson,
      completeCourseRound,
      claimNodeChest,
      claimMilestoneChest,
      completeDailyManna,
      savePlacementLevel,
      completeJourneyDay,
      toggleArtifact3D,
      recordGameResult,
      markDailyMixDone,
      addMistake,
      resolveMistakeAttempt,
      addOrUpdateSrsCard,
      reviewSrsCard,
      saveVerseAnnotation,
      removeVerseAnnotation,
      createReadingCircle,
      joinReadingCircle,
      logCircleProgress,
      sendCircleEncouragement,
      sendFriendEncouragement,
      sendFriendRequest,
      acceptFriend,
      removeFriend,
      readerTarget,
      jumpToBibleChapter,
      clearReaderTarget,
      updateLastReadPosition,
      handleGoogleSignIn,
      handleSignOut,
      isCloudEnabled: isFirebaseConfigured,
    }),
    [
      ready,
      activeTab,
      setActiveTab,
      profileSection,
      profile,
      settings,
      t,
      mistakes,
      srsCards,
      customFlashcards,
      addCustomFlashcards,
      updateCustomFlashcard,
      batchUpdateCustomFlashcards,
      removeCustomFlashcard,
      recordCustomFlashcardReview,
      recordCustomFlashcardGameResult,
      clearCustomFlashcards,
      gameStats,
      friends,
      annotations,
      circles,
      toughWords,
      recordWordLookup,
      removeToughWord,
      importToughWordsToSrs,
      toasts,
      levelUpEvent,
      dismissLevelUpEvent,
      notify,
      updateSettings,
      updateDisplayName,
      updateAvatar,
      awardXp,
      claimAchievement,
      claimDailyQuest,
      unlockAvatarItemWithTalents,
      buyGraceShieldWithTalents,
      recordCombo,
      recordPerfectLesson,
      completeCourseRound,
      claimNodeChest,
      claimMilestoneChest,
      completeDailyManna,
      savePlacementLevel,
      completeJourneyDay,
      toggleArtifact3D,
      recordGameResult,
      markDailyMixDone,
      addMistake,
      resolveMistakeAttempt,
      addOrUpdateSrsCard,
      reviewSrsCard,
      saveVerseAnnotation,
      removeVerseAnnotation,
      createReadingCircle,
      joinReadingCircle,
      logCircleProgress,
      sendCircleEncouragement,
      sendFriendEncouragement,
      sendFriendRequest,
      acceptFriend,
      removeFriend,
      readerTarget,
      jumpToBibleChapter,
      clearReaderTarget,
      updateLastReadPosition,
      handleGoogleSignIn,
      handleSignOut,
    ]
  );

  return (
    <AuthContext.Provider value={authValue}>
      <SettingsContext.Provider value={settingsValue}>
        <ProgressContext.Provider value={progressValue}>
          <AppContext.Provider value={appContextValue}>
            {children}
          </AppContext.Provider>
        </ProgressContext.Provider>
      </SettingsContext.Provider>
    </AuthContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
