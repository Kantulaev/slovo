import {stripStress} from './russianLinguistics';

export const CARD_SERIF_FONT = '"Literata", "Noto Serif SC", Georgia, "Times New Roman", serif';
export const CARD_CJK_FONT = '"Noto Serif SC", "Literata", Georgia, serif';
export const CARD_SANS_FONT = '"Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif';

export interface StressAnchor {
  /** UTF-16 start index in `clean` text */
  start: number;
  /** UTF-16 end index in `clean` text */
  end: number;
  /** Base character that receives the acute accent */
  ch: string;
}

export interface DrawStressedLineOptions {
  align?: 'left' | 'center' | 'right';
  italic?: boolean;
  accentColor?: string;
}

export type VerseCardFormat = 'auto' | 'square' | 'portrait';

export interface VerseCardLayoutSpec {
  width: number;
  height: number;
  formatLabel: 'Wide' | 'Balanced' | 'Square' | 'Portrait';
  ruFontSize: number;
  ruLineHeight: number;
  ruLines: string[];
  enFontSize: number;
  enLineHeight: number;
  enLines: string[];
  enIsCjk: boolean;
  ruTopOverhang: number;
  gapAboveDivider: number;
  gapBelowDivider: number;
  headerBottom: number;
  footerTop: number;
  yFooter: number;
  ru0Baseline: number;
}

export interface VerseCardTextBlock {
  text: string;
  isPrimary?: boolean;
  isRussian?: boolean;
  isCjk?: boolean;
}

export interface ResolvedVerseCardBlock {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  isPrimary: boolean;
  isRussian: boolean;
  isCjk: boolean;
  baseline0: number;
  dividerBeforeY: number | null;
}

export interface MultiLangVerseCardLayoutSpec {
  width: number;
  height: number;
  formatLabel: 'Wide' | 'Balanced' | 'Square' | 'Portrait';
  blocks: ResolvedVerseCardBlock[];
  headerBottom: number;
  footerTop: number;
  yFooter: number;
}

/**
 * Ensures the app's editorial Cyrillic/Latin serif and sans fonts are loaded
 * before measuring or painting onto an HTML5 Canvas.
 * Passing Cyrillic + Latin sample text forces CSS Font Loading API to fetch
 * the `cyrillic` WOFF2 slice immediately rather than only `latin`.
 */
export async function ensureCardFontsLoaded(timeoutMs = 1800): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  const fontSet = document.fonts;
  const sample = 'АаЕеИиОоУуЫыЭэЮюЯяЁёWord«»123';
  const loaders = [
    fontSet.load('400 32px Literata', sample),
    fontSet.load('600 48px Literata', sample),
    fontSet.load('700 48px Literata', sample),
    fontSet.load('italic 400 32px Literata', sample),
    fontSet.load('600 22px "Plus Jakarta Sans"', sample),
  ];
  let timer: number | undefined;
  try {
    await Promise.race([
      Promise.allSettled([...loaders, fontSet.ready]),
      new Promise<void>((resolve) => {
        timer = window.setTimeout(resolve, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

/**
 * Splits a string into clusters where combining diacritics (`\u0301`, etc.)
 * stay bound to their base character so wrapping never orphans an accent mark.
 */
export function splitAccentClusters(text: string): string[] {
  const clusters: string[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x0300 && code <= 0x036f) && clusters.length > 0) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
}

/**
 * Separates combining acute accents (`\u0301`) from clean printable text so
 * Canvas rendering never hits broken system fallback spacing gaps next to Cyrillic vowels.
 */
export function extractStressAnchors(line: string): {
  clean: string;
  anchors: StressAnchor[];
} {
  let clean = '';
  const anchors: StressAnchor[] = [];
  let lastStart = 0;
  let lastCh = '';
  let lastAnchorStart = -1;

  for (const ch of line) {
    if (ch === '\u0301') {
      if (clean.length > 0 && lastCh && lastAnchorStart !== lastStart) {
        anchors.push({start: lastStart, end: clean.length, ch: lastCh});
        lastAnchorStart = lastStart;
      }
      continue;
    }
    lastStart = clean.length;
    clean += ch;
    lastCh = ch;
  }

  return {clean, anchors};
}

/**
 * Wraps text for Canvas using accent-free width measurement while preserving
 * combining stress marks on the resulting lines for crisp vector accent drawing.
 * Also safely wraps space-less CJK strings or extra-long tokens by cluster.
 */
export function wrapCanvasTextClean(
  ctx: {measureText: (text: string) => {width: number}},
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.trim().split(/\n+/);
  const allLines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(stripStress(candidate)).width <= maxWidth) {
        line = candidate;
        continue;
      }

      if (line) {
        allLines.push(line);
        line = '';
      }

      if (ctx.measureText(stripStress(word)).width <= maxWidth) {
        line = word;
      } else {
        // Fallback for CJK text or unspaced long tokens: break by grapheme cluster.
        let chunk = '';
        for (const cluster of splitAccentClusters(word)) {
          const nextChunk = chunk + cluster;
          if (chunk && ctx.measureText(stripStress(nextChunk)).width > maxWidth) {
            allLines.push(chunk);
            chunk = cluster;
          } else {
            chunk = nextChunk;
          }
        }
        line = chunk;
      }
    }
    if (line) allLines.push(line);
  }

  return allLines;
}

/**
 * Renders a line of text on Canvas without combining `\u0301` spacing artifacts
 * and paints typographically shaped calligraphic acute accents right over the stressed vowels.
 */
export function drawStressedTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  baselineY: number,
  fontSize: number,
  options: DrawStressedLineOptions = {}
): void {
  const {align = 'center', italic = false, accentColor} = options;
  const {clean, anchors} = extractStressAnchors(text);
  if (!clean) return;

  const totalWidth = ctx.measureText(clean).width;
  const lineLeft =
    align === 'left' ? x : align === 'right' ? x - totalWidth : x - totalWidth / 2;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(clean, lineLeft, baselineY);

  if (anchors.length > 0) {
    if (accentColor) {
      ctx.fillStyle = accentColor;
    }

    for (const anchor of anchors) {
      const wBefore = ctx.measureText(clean.slice(0, anchor.start)).width;
      const wThrough = ctx.measureText(clean.slice(0, anchor.end)).width;
      const glyphW = Math.max(wThrough - wBefore, fontSize * 0.25);

      const metrics = ctx.measureText(anchor.ch);
      const isUpper =
        anchor.ch !== anchor.ch.toLowerCase() && anchor.ch === anchor.ch.toUpperCase();
      const fallbackAscent = fontSize * (isUpper ? 0.70 : 0.49);
      const rawAscent = metrics.actualBoundingBoxAscent;
      const ascent =
        typeof rawAscent === 'number' &&
        rawAscent > fontSize * 0.26 &&
        rawAscent < fontSize * 0.88
          ? rawAscent
          : fallbackAscent;

      let centerX = lineLeft + (wBefore + wThrough) / 2;
      if (italic) {
        centerX += ascent * 0.16;
      }
      const lowerCh = anchor.ch.toLowerCase();
      if (lowerCh === 'ы') {
        centerX -= glyphW * 0.06;
      } else {
        centerX += fontSize * 0.008;
      }

      const glyphTopY = baselineY - ascent;
      const gap = Math.max(2.5, fontSize * (isUpper ? 0.085 : 0.105));
      const rise = Math.max(5.5, fontSize * 0.165);

      const bx = centerX - fontSize * 0.025;
      const by = glyphTopY - gap;
      const tx = centerX + fontSize * 0.095;
      const ty = by - rise;

      const halfTop = Math.max(1.05, fontSize * 0.035);
      const halfBot = Math.max(0.45, fontSize * 0.013);

      ctx.beginPath();
      ctx.moveTo(tx - halfTop, ty);
      ctx.lineTo(tx + halfTop, ty);
      ctx.lineTo(bx + halfBot, by);
      ctx.lineTo(bx - halfBot, by);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

export interface TextMeasureContext {
  font: string;
  measureText: (text: string) => {width: number};
}

/**
 * Unified adaptive layout solver for 1, 2, or 3 parallel language blocks on the shareable Verse Card.
 */
export function resolveMultiLangVerseCardLayout(
  ctx: TextMeasureContext,
  params: {
    blocks: VerseCardTextBlock[];
    format: VerseCardFormat;
  }
): MultiLangVerseCardLayoutSpec {
  const width = 1080;
  const maxTextWidth = width - 196; // 884px inside 58px double frame
  const headerBottom = 180;
  const normalized = params.blocks
    .map((b, idx) => {
      const trimmed = b.text.trim();
      const isCjk = b.isCjk ?? /[\u4e00-\u9fff]/.test(trimmed);
      const isRussian = b.isRussian ?? /[а-яА-ЯёЁ]/.test(trimmed);
      return {
        text: trimmed,
        isPrimary: b.isPrimary ?? idx === 0,
        isRussian,
        isCjk,
      };
    })
    .filter((b) => b.text.length > 0)
    .slice(0, 3);

  const safeBlocks =
    normalized.length > 0
      ? normalized
      : [{text: '—', isPrimary: true, isRussian: false, isCjk: false}];

  const weightedCombinedLen = safeBlocks.reduce((acc, b) => {
    const cleanLen = stripStress(b.text).length;
    return acc + (b.isCjk ? cleanLen * 1.9 : cleanLen);
  }, 0);

  let primarySize: number;
  let secondarySize: number;
  if (weightedCombinedLen <= 85) {
    primarySize = params.format === 'square' ? 66 : 60;
    secondarySize = params.format === 'square' ? 35 : 32;
  } else if (weightedCombinedLen <= 165) {
    primarySize = params.format === 'square' ? 58 : 52;
    secondarySize = params.format === 'square' ? 33 : 30;
  } else if (weightedCombinedLen <= 265) {
    primarySize = 48;
    secondarySize = 29;
  } else if (weightedCombinedLen <= 400) {
    primarySize = 41;
    secondarySize = 26;
  } else if (weightedCombinedLen <= 580) {
    primarySize = 35;
    secondarySize = 23;
  } else {
    primarySize = 31;
    secondarySize = 21;
  }

  if (safeBlocks.length === 1) {
    primarySize = Math.min(68, primarySize + 4);
  }
  if (params.format === 'portrait' && weightedCombinedLen <= 220) {
    primarySize = Math.min(68, primarySize + 5);
    secondarySize = Math.min(36, secondarySize + 2);
  }

  const measurePass = (pSize: number, sSize: number) => {
    const topOverhang = Math.round(pSize * 0.96);
    let cursorBaseline = 0;
    let firstGapAboveDiv = 0;
    let firstGapBelowDiv = 0;

    const built = safeBlocks.map((b, idx) => {
      const fontSize = idx === 0 ? pSize : sSize;
      const lineHeight = Math.round(fontSize * 1.42);
      ctx.font =
        idx === 0
          ? `600 ${fontSize}px ${b.isCjk ? CARD_CJK_FONT : CARD_SERIF_FONT}`
          : b.isCjk
            ? `400 ${fontSize}px ${CARD_CJK_FONT}`
            : `italic ${fontSize}px ${CARD_SERIF_FONT}`;
      const lines = wrapCanvasTextClean(
        ctx,
        b.text,
        idx === 0 ? maxTextWidth : maxTextWidth - 12
      );

      let dividerBeforeY: number | null = null;
      if (idx > 0) {
        const prevFontSize = idx - 1 === 0 ? pSize : sSize;
        const gapAboveDiv = Math.round(prevFontSize * 0.56);
        const gapBelowDiv = Math.round(fontSize * 1.24);
        if (idx === 1) {
          firstGapAboveDiv = gapAboveDiv;
          firstGapBelowDiv = gapBelowDiv;
        }
        dividerBeforeY = cursorBaseline + gapAboveDiv;
        cursorBaseline = dividerBeforeY + gapBelowDiv;
      }

      const baseline0 = cursorBaseline;
      const lastBaseline = baseline0 + Math.max(0, lines.length - 1) * lineHeight;
      cursorBaseline = lastBaseline;

      return {
        lines,
        fontSize,
        lineHeight,
        isPrimary: idx === 0,
        isRussian: b.isRussian,
        isCjk: b.isCjk,
        baseline0,
        dividerBeforeY,
      };
    });

    const lastBlock = built[built.length - 1];
    const bottomOverhang = Math.round(lastBlock.fontSize * 0.30);
    const visualBodyH = topOverhang + cursorBaseline + bottomOverhang;

    return {
      blocks: built,
      topOverhang,
      visualBodyH,
      firstGapAboveDiv,
      firstGapBelowDiv,
    };
  };

  let measured = measurePass(primarySize, secondarySize);

  const maxAllowedHeight =
    params.format === 'square' ? 1080 : params.format === 'portrait' ? 1350 : 1640;
  const fixedFooterReserve = 104;
  const minVerticalBreath = 46;

  while (
    headerBottom +
      minVerticalBreath * 2 +
      measured.visualBodyH +
      fixedFooterReserve >
      maxAllowedHeight &&
    primarySize > 22
  ) {
    primarySize = Math.max(22, primarySize - 2);
    secondarySize = Math.max(16, Math.round(primarySize * 0.60));
    measured = measurePass(primarySize, secondarySize);
  }

  let height: number;
  if (params.format === 'square') {
    height = 1080;
  } else if (params.format === 'portrait') {
    height = 1350;
  } else {
    const idealBreath = Math.max(
      48,
      Math.min(72, Math.round(measured.visualBodyH * 0.15))
    );
    const rawH =
      headerBottom +
      idealBreath * 2 +
      measured.visualBodyH +
      fixedFooterReserve;
    height = Math.max(600, Math.min(1640, Math.round(rawH / 2) * 2));
  }

  const yFooter = height - 76;
  const footerTop = height - fixedFooterReserve;
  const safeH = footerTop - headerBottom;
  const visualTop = headerBottom + Math.round((safeH - measured.visualBodyH) / 2);
  const absBaseline0 = visualTop + measured.topOverhang;

  const positionedBlocks: ResolvedVerseCardBlock[] = measured.blocks.map((b) => ({
    ...b,
    baseline0: b.baseline0 + absBaseline0,
    dividerBeforeY: b.dividerBeforeY !== null ? b.dividerBeforeY + absBaseline0 : null,
  }));

  const ratio = width / height;
  const formatLabel: MultiLangVerseCardLayoutSpec['formatLabel'] =
    params.format === 'square'
      ? 'Square'
      : params.format === 'portrait'
        ? 'Portrait'
        : ratio >= 1.22
          ? 'Wide'
          : ratio <= 0.9
            ? 'Portrait'
            : 'Balanced';

  return {
    width,
    height,
    formatLabel,
    blocks: positionedBlocks,
    headerBottom,
    footerTop,
    yFooter,
  };
}

/**
 * Resolves font scale, wrapped lines, vertical centering, and adaptive card height
 * for 2-block RU + Parallel cards (delegates to unified multi-language solver).
 */
export function resolveVerseCardLayout(
  ctx: TextMeasureContext,
  params: {
    ruText: string;
    enText: string;
    format: VerseCardFormat;
  }
): VerseCardLayoutSpec {
  const blocks: VerseCardTextBlock[] = [{text: params.ruText, isPrimary: true, isRussian: true}];
  if (params.enText.trim()) {
    blocks.push({text: params.enText, isPrimary: false});
  }
  const res = resolveMultiLangVerseCardLayout(ctx, {blocks, format: params.format});
  const ruBlock = res.blocks[0];
  const enBlock = res.blocks[1];
  const ruTopOverhang = Math.round(ruBlock.fontSize * 0.96);
  const gapAboveDivider = enBlock ? Math.round(ruBlock.fontSize * 0.56) : 0;
  const gapBelowDivider = enBlock ? Math.round(enBlock.fontSize * 1.24) : 0;

  return {
    width: res.width,
    height: res.height,
    formatLabel: res.formatLabel,
    ruFontSize: ruBlock.fontSize,
    ruLineHeight: ruBlock.lineHeight,
    ruLines: ruBlock.lines,
    enFontSize: enBlock?.fontSize ?? Math.round(ruBlock.fontSize * 0.6),
    enLineHeight: enBlock?.lineHeight ?? Math.round(ruBlock.lineHeight * 0.6),
    enLines: enBlock?.lines ?? [],
    enIsCjk: enBlock?.isCjk ?? false,
    ruTopOverhang,
    gapAboveDivider,
    gapBelowDivider,
    headerBottom: res.headerBottom,
    footerTop: res.footerTop,
    yFooter: res.yFooter,
    ru0Baseline: ruBlock.baseline0,
  };
}
