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
  const rawLines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => !isSeparatorLine(l) && !isTableHeaderLine(l));

  const cards: ParsedFlashcardDraft[] = [];
  const pendingOrphanLines: Array<{raw: string; clean: string; script: ScriptFamily}> = [];

  for (const rawLine of rawLines) {
    const parsed = parseSingleLinePair(rawLine);
    if (parsed) {
      // Flush any previous unmatched orphan before keeping order clean
      cards.push(parsed);
    } else {
      const clean = cleanField(stripLeadingMarker(rawLine));
      if (!clean) continue;
      const script = detectDominantScript(clean);
      const prev = pendingOrphanLines[pendingOrphanLines.length - 1];
      if (prev && prev.script !== script && prev.script !== 'other' && script !== 'other') {
        pendingOrphanLines.pop();
        cards.push({front: prev.clean, back: clean});
      } else {
        pendingOrphanLines.push({raw: rawLine, clean, script});
      }
    }
  }

  // Promote standalone Russian words/phrases (no translation supplied) so Gemini auto-translates them to ZH + EN
  const unparsedLines: string[] = [];
  for (let i = 0; i < pendingOrphanLines.length; i++) {
    const orphan = pendingOrphanLines[i];
    if (hasRussianText(orphan.clean)) {
      cards.push({front: orphan.clean, back: ''});
    } else {
      unparsedLines.push(orphan.raw);
    }
  }

  // Deduplicate exact pairs within this import batch while preserving order
  const seen = new Set<string>();
  const deduped: ParsedFlashcardDraft[] = [];
  for (const c of cards) {
    const key = `${c.front.toLowerCase()}::${c.back.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(c);
  }

  return {cards: deduped, unparsedLines};
}
