import {createContext, useContext} from 'react';
import {AppSettings, AppTab, FriendRecord, GameStat, MistakeItem, ProfileSection, ReadingCircle, SrsCard, ToughWordEntry, UserProfile, VerseAnnotation, AvatarConfig, CEFRLevel, EncouragementType, HighlightColor, MiniGameId, Artifact3DId} from '../types';
import {I18nKey} from '../utils/i18n';
import {SrsQuality} from '../utils/srsAlgorithm';

export interface AuthContextValue {
  ready: boolean;
  isCloudEnabled: boolean;
  isGuest: boolean;
  uid?: string;
  handleGoogleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
}

export interface SettingsContextValue {
  settings: AppSettings;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  profileSection: ProfileSection;
  setProfileSection: (section: ProfileSection) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  t: (key: I18nKey) => string;
}

export interface ProgressContextValue {
  profile: UserProfile;
  mistakes: MistakeItem[];
  srsCards: SrsCard[];
  gameStats: Partial<Record<MiniGameId, GameStat>>;
  friends: FriendRecord[];
  annotations: Record<string, VerseAnnotation>;
  circles: ReadingCircle[];
  toughWords: ToughWordEntry[];
  awardXp: (delta: number, label?: string) => void;
  completeCourseRound: (nodeId: string, roundIdx: number, xpEarned: number) => void;
  addOrUpdateSrsCard: (partial: {id: string; type: 'word' | 'verse'; frontRu: string; backTranslation: string; contextRef?: string; strongs?: string}) => void;
  reviewSrsCard: (cardId: string, quality: SrsQuality) => void;
  recordGameResult: (gameId: MiniGameId, score: number, correctCount: number, totalCount: number) => void;
  saveVerseAnnotation: (params: {coordKey: string; book: number; chapter: number; verse: number; highlight?: HighlightColor | null; note?: string; favorite?: boolean}) => void;
  removeVerseAnnotation: (coordKey: string) => void;
  updateDisplayName: (name: string) => void;
  updateAvatar: (cfg: AvatarConfig) => void;
  savePlacementLevel: (level: CEFRLevel, xpBonus?: number) => void;
  completeDailyManna: (xpEarned: number) => void;
  toggleArtifact3D: (id: Artifact3DId) => void;
  createReadingCircle: (name: string, bookNameEn: string, goalChapters?: number) => void;
  joinReadingCircle: (code: string) => void;
  logCircleProgress: (circleId: string) => void;
  sendCircleEncouragement: (circleId: string, toName: string, kind: EncouragementType) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
export const SettingsContext = createContext<SettingsContextValue | null>(null);
export const ProgressContext = createContext<ProgressContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AppProvider');
  return ctx;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside AppProvider');
  return ctx;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside AppProvider');
  return ctx;
}
