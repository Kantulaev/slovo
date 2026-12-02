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
 * Resolves font scale, wrapped lines, vertical centering, and adaptive card height
 * based on verse length and selected format (`auto`, `square`, or `portrait`).
 */
export function resolveVerseCardLayout(
  ctx: TextMeasureContext,
  params: {
    ruText: string;
    enText: string;
    format: VerseCardFormat;
  }
): VerseCardLayoutSpec {
  const width = 1080;
  const maxTextWidth = width - 196; // 884px inside 58px double frame
  const headerBottom = 180;
  const cleanRuLen = stripStress(params.ruText).length;
  const cleanEnLen = params.enText.trim().length;
  const enIsCjk = /[\u4e00-\u9fff]/.test(params.enText);
  const combinedLen = cleanRuLen + (enIsCjk ? cleanEnLen * 1.9 : cleanEnLen);

  // Pick initial typography scale matching text density
  let ruFontSize: number;
  let enFontSize: number;
  if (combinedLen <= 85) {
    ruFontSize = params.format === 'square' ? 66 : 60;
    enFontSize = params.format === 'square' ? 35 : 32;
  } else if (combinedLen <= 165) {
    ruFontSize = params.format === 'square' ? 58 : 52;
    enFontSize = params.format === 'square' ? 33 : 30;
  } else if (combinedLen <= 265) {
    ruFontSize = 48;
    enFontSize = 29;
  } else if (combinedLen <= 400) {
    ruFontSize = 42;
    enFontSize = 27;
  } else if (combinedLen <= 560) {
    ruFontSize = 37;
    enFontSize = 24;
  } else {
    ruFontSize = 33;
    enFontSize = 22;
  }

  if (params.format === 'portrait' && combinedLen <= 200) {
    ruFontSize = Math.min(68, ruFontSize + 6);
    enFontSize = Math.min(36, enFontSize + 3);
  }

  const measurePass = (ruSize: number, enSize: number) => {
    const ruLineHeight = Math.round(ruSize * 1.42);
    const enLineHeight = Math.round(enSize * 1.42);
    ctx.font = `600 ${ruSize}px ${CARD_SERIF_FONT}`;
    const ruLines = wrapCanvasTextClean(ctx, params.ruText, maxTextWidth);

    ctx.font = enIsCjk
      ? `400 ${enSize}px ${CARD_CJK_FONT}`
      : `italic ${enSize}px ${CARD_SERIF_FONT}`;
    const enLines = params.enText.trim()
      ? wrapCanvasTextClean(ctx, params.enText, maxTextWidth - 12)
      : [];

    const ruTopOverhang = Math.round(ruSize * 0.96);
    const hasEn = enLines.length > 0;
    const gapAboveDivider = hasEn ? Math.round(ruSize * 0.56) : 0;
    const gapBelowDivider = hasEn ? Math.round(enSize * 1.24) : 0;

    const bodyBelowRu0 =
      Math.max(0, ruLines.length - 1) * ruLineHeight +
      (hasEn
        ? gapAboveDivider +
          gapBelowDivider +
          Math.max(0, enLines.length - 1) * enLineHeight +
          Math.round(enSize * 0.30)
        : Math.round(ruSize * 0.28));

    const visualBodyH = ruTopOverhang + bodyBelowRu0;
    return {
      ruLineHeight,
      enLineHeight,
      ruLines,
      enLines,
      ruTopOverhang,
      gapAboveDivider,
      gapBelowDivider,
      visualBodyH,
    };
  };

  let measured = measurePass(ruFontSize, enFontSize);

  const maxAllowedHeight =
    params.format === 'square' ? 1080 : params.format === 'portrait' ? 1350 : 1560;
  const fixedFooterReserve = 104;
  const minVerticalBreath = 46;

  // Overflow protection: shrink typography cleanly if text wouldn't breathe within target height
  while (
    headerBottom +
      minVerticalBreath * 2 +
      measured.visualBodyH +
      fixedFooterReserve >
      maxAllowedHeight &&
    ruFontSize > 24
  ) {
    ruFontSize = Math.max(24, ruFontSize - 2);
    enFontSize = Math.max(17, Math.round(ruFontSize * 0.62));
    measured = measurePass(ruFontSize, enFontSize);
  }

  let height: number;
  if (params.format === 'square') {
    height = 1080;
  } else if (params.format === 'portrait') {
    height = 1350;
  } else {
    const idealBreath = Math.max(
      48,
      Math.min(72, Math.round(measured.visualBodyH * 0.16))
    );
    const rawH =
      headerBottom +
      idealBreath * 2 +
      measured.visualBodyH +
      fixedFooterReserve;
    // Clamp auto height cleanly between compact 16:9 quote card (600px) and tall manuscript (1560px)
    height = Math.max(600, Math.min(1560, Math.round(rawH / 2) * 2));
  }

  const yFooter = height - 76;
  const footerTop = height - fixedFooterReserve;
  const safeH = footerTop - headerBottom;
  const visualTop = headerBottom + Math.round((safeH - measured.visualBodyH) / 2);
  const ru0Baseline = visualTop + measured.ruTopOverhang;

  const ratio = width / height;
  const formatLabel: VerseCardLayoutSpec['formatLabel'] =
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
    ruFontSize,
    ruLineHeight: measured.ruLineHeight,
    ruLines: measured.ruLines,
    enFontSize,
    enLineHeight: measured.enLineHeight,
    enLines: measured.enLines,
    enIsCjk,
    ruTopOverhang: measured.ruTopOverhang,
    gapAboveDivider: measured.gapAboveDivider,
    gapBelowDivider: measured.gapBelowDivider,
    headerBottom,
    footerTop,
    yFooter,
    ru0Baseline,
  };
}
