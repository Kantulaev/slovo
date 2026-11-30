import Dexie, {Table} from 'dexie';
import {
  AppSettings,
  BollsDictEntry,
  FriendRecord,
  GameStat,
  MistakeItem,
  ReadingCircle,
  SrsCard,
  UserProfile,
  VerseAnnotation,
} from '../types';

export interface OfflineTranslationMeta {
  shortName: string;
  fullName: string;
  verseCount: number;
  downloadedAt: number;
  sizeBytes: number;
}

export interface OfflineVerseRow {
  key: string;
  translation: string;
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

export interface OfflineDictMeta {
  dict: string;
  entryCount: number;
  downloadedAt: number;
}

export interface OfflineDictRow {
  key: string;
  dict: string;
  topic: string;
  entry: BollsDictEntry;
}

export interface KVRow {
  key: string;
  value: unknown;
}

export interface AudioCacheRow {
  key: string;
  audioBase64: string;
  mimeType: string;
  sizeBytes: number;
  lastUsedAt: number;
}

const MAX_AUDIO_CACHE_BYTES = 35 * 1024 * 1024; // 35 MB cap for iOS Safari safety

class SlovoDatabase extends Dexie {
  kv!: Table<KVRow, string>;
  offlineTranslations!: Table<OfflineTranslationMeta, string>;
  offlineVerses!: Table<OfflineVerseRow, string>;
  offlineDicts!: Table<OfflineDictMeta, string>;
  offlineDictEntries!: Table<OfflineDictRow, string>;
  srsCards!: Table<SrsCard, string>;
  mistakes!: Table<MistakeItem, string>;
  gameStats!: Table<GameStat, string>;
  friends!: Table<FriendRecord, string>;
  annotations!: Table<VerseAnnotation, string>;
  readingCircles!: Table<ReadingCircle, string>;
  audioCache!: Table<AudioCacheRow, string>;

  constructor() {
    super('SlovoBibleRussianDB');
    this.version(1).stores({
      kv: 'key',
      offlineTranslations: 'shortName',
      offlineVerses: 'key, [translation+book+chapter], translation',
      offlineDicts: 'dict',
      offlineDictEntries: 'key, dict, topic',
      srsCards: 'id, type, nextReviewAt',
      mistakes: 'id, coordKey, lastAttemptAt',
      gameStats: 'gameId',
      friends: 'uid, friendCode, status',
    });
    this.version(2).stores({
      kv: 'key',
      offlineTranslations: 'shortName',
      offlineVerses: 'key, [translation+book+chapter], translation',
      offlineDicts: 'dict',
      offlineDictEntries: 'key, dict, topic',
      srsCards: 'id, type, nextReviewAt',
      mistakes: 'id, coordKey, lastAttemptAt',
      gameStats: 'gameId',
      friends: 'uid, friendCode, status',
      annotations: 'coordKey, book, highlight, favorite',
      readingCircles: 'id, inviteCode',
    });
    this.version(3).stores({
      kv: 'key',
      offlineTranslations: 'shortName',
      offlineVerses: 'key, [translation+book+chapter], translation',
      offlineDicts: 'dict',
      offlineDictEntries: 'key, dict, topic',
      srsCards: 'id, type, nextReviewAt',
      mistakes: 'id, coordKey, lastAttemptAt',
      gameStats: 'gameId',
      friends: 'uid, friendCode, status',
      annotations: 'coordKey, book, highlight, favorite',
      readingCircles: 'id, inviteCode',
      audioCache: 'key, lastUsedAt',
    });
  }
}

export const db = new SlovoDatabase();

export async function loadStoredProfile(): Promise<UserProfile | null> {
  const row = await db.kv.get('profile');
  return (row?.value as UserProfile) ?? null;
}

export async function saveStoredProfile(profile: UserProfile): Promise<void> {
  await db.kv.put({key: 'profile', value: profile});
}

export async function loadStoredSettings(): Promise<AppSettings | null> {
  const row = await db.kv.get('settings');
  return (row?.value as AppSettings) ?? null;
}

export async function saveStoredSettings(settings: AppSettings): Promise<void> {
  await db.kv.put({key: 'settings', value: settings});
}

export async function getCachedAudio(key: string): Promise<AudioCacheRow | null> {
  try {
    const row = await db.audioCache.get(key);
    if (!row) return null;
    db.audioCache.update(key, {lastUsedAt: Date.now()}).catch(() => {});
    return row;
  } catch {
    return null;
  }
}

export async function putCachedAudio(
  key: string,
  audioBase64: string,
  mimeType: string
): Promise<void> {
  try {
    const sizeBytes = Math.ceil((audioBase64.length * 3) / 4);
    await db.audioCache.put({
      key,
      audioBase64,
      mimeType,
      sizeBytes,
      lastUsedAt: Date.now(),
    });
    // Prune oldest entries if cache exceeds 35 MB
    const all = await db.audioCache.orderBy('lastUsedAt').toArray();
    let total = all.reduce((sum, r) => sum + r.sizeBytes, 0);
    if (total > MAX_AUDIO_CACHE_BYTES) {
      const toDelete: string[] = [];
      for (const row of all) {
        if (total <= MAX_AUDIO_CACHE_BYTES * 0.8) break;
        toDelete.push(row.key);
        total -= row.sizeBytes;
      }
      if (toDelete.length > 0) await db.audioCache.bulkDelete(toDelete);
    }
  } catch {
    // Non-fatal on restricted storage quotas
  }
}

export async function getAudioCacheStats(): Promise<{count: number; sizeBytes: number}> {
  try {
    const rows = await db.audioCache.toArray();
    return {
      count: rows.length,
      sizeBytes: rows.reduce((s, r) => s + r.sizeBytes, 0),
    };
  } catch {
    return {count: 0, sizeBytes: 0};
  }
}

export async function clearAudioCache(): Promise<void> {
  try {
    await db.audioCache.clear();
  } catch {
    // ignore
  }
}

export async function exportFullBackupJson(): Promise<string> {
  const [profile, settings, srsCards, mistakes, gameStats, annotations, readingCircles] =
    await Promise.all([
      loadStoredProfile(),
      loadStoredSettings(),
      db.srsCards.toArray(),
      db.mistakes.toArray(),
      db.gameStats.toArray(),
      db.annotations.toArray(),
      db.readingCircles.toArray(),
    ]);
  return JSON.stringify(
    {
      version: 1,
      app: 'SLOVO',
      exportedAt: new Date().toISOString(),
      profile,
      settings,
      srsCards,
      mistakes,
      gameStats,
      annotations,
      readingCircles,
    },
    null,
    2
  );
}

function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripUnsafeKeys(item, depth + 1));
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = stripUnsafeKeys(v, depth + 1);
  }
  return clean;
}

export async function importFullBackupJson(rawJson: string): Promise<{
  restoredCards: number;
  restoredNotes: number;
  restoredCircles: number;
}> {
  if (typeof rawJson !== 'string' || rawJson.length === 0 || rawJson.length > 2_000_000) {
    throw new Error('Backup file is empty or exceeds the 2 MB limit.');
  }

  const parsed = stripUnsafeKeys(JSON.parse(rawJson)) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || parsed.app !== 'SLOVO' || parsed.version !== 1) {
    throw new Error('This file is not a valid SLOVO backup.');
  }

  let restoredCards = 0;
  let restoredNotes = 0;
  let restoredCircles = 0;

  if (parsed.profile && typeof parsed.profile === 'object') {
    const p = parsed.profile as Partial<UserProfile>;
    const existing = await loadStoredProfile();
    if (existing) {
      const safeProfile: UserProfile = {
        ...existing,
        displayName:
          typeof p.displayName === 'string' && p.displayName.trim()
            ? p.displayName.trim().slice(0, 80)
            : existing.displayName,
        xp: typeof p.xp === 'number' && Number.isFinite(p.xp) ? Math.max(0, Math.min(1_000_000, Math.round(p.xp))) : existing.xp,
        todayXp:
          typeof p.todayXp === 'number' && Number.isFinite(p.todayXp)
            ? Math.max(0, Math.min(100_000, Math.round(p.todayXp)))
            : existing.todayXp,
        streak:
          typeof p.streak === 'number' && Number.isFinite(p.streak)
            ? Math.max(0, Math.min(10_000, Math.round(p.streak)))
            : existing.streak,
        bestStreak:
          typeof p.bestStreak === 'number' && Number.isFinite(p.bestStreak)
            ? Math.max(0, Math.min(10_000, Math.round(p.bestStreak)))
            : existing.bestStreak,
        graceShields:
          typeof p.graceShields === 'number' && Number.isFinite(p.graceShields)
            ? Math.max(0, Math.min(10, Math.round(p.graceShields)))
            : existing.graceShields,
        completedRounds:
          p.completedRounds && typeof p.completedRounds === 'object'
            ? (p.completedRounds as Record<string, number[]>)
            : existing.completedRounds,
        claimedChests: Array.isArray(p.claimedChests)
          ? p.claimedChests.filter((x): x is string => typeof x === 'string').slice(0, 80)
          : existing.claimedChests,
        unlockedAvatarItems: Array.isArray(p.unlockedAvatarItems)
          ? p.unlockedAvatarItems.filter((x): x is string => typeof x === 'string').slice(0, 80)
          : existing.unlockedAvatarItems,
        activeDates: Array.isArray(p.activeDates)
          ? p.activeDates.filter((x): x is string => typeof x === 'string').slice(0, 365)
          : existing.activeDates,
        updatedAt: Date.now(),
      };
      await saveStoredProfile(safeProfile);
    }
  }

  if (Array.isArray(parsed.srsCards)) {
    const validCards = parsed.srsCards
      .filter(
        (c): c is SrsCard =>
          Boolean(c) &&
          typeof c === 'object' &&
          typeof (c as SrsCard).id === 'string' &&
          typeof (c as SrsCard).frontRu === 'string' &&
          typeof (c as SrsCard).backTranslation === 'string'
      )
      .slice(0, 500);
    if (validCards.length > 0) {
      await db.srsCards.bulkPut(validCards);
      restoredCards = validCards.length;
    }
  }

  if (Array.isArray(parsed.annotations)) {
    const validNotes = parsed.annotations
      .filter(
        (a): a is VerseAnnotation =>
          Boolean(a) &&
          typeof a === 'object' &&
          typeof (a as VerseAnnotation).coordKey === 'string' &&
          typeof (a as VerseAnnotation).book === 'number' &&
          typeof (a as VerseAnnotation).chapter === 'number' &&
          typeof (a as VerseAnnotation).verse === 'number'
      )
      .slice(0, 1000);
    if (validNotes.length > 0) {
      await db.annotations.bulkPut(validNotes);
      restoredNotes = validNotes.length;
    }
  }

  if (Array.isArray(parsed.readingCircles)) {
    const validCircles = parsed.readingCircles
      .filter(
        (c): c is ReadingCircle =>
          Boolean(c) &&
          typeof c === 'object' &&
          typeof (c as ReadingCircle).id === 'string' &&
          typeof (c as ReadingCircle).name === 'string' &&
          Array.isArray((c as ReadingCircle).members)
      )
      .slice(0, 30);
    if (validCircles.length > 0) {
      await db.readingCircles.bulkPut(validCircles);
      restoredCircles = validCircles.length;
    }
  }

  return {restoredCards, restoredNotes, restoredCircles};
}

export async function resetLocalUserProgress(): Promise<void> {
  await Promise.all([
    db.kv.delete('profile'),
    db.srsCards.clear(),
    db.mistakes.clear(),
    db.gameStats.clear(),
    db.annotations.clear(),
    db.readingCircles.clear(),
  ]);
}
