import React, {useMemo} from 'react';
import {BollsDictEntry} from '../../types';

export interface ParsedLexiconField {
  label: string;
  value: string;
  kind: 'original' | 'pronunciation' | 'pos' | 'etymology' | 'category' | 'usage' | 'other';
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

const KNOWN_LABELS: Array<{pattern: string; label: string; kind: ParsedLexiconField['kind']}> = [
  {pattern: 'Оригинал', label: 'Оригинал', kind: 'original'},
  {pattern: 'Original(?: Word)?', label: 'Original', kind: 'original'},
  {pattern: 'Transliteration', label: 'Транслит', kind: 'pronunciation'},
  {pattern: 'Phonetic Spelling', label: 'Произношение', kind: 'pronunciation'},
  {pattern: 'Phonetic', label: 'Звучание', kind: 'pronunciation'},
  {pattern: 'Pronunciation', label: 'Звучание', kind: 'pronunciation'},
  {pattern: 'Часть речи', label: 'Часть речи', kind: 'pos'},
  {pattern: 'Part\\(s\\) of speech', label: 'Часть речи', kind: 'pos'},
  {pattern: 'Part of Speech', label: 'Часть речи', kind: 'pos'},
  {pattern: 'Origin', label: 'Корень', kind: 'etymology'},
  {pattern: 'TWOT entry', label: 'TWOT', kind: 'other'},
  {pattern: 'BDB Definition', label: 'Значение', kind: 'other'},
  {pattern: 'Thayer Definition', label: 'Значение', kind: 'other'},
  {pattern: 'Definition', label: 'Значение', kind: 'other'},
];

export function parseLexiconEntry(entry: BollsDictEntry): ParsedLexiconEntry {
  const headword = (entry.lexeme || entry.topic || '').trim();
  const translit = (entry.transliteration || entry.pronunciation || '').trim();
  const shortMeaning = decodeHtmlAndClean(entry.short_definition || '');
  const body = decodeHtmlAndClean(entry.definition || '');

  const labelAlternation = KNOWN_LABELS.map((l) => l.pattern).join('|');
  const labelSplitRe = new RegExp(`(?=(?:^|[\\s.;])(?:${labelAlternation})\\s*:)`, 'gi');
  const labelMatchRe = new RegExp(`^[\\s.;]*(${labelAlternation})\\s*:\\s*([\\s\\S]+)$`, 'i');

  const chunks = body.split(labelSplitRe);
  const proseParts: string[] = [];
  const fields: ParsedLexiconField[] = [];
  const seenFieldKeys = new Set<string>();

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const m = trimmed.match(labelMatchRe);
    if (m) {
      const rawLabel = m[1].trim();
      const rawValue = m[2].replace(/^[.:;\s]+/, '').trim();
      const meta = KNOWN_LABELS.find((l) => new RegExp(`^${l.pattern}$`, 'i').test(rawLabel));
      const label = meta?.label ?? rawLabel;
      const kind = meta?.kind ?? 'other';
      const dedupeKey = `${label.toLowerCase()}:${rawValue.toLowerCase()}`;
      if (rawValue && !seenFieldKeys.has(dedupeKey)) {
        seenFieldKeys.add(dedupeKey);
        fields.push({label, value: rawValue, kind});
      }
    } else {
      proseParts.push(trimmed);
    }
  }

  // Extract concise definition prose from BDB/Thayer field if present
  const defField = fields.find((f) => f.label === 'Значение');
  let mainProse = (defField?.value || proseParts.join(' ')).replace(/\s+/g, ' ').trim();
  if (headword && mainProse.startsWith(headword)) {
    mainProse = mainProse.slice(headword.length).replace(/^[\s,;:.—-]+/, '').trim();
  }
  if (shortMeaning && mainProse.toLowerCase() === shortMeaning.toLowerCase()) {
    mainProse = '';
  }

  const senses = mainProse
    ? mainProse
        .replace(/•\s*/g, '\n• ')
        .replace(/\s+(?=(?:\d{1,2}[.)])\s)/g, '\n')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return {
    headword,
    translit,
    shortMeaning,
    senses,
    fields: fields.filter(
      (f) => f.label !== 'Значение' && f.kind !== 'original' && f.label !== 'Транслит'
    ),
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
  const parsed = useMemo(() => parseLexiconEntry(entry), [entry]);
  const isRtlHead = /[\u0590-\u05FF\u0600-\u06FF]/.test(parsed.headword);
  const strongsTopic = /^[HG]\d{1,5}$/i.test(entry.topic?.trim() ?? '')
    ? entry.topic.trim().toUpperCase()
    : null;

  const topSenses = parsed.senses.slice(0, 2);
  const extraSenses = parsed.senses.slice(2);
  const primaryChips = parsed.fields.filter((f) => f.kind === 'pos' || f.kind === 'etymology').slice(0, 2);
  const secondaryFields = parsed.fields.filter((f) => !primaryChips.includes(f));

  return (
    <div
      className={`rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2'
      }`}
    >
      {/* Compact Header: Word + Translit + Strong's */}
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

      {/* Crisp Short Meaning */}
      {parsed.shortMeaning && (
        <div className="text-xs sm:text-sm font-bold text-[#222B24] dark:text-[#F4EFE6] leading-snug">
          {parsed.shortMeaning}
        </div>
      )}

      {/* Compact inline chips for Part of Speech & Root */}
      {primaryChips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {primaryChips.map((chip, i) => (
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

      {/* Up to 2 concise meaning lines (zero wall of text!) */}
      {topSenses.length > 0 && (
        <div className="space-y-1 text-xs text-[#3B463D] dark:text-[#D1DACF] leading-snug">
          {topSenses.map((sense, i) => (
            <p key={i} className="line-clamp-2">
              {renderWithStrongsLinks(sense, onSelectStrongs)}
            </p>
          ))}
        </div>
      )}

      {/* Collapsible extra details if there is more */}
      {(extraSenses.length > 0 || secondaryFields.length > 0) && (
        <details className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
          <summary className="cursor-pointer font-semibold text-[#2D6A4F] dark:text-[#66BA93] select-none">
            Подробнее
          </summary>
          <div className="mt-1.5 space-y-1 pt-1.5 border-t border-[#EFE7D4] dark:border-[#25312A]">
            {extraSenses.slice(0, 4).map((s, i) => (
              <p key={i} className="leading-snug">
                {renderWithStrongsLinks(s, onSelectStrongs)}
              </p>
            ))}
            {secondaryFields.map((f, i) => (
              <div key={i}>
                <span className="font-semibold">{f.label}:</span>{' '}
                {renderWithStrongsLinks(f.value, onSelectStrongs)}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
};
