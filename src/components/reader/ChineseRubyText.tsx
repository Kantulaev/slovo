import React from 'react';
import {
  ChineseRubySegment,
  formatPinyinSentenceFromSegments,
  getVersePinyinString,
  segmentChineseWithPinyin,
} from '../../utils/chinesePinyin';

interface ChineseRubyTextProps {
  text: string;
  code: string;
  book: number;
  chapter: number;
  verse: number;
  showPinyin: boolean;
  /** Passed to ensure re-render once async pinyin dictionary loads */
  pinyinVersion?: number;
}

const escHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function extractSegmentsFromFragment(frag: DocumentFragment): ChineseRubySegment[] {
  const out: ChineseRubySegment[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'rt' || tag === 'rp') return;
      if (tag === 'ruby') {
        const ch = el.dataset.ch ?? '';
        const py = el.dataset.py ?? '';
        if (ch) {
          out.push({char: ch, pinyin: py || undefined, isHanzi: true});
          return;
        }
      }
      for (let i = 0; i < el.childNodes.length; i++) {
        walk(el.childNodes[i]);
      }
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent ?? '';
      for (const ch of txt) {
        out.push({char: ch, isHanzi: false});
      }
    }
  };
  for (let i = 0; i < frag.childNodes.length; i++) {
    walk(frag.childNodes[i]);
  }
  return out;
}

/**
 * Renders Chinese Bible verses with tone-marked Pinyin directly above each Hanzi character (`<ruby>`).
 * No `<rp>` parentheses are emitted, and copying any selection (partial or full) preserves
 * inline `<ruby>` HTML + top-aligned Pinyin above Hanzi in plain text.
 */
export const ChineseRubyText: React.FC<ChineseRubyTextProps> = ({
  text,
  code,
  book,
  chapter,
  verse,
  showPinyin,
}) => {
  if (!text) return <>—</>;
  const pinyinStr = showPinyin ? getVersePinyinString(code, book, chapter, verse) : null;
  if (!showPinyin || !pinyinStr) return <>{text}</>;

  const segments = segmentChineseWithPinyin(text, pinyinStr);

  const handleCopySelection = (e: React.ClipboardEvent<HTMLSpanElement>) => {
    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    let pickedSegs: ChineseRubySegment[] = segments;

    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      const frag = sel.getRangeAt(0).cloneContents();
      const extracted = extractSegmentsFromFragment(frag);
      if (extracted.length > 0) {
        pickedSegs = extracted;
      }
    }

    e.preventDefault();
    const chars = pickedSegs.map((s) => s.char).join('').trim();
    const pySentence = formatPinyinSentenceFromSegments(pickedSegs);
    const plain = pySentence ? `${chars}\n${pySentence}` : chars;
    const html = pickedSegs
      .map((seg) =>
        seg.isHanzi && seg.pinyin
          ? `<ruby style="ruby-position:over;-webkit-ruby-position:before;ruby-align:center;">${escHtml(seg.char)}<rt style="font-size:0.58em;line-height:1.1;text-align:center;color:#2D6A4F;font-weight:500;">${escHtml(seg.pinyin)}</rt></ruby>`
          : escHtml(seg.char)
      )
      .join('');

    e.clipboardData.setData('text/plain', plain);
    e.clipboardData.setData('text/html', `<span>${html}</span>`);
  };

  return (
    <span className="inline leading-[2.25]" onCopy={handleCopySelection}>
      {segments.map((seg, idx) =>
        seg.isHanzi && seg.pinyin ? (
          <ruby key={idx} className="slovo-ruby" data-ch={seg.char} data-py={seg.pinyin}>
            {seg.char}
            <rt className="slovo-rt">{seg.pinyin}</rt>
          </ruby>
        ) : (
          <React.Fragment key={idx}>{seg.char}</React.Fragment>
        )
      )}
    </span>
  );
};
