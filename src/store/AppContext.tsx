import React, {createContext, useContext, useEffect, useState, useCallback, useRef} from 'react';
import {
  AppSettings,
  AppTab,
  AvatarConfig,
  FriendRecord,
  GameStat,
  MiniGameId,
  MistakeItem,
  SrsCard,
  UserProfile,
} from '../types';
import {AVATAR_CATALOG, DEFAULT_AVATAR, getLevelInfo} from '../data/progression';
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
  findCloudUserByFriendCode,
  isFirebaseConfigured,
  loadStateFromFirestore,
  sendCloudFriendRequest,
  signInWithGoogleCloud,
  signOutCloud,
  subscribeAuthChanges,
  subscribeIncomingFriendRequests,
  syncStateToFirestore,
  testFirestoreConnection,
  trackLearningEvent,
} from '../services/firebaseService';
import {
  playChestOpenSound,
  playLessonCompleteFanfare,
  setSoundEffectsEnabled,
} from '../utils/soundEffects';

export interface ToastMsg {
  id: string;
  text: string;
  tone?: 'info' | 'success' | 'gold';
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  uiLang: 'en',
  ruTranslation: 'BTI',
  parallelTranslation: 'BSB',
  parallelDir: 'ltr',
  readerMode: 'columns',
  showStressMarks: true,
  soundEffects: true,
  ttsEngine: 'gemini-auto',
  geminiVoice: 'Kore',
  ttsRate: 0.92,
  ttsVoiceName: '',
  dailyXpGoal: 50,
  ruFontFamily: 'serif',
  ruFontSize: 20,
  parallelFontFamily: 'serif',
  parallelFontSize: 18,
  selectedCompanion3D: 'david',
};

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
    streak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    activeDates: [],
    shieldedDates: [],
    graceShields: 2,
    avatar: DEFAULT_AVATAR,
    unlockedAvatarItems: ['char_shepherd', 'robe_sand', 'frame_parchment', 'acc_none'],
    completedRounds: {},
    claimedChests: [],
    dailyMixCompletedDate: null,
    updatedAt: Date.now(),
  };
}

interface AppContextValue {
  ready: boolean;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  profile: UserProfile;
  settings: AppSettings;
  mistakes: MistakeItem[];
  srsCards: SrsCard[];
  gameStats: Record<MiniGameId, GameStat>;
  friends: FriendRecord[];
  toasts: ToastMsg[];
  notify: (text: string, tone?: 'info' | 'success' | 'gold') => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateDisplayName: (name: string) => void;
  updateAvatar: (avatar: AvatarConfig) => void;
  awardXp: (amount: number, reason?: string) => void;
  completeCourseRound: (nodeId: string, roundIndex: number, xpEarned: number) => void;
  claimNodeChest: (nodeId: string, rewardType: string, rewardId: string) => void;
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
  sendFriendRequest: (code: string) => Promise<void>;
  acceptFriend: (uid: string) => void;
  removeFriend: (uid: string) => void;
  handleGoogleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  isCloudEnabled: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('course');
  const [profile, setProfile] = useState<UserProfile>(createFreshProfile);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [srsCards, setSrsCards] = useState<SrsCard[]>([]);
  const [gameStats, setGameStats] = useState<Record<MiniGameId, GameStat>>({} as Record<MiniGameId, GameStat>);
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const syncTimer = useRef<number | null>(null);

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'gold' = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-2), {id, text, tone}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    (async () => {
      const [p, s, m, cards, stats, fr] = await Promise.all([
        loadStoredProfile(),
        loadStoredSettings(),
        db.mistakes.toArray(),
        db.srsCards.toArray(),
        db.gameStats.toArray(),
        db.friends.toArray(),
      ]);

      const today = getTodayKey();
      const baseProfile = p ?? createFreshProfile();
      if (baseProfile.displayName === 'Странник Слова') {
        baseProfile.displayName = 'Faithful Pilgrim';
      }
      if (baseProfile.todayDate !== today) {
        baseProfile.todayDate = today;
        baseProfile.todayXp = 0;
      }

      // Ensure English UI is active by default
      const mergedSettings: AppSettings = s
        ? {...DEFAULT_SETTINGS, ...s, uiLang: 'en'}
        : DEFAULT_SETTINGS;

      setProfile(baseProfile);
      setSettings(mergedSettings);
      setSoundEffectsEnabled(mergedSettings.soundEffects);
      setMistakes(m);
      setSrsCards(cards);

      const statMap = {} as Record<MiniGameId, GameStat>;
      for (const st of stats) statMap[st.gameId] = st;
      setGameStats(statMap);

      if (fr.length === 0) {
        await db.friends.bulkPut(DEMO_COMPANIONS);
        setFriends(DEMO_COMPANIONS);
      } else {
        setFriends(fr);
      }

      if (!p) await saveStoredProfile(baseProfile);
      await saveStoredSettings(mergedSettings);
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    root.dir = settings.uiLang === 'ar' ? 'rtl' : 'ltr';
    setSoundEffectsEnabled(settings.soundEffects);
  }, [settings.theme, settings.uiLang, settings.soundEffects]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let unsubIncoming: (() => void) | null = null;

    const unsubAuth = subscribeAuthChanges(async (fbUser) => {
      unsubIncoming?.();
      unsubIncoming = null;
      if (!fbUser) return;

      testFirestoreConnection().catch(() => {});

      // Real-time listener for incoming friend requests in Firestore
      unsubIncoming = subscribeIncomingFriendRequests(fbUser.uid, (reqs) => {
        if (reqs.length === 0) return;
        setFriends((prev) => {
          const next = [...prev];
          for (const r of reqs) {
            if (!next.some((f) => f.uid === r.fromUid)) {
              const rec: FriendRecord = {
                uid: r.fromUid,
                friendCode: r.fromCode,
                displayName: r.fromName,
                xp: 0,
                streak: 0,
                avatar: DEFAULT_AVATAR,
                status: 'incoming',
                requestId: r.requestId,
                updatedAt: Date.now(),
              };
              db.friends.put(rec);
              next.unshift(rec);
            }
          }
          return next;
        });
      });

      try {
        const cloud = await loadStateFromFirestore(fbUser.uid);
        if (cloud?.profile && (cloud.profile.xp ?? 0) >= profile.xp) {
          const merged: UserProfile = {
            ...profile,
            ...cloud.profile,
            uid: fbUser.uid,
            isGuest: false,
            email: fbUser.email ?? undefined,
            displayName: fbUser.displayName || cloud.profile.displayName || profile.displayName,
            avatar: cloud.profile.avatar ?? profile.avatar,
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
          notify('Cloud progress synced seamlessly', 'success');
        } else {
          setProfile((prev) => {
            const upgraded: UserProfile = {
              ...prev,
              uid: fbUser.uid,
              isGuest: false,
              email: fbUser.email ?? undefined,
              displayName: fbUser.displayName || prev.displayName,
            };
            saveStoredProfile(upgraded);
            syncStateToFirestore({
              uid: upgraded.uid,
              profile: upgraded,
              gameStats: Object.values(gameStats),
              mistakes,
              srsCards,
            }).catch(() => {});
            return upgraded;
          });
        }
      } catch {
        // Keep working smoothly with local IndexedDB cache
      }
    });

    return () => {
      unsubIncoming?.();
      unsubAuth();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const scheduleCloudSync = useCallback(
    (nextProfile: UserProfile) => {
      if (!isFirebaseConfigured || nextProfile.isGuest) return;
      if (syncTimer.current) window.clearTimeout(syncTimer.current);
      syncTimer.current = window.setTimeout(() => {
        syncStateToFirestore({
          uid: nextProfile.uid,
          profile: nextProfile,
          gameStats: Object.values(gameStats),
          mistakes,
          srsCards,
        }).catch(() => {});
      }, 1500);
    },
    [gameStats, mistakes, srsCards]
  );

  const persistProfile = useCallback(
    (updater: (prev: UserProfile) => UserProfile) => {
      setProfile((prev) => {
        const next = {...updater(prev), updatedAt: Date.now()};
        const {level} = getLevelInfo(next.xp);
        const unlocked = new Set(next.unlockedAvatarItems);
        for (const item of AVATAR_CATALOG) {
          if (item.unlockLevel && level >= item.unlockLevel) unlocked.add(item.id);
        }
        next.unlockedAvatarItems = Array.from(unlocked);
        saveStoredProfile(next);
        scheduleCloudSync(next);
        return next;
      });
    },
    [scheduleCloudSync]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = {...prev, ...patch};
      saveStoredSettings(next);
      return next;
    });
  }, []);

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
    (amount: number, reason?: string) => {
      if (amount <= 0) return;
      const today = getTodayKey();
      let shieldsUsed = 0;
      let leveledUpTo: number | null = null;

      persistProfile((prev) => {
        const oldLevel = getLevelInfo(prev.xp).level;
        const {updated, usedShields} = applyStreakActivity(prev, today);
        shieldsUsed = usedShields;
        const nextXp = updated.xp + amount;
        const newLevel = getLevelInfo(nextXp).level;
        if (newLevel > oldLevel) leveledUpTo = newLevel;
        const todayXp = updated.todayDate === today ? updated.todayXp + amount : amount;
        return {
          ...updated,
          xp: nextXp,
          todayXp,
          todayDate: today,
        };
      });

      if (shieldsUsed > 0) {
        notify(`Grace Shield protected your streak (${shieldsUsed}d)`, 'gold');
      } else if (leveledUpTo) {
        notify(`Level ${leveledUpTo} reached! New avatar gifts unlocked`, 'gold');
      } else if (reason) {
        notify(`+${amount} XP · ${reason}`, 'success');
      }
    },
    [persistProfile, notify]
  );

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
        };
      });
      awardXp(xpEarned, `Lesson ${roundIndex + 1} completed`);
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
      awardXp(45, 'Blessing Chest opened');
    },
    [persistProfile, awardXp]
  );

  const recordGameResult = useCallback(
    (gameId: MiniGameId, score: number, xpEarned: number) => {
      trackLearningEvent('mini_game_complete', {gameId, score});
      setGameStats((prev) => {
        const cur = prev[gameId] ?? {gameId, bestScore: 0, plays: 0, lastPlayedAt: 0};
        const updated: GameStat = {
          gameId,
          bestScore: Math.max(cur.bestScore, score),
          plays: cur.plays + 1,
          lastPlayedAt: Date.now(),
        };
        db.gameStats.put(updated);
        return {...prev, [gameId]: updated};
      });
      if (xpEarned > 0) awardXp(xpEarned, 'Mini-game complete');
    },
    [awardXp]
  );

  const markDailyMixDone = useCallback(() => {
    playLessonCompleteFanfare();
    const today = getTodayKey();
    persistProfile((p) => ({...p, dailyMixCompletedDate: today}));
    awardXp(60, 'Daily Mix Bonus');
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
      db.mistakes.put(record);
      setMistakes((prev) => [record, ...prev.filter((m) => m.id !== id)]);
    },
    []
  );

  const resolveMistakeAttempt = useCallback(
    (id: string, isCorrect: boolean) => {
      setMistakes((prev) => {
        const found = prev.find((m) => m.id === id);
        if (!found) return prev;
        if (isCorrect) {
          const nextCount = found.correctCount + 1;
          if (nextCount >= 2) {
            db.mistakes.delete(id);
            const card = createSrsCard({
              id: `verse:${found.coordKey}`,
              type: 'verse',
              frontRu: found.expectedAnswer,
              backTranslation: found.parallelHint,
              contextRef: found.coordKey,
            });
            db.srsCards.put(card);
            setSrsCards((cards) => [card, ...cards.filter((c) => c.id !== card.id)]);
            notify('Mastered! Moved gently into your SRS deck', 'success');
            awardXp(15);
            return prev.filter((m) => m.id !== id);
          }
          const updated = {...found, correctCount: nextCount, lastAttemptAt: Date.now()};
          db.mistakes.put(updated);
          awardXp(10);
          return prev.map((m) => (m.id === id ? updated : m));
        } else {
          const updated = {...found, lastAttemptAt: Date.now()};
          db.mistakes.put(updated);
          return prev.map((m) => (m.id === id ? updated : m));
        }
      });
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
      setSrsCards((prev) => {
        if (prev.some((c) => c.id === params.id)) return prev;
        const card = createSrsCard(params);
        db.srsCards.put(card);
        return [card, ...prev];
      });
      notify('Saved to Spaced Repetition (SRS)', 'info');
    },
    [notify]
  );

  const reviewSrsCard = useCallback(
    (id: string, quality: SrsQuality) => {
      setSrsCards((prev) => {
        const target = prev.find((c) => c.id === id);
        if (!target) return prev;
        const updated = scheduleSrsCard(target, quality);
        db.srsCards.put(updated);
        return prev.map((c) => (c.id === id ? updated : c));
      });
      if (quality >= 3) awardXp(8);
    },
    [awardXp]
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
      setFriends((prev) =>
        prev.map((f) => {
          if (f.uid !== uid) return f;
          if (f.requestId && !profile.isGuest) {
            acceptCloudFriendRequest(f.requestId).catch(() => {});
          }
          const next: FriendRecord = {...f, status: 'accepted'};
          db.friends.put(next);
          return next;
        })
      );
      notify('Friend added to your leaderboard!', 'success');
    },
    [notify, profile.isGuest]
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
    await signOutCloud();
    persistProfile((p) => ({...p, isGuest: true, email: undefined}));
    notify('Switched to local offline mode', 'info');
  }, [persistProfile, notify]);

  return (
    <AppContext.Provider
      value={{
        ready,
        activeTab,
        setActiveTab,
        profile,
        settings,
        mistakes,
        srsCards,
        gameStats,
        friends,
        toasts,
        notify,
        updateSettings,
        updateDisplayName,
        updateAvatar,
        awardXp,
        completeCourseRound,
        claimNodeChest,
        recordGameResult,
        markDailyMixDone,
        addMistake,
        resolveMistakeAttempt,
        addOrUpdateSrsCard,
        reviewSrsCard,
        sendFriendRequest,
        acceptFriend,
        removeFriend,
        handleGoogleSignIn,
        handleSignOut,
        isCloudEnabled: isFirebaseConfigured,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
