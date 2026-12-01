import React, {useMemo} from 'react';
import {BollsDictEntry} from '../../types';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';

export interface ParsedLexiconField {
  label: string;
  value: string;
  kind: 'original' | 'pronunciation' | 'pos' | 'etymology' | 'other';
}

export interface ParsedLexiconEntry {
  headword: string;
  translit: string;
  shortMeaning: string;
  senses: string[];
  fields: ParsedLexiconField[];
}

function decodeHtmlAndClean(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const KNOWN_LABELS: Array<{pattern: string; key: 'orig' | 'translit' | 'phonetic' | 'pos' | 'origin' | 'tdnt' | 'twot' | 'strongs' | 'def'; kind: ParsedLexiconField['kind']}> = [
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

function cleanFieldValue(val: string): string {
  return val
    .replace(/\s*[-–—]+\s*$/, '')
    .replace(/^[.:;\s-]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseLexiconEntry(
  entry: BollsDictEntry,
  labels: Record<'phonetic' | 'pos' | 'origin', string>
): ParsedLexiconEntry {
  const headword = (entry.lexeme || entry.topic || '').trim();
  const translit = (entry.transliteration || entry.pronunciation || '').trim();
  const shortMeaning = decodeHtmlAndClean(entry.short_definition || '');
  const body = decodeHtmlAndClean(entry.definition || '');

  const labelAlternation = KNOWN_LABELS.map((l) => l.pattern).join('|');
  const labelSplitRe = new RegExp(`(?=(?:^|[\\s.;-])(?:${labelAlternation})\\s*:)`, 'gi');
  const labelMatchRe = new RegExp(`^[\\s.;-]*(${labelAlternation})\\s*:\\s*([\\s\\S]+)$`, 'i');

  const chunks = body.split(labelSplitRe);
  const proseParts: string[] = [];
  const fields: ParsedLexiconField[] = [];
  let defBody = '';
  const seenFieldKeys = new Set<string>();

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const m = trimmed.match(labelMatchRe);
    if (m) {
      const rawLabel = m[1].trim();
      const rawValue = cleanFieldValue(m[2]);
      const meta = KNOWN_LABELS.find((l) => new RegExp(`^${l.pattern}$`, 'i').test(rawLabel));
      if (!meta || !rawValue) continue;
      if (meta.key === 'def') {
        defBody = rawValue;
        continue;
      }
      if (meta.key === 'orig' || meta.key === 'translit' || meta.key === 'tdnt' || meta.key === 'twot' || meta.key === 'strongs') {
        continue;
      }
      const label = meta.key === 'pos' ? labels.pos : meta.key === 'origin' ? labels.origin : labels.phonetic;
      const conciseVal =
        meta.key === 'pos'
          ? rawValue.split(/[.;(]/)[0].trim()
          : meta.key === 'origin'
          ? rawValue.split(/[.;]/)[0].trim()
          : rawValue.split(/[.;]/)[0].trim();
      const dedupeKey = `${meta.key}:${conciseVal.toLowerCase()}`;
      if (conciseVal && !seenFieldKeys.has(dedupeKey)) {
        seenFieldKeys.add(dedupeKey);
        fields.push({label, value: conciseVal, kind: meta.kind});
      }
    } else {
      proseParts.push(trimmed);
    }
  }

  let mainProse = (defBody || proseParts.join(' ')).replace(/\s+/g, ' ').trim();
  if (headword && mainProse.startsWith(headword)) {
    mainProse = mainProse.slice(headword.length).replace(/^[\s,;:.—-]+/, '').trim();
  }
  if (shortMeaning && mainProse.toLowerCase() === shortMeaning.toLowerCase()) {
    mainProse = '';
  }

  // Split numbered/bulleted senses cleanly so every sense renders as a crisp short item
  const rawSenses = mainProse
    ? mainProse
        .replace(/•\s*/g, '\n')
        .replace(/\s+(?=\d{1,2}\.\s)/g, '\n')
        .replace(/\s+(?=[a-f]\.\s)/gi, '\n')
        .split('\n')
        .map((s) => s.replace(/^\d{1,2}\.\s*|^[a-f]\.\s*/i, '').trim())
        .filter((s) => s.length > 1)
    : [];

  return {
    headword,
    translit,
    shortMeaning,
    senses: rawSenses.slice(0, 7),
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
      className={`rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      {/* Headword + Translit + Strong's */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2 flex-wrap min-w-0">
          <span
            dir={isRtlHead ? 'rtl' : 'ltr'}
            className="font-serif text-lg sm:text-xl font-bold text-[#2D6A4F] dark:text-[#66BA93]"
          >
            {parsed.headword}
          </span>
          {parsed.translit && (
            <span className="text-[11px] italic text-[#6B766C] dark:text-[#98A69C]">
              /{parsed.translit}/
            </span>
          )}
        </div>
        {strongsTopic && (
          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F3C86B]">
            {strongsTopic}
          </span>
        )}
      </div>

      {/* Primary Meaning */}
      {parsed.shortMeaning && (
        <div className="text-xs sm:text-sm font-bold text-[#222B24] dark:text-[#F4EFE6] leading-snug">
          {parsed.shortMeaning}
        </div>
      )}

      {/* Compact inline chips: Part of speech, Root, Phonetic */}
      {parsed.fields.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {parsed.fields.map((chip, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFFDF8] dark:bg-[#19221D] border border-[#EAE1CE] dark:border-[#28352D] text-[11px] text-[#4F5B52] dark:text-[#C5D1C8]"
            >
              <span className="text-[#8E9790]">{chip.label}:</span>
              <span className="font-semibold">{renderWithStrongsLinks(chip.value, onSelectStrongs)}</span>
            </span>
          ))}
        </div>
      )}

      {/* Clean, Concise Numbered Senses (visible immediately, no clutter) */}
      {parsed.senses.length > 0 && (
        <ol className="space-y-1 text-xs text-[#3B463D] dark:text-[#D1DACF] leading-snug list-none pl-0">
          {parsed.senses.map((sense, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <span className="font-mono text-[10px] font-bold text-[#2D6A4F] dark:text-[#66BA93] mt-0.5 shrink-0">
                {i + 1}.
              </span>
              <span>{renderWithStrongsLinks(sense, onSelectStrongs)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
