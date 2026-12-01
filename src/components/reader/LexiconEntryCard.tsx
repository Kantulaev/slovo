import React, {useMemo} from 'react';
import {BookOpen, Compass, GitBranch, Hash, Tag, Volume2} from 'lucide-react';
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
  {pattern: 'Произношение', label: 'Произношение', kind: 'pronunciation'},
  {pattern: 'Транскрипция', label: 'Транскрипция', kind: 'pronunciation'},
  {pattern: 'Phonetic Spelling', label: 'Произношение', kind: 'pronunciation'},
  {pattern: 'Phonetic', label: 'Phonetic', kind: 'pronunciation'},
  {pattern: 'Pronunciation', label: 'Pronunciation', kind: 'pronunciation'},
  {pattern: 'Часть речи', label: 'Часть речи', kind: 'pos'},
  {pattern: 'Part\\(s\\) of speech', label: 'Part of Speech', kind: 'pos'},
  {pattern: 'Part of Speech', label: 'Part of Speech', kind: 'pos'},
  {pattern: 'Этимология', label: 'Этимология', kind: 'etymology'},
  {pattern: 'Происхождение', label: 'Происхождение', kind: 'etymology'},
  {pattern: 'Origin', label: 'Origin', kind: 'etymology'},
  {pattern: 'TWOT entry', label: 'TWOT', kind: 'other'},
  {pattern: 'Root Word', label: 'Корень', kind: 'etymology'},
  {pattern: 'Категория', label: 'Категория', kind: 'category'},
  {pattern: 'Тематика', label: 'Тематика', kind: 'category'},
  {pattern: 'Category', label: 'Category', kind: 'category'},
  {pattern: 'Синонимы', label: 'Синонимы', kind: 'other'},
  {pattern: 'Употребление', label: 'Употребление', kind: 'usage'},
  {pattern: 'Перевод в Синодальном', label: 'Синодальный перевод', kind: 'usage'},
  {pattern: 'Перевод', label: 'Перевод', kind: 'usage'},
  {pattern: 'Usage', label: 'Usage', kind: 'usage'},
  {pattern: 'BDB Definition', label: 'BDB Definition', kind: 'other'},
  {pattern: 'Thayer Definition', label: 'Thayer Definition', kind: 'other'},
  {pattern: 'Definition', label: 'Значение', kind: 'other'},
  {pattern: 'NAS Exhaustive Concordance', label: 'Concordance', kind: 'usage'},
  {pattern: 'Brown-Driver-Briggs', label: 'BDB Lexicon', kind: 'other'},
  {pattern: "Thayer's Greek Lexicon", label: 'Thayer', kind: 'other'},
];

export function parseLexiconEntry(entry: BollsDictEntry): ParsedLexiconEntry {
  const headword = (entry.lexeme || entry.topic || '').trim();
  const translit = (entry.transliteration || entry.pronunciation || '').trim();
  const shortMeaning = decodeHtmlAndClean(entry.short_definition || '');
  let body = decodeHtmlAndClean(entry.definition || '');

  // Build regex matching any known "Label:" anywhere in the text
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

  let mainProse = proseParts.join(' ').replace(/\s+/g, ' ').trim();
  // Strip duplicated headword at start of prose (e.g., "אֱלָהּ Бог, бог." -> "Бог, бог.")
  if (headword && mainProse.startsWith(headword)) {
    mainProse = mainProse.slice(headword.length).replace(/^[\s,;:.—-]+/, '').trim();
  }
  if (shortMeaning && mainProse.toLowerCase() === shortMeaning.toLowerCase()) {
    mainProse = '';
  }

  // Split numbered senses cleanly ("1. ... 2. ..." or "1) ... 2) ..." or newlines)
  const senses = mainProse
    ? mainProse
        .replace(/\s+(?=(?:\d{1,2}[.)]|[а-д]\))\s)/gi, '\n')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return {
    headword,
    translit,
    shortMeaning,
    senses,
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
        className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md bg-[#FDF4E2] dark:bg-[#2B2111] border border-[#E7AD56]/50 text-[#9A5E14] dark:text-[#F3C86B] font-mono text-[11px] font-bold hover:underline cursor-pointer"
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

  const getFieldIcon = (kind: ParsedLexiconField['kind']) => {
    switch (kind) {
      case 'pronunciation':
        return Volume2;
      case 'pos':
        return Tag;
      case 'etymology':
        return GitBranch;
      case 'category':
        return Compass;
      case 'original':
        return Hash;
      default:
        return BookOpen;
    }
  };

  return (
    <div
      className={`rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xs overflow-hidden ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      {/* Headword + Transliteration + Strong's Badge */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#EFE7D4] dark:border-[#25312A]">
        <div className="flex items-baseline gap-2.5 flex-wrap min-w-0">
          <span
            dir={isRtlHead ? 'rtl' : 'ltr'}
            className="font-serif text-xl sm:text-2xl font-bold text-[#2D6A4F] dark:text-[#66BA93]"
          >
            {parsed.headword}
          </span>
          {parsed.translit && (
            <span className="text-xs italic px-2 py-0.5 rounded-full bg-[#EFE7D4]/80 dark:bg-[#222C26] text-[#556157] dark:text-[#A4B2A8]">
              /{parsed.translit}/
            </span>
          )}
        </div>
        {strongsTopic && (
          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg bg-[#FDF4E2] dark:bg-[#2B2111] text-[#9A5E14] dark:text-[#F3C86B] border border-[#E7AD56]/40">
            {strongsTopic}
          </span>
        )}
      </div>

      {/* Primary Short Gloss */}
      {parsed.shortMeaning && (
        <div className="text-sm font-bold text-[#222B24] dark:text-[#F4EFE6] leading-snug">
          {parsed.shortMeaning}
        </div>
      )}

      {/* Clean Senses / Definition Lines */}
      {parsed.senses.length > 0 && (
        <div className="space-y-1.5">
          {parsed.senses.slice(0, 6).map((sense, i) => (
            <p
              key={i}
              className="text-xs sm:text-[13px] text-[#3B463D] dark:text-[#D1DACF] leading-relaxed"
            >
              {renderWithStrongsLinks(sense, onSelectStrongs)}
            </p>
          ))}
        </div>
      )}

      {/* Structured Metadata Grid (Оригинал, Произношение, Часть речи, Этимология, Категория) */}
      {parsed.fields.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#EFE7D4] dark:border-[#25312A]">
          {parsed.fields.map((f, i) => {
            const Icon = getFieldIcon(f.kind);
            const isRtlVal = /[\u0590-\u05FF\u0600-\u06FF]/.test(f.value);
            return (
              <div
                key={`${f.label}-${i}`}
                className="p-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#19221D] border border-[#EAE1CE] dark:border-[#28352D] flex items-start gap-2"
              >
                <Icon className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
                    {f.label}
                  </div>
                  <div
                    dir={isRtlVal ? 'rtl' : 'ltr'}
                    className="text-xs font-semibold text-[#222B24] dark:text-[#F4EFE6] mt-0.5 break-words"
                  >
                    {renderWithStrongsLinks(f.value, onSelectStrongs)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
