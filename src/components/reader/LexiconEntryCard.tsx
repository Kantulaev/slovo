import React, {useMemo} from 'react';
import {BollsDictEntry} from '../../types';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';

export interface ParsedLexiconField {
  label: string;
  value: string;
  kind: 'original' | 'pronunciation' | 'pos' | 'etymology' | 'other';
}

export interface LexiconSenseChild {
  label: string;
  details: string[];
}

export interface LexiconSenseNode {
  text: string;
  children: LexiconSenseChild[];
}

export interface ParsedLexiconEntry {
  headword: string;
  translit: string;
  shortMeaning: string;
  senses: string[];
  senseNodes: LexiconSenseNode[];
  fields: ParsedLexiconField[];
}

const ENTITY_DECODE: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&laquo;': '«',
  '&raquo;': '»',
  '&mdash;': '—',
  '&ndash;': '–',
};

function decodeEntities(raw: string): string {
  return raw.replace(/&[a-zA-Z#0-9]+;/g, (m) => ENTITY_DECODE[m] ?? m);
}

interface HtmlLine {
  depth: number;
  kind: 'li' | 'p';
  text: string;
}

/**
 * Parses raw Bolls BDBT HTML (both nested Hebrew `<ol><li>` trees—even with omitted `</li>`—
 * and Greek `<p><b>1.</b>...</p>` outlines) into structured depth-aware lines without gluing words together.
 */
function tokenizeLexiconHtml(raw: string): HtmlLine[] {
  const lines: HtmlLine[] = [];
  let listDepth = 0;
  let curDepth = 0;
  let curKind: 'li' | 'p' = 'p';
  let curText = '';

  const flush = () => {
    const cleaned = decodeEntities(curText)
      .replace(/[ \t\r\n]+/g, ' ')
      .trim();
    if (cleaned) {
      lines.push({depth: curDepth, kind: curKind, text: cleaned});
    }
    curText = '';
  };

  const parts = raw.split(/(<[^>]+>)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('<')) {
      const tag = part.toLowerCase();
      if (/^<(?:ol|ul)\b/.test(tag)) {
        flush();
        listDepth += 1;
      } else if (/^<\/(?:ol|ul)>/.test(tag)) {
        flush();
        listDepth = Math.max(0, listDepth - 1);
        curDepth = listDepth;
        curKind = listDepth > 0 ? 'li' : 'p';
      } else if (/^<li\b/.test(tag)) {
        flush();
        curDepth = Math.max(1, listDepth);
        curKind = 'li';
      } else if (/^<\/li>/.test(tag)) {
        flush();
      } else if (/^<(?:\/?(?:p|div|tr|h[1-6])|br)\b/.test(tag)) {
        flush();
        curDepth = 0;
        curKind = 'p';
      } else if (!/^<\/?(?:b|strong|i|em|u|span|a|he|el|font)\b/.test(tag)) {
        curText += ' ';
      }
      continue;
    }
    curText += part;
  }
  flush();
  return lines;
}

const KNOWN_LABELS: Array<{
  pattern: string;
  key: 'orig' | 'translit' | 'phonetic' | 'pos' | 'origin' | 'tdnt' | 'twot' | 'strongs' | 'def';
  kind: ParsedLexiconField['kind'];
}> = [
  {pattern: 'Original(?: Word)?', key: 'orig', kind: 'original'},
  {pattern: 'Transliteration', key: 'translit', kind: 'pronunciation'},
  {pattern: 'Phonetic Spelling', key: 'phonetic', kind: 'pronunciation'},
  {pattern: 'Phonetic', key: 'phonetic', kind: 'pronunciation'},
  {pattern: 'Pronunciation', key: 'phonetic', kind: 'pronunciation'},
  {pattern: 'Part\\(s\\) of speech', key: 'pos', kind: 'pos'},
  {pattern: 'Part of Speech', key: 'pos', kind: 'pos'},
  {pattern: 'Origin', key: 'origin', kind: 'etymology'},
  {pattern: 'Root Word', key: 'origin', kind: 'etymology'},
  {pattern: 'TDNT entry', key: 'tdnt', kind: 'other'},
  {pattern: 'TWOT entry', key: 'twot', kind: 'other'},
  {pattern: "Strong'?s", key: 'strongs', kind: 'other'},
  {pattern: 'BDB Definition', key: 'def', kind: 'other'},
  {pattern: 'Thayer Definition', key: 'def', kind: 'other'},
  {pattern: 'Definition', key: 'def', kind: 'other'},
];

const LABEL_ALTERNATION = KNOWN_LABELS.map((l) => l.pattern).join('|');
const LINE_LABEL_RE = new RegExp(`^[\\s.;—-]*(${LABEL_ALTERNATION})\\s*:\\s*(.*)$`, 'i');
const INLINE_LABEL_SPLIT_RE = new RegExp(`(?=(?:^|[\\s.;-])(?:${LABEL_ALTERNATION})\\s*:)`, 'gi');

function cleanFieldValue(val: string): string {
  return val
    .replace(/\s*[-–—]+\s*$/, '')
    .replace(/^[.:;\s"'-]+/, '')
    .replace(/["']+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function addConciseField(
  fields: ParsedLexiconField[],
  seenFieldKeys: Set<string>,
  key: 'phonetic' | 'pos' | 'origin',
  rawValue: string,
  labels: Record<'phonetic' | 'pos' | 'origin', string>
) {
  const cleaned = cleanFieldValue(rawValue);
  if (!cleaned) return;
  const label = key === 'pos' ? labels.pos : key === 'origin' ? labels.origin : labels.phonetic;
  const kind: ParsedLexiconField['kind'] =
    key === 'pos' ? 'pos' : key === 'origin' ? 'etymology' : 'pronunciation';
  const conciseVal =
    key === 'pos'
      ? cleaned.split(/[.;(]/)[0].trim()
      : cleaned.split(/[.;]/)[0].trim();
  const dedupeKey = `${key}:${conciseVal.toLowerCase()}`;
  if (conciseVal && !seenFieldKeys.has(dedupeKey)) {
    seenFieldKeys.add(dedupeKey);
    fields.push({label, value: conciseVal, kind});
  }
}

export function normalizeLexiconDivineNames(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/Yᵉhôvâh|Yᵉhovâh|Yᵉhovih|Yehovah|Yehovih/gi, 'Yahweh')
    .replace(/yeh-ho-vaw|yeh-ho-vee/gi, 'yah-weh')
    .replace(/\bJehovah-([a-z]+)/gi, 'Yahweh-$1')
    .replace(/\bJehov(?:ah|ih)\b/gi, 'Yahweh')
    .replace(/\bthe LORD\b/g, 'Yahweh')
    .replace(/\bLORD\b/g, 'Yahweh');
}

export function parseLexiconEntry(
  entry: BollsDictEntry,
  labels: Record<'phonetic' | 'pos' | 'origin', string>
): ParsedLexiconEntry {
  const headword = (entry.lexeme || entry.topic || '').trim();
  const translit = normalizeLexiconDivineNames(entry.transliteration || entry.pronunciation || '').trim();
  const rawDef = normalizeLexiconDivineNames(entry.definition || '');
  const cleanShortDef = normalizeLexiconDivineNames(entry.short_definition || '');
  const hasHtml = /<[a-z!/]/i.test(rawDef);

  const fields: ParsedLexiconField[] = [];
  const seenFieldKeys = new Set<string>();
  const senseNodes: LexiconSenseNode[] = [];

  if (hasHtml) {
    const htmlLines = tokenizeLexiconHtml(rawDef);
    let inDefSection = false;
    let curTop: LexiconSenseNode | null = null as LexiconSenseNode | null;
    let curSub: LexiconSenseChild | null = null as LexiconSenseChild | null;
    let expectedSubNum = 1;

    const pushTop = (text: string): LexiconSenseNode => {
      const node: LexiconSenseNode = {text, children: []};
      senseNodes.push(node);
      expectedSubNum = 1;
      return node;
    };

    for (const line of htmlLines) {
      const labelMatch = line.text.match(LINE_LABEL_RE);
      if (line.depth === 0 && labelMatch) {
        const rawLabel = labelMatch[1].trim();
        const rest = (labelMatch[2] || '').trim();
        const meta = KNOWN_LABELS.find((l) => new RegExp(`^${l.pattern}$`, 'i').test(rawLabel));
        if (meta) {
          if (meta.key === 'def') {
            inDefSection = true;
            if (rest) {
              curTop = pushTop(rest.replace(/^\d{1,2}\.\s*/, '').trim());
              curSub = null;
            }
            continue;
          }
          if (meta.key === 'phonetic' || meta.key === 'pos' || meta.key === 'origin') {
            inDefSection = false;
            addConciseField(fields, seenFieldKeys, meta.key, rest, labels);
            continue;
          }
          // Skip Original / Transliteration / TDNT / TWOT / Strongs wall-of-text metadata
          inDefSection = false;
          continue;
        }
      }

      // Hierarchical list items (Hebrew BDB <ol><li>...<ol><li>...)
      if (line.depth >= 1) {
        inDefSection = true;
        if (line.depth === 1) {
          curTop = pushTop(line.text);
          curSub = null;
        } else if (line.depth === 2) {
          if (!curTop) {
            curTop = pushTop(line.text);
            curSub = null;
          } else {
            curSub = {label: line.text, details: []};
            curTop.children.push(curSub);
          }
        } else {
          if (!curTop) {
            curTop = pushTop(line.text);
            curSub = null;
          } else if (!curSub) {
            curSub = {label: line.text, details: []};
            curTop.children.push(curSub);
          } else {
            curSub.details.push(line.text);
          }
        }
        continue;
      }

      // Paragraph outlines (Greek Thayer: <p><b>1.</b> ... </p><p><b>a.</b> ...</p>)
      if (inDefSection) {
        const numMatch = line.text.match(/^(\d{1,2})\.\s+([\s\S]+)$/);
        const alphaMatch = line.text.match(/^([a-z])\.\s+([\s\S]+)$/i);
        if (numMatch) {
          const n = Number(numMatch[1]);
          if (!curTop) {
            curTop = pushTop(numMatch[2].trim());
            curSub = null;
          } else if (curSub && n !== senseNodes.length + 1 && (n === expectedSubNum || n === 1)) {
            curSub.details.push(numMatch[2].trim());
            expectedSubNum = n + 1;
          } else if (curSub && n === 1 && senseNodes.length >= 1) {
            curSub.details.push(numMatch[2].trim());
            expectedSubNum = 2;
          } else {
            curTop = pushTop(numMatch[2].trim());
            curSub = null;
          }
        } else if (alphaMatch) {
          if (!curTop) {
            curTop = pushTop(alphaMatch[2].trim());
            curSub = null;
          } else {
            curSub = {label: `${alphaMatch[1].toLowerCase()}.`, details: [alphaMatch[2].trim()]};
            expectedSubNum = 1;
            curTop.children.push(curSub);
          }
        } else if (!/^(Original|Transliteration|Phonetic|Origin|TDNT|TWOT|Part|Strong)/i.test(line.text)) {
          if (!curTop) {
            curTop = pushTop(line.text);
            curSub = null;
          } else if (curSub) {
            curSub.details.push(line.text);
          } else {
            curTop.children.push({label: line.text, details: []});
          }
        }
      }
    }
  } else {
    // Plain-text fallback when HTML structure was absent
    const cleanPlain = decodeEntities(rawDef).replace(/\s+/g, ' ').trim();
    const chunks = cleanPlain.split(INLINE_LABEL_SPLIT_RE);
    const proseParts: string[] = [];
    let defBody = '';

    for (const chunk of chunks) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;
      const m = trimmed.match(LINE_LABEL_RE);
      if (m) {
        const rawLabel = m[1].trim();
        const rawValue = (m[2] || '').trim();
        const meta = KNOWN_LABELS.find((l) => new RegExp(`^${l.pattern}$`, 'i').test(rawLabel));
        if (!meta) continue;
        if (meta.key === 'def') {
          defBody = cleanFieldValue(rawValue);
        } else if (meta.key === 'phonetic' || meta.key === 'pos' || meta.key === 'origin') {
          addConciseField(fields, seenFieldKeys, meta.key, rawValue, labels);
        }
      } else {
        proseParts.push(trimmed);
      }
    }

    let mainProse = (defBody || proseParts.join(' ')).replace(/\s+/g, ' ').trim();
    if (headword && mainProse.startsWith(headword)) {
      mainProse = mainProse.slice(headword.length).replace(/^[\s,;:.—-]+/, '').trim();
    }
    const items = mainProse
      .replace(/•\s*/g, '\n')
      .replace(/\s+(?=\d{1,2}\.\s)/g, '\n')
      .split('\n')
      .map((s) => s.replace(/^\d{1,2}\.\s*/, '').trim())
      .filter((s) => s.length > 1);
    for (const item of items.slice(0, 7)) {
      senseNodes.push({text: item, children: []});
    }
  }

  // Pick a genuinely meaningful primary meaning (filter Bolls KJV artifacts like "[idiom] common")
  const rawShort = decodeEntities(cleanShortDef).replace(/\s+/g, ' ').trim();
  const isNoisyShort = !rawShort || /^\[/.test(rawShort) || /^[+X]\s/.test(rawShort);
  const firstSenseText = senseNodes[0]?.text || '';
  const firstChildSummary = senseNodes[0]?.children
    .slice(0, 3)
    .map((c) => (c.details.length > 0 && /^[a-z]\.$/.test(c.label) ? c.details[0] : c.label))
    .join(', ');

  let shortMeaning = rawShort;
  if (isNoisyShort) {
    shortMeaning =
      firstSenseText && !/^\(/.test(firstSenseText)
        ? firstSenseText
        : firstChildSummary || rawShort.replace(/\[[^\]]+\]\s*/g, '').trim();
  } else if (
    firstSenseText &&
    firstSenseText.length <= 45 &&
    !/^\(/.test(firstSenseText) &&
    !firstSenseText.toLowerCase().includes(rawShort.toLowerCase()) &&
    ['account', 'choose', 'exceeding', 'angels'].includes(rawShort.toLowerCase())
  ) {
    shortMeaning = firstSenseText;
  }

  const trimmedNodes = senseNodes.slice(0, 6).map((n) => ({
    text: n.text,
    children: n.children.slice(0, 6).map((c) => ({
      label: c.label,
      details: c.details.slice(0, 6),
    })),
  }));

  const flatSenses = trimmedNodes.map((n) => {
    if (n.children.length === 0) return n.text;
    const subText = n.children
      .map((c) => (c.details.length > 0 ? `${c.label}: ${c.details.join('; ')}` : c.label))
      .join(' · ');
    return `${n.text} — ${subText}`;
  });

  return {
    headword,
    translit,
    shortMeaning,
    senses: flatSenses,
    senseNodes: trimmedNodes,
    fields,
  };
}

function renderWithStrongsLinks(
  text: string,
  onSelectStrongs?: (code: string) => void
): React.ReactNode {
  if (!onSelectStrongs) return text;
  const parts = text.split(/(\b[HG]\d{1,5}\b)/gi);
  return parts.map((part, i) =>
    /^[HG]\d{1,5}$/i.test(part) ? (
      <button
        key={i}
        type="button"
        onClick={() => onSelectStrongs(part.toUpperCase())}
        className="inline-flex items-center px-1.5 py-0.2 mx-0.5 rounded bg-[#FDF4E2] dark:bg-[#2B2111] border border-[#E7AD56]/45 text-[#9A5E14] dark:text-[#F3C86B] font-mono text-[10px] font-bold hover:underline cursor-pointer"
      >
        {part.toUpperCase()}
      </button>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

interface Props {
  entry: BollsDictEntry;
  onSelectStrongs?: (code: string) => void;
  compact?: boolean;
}

export const LexiconEntryCard: React.FC<Props> = ({entry, onSelectStrongs, compact = false}) => {
  const {settings} = useApp();
  const labels = useMemo(
    () => ({
      phonetic: pickL(settings.uiLang, 'Phonetic', 'Звучание', '读音'),
      pos: pickL(settings.uiLang, 'Part of Speech', 'Часть речи', '词性'),
      origin: pickL(settings.uiLang, 'Root', 'Корень', '词根'),
    }),
    [settings.uiLang]
  );

  const parsed = useMemo(() => parseLexiconEntry(entry, labels), [entry, labels]);
  const isRtlHead = /[\u0590-\u05FF\u0600-\u06FF]/.test(parsed.headword);
  const strongsTopic = /^[HG]\d{1,5}$/i.test(entry.topic?.trim() ?? '')
    ? entry.topic.trim().toUpperCase()
    : null;

  return (
    <div
      className={`min-w-0 max-w-full rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] break-words [overflow-wrap:anywhere] ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      {/* Headword + Translit + Strong's */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
        <div className="flex items-baseline gap-2 flex-wrap min-w-0">
          <span
            dir={isRtlHead ? 'rtl' : 'ltr'}
            className="font-serif text-lg sm:text-xl font-bold text-[#2D6A4F] dark:text-[#66BA93] break-words [overflow-wrap:anywhere]"
          >
            {parsed.headword}
          </span>
          {parsed.translit && (
            <span className="text-[11px] italic text-[#6B766C] dark:text-[#98A69C] break-words [overflow-wrap:anywhere]">
              /{parsed.translit}/
            </span>
          )}
        </div>
        {strongsTopic && (
          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F3C86B] shrink-0">
            {strongsTopic}
          </span>
        )}
      </div>

      {/* Primary Meaning */}
      {parsed.shortMeaning && (
        <div className="text-xs sm:text-sm font-bold text-[#222B24] dark:text-[#F4EFE6] leading-snug break-words">
          {parsed.shortMeaning}
        </div>
      )}

      {/* Compact inline chips: Part of speech, Root, Phonetic */}
      {parsed.fields.length > 0 && (
        <div className="flex flex-wrap gap-1.5 min-w-0">
          {parsed.fields.map((chip, i) => (
            <span
              key={i}
              className="max-w-full inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFFDF8] dark:bg-[#19221D] border border-[#EAE1CE] dark:border-[#28352D] text-[11px] text-[#4F5B52] dark:text-[#C5D1C8] break-words [overflow-wrap:anywhere]"
            >
              <span className="text-[#8E9790]">{chip.label}:</span>
              <span className="font-semibold">{renderWithStrongsLinks(chip.value, onSelectStrongs)}</span>
            </span>
          ))}
        </div>
      )}

      {/* Structured Hierarchical Senses (handles both Hebrew BDB <ol><li> trees & Greek Thayer outlines) */}
      {parsed.senseNodes.length > 0 && (
        <ol className="space-y-2 text-xs text-[#3B463D] dark:text-[#D1DACF] leading-snug list-none pl-0">
          {parsed.senseNodes.map((node, i) => (
            <li key={i} className="space-y-1">
              <div className="flex items-start gap-1.5">
                <span className="font-mono text-[10px] font-bold text-[#2D6A4F] dark:text-[#66BA93] mt-0.5 shrink-0">
                  {i + 1}.
                </span>
                <span className={node.children.length > 0 ? 'font-semibold text-[#222B24] dark:text-[#F4EFE6]' : ''}>
                  {renderWithStrongsLinks(node.text, onSelectStrongs)}
                </span>
              </div>
              {node.children.length > 0 && (
                <ul className="pl-4 space-y-0.5 border-l-2 border-[#E7DEC9] dark:border-[#2A3830] ml-1.5 list-none">
                  {node.children.map((ch, ci) => {
                    const isLetterLabel = /^[a-z]\.$/.test(ch.label);
                    return (
                      <li key={ci} className="text-[11px] leading-snug text-[#4E5B51] dark:text-[#BDCAC1]">
                        {isLetterLabel ? (
                          <>
                            <span className="font-mono font-bold text-[#9A5E14] dark:text-[#E7AD56] mr-1">
                              {ch.label}
                            </span>
                            <span>{renderWithStrongsLinks(ch.details.join('; '), onSelectStrongs)}</span>
                          </>
                        ) : (
                          <>
                            <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                              {renderWithStrongsLinks(ch.label, onSelectStrongs)}
                            </span>
                            {ch.details.length > 0 && (
                              <span> — {renderWithStrongsLinks(ch.details.join('; '), onSelectStrongs)}</span>
                            )}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
