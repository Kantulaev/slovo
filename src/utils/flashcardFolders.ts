import {CustomFlashcard} from '../types';
import {DEFAULT_DECK_KEY} from './flashcardDeckShare';

export const FOLDER_PATH_SEP = ' / ';
export const DEFAULT_COLLECTION_NAME = '小苹果第一册单词合辑  УРОК1~11';
export const DEFAULT_COLLECTION_ORDER: readonly string[] = [
  'Урок 1',
  'УРОК 2',
  'УРОК 3',
  '高频日常短语',
  'УРОК 4',
  '动词',
  'УРОК 5',
  '本课动词',
  'УРОК 6',
  'УРОК 7',
  'курс',
  'УРОК 8',
  'день рождения 生日',
  'УРОК 9',
  'УРОК 10',
  'УРОК 11',
];

const DEFAULT_ORDER_MAP = new Map(DEFAULT_COLLECTION_ORDER.map((n, idx) => [n.toLowerCase(), idx]));

export interface DeckPathParts {
  parent: string | null;
  child: string;
  fullKey: string;
  isNested: boolean;
}

export function sanitizeFolderSegment(raw: string, maxLen = 64): string {
  return raw.replace(/\s*\/\s*/g, ' · ').trim().slice(0, maxLen);
}

export function joinDeckPath(parent?: string | null, child?: string): string | undefined {
  const cleanChild = child ? sanitizeFolderSegment(child, 68) : '';
  const cleanParent = parent ? sanitizeFolderSegment(parent, 64) : '';
  if (cleanParent && cleanChild) {
    return `${cleanParent}${FOLDER_PATH_SEP}${cleanChild}`.slice(0, 140);
  }
  if (cleanParent) return cleanParent.slice(0, 140);
  if (cleanChild) return cleanChild.slice(0, 140);
  return undefined;
}

export function splitDeckPath(deckName?: string): DeckPathParts {
  const raw = deckName?.trim() || '';
  if (!raw || raw === DEFAULT_DECK_KEY) {
    return {
      parent: null,
      child: DEFAULT_DECK_KEY,
      fullKey: DEFAULT_DECK_KEY,
      isNested: false,
    };
  }
  const sepIdx = raw.indexOf(FOLDER_PATH_SEP);
  if (sepIdx > 0) {
    const parent = raw.slice(0, sepIdx).trim();
    const child = raw.slice(sepIdx + FOLDER_PATH_SEP.length).trim();
    if (parent && child) {
      return {
        parent,
        child,
        fullKey: `${parent}${FOLDER_PATH_SEP}${child}`,
        isNested: true,
      };
    }
  }
  return {
    parent: null,
    child: raw,
    fullKey: raw,
    isNested: false,
  };
}

function extractLeadingLessonNumber(name: string): number | null {
  const m = /(?:урок|lesson|unit|part|глава|课)\s*#?\s*(\d{1,4})/i.exec(name);
  if (m) return parseInt(m[1], 10);
  const leadNum = /^(\d{1,4})(?:\s*[.:)\-]|$)/.exec(name.trim());
  if (leadNum) return parseInt(leadNum[1], 10);
  return null;
}

/**
 * Natural top-to-bottom comparator for folders and lesson subdecks:
 * - Default Small Apple collection stays in exact curriculum sequence 1..16
 * - Numbered lessons sort 1, 2, 3, ..., 10, 11 ascending
 * - Other subdecks preserve earliest creation order, then natural locale sort
 */
export function compareSubdeckOrder(
  a: {name: string; earliestCreatedAt: number},
  b: {name: string; earliestCreatedAt: number},
  parentName?: string | null
): number {
  if (parentName === DEFAULT_COLLECTION_NAME) {
    const idxA = DEFAULT_ORDER_MAP.get(a.name.trim().toLowerCase());
    const idxB = DEFAULT_ORDER_MAP.get(b.name.trim().toLowerCase());
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
  }

  const numA = extractLeadingLessonNumber(a.name);
  const numB = extractLeadingLessonNumber(b.name);
  if (numA !== null && numB !== null && numA !== numB) {
    return numA - numB;
  }
  if (a.earliestCreatedAt && b.earliestCreatedAt && a.earliestCreatedAt !== b.earliestCreatedAt) {
    return a.earliestCreatedAt - b.earliestCreatedAt;
  }
  return a.name.localeCompare(b.name, undefined, {numeric: true, sensitivity: 'base'});
}

export interface SubdeckGroup {
  key: string; // Full deckName or DEFAULT_DECK_KEY
  parent: string | null;
  label: string; // Subfolder display name
  cards: CustomFlashcard[];
  mastered: number;
  earliestCreatedAt: number;
  latestAt: number;
}

export interface TopFolderGroup {
  id: string; // 'FOLDER:' + parent OR standalone deck key
  isParentFolder: boolean;
  label: string;
  parentName: string | null;
  subdecks: SubdeckGroup[];
  cards: CustomFlashcard[];
  mastered: number;
  latestAt: number;
  earliestCreatedAt: number;
}

export function buildFolderHierarchy(
  cards: CustomFlashcard[],
  defaultDeckLabel: string
): {
  topFolders: TopFolderGroup[];
  allSubdecks: SubdeckGroup[];
  parentFolderNames: string[];
} {
  const subMap = new Map<string, SubdeckGroup>();
  for (const c of cards) {
    const parts = splitDeckPath(c.deckName);
    const label = parts.fullKey === DEFAULT_DECK_KEY ? defaultDeckLabel : parts.child;
    let grp = subMap.get(parts.fullKey);
    if (!grp) {
      grp = {
        key: parts.fullKey,
        parent: parts.parent,
        label,
        cards: [],
        mastered: 0,
        earliestCreatedAt: c.createdAt || Date.now(),
        latestAt: c.updatedAt || 0,
      };
      subMap.set(parts.fullKey, grp);
    }
    grp.cards.push(c);
    if (c.mastered) grp.mastered += 1;
    if (c.createdAt && c.createdAt < grp.earliestCreatedAt) grp.earliestCreatedAt = c.createdAt;
    if (c.updatedAt && c.updatedAt > grp.latestAt) grp.latestAt = c.updatedAt;
  }

  const folderMap = new Map<string, TopFolderGroup>();
  for (const sub of subMap.values()) {
    const id = sub.parent ? `FOLDER:${sub.parent}` : sub.key;
    let folder = folderMap.get(id);
    if (!folder) {
      folder = {
        id,
        isParentFolder: Boolean(sub.parent),
        label: sub.parent ?? sub.label,
        parentName: sub.parent,
        subdecks: [],
        cards: [],
        mastered: 0,
        latestAt: 0,
        earliestCreatedAt: sub.earliestCreatedAt,
      };
      folderMap.set(id, folder);
    }
    folder.subdecks.push(sub);
    folder.cards.push(...sub.cards);
    folder.mastered += sub.mastered;
    if (sub.latestAt > folder.latestAt) folder.latestAt = sub.latestAt;
    if (sub.earliestCreatedAt < folder.earliestCreatedAt) {
      folder.earliestCreatedAt = sub.earliestCreatedAt;
    }
  }

  for (const f of folderMap.values()) {
    f.subdecks.sort((a, b) =>
      compareSubdeckOrder(
        {name: a.label, earliestCreatedAt: a.earliestCreatedAt},
        {name: b.label, earliestCreatedAt: b.earliestCreatedAt},
        f.parentName
      )
    );
    // Keep cards ordered cleanly inside each subdeck (oldest/sequence first)
    for (const sub of f.subdecks) {
      sub.cards.sort((a, b) => a.createdAt - b.createdAt);
    }
  }

  const topFolders = Array.from(folderMap.values()).sort((a, b) => {
    // Parent folders with multiple subfolders stay accessible at top, built-in collection gently ordered
    if (a.isParentFolder !== b.isParentFolder) return a.isParentFolder ? -1 : 1;
    if (a.label === DEFAULT_COLLECTION_NAME) return 1;
    if (b.label === DEFAULT_COLLECTION_NAME) return -1;
    return b.latestAt - a.latestAt || a.label.localeCompare(b.label, undefined, {numeric: true});
  });

  const allSubdecks: SubdeckGroup[] = [];
  for (const f of topFolders) {
    allSubdecks.push(...f.subdecks);
  }

  const parentFolderNames = topFolders
    .filter((f) => f.isParentFolder && f.parentName)
    .map((f) => f.parentName as string);

  return {topFolders, allSubdecks, parentFolderNames};
}

export function cardMatchesDeckSelection(card: CustomFlashcard, selectionKey: string): boolean {
  if (selectionKey === 'ALL') return true;
  const parts = splitDeckPath(card.deckName);
  if (selectionKey.startsWith('FOLDER:')) {
    const parentTarget = selectionKey.slice('FOLDER:'.length);
    return parts.parent === parentTarget;
  }
  return parts.fullKey === selectionKey;
}
