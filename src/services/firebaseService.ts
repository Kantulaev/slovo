import {initializeApp, FirebaseApp} from 'firebase/app';
import {FIRESTORE_COLLECTIONS} from '../config/firebasePaths';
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
  limit,
  writeBatch,
  Firestore,
} from 'firebase/firestore';
import {getAnalytics, isSupported as isAnalyticsSupported, logEvent, Analytics} from 'firebase/analytics';
import {getPerformance} from 'firebase/performance';
import firebaseConfig from '../../firebase-applet-config.json';
import {AppSettings, CustomFlashcard, FriendRecord, GameStat, MistakeItem, SrsCard, UserProfile} from '../types';
import {sanitizeAppSettings} from '../utils/settingsStorage';
import {
  AnyPortableSharePayload,
  countPortableCards,
  decodeBase64ZPayload,
  encodePayloadToBase64Z,
  extractShortDeckCode,
  isPortableDeckBundle,
} from '../utils/flashcardDeckShare';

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

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let firestore: Firestore | null = null;
let analytics: Analytics | null = null;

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
    } catch {
      // Ignore unsupported performance monitoring
    }
  }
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
    await getDocFromServer(doc(firestore, FIRESTORE_COLLECTIONS.HEALTHCHECK, 'connection'));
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
    collection(firestore, FIRESTORE_COLLECTIONS.FRIEND_REQUESTS),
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
  settings?: AppSettings;
}): Promise<void> {
  if (!firestore || params.profile.isGuest) return;
  const {uid, profile} = params;

  const safeDisplayName = (profile.displayName || 'Pilgrim').slice(0, 80);
  const safeCode = (profile.friendCode || 'SLOVO-0000-0000')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);

  const safeAvatar: Record<string, string> = {
    character: (profile.avatar.character || 'char_pilgrim').slice(0, 40),
    robe: (profile.avatar.robe || 'robe_sage').slice(0, 40),
    frame: (profile.avatar.frame || 'frame_wood').slice(0, 40),
    accessory: (profile.avatar.accessory || 'acc_none').slice(0, 40),
  };
  if (typeof profile.avatar.style === 'string' && profile.avatar.style.length <= 24) {
    safeAvatar.style = profile.avatar.style;
  }
  if (typeof profile.avatar.seed === 'string' && profile.avatar.seed.length <= 48) {
    safeAvatar.seed = profile.avatar.seed;
  }
  if (typeof profile.avatar.bgColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(profile.avatar.bgColor)) {
    safeAvatar.bgColor = profile.avatar.bgColor;
  }
  if (typeof profile.avatar.skinColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(profile.avatar.skinColor)) {
    safeAvatar.skinColor = profile.avatar.skinColor;
  }
  if (typeof profile.avatar.hairColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(profile.avatar.hairColor)) {
    safeAvatar.hairColor = profile.avatar.hairColor;
  }
  if (typeof profile.avatar.aura === 'string' && profile.avatar.aura.length <= 40) {
    safeAvatar.aura = profile.avatar.aura;
  }
  if (typeof profile.avatar.pet === 'string' && profile.avatar.pet.length <= 40) {
    safeAvatar.pet = profile.avatar.pet;
  }
  if (typeof profile.avatar.titleId === 'string' && profile.avatar.titleId.length <= 40) {
    safeAvatar.titleId = profile.avatar.titleId;
  }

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
    talents: Math.max(0, Math.min(1000000, Math.floor(profile.talents ?? 0))),
    avatar: safeAvatar,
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
  if (typeof profile.lastReadRef === 'string' && LAST_READ_REF_RE.test(profile.lastReadRef)) {
    privatePayload.lastReadRef = profile.lastReadRef;
  }
  if (params.settings) {
    privatePayload.settings = sanitizeAppSettings(params.settings);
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
      await setDoc(doc(firestore, FIRESTORE_COLLECTIONS.USERS, uid), privatePayload, {merge: true});
      lastPrivatePayloadHash = nextPrivateHash;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }

  if (nextPublicHash !== lastPublicPayloadHash) {
    try {
      await setDoc(doc(firestore, FIRESTORE_COLLECTIONS.PUBLIC_PROFILES, uid), publicPayload, {merge: true});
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
  settings?: Partial<AppSettings>;
} | null> {
  if (!firestore) return null;
  try {
    const snap = await getDoc(doc(firestore, FIRESTORE_COLLECTIONS.USERS, uid));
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
        talents: typeof d.talents === 'number' ? d.talents : undefined,
        avatar: d.avatar,
        unlockedAvatarItems: d.unlockedAvatarItems ?? [],
        completedRounds: d.completedRounds ?? {},
        claimedChests: d.claimedChests ?? [],
        activeDates: d.activeDates ?? [],
        shieldedDates: d.shieldedDates ?? [],
        dailyMixCompletedDate: d.dailyMixCompletedDate ?? null,
        lastReadRef: typeof d.lastReadRef === 'string' ? d.lastReadRef : null,
      },
      gameStats: Array.isArray(d.gameStats) ? (d.gameStats as GameStat[]) : undefined,
      mistakes: Array.isArray(d.mistakes) ? (d.mistakes as MistakeItem[]) : undefined,
      srsCards: Array.isArray(d.srsCards) ? (d.srsCards as SrsCard[]) : undefined,
      settings:
        d.settings && typeof d.settings === 'object'
          ? (d.settings as Partial<AppSettings>)
          : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export interface ParsedLastReadPos {
  bookId: number;
  chapter: number;
  verse: number;
  updatedAt: number;
}

const LAST_READ_REF_RE = /^(\d{1,2}):(\d{1,3}):(\d{1,3}):(\d{10,16})$/;

export function parseLastReadRef(raw?: string | null): ParsedLastReadPos | null {
  if (!raw) return null;
  const m = LAST_READ_REF_RE.exec(raw.trim());
  if (!m) return null;
  const bookId = Number(m[1]);
  const chapter = Number(m[2]);
  const verse = Number(m[3]);
  const updatedAt = Number(m[4]);
  if (bookId < 1 || bookId > 66 || chapter < 1 || verse < 1) return null;
  return {bookId, chapter, verse, updatedAt};
}

export function formatLastReadRef(bookId: number, chapter: number, verse: number, updatedAt = Date.now()): string {
  return `${Math.max(1, Math.min(66, Math.floor(bookId)))}:${Math.max(1, Math.floor(chapter))}:${Math.max(1, Math.floor(verse))}:${Math.floor(updatedAt)}`;
}

export function pickNewerLastReadRef(a?: string | null, b?: string | null): string | null {
  const pa = parseLastReadRef(a);
  const pb = parseLastReadRef(b);
  if (pa && pb) return pb.updatedAt > pa.updatedAt ? (b ?? null) : (a ?? null);
  return pb ? (b ?? null) : pa ? (a ?? null) : null;
}

export function subscribeUserLastReadRef(
  uid: string,
  onRemoteRef: (lastReadRef: string) => void,
  onRemoteSettings?: (remoteSettings: Partial<AppSettings>) => void
): () => void {
  if (!firestore) return () => {};
  return onSnapshot(
    doc(firestore, FIRESTORE_COLLECTIONS.USERS, uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const raw = data?.lastReadRef;
      if (typeof raw === 'string' && LAST_READ_REF_RE.test(raw)) {
        onRemoteRef(raw);
      }
      if (onRemoteSettings && data?.settings && typeof data.settings === 'object') {
        onRemoteSettings(data.settings as Partial<AppSettings>);
      }
    },
    () => {
      // Offline / rule grace
    }
  );
}

export async function findCloudUserByFriendCode(code: string): Promise<FriendRecord | null> {
  if (!firestore || !auth?.currentUser) return null;
  const cleanCode = code.trim().toUpperCase();
  try {
    const q = query(collection(firestore, FIRESTORE_COLLECTIONS.PUBLIC_PROFILES), where('friendCode', '==', cleanCode));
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
    await setDoc(doc(firestore, FIRESTORE_COLLECTIONS.FRIEND_REQUESTS, reqId), {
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
    await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.FRIEND_REQUESTS, reqId), {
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
    await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.FRIEND_REQUESTS, reqId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `friendRequests/${reqId}`);
  }
}

function toSafeCustomCardId(rawId: string): string {
  const clean = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || `cf_${Date.now()}`;
}

export async function loadCustomFlashcardsFromFirestore(uid: string): Promise<CustomFlashcard[]> {
  if (!firestore || !auth?.currentUser) return [];
  try {
    const q = query(
      collection(firestore, FIRESTORE_COLLECTIONS.USERS, uid, FIRESTORE_COLLECTIONS.CUSTOM_FLASHCARDS),
      limit(2500)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const front = typeof data.front === 'string' ? data.front.trim() : '';
        const back = typeof data.back === 'string' ? data.back.trim() : '';
        if (!front || !back) return null;
        const card: CustomFlashcard = {
          id: toSafeCustomCardId(String(data.id ?? d.id)),
          front,
          back,
          thirdLang:
            typeof data.thirdLang === 'string' && data.thirdLang.trim()
              ? data.thirdLang.trim()
              : undefined,
          note: typeof data.note === 'string' && data.note.trim() ? data.note.trim() : undefined,
          deckName: typeof data.deckName === 'string' && data.deckName.trim() ? data.deckName.trim() : undefined,
          correctCount: typeof data.correctCount === 'number' ? Math.max(0, Math.floor(data.correctCount)) : 0,
          reviewCount: typeof data.reviewCount === 'number' ? Math.max(0, Math.floor(data.reviewCount)) : 0,
          mastered: Boolean(data.mastered),
          createdAt: typeof data.createdAt === 'number' ? Math.max(0, Math.floor(data.createdAt)) : Date.now(),
          updatedAt: typeof data.updatedAt === 'number' ? Math.max(0, Math.floor(data.updatedAt)) : Date.now(),
        };
        return card;
      })
      .filter((c): c is CustomFlashcard => c !== null);
  } catch {
    return [];
  }
}

export async function upsertCustomFlashcardsToFirestore(
  uid: string,
  cards: CustomFlashcard[]
): Promise<void> {
  if (!firestore || !auth?.currentUser || cards.length === 0) return;
  const CHUNK = 400;
  for (let i = 0; i < cards.length; i += CHUNK) {
    const slice = cards.slice(i, i + CHUNK);
    const batch = writeBatch(firestore);
    for (const c of slice) {
      const safeId = toSafeCustomCardId(c.id);
      const front = c.front.trim().slice(0, 300);
      const back = c.back.trim().slice(0, 300);
      if (!front || !back) continue;
      const payload: Record<string, unknown> = {
        id: safeId,
        uid,
        front,
        back,
        correctCount: Math.max(0, Math.min(100000, Math.floor(c.correctCount || 0))),
        reviewCount: Math.max(0, Math.min(100000, Math.floor(c.reviewCount || 0))),
        mastered: Boolean(c.mastered),
        createdAt: Math.max(0, Math.floor(c.createdAt || Date.now())),
        updatedAt: Math.max(0, Math.floor(c.updatedAt || Date.now())),
      };
      if (c.thirdLang && c.thirdLang.trim()) {
        payload.thirdLang = c.thirdLang.trim().slice(0, 300);
      }
      if (c.note && c.note.trim()) {
        payload.note = c.note.trim().slice(0, 300);
      }
      if (c.deckName && c.deckName.trim()) {
        payload.deckName = c.deckName.trim().slice(0, 140);
      }
      const ref = doc(
        firestore,
        FIRESTORE_COLLECTIONS.USERS,
        uid,
        FIRESTORE_COLLECTIONS.CUSTOM_FLASHCARDS,
        safeId
      );
      batch.set(ref, payload, {merge: true});
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/customFlashcards`);
    }
  }
}

export async function deleteCustomFlashcardFromFirestore(uid: string, cardId: string): Promise<void> {
  if (!firestore || !auth?.currentUser) return;
  const safeId = toSafeCustomCardId(cardId);
  try {
    await deleteDoc(
      doc(firestore, FIRESTORE_COLLECTIONS.USERS, uid, FIRESTORE_COLLECTIONS.CUSTOM_FLASHCARDS, safeId)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/customFlashcards/${safeId}`);
  }
}

const SHARE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomShareCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += SHARE_CODE_ALPHABET[Math.floor(Math.random() * SHARE_CODE_ALPHABET.length)];
  }
  return code;
}

export async function publishSharedDeckBundle(
  uid: string,
  title: string,
  payload: AnyPortableSharePayload
): Promise<string | null> {
  if (!firestore || !auth?.currentUser) return null;
  const payloadZ = encodePayloadToBase64Z(payload);
  if (payloadZ.length < 10 || payloadZ.length > 235000) return null;

  const folderCount = isPortableDeckBundle(payload) ? Math.max(1, payload.decks.length) : 1;
  const cardCount = countPortableCards(payload);
  if (cardCount < 1 || cardCount > 5000) return null;

  const cleanTitle = (title.trim() || payload.name || 'SLOVO Deck').slice(0, 140);

  for (let attempt = 0; attempt < 4; attempt++) {
    const code = randomShareCode(attempt < 2 ? 6 : 7);
    const ref = doc(firestore, FIRESTORE_COLLECTIONS.SHARED_DECKS, code);
    try {
      await setDoc(ref, {
        code,
        creatorUid: uid,
        title: cleanTitle,
        folderCount: Math.min(100, folderCount),
        cardCount: Math.min(5000, cardCount),
        payloadZ,
        createdAt: Date.now(),
      });
      return code;
    } catch (err) {
      if (attempt === 3) {
        console.warn('publishSharedDeckBundle failed', err);
        return null;
      }
    }
  }
  return null;
}

export async function fetchSharedDeckByCode(rawInput: string): Promise<AnyPortableSharePayload | null> {
  if (!firestore) return null;
  const code = extractShortDeckCode(rawInput);
  if (!code) return null;
  try {
    const snap = await getDoc(doc(firestore, FIRESTORE_COLLECTIONS.SHARED_DECKS, code));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (typeof data.payloadZ !== 'string') return null;
    return decodeBase64ZPayload(data.payloadZ);
  } catch (err) {
    console.warn('fetchSharedDeckByCode failed', err);
    return null;
  }
}
