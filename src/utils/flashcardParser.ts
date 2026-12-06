export interface ParsedFlashcardDraft {
  front: string;
  back: string;
  thirdLang?: string;
  note?: string;
}

export type ScriptFamily =
  | 'cyrillic'
  | 'cjk'
  | 'latin'
  | 'hebrew'
  | 'arabic'
  | 'greek'
  | 'thai'
  | 'devanagari'
  | 'other';

const RE_CYRILLIC = /[\u0400-\u04FF]/;
const RE_CJK = /[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF]/;
const RE_LATIN = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/;
const RE_HEBREW = /[\u0590-\u05FF]/;
const RE_ARABIC = /[\u0600-\u06FF]/;
const RE_GREEK = /[\u0370-\u03FF\u1F00-\u1FFF]/;
const RE_THAI = /[\u0E00-\u0E7F]/;
const RE_DEVANAGARI = /[\u0900-\u097F]/;

export function hasRussianText(text: string): boolean {
  return /[а-яёА-ЯЁ]/.test(text);
}

export function detectCharScript(ch: string): ScriptFamily | null {
  if (RE_CYRILLIC.test(ch)) return 'cyrillic';
  if (RE_CJK.test(ch)) return 'cjk';
  if (RE_LATIN.test(ch)) return 'latin';
  if (RE_HEBREW.test(ch)) return 'hebrew';
  if (RE_ARABIC.test(ch)) return 'arabic';
  if (RE_GREEK.test(ch)) return 'greek';
  if (RE_THAI.test(ch)) return 'thai';
  if (RE_DEVANAGARI.test(ch)) return 'devanagari';
  return null;
}

export function detectDominantScript(text: string): ScriptFamily {
  const counts: Partial<Record<ScriptFamily, number>> = {};
  for (const ch of text) {
    const sc = detectCharScript(ch);
    if (!sc) continue;
    counts[sc] = (counts[sc] ?? 0) + 1;
  }
  let best: ScriptFamily = 'other';
  let bestCount = 0;
  for (const [k, v] of Object.entries(counts)) {
    if ((v ?? 0) > bestCount) {
      best = k as ScriptFamily;
      bestCount = v ?? 0;
    }
  }
  return best;
}

export function guessBcp47Lang(text: string): string {
  if (hasRussianText(text)) return 'ru-RU';
  if (/[\u4E00-\u9FFF\u3400-\u4DBF]/.test(text)) return 'zh-CN';
  if (/[\u3040-\u30FF]/.test(text)) return 'ja-JP';
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko-KR';
  if (RE_ARABIC.test(text)) return 'ar-SA';
  if (RE_HEBREW.test(text)) return 'he-IL';
  if (RE_GREEK.test(text)) return 'el-GR';
  if (RE_THAI.test(text)) return 'th-TH';
  if (RE_CYRILLIC.test(text)) return 'ru-RU';
  return 'en-US';
}

function stripLeadingMarker(line: string): string {
  let s = line.trim();
  // Strip checkboxes like "[ ] ", "[x] "
  s = s.replace(/^\[[ xX✓✔]?\]\s+/, '');
  // Strip numbered list markers: "1. ", "1) ", "12. ", "#1 "
  s = s.replace(/^(?:#?\d{1,4}[.)]\s+)/, '');
  // Strip bullet markers at start: "• ", "- ", "* ", "— ", "· ", "▸ ", "→ "
  s = s.replace(/^[•*·▸▹►→➤\-—–]\s+/, '');
  return s.trim();
}

function cleanField(text: string): string {
  return text
    .replace(/^["'«»“”`]+|["'«»“”`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  // Markdown table horizontal divider: |---|---| or ---
  if (/^[|\-:\s_=*~]+$/.test(trimmed)) return true;
  return false;
}

function splitByScriptRuns(text: string): Array<{script: ScriptFamily; text: string}> {
  const runs: Array<{script: ScriptFamily; text: string}> = [];
  let curScript: ScriptFamily | null = null;
  let buf = '';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const sc = detectCharScript(ch);

    if (sc === null) {
      // Neutral character (space, punctuation, digit).
      // Look ahead if it's space/bracket before a different script so we break cleanly before the new script.
      if (/\s/.test(ch) && curScript !== null) {
        let j = i + 1;
        while (j < text.length && /\s/.test(text[j])) j++;
        const nextSc = j < text.length ? detectCharScript(text[j]) : null;
        if (nextSc && nextSc !== curScript) {
          if (buf.trim()) runs.push({script: curScript, text: buf.trim()});
          buf = '';
          curScript = null;
          i = j - 1;
          continue;
        }
      }
      buf += ch;
      continue;
    }

    if (curScript === null) {
      curScript = sc;
      buf += ch;
    } else if (sc === curScript) {
      buf += ch;
    } else {
      // Direct script switch without whitespace (e.g., "Готовить做饭" or "做饭zuòfàn")
      if (buf.trim()) runs.push({script: curScript, text: buf.trim()});
      buf = ch;
      curScript = sc;
    }
  }

  if (buf.trim() && curScript) {
    runs.push({script: curScript, text: buf.trim()});
  } else if (buf.trim() && runs.length > 0) {
    runs[runs.length - 1].text = `${runs[runs.length - 1].text} ${buf.trim()}`.trim();
  }

  return runs;
}

function extractTrailingNoteOrParenSplit(line: string): {
  main: string;
  parenInner?: string;
} {
  const m = line.match(/^(.*?)\s*[(\[（【]([^()\[\]（）【】]{1,140})[)\]）】]\s*$/);
  if (!m) return {main: line};
  const outer = m[1].trim();
  const inner = m[2].trim();
  if (!outer || !inner) return {main: line};
  return {main: outer, parenInner: inner};
}

function parseSingleLinePair(rawLine: string): ParsedFlashcardDraft | null {
  if (isSeparatorLine(rawLine)) return null;
  let line = stripLeadingMarker(rawLine);
  if (!line) return null;

  // 1. Markdown table row: | front | back | note |
  if (line.startsWith('|') && line.includes('|', 1)) {
    const cells = line
      .split('|')
      .map((c) => cleanField(c))
      .filter(Boolean);
    if (cells.length >= 2) {
      // Skip common header rows
      const firstLow = cells[0].toLowerCase();
      const secondLow = cells[1].toLowerCase();
      if (
        ['word', 'слово', 'term', 'front', 'русский', 'russian'].includes(firstLow) &&
        ['translation', 'перевод', 'meaning', 'back', 'english', 'chinese', 'значение'].includes(secondLow)
      ) {
        return null;
      }
      return {
        front: cells[0],
        back: cells[1],
        note: cells[2] ? cells.slice(2).join(' · ') : undefined,
      };
    }
  }

  // 2. Tab-separated (Excel / Google Sheets / Quizlet / Anki)
  if (line.includes('\t')) {
    const parts = line
      .split(/\t+/)
      .map((p) => cleanField(p))
      .filter(Boolean);
    if (parts.length >= 2) {
      return {
        front: parts[0],
        back: parts[1],
        note: parts.length > 2 ? parts.slice(2).join(' · ') : undefined,
      };
    }
  }

  // 3. Explicit delimiters with spaces or strong symbol separators
  const explicitPatterns: RegExp[] = [
    /\s+(?:↔|⇄|⇔|=>|->|→|—|–)\s+/,
    /\s+-\s+/,
    /\s+\|\s+/,
    /\s*;\s*/,
    /\s*=\s*/,
    /\s*(?:↔|⇄|⇔|=>|->|→|—|–)\s*/,
    /\s*\/\s+/,
    /\s+\/\s*/,
    /\s+:\s+/,
    /:\s+/,
  ];

  for (const re of explicitPatterns) {
    const m = re.exec(line);
    if (m && m.index > 0) {
      const left = cleanField(line.slice(0, m.index));
      const rightRaw = line.slice(m.index + m[0].length);
      if (left && rightRaw.trim()) {
        // Check if rightRaw has another delimiter or trailing parenthetical note
        const paren = extractTrailingNoteOrParenSplit(rightRaw);
        const rightClean = cleanField(paren.main);
        // Only split out parenthetical note if rightClean is non-empty
        if (rightClean && paren.parenInner) {
          return {front: left, back: rightClean, note: cleanField(paren.parenInner)};
        }
        return {front: left, back: cleanField(rightRaw)};
      }
    }
  }

  // 4. Hyphen or colon without spaces when adjacent scripts differ (e.g. "Готовить-做饭" or "Готовить:to cook")
  const tightSep = /^(.+?)\s*([-:])\s*(.+)$/.exec(line);
  if (tightSep) {
    const left = cleanField(tightSep[1]);
    const sep = tightSep[2];
    const right = cleanField(tightSep[3]);
    if (left && right) {
      const scL = detectDominantScript(left);
      const scR = detectDominantScript(right);
      if (sep === ':' || (scL !== scR && scL !== 'other' && scR !== 'other')) {
        return {front: left, back: right};
      }
    }
  }

  // 5. Trailing parentheses / brackets split (e.g. "Готовить (to cook)" or "Готовить [做饭]")
  const parenCheck = extractTrailingNoteOrParenSplit(line);
  if (parenCheck.parenInner) {
    // Wait: check if outer part ALREADY contains two distinct script runs (e.g. "Готовить 做饭 (zuòfàn)")
    const outerRuns = splitByScriptRuns(parenCheck.main);
    if (outerRuns.length >= 2) {
      return {
        front: cleanField(outerRuns[0].text),
        back: cleanField(outerRuns.slice(1).map((r) => r.text).join(' ')),
        note: cleanField(parenCheck.parenInner),
      };
    }
    const left = cleanField(parenCheck.main);
    const right = cleanField(parenCheck.parenInner);
    if (left && right) {
      return {front: left, back: right};
    }
  }

  // 6. Smart Script-Boundary Auto-Split (e.g., "Готовить 做饭", "Good morning Доброе утро", "做饭 готовить")
  const scriptRuns = splitByScriptRuns(line);
  if (scriptRuns.length >= 2) {
    const front = cleanField(scriptRuns[0].text);
    const second = cleanField(scriptRuns[1].text);
    const rest = scriptRuns
      .slice(2)
      .map((r) => cleanField(r.text))
      .filter(Boolean)
      .join(' ');
    if (front && second) {
      return {
        front,
        back: second,
        note: rest || undefined,
      };
    }
  }

  // 7. Comma separator (only if not a multi-clause sentence with commas on both sides)
  if (line.includes(',')) {
    const commaIdx = line.indexOf(',');
    const left = cleanField(line.slice(0, commaIdx));
    const right = cleanField(line.slice(commaIdx + 1));
    if (left && right) {
      return {front: left, back: right};
    }
  }

  // 8. Two plain space-separated words in the same script as last resort (e.g. "hola hello"),
  //    excluding Cyrillic so 2-word Russian phrases ("Доброе утро") stay intact for auto-translation.
  const words = line.split(/\s+/).filter(Boolean);
  if (words.length === 2 && detectDominantScript(line) !== 'cyrillic') {
    return {
      front: cleanField(words[0]),
      back: cleanField(words[1]),
    };
  }

  return null;
}

function isTableHeaderLine(line: string): boolean {
  if (!(line.startsWith('|') && line.includes('|', 1))) return false;
  const cells = line
    .split('|')
    .map((c) => cleanField(c).toLowerCase())
    .filter(Boolean);
  if (cells.length < 2) return false;
  return (
    ['word', 'слово', 'term', 'front', 'русский', 'russian'].includes(cells[0]) &&
    ['translation', 'перевод', 'meaning', 'back', 'english', 'chinese', 'значение'].includes(cells[1])
  );
}

export interface ParsedFlashcardDeck {
  deckName?: string;
  cards: ParsedFlashcardDraft[];
  unparsedLines: string[];
}

const FOLDER_KEYWORD_PREFIX_RE =
  /^(?:урок|тема|раздел|глава|модуль|занятие|папка|колода|набор|блок|неделя|день|список|часть|курс|уровень|lesson|unit|chapter|module|topic|folder|deck|set|part|week|day|section|class|hsk|第[一二三四五六七八九十百\d]+\s*[课单元章节回篇]|课程|主题|单元|课)(?=$|[\s:：\-—–№#\d.])/i;

const EXPLICIT_DIVIDER_RE = /^(?:={3,}|-{3,}|\*{3,}|_{3,}|—{3,}|–{3,})$/;

/**
 * Detects whether a line is a folder / lesson / section header rather than a vocabulary pair.
 * Handles:
 * - "Урок 1", "Урок 1: Еда", "Урок 2 - Семья", "Урок №3", "# Урок 4"
 * - "Lesson 1", "Unit 2: Travel", "HSK 3", "Папка: Глаголы", "Тема 5"
 * - "第一课", "第2单元", "主题：饮食"
 * - "[Урок 1]", "【Lesson 2】", "=== Урок 1 ===", "--- Lesson 2 ---"
 * - Trailing-colon title lines with no right-hand text ("Глаголы движения:")
 * - Carefully avoids misclassifying real vocabulary pairs like "Урок — lesson" or "Тема - topic".
 */
export function detectFolderHeader(rawLine: string): string | null {
  const trimmed = rawLine.trim();
  if (!trimmed || isSeparatorLine(trimmed) || isTableHeaderLine(trimmed)) return null;

  // 1. Markdown heading: "# Title", "## Lesson 2"
  const mdMatch = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(trimmed);
  if (mdMatch) {
    const clean = cleanField(mdMatch[1]).replace(/:$/, '').trim();
    return clean ? clean.slice(0, 80) : null;
  }

  // 2. Decorative framed header: "=== Урок 1 ===", "--- Lesson 2 ---", "[Урок 1]", "【第1课】"
  const framedMatch =
    /^(?:[=\-*—–]{2,}\s*(.+?)\s*[=\-*—–]{2,}|[\[\【]\s*([^\[\]【】]{1,80})\s*[\]\】])$/.exec(trimmed);
  if (framedMatch) {
    const inner = cleanField(framedMatch[1] || framedMatch[2] || '').replace(/:$/, '').trim();
    if (inner && !/^\[?\s*[xX✓✔]?\s*\]?$/.test(inner)) {
      return inner.slice(0, 80);
    }
  }

  // 3. Standalone trailing colon title with nothing after colon: "Еда и напитки:" or "Kitchen verbs:"
  if (/^[^:\t|]{2,72}[:：]\s*$/.test(trimmed)) {
    const title = cleanField(trimmed.slice(0, -1));
    if (title) return title.slice(0, 80);
  }

  // Strip optional bullet / list prefix for keyword check
  const stripped = stripLeadingMarker(trimmed);
  if (!stripped || stripped.length > 85) return null;

  // 4. Keyworded lesson/folder lines ("Урок 1", "Урок 1: Еда", "Lesson 2 - Food", "Папка: Семья")
  if (FOLDER_KEYWORD_PREFIX_RE.test(stripped)) {
    // Reject if it looks like a cross-script vocabulary pair for the literal noun ("Урок - lesson", "Урок: 课")
    const pairMatch = /^([^\s:：\-—–]+)\s*(?::|：|\t|\s+[-—–]\s+|\s+)\s*(.+)$/.exec(stripped);
    if (pairMatch) {
      const left = pairMatch[1];
      const right = pairMatch[2];
      const leftScript = detectDominantScript(left);
      const rightScript = detectDominantScript(right);
      const isNumberedOrTitled = /^(?:\d+|№\s*\d+|[IVXLCDM]+)\b/i.test(right) || /[:：]/.test(stripped.slice(0, left.length + 2));
      const isFolderKeyword = /^(?:папка|колода|набор|список|folder|deck|set|topic|тема|раздел|урок|lesson|unit|hsk)\s*[:：]/i.test(stripped);
      if (
        !isNumberedOrTitled &&
        !isFolderKeyword &&
        leftScript !== rightScript &&
        leftScript !== 'other' &&
        rightScript !== 'other' &&
        !/\d/.test(left)
      ) {
        return null;
      }
    }
    return stripped.replace(/:$/, '').trim().slice(0, 80);
  }

  return null;
}

function finalizeOrphans(
  pendingOrphanLines: Array<{raw: string; clean: string; script: ScriptFamily}>,
  cards: ParsedFlashcardDraft[],
  unparsedLines: string[]
): void {
  for (const orphan of pendingOrphanLines) {
    if (hasRussianText(orphan.clean)) {
      cards.push({front: orphan.clean, back: ''});
    } else {
      unparsedLines.push(orphan.raw);
    }
  }
  pendingOrphanLines.length = 0;
}

function dedupeCards(cards: ParsedFlashcardDraft[]): ParsedFlashcardDraft[] {
  const seen = new Set<string>();
  const deduped: ParsedFlashcardDraft[] = [];
  for (const c of cards) {
    const key = `${c.front.toLowerCase()}::${c.back.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(c);
  }
  return deduped;
}

/**
 * Splits a single large paste into multiple named decks/folders when headings like
 * "Урок 1", "Lesson 2: Food", "Тема: ...", "# Раздел 3", or "===" dividers are present.
 * Supports pasting 10-20 lessons of 75+ words in one shot.
 */
export function parseFlashcardBatches(
  rawText: string,
  defaultDeckName?: string
): {
  decks: ParsedFlashcardDeck[];
  totalCards: number;
  totalUnparsed: number;
} {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const rawDecks: Array<{
    deckName?: string;
    cards: ParsedFlashcardDraft[];
    unparsedLines: string[];
    orphans: Array<{raw: string; clean: string; script: ScriptFamily}>;
  }> = [];

  const cleanDefault = defaultDeckName?.trim() || undefined;
  let current = {
    deckName: cleanDefault as string | undefined,
    cards: [] as ParsedFlashcardDraft[],
    unparsedLines: [] as string[],
    orphans: [] as Array<{raw: string; clean: string; script: ScriptFamily}>,
  };
  let dividerCount = 1;

  const commitCurrentIfPopulated = () => {
    finalizeOrphans(current.orphans, current.cards, current.unparsedLines);
    if (current.cards.length > 0) {
      rawDecks.push({
        deckName: current.deckName,
        cards: dedupeCards(current.cards),
        unparsedLines: [...current.unparsedLines],
        orphans: [],
      });
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Explicit visual divider (===, ---, ***) starts a fresh section if current already has cards
    if (EXPLICIT_DIVIDER_RE.test(trimmed)) {
      finalizeOrphans(current.orphans, current.cards, current.unparsedLines);
      if (current.cards.length > 0) {
        commitCurrentIfPopulated();
        dividerCount += 1;
        current = {
          deckName: cleanDefault ? `${cleanDefault} (${dividerCount})` : `Lesson ${dividerCount}`,
          cards: [],
          unparsedLines: [],
          orphans: [],
        };
      }
      continue;
    }

    if (isSeparatorLine(trimmed) || isTableHeaderLine(trimmed)) continue;

    // Folder / Lesson heading line?
    const header = detectFolderHeader(trimmed);
    if (header) {
      finalizeOrphans(current.orphans, current.cards, current.unparsedLines);
      if (current.cards.length > 0) {
        commitCurrentIfPopulated();
        current = {
          deckName: header,
          cards: [],
          unparsedLines: [],
          orphans: [],
        };
      } else {
        current.deckName = header;
      }
      continue;
    }

    const parsed = parseSingleLinePair(trimmed);
    if (parsed) {
      current.cards.push(parsed);
    } else {
      const clean = cleanField(stripLeadingMarker(trimmed));
      if (!clean) continue;
      const script = detectDominantScript(clean);
      const prev = current.orphans[current.orphans.length - 1];
      if (prev && prev.script !== script && prev.script !== 'other' && script !== 'other') {
        current.orphans.pop();
        current.cards.push({front: prev.clean, back: clean});
      } else {
        current.orphans.push({raw: trimmed, clean, script});
      }
    }
  }

  commitCurrentIfPopulated();

  // Combine decks with identical deck names if repeated headers occurred, keeping order
  const mergedMap = new Map<string, ParsedFlashcardDeck>();
  for (const d of rawDecks) {
    const key = d.deckName ?? '__DEFAULT__';
    const existing = mergedMap.get(key);
    if (existing) {
      existing.cards = dedupeCards([...existing.cards, ...d.cards]);
      existing.unparsedLines.push(...d.unparsedLines);
    } else {
      mergedMap.set(key, {
        deckName: d.deckName,
        cards: d.cards,
        unparsedLines: d.unparsedLines,
      });
    }
  }

  const decks = Array.from(mergedMap.values());
  const totalCards = decks.reduce((sum, d) => sum + d.cards.length, 0);
  const totalUnparsed = decks.reduce((sum, d) => sum + d.unparsedLines.length, 0);
  return {decks, totalCards, totalUnparsed};
}

/**
 * Parses arbitrary user-pasted vocabulary lists in any language or format into flashcard pairs.
 * Supports:
 * - "Готовить 做饭" (automatic script-boundary detection across Cyrillic/CJK/Latin/etc.)
 * - "Готовить - 做饭", "Готовить: 做饭", "Готовить = перевод", "Готовить -> meaning"
 * - Tab-separated (Excel / Google Sheets / Quizlet)
 * - Numbered / bulleted lists ("1. ...", "• ...")
 * - Markdown tables ("| word | translation |")
 * - Parentheses / brackets ("Готовить (to cook)")
 * - Alternating 2-line pairs when lines have different scripts
 */
export function parseFlashcardInput(rawText: string): {
  cards: ParsedFlashcardDraft[];
  unparsedLines: string[];
} {
  const {decks} = parseFlashcardBatches(rawText);
  const allCards = dedupeCards(decks.flatMap((d) => d.cards));
  const allUnparsed = decks.flatMap((d) => d.unparsedLines);
  return {cards: allCards, unparsedLines: allUnparsed};
}

