import {initializeApp, FirebaseApp} from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  Auth,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  setDoc,
  getDoc,
  getDocFromServer,
  collection,
  query,
  where,
  getDocs,
  deleteDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  Firestore,
} from 'firebase/firestore';
import {getAnalytics, isSupported as isAnalyticsSupported, logEvent, Analytics} from 'firebase/analytics';
import {getPerformance} from 'firebase/performance';
import firebaseConfig from '../../firebase-applet-config.json';
import {FriendRecord, GameStat, MistakeItem, SrsCard, UserProfile} from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig?.apiKey &&
    firebaseConfig?.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id'
);

export const FIREBASE_HOSTING_URL = isFirebaseConfigured
  ? `https://${firebaseConfig.projectId}.web.app`
  : '';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let firestore: Firestore | null = null;
let analytics: Analytics | null = null;
let perfActive = false;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);

  // Enable free Firestore offline persistent multi-tab cache
  try {
    firestore = initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }

  // Free Firebase Analytics (only activates when measurementId is present & browser supports it)
  if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
    isAnalyticsSupported()
      .then((ok) => {
        if (ok && app) {
          analytics = getAnalytics(app);
        }
      })
      .catch(() => {});
  }

  // Free Firebase Performance Monitoring (silently skipped in local/non-HTTPS dev to prevent warnings)
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && firebaseConfig.measurementId) {
    try {
      getPerformance(app);
      perfActive = true;
    } catch {
      perfActive = false;
    }
  }
}

export function getFirebaseCapabilities() {
  return {
    configured: isFirebaseConfigured,
    projectId: firebaseConfig.projectId,
    hostingUrl: FIREBASE_HOSTING_URL,
    authEnabled: Boolean(auth),
    firestoreOfflineCache: Boolean(firestore),
    analyticsEnabled: Boolean(analytics),
    performanceEnabled: perfActive,
  };
}

export function trackLearningEvent(name: string, params?: Record<string, string | number>) {
  if (!analytics) return;
  try {
    logEvent(analytics, name, params);
  } catch {
    // Non-blocking analytics
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  throw new Error(JSON.stringify(errInfo));
}

/** Startup connection check — runs at most once per session when signed in to conserve Spark free-tier reads */
export async function testFirestoreConnection(): Promise<void> {
  if (!firestore || !auth?.currentUser) return;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('slovo_fb_conn_ok') === '1') {
      return;
    }
    await getDocFromServer(doc(firestore, 'test', 'connection'));
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('slovo_fb_conn_ok', '1');
    }
  } catch {
    // Safely handled; app operates seamlessly with offline IndexedDB cache
  }
}

let lastPrivatePayloadHash = '';
let lastPublicPayloadHash = '';

export function resetFirebaseSyncCache() {
  lastPrivatePayloadHash = '';
  lastPublicPayloadHash = '';
}

export function subscribeAuthChanges(cb: (user: User | null) => void): () => void {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogleCloud(): Promise<User | null> {
  if (!auth) throw new Error('Firebase is not configured — using local mode.');
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  trackLearningEvent('login', {method: 'google'});
  return res.user;
}

export async function signOutCloud(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

/**
 * Real-time Cloud Firestore listener for incoming friend requests (free Spark tier).
 */
export function subscribeIncomingFriendRequests(
  uid: string,
  onIncoming: (reqs: Array<{requestId: string; fromUid: string; fromName: string; fromCode: string}>) => void
): () => void {
  if (!firestore || !auth?.currentUser) return () => {};
  const q = query(
    collection(firestore, 'friendRequests'),
    where('toUid', '==', uid),
    where('status', '==', 'pending')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          requestId: d.id,
          fromUid: String(data.fromUid ?? ''),
          fromName: String(data.fromName ?? 'Friend'),
          fromCode: String(data.fromCode ?? ''),
        };
      });
      onIncoming(items);
    },
    () => {
      // Quietly handle snapshot errors without noisy console spam
    }
  );
}

/**
 * Syncs private learning data to /users/{uid} and PII-free leaderboard card to /publicProfiles/{uid}.
 */
export async function syncStateToFirestore(params: {
  uid: string;
  profile: UserProfile;
  gameStats: GameStat[];
  mistakes: MistakeItem[];
  srsCards: SrsCard[];
}): Promise<void> {
  if (!firestore || params.profile.isGuest) return;
  const {uid, profile} = params;

  const safeDisplayName = (profile.displayName || 'Pilgrim').slice(0, 80);
  const safeCode = (profile.friendCode || 'SLOVO-0000-0000')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);

  const privatePayload: Record<string, unknown> = {
    uid,
    displayName: safeDisplayName,
    friendCode: safeCode,
    xp: Math.max(0, Math.min(1000000, Math.floor(profile.xp))),
    todayXp: Math.max(0, Math.min(100000, Math.floor(profile.todayXp))),
    todayDate: (profile.todayDate || '').slice(0, 16),
    streak: Math.max(0, Math.min(10000, Math.floor(profile.streak))),
    bestStreak: Math.max(0, Math.min(10000, Math.floor(profile.bestStreak))),
    lastActiveDate: profile.lastActiveDate ? profile.lastActiveDate.slice(0, 16) : null,
    graceShields: Math.max(0, Math.min(10, Math.floor(profile.graceShields))),
    avatar: {
      character: profile.avatar.character.slice(0, 40),
      robe: profile.avatar.robe.slice(0, 40),
      frame: profile.avatar.frame.slice(0, 40),
      accessory: profile.avatar.accessory.slice(0, 40),
    },
    unlockedAvatarItems: profile.unlockedAvatarItems.slice(0, 60),
    completedRounds: profile.completedRounds,
    claimedChests: profile.claimedChests.slice(0, 60),
    activeDates: profile.activeDates.slice(-90),
    shieldedDates: profile.shieldedDates.slice(-90),
    dailyMixCompletedDate: profile.dailyMixCompletedDate ? profile.dailyMixCompletedDate.slice(0, 16) : null,
    gameStats: params.gameStats.slice(0, 20),
    mistakes: params.mistakes.slice(0, 100),
    srsCards: params.srsCards.slice(0, 250),
    updatedAt: serverTimestamp(),
  };

  if (profile.email) {
    privatePayload.email = profile.email.slice(0, 160);
  }

  const publicPayload = {
    uid,
    friendCode: safeCode,
    displayName: safeDisplayName,
    xp: Math.max(0, Math.min(1000000, Math.floor(profile.xp))),
    streak: Math.max(0, Math.min(10000, Math.floor(profile.streak))),
    avatar: privatePayload.avatar,
    updatedAt: serverTimestamp(),
  };

  // Spark free-tier quota guard: skip redundant writes if data hasn't changed since last sync
  const {updatedAt: _pTs, ...privateStable} = privatePayload;
  const {updatedAt: _pubTs, ...publicStable} = publicPayload;
  void _pTs;
  void _pubTs;
  const nextPrivateHash = JSON.stringify(privateStable);
  const nextPublicHash = JSON.stringify(publicStable);

  if (nextPrivateHash !== lastPrivatePayloadHash) {
    try {
      await setDoc(doc(firestore, 'users', uid), privatePayload, {merge: true});
      lastPrivatePayloadHash = nextPrivateHash;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }

  if (nextPublicHash !== lastPublicPayloadHash) {
    try {
      await setDoc(doc(firestore, 'publicProfiles', uid), publicPayload, {merge: true});
      lastPublicPayloadHash = nextPublicHash;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `publicProfiles/${uid}`);
    }
  }
}

export async function loadStateFromFirestore(uid: string): Promise<{
  profile?: Partial<UserProfile>;
  gameStats?: GameStat[];
  mistakes?: MistakeItem[];
  srsCards?: SrsCard[];
} | null> {
  if (!firestore) return null;
  try {
    const snap = await getDoc(doc(firestore, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      profile: {
        uid: d.uid,
        displayName: d.displayName,
        email: d.email,
        friendCode: d.friendCode,
        xp: d.xp ?? 0,
        todayXp: d.todayXp ?? 0,
        todayDate: d.todayDate,
        streak: d.streak ?? 0,
        bestStreak: d.bestStreak ?? 0,
        lastActiveDate: d.lastActiveDate ?? null,
        graceShields: d.graceShields ?? 2,
        avatar: d.avatar,
        unlockedAvatarItems: d.unlockedAvatarItems ?? [],
        completedRounds: d.completedRounds ?? {},
        claimedChests: d.claimedChests ?? [],
        activeDates: d.activeDates ?? [],
        shieldedDates: d.shieldedDates ?? [],
        dailyMixCompletedDate: d.dailyMixCompletedDate ?? null,
      },
      gameStats: Array.isArray(d.gameStats) ? (d.gameStats as GameStat[]) : undefined,
      mistakes: Array.isArray(d.mistakes) ? (d.mistakes as MistakeItem[]) : undefined,
      srsCards: Array.isArray(d.srsCards) ? (d.srsCards as SrsCard[]) : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function findCloudUserByFriendCode(code: string): Promise<FriendRecord | null> {
  if (!firestore || !auth?.currentUser) return null;
  const cleanCode = code.trim().toUpperCase();
  try {
    const q = query(collection(firestore, 'publicProfiles'), where('friendCode', '==', cleanCode));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0].data();
    return {
      uid: d.uid,
      friendCode: d.friendCode,
      displayName: d.displayName,
      xp: d.xp ?? 0,
      streak: d.streak ?? 0,
      avatar: d.avatar,
      status: 'outgoing',
      updatedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'publicProfiles');
  }
}

export async function sendCloudFriendRequest(
  fromProfile: UserProfile,
  toUid: string
): Promise<string | null> {
  if (!firestore || fromProfile.isGuest) return null;
  const reqId = `${fromProfile.uid}_${toUid}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  try {
    await setDoc(doc(firestore, 'friendRequests', reqId), {
      fromUid: fromProfile.uid,
      toUid,
      fromName: fromProfile.displayName.slice(0, 80),
      fromCode: fromProfile.friendCode.slice(0, 32),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reqId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `friendRequests/${reqId}`);
  }
}

export async function acceptCloudFriendRequest(reqId: string): Promise<void> {
  if (!firestore || !auth?.currentUser) return;
  try {
    await updateDoc(doc(firestore, 'friendRequests', reqId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friendRequests/${reqId}`);
  }
}

export async function deleteCloudFriendRequest(reqId: string): Promise<void> {
  if (!firestore || !auth?.currentUser) return;
  try {
    await deleteDoc(doc(firestore, 'friendRequests', reqId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `friendRequests/${reqId}`);
  }
}
