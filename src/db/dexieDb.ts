import Dexie, {Table} from 'dexie';
import {
  AppSettings,
  BollsDictEntry,
  CustomFlashcard,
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

interface AudioCacheRow {
  key: string;
  audioBase64: string;
  mimeType: string;
  sizeBytes: number;
  lastUsedAt: number;
}

class SlovoDatabase extends Dexie {
  kv!: Table<KVRow, string>;
  offlineTranslations!: Table<OfflineTranslationMeta, string>;
  offlineVerses!: Table<OfflineVerseRow, string>;
  offlineDicts!: Table<OfflineDictMeta, string>;
  offlineDictEntries!: Table<OfflineDictRow, string>;
  srsCards!: Table<SrsCard, string>;
  customFlashcards!: Table<CustomFlashcard, string>;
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
    this.version(4).stores({
      kv: 'key',
      offlineTranslations: 'shortName',
      offlineVerses: 'key, [translation+book+chapter], translation',
      offlineDicts: 'dict',
      offlineDictEntries: 'key, dict, topic',
      srsCards: 'id, type, nextReviewAt',
      customFlashcards: 'id, deckName, updatedAt',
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
