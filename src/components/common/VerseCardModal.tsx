import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Check, Download, Link2, Maximize2, Sparkles, X} from 'lucide-react';
import {applyStressToSentence, stripStress} from '../../utils/russianLinguistics';
import {buildVerseDeepLink, parseVerseRefToCoord} from '../../data/books';
import {CORE_RU_CODES} from '../../config/translations';
import {fetchVerseMultiTranslation} from '../../services/bollsApi';
import {getLoadedVerseByCoord, packCoord} from '../../services/offlineBibleEngine';
import {resolveTrilingualCopyCodes} from '../../utils/verseCopy';
import {
  CARD_CJK_FONT,
  CARD_SANS_FONT,
  CARD_SERIF_FONT,
  drawStressedTextLine,
  ensureCardFontsLoaded,
  resolveMultiLangVerseCardLayout,
  type VerseCardFormat,
  type VerseCardLayoutSpec,
  type VerseCardTextBlock,
} from '../../utils/canvasStressText';
import {useApp} from '../../store/AppContext';

interface VerseCardTheme {
  id: string;
  name: string;
  bgTop: string;
  bgBottom: string;
  border: string;
  accent: string;
  textMain: string;
  textSub: string;
}

const CARD_THEMES: VerseCardTheme[] = [
  {
    id: 'sunlit-linen',
    name: 'Sunlit Linen',
    bgTop: '#FCF8EE',
    bgBottom: '#F1E6D0',
    border: '#D98A2B',
    accent: '#2D6A4F',
    textMain: '#231F1B',
    textSub: '#5A4F43',
  },
  {
    id: 'olive-sanctuary',
    name: 'Olive Sanctuary',
    bgTop: '#244A39',
    bgBottom: '#163125',
    border: '#E5B26B',
    accent: '#E5B26B',
    textMain: '#FBF7EE',
    textSub: '#CFE2D6',
  },
  {
    id: 'golden-dawn',
    name: 'Golden Dawn',
    bgTop: '#FFF3DA',
    bgBottom: '#F2C98A',
    border: '#8E5A23',
    accent: '#7A4212',
    textMain: '#2B1D10',
    textSub: '#5A3E24',
  },
  {
    id: 'night-psalms',
    name: 'Night Psalms',
    bgTop: '#1A242D',
    bgBottom: '#111820',
    border: '#C89B54',
    accent: '#E3B972',
    textMain: '#F6F2E9',
    textSub: '#BCC6CF',
  },
];

interface VerseCardModalProps {
  ruText: string;
  enText: string;
  thirdText?: string;
  refLabel: string;
  verseCoord?: {book: number; chapter: number; verse: number};
  onClose: () => void;
}

export const VerseCardModal: React.FC<VerseCardModalProps> = ({
  ruText,
  enText,
  thirdText,
  refLabel,
  verseCoord,
  onClose,
}) => {
  const {settings, updateSettings, notify} = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [themeId, setThemeId] = useState<string>('sunlit-linen');
  const [format, setFormat] = useState<VerseCardFormat>('auto');
  const [includeStress, setIncludeStress] = useState<boolean>(settings.showStressMarks);
  const [copied, setCopied] = useState(false);
  const [fontsEpoch, setFontsEpoch] = useState(0);
  const [fetchedThirdMap, setFetchedThirdMap] = useState<Record<string, string>>({});
  const [resolvedDims, setResolvedDims] = useState<{
    width: number;
    height: number;
    label: VerseCardLayoutSpec['formatLabel'];
  }>({width: 1080, height: 820, label: 'Balanced'});

  const showLang1 = settings.cardShowLang1;
  const showLang2 = settings.cardShowLang2;
  const showLang3 = settings.cardShowLang3;
  const checkedCount = (showLang1 ? 1 : 0) + (showLang2 ? 1 : 0) + (showLang3 ? 1 : 0);
  const activeTheme = CARD_THEMES.find((t) => t.id === themeId) ?? CARD_THEMES[0];
  const uiLang = settings.uiLang ?? 'en';

  const code1 = settings.ruTranslation || 'BTI';
  const code2 = settings.parallelTranslation || 'BSB';
  const code3 = useMemo(() => {
    if (settings.thirdTranslation && settings.thirdTranslation !== code1 && settings.thirdTranslation !== code2) {
      return settings.thirdTranslation;
    }
    const tri = resolveTrilingualCopyCodes(code1, code2, settings.thirdTranslation);
    return tri.find((c) => c !== code1 && c !== code2) ?? 'CUV';
  }, [code1, code2, settings.thirdTranslation]);

  const resolvedCoord = useMemo(
    () => verseCoord ?? parseVerseRefToCoord(refLabel),
    [verseCoord, refLabel]
  );

  // Resolve 3rd translation text cleanly from already-loaded state/offline packs, or fetch when needed
  const directThirdText = useMemo(() => {
    if (!showLang3) return '';
    if (settings.thirdTranslation === code3 && thirdText?.trim()) {
      return thirdText;
    }
    if (resolvedCoord) {
      const preloaded = getLoadedVerseByCoord(
        packCoord(resolvedCoord.book, resolvedCoord.chapter, resolvedCoord.verse),
        code3,
        ''
      );
      if (preloaded?.ru?.trim()) return preloaded.ru;
    }
    return '';
  }, [showLang3, settings.thirdTranslation, code3, thirdText, resolvedCoord]);

  const thirdCacheKey = resolvedCoord
    ? `${code3}:${resolvedCoord.book}:${resolvedCoord.chapter}:${resolvedCoord.verse}`
    : '';

  useEffect(() => {
    if (!showLang3 || directThirdText || !resolvedCoord || !thirdCacheKey) return;
    if (fetchedThirdMap[thirdCacheKey]) return;
    let active = true;
    void fetchVerseMultiTranslation(
      resolvedCoord.book,
      resolvedCoord.chapter,
      resolvedCoord.verse,
      [code3]
    ).then((rows) => {
      if (!active || !rows[0]?.text) return;
      setFetchedThirdMap((prev) => ({...prev, [thirdCacheKey]: rows[0].text}));
    });
    return () => {
      active = false;
    };
  }, [showLang3, directThirdText, resolvedCoord, thirdCacheKey, code3, fetchedThirdMap]);

  const activeThirdRaw = directThirdText || (thirdCacheKey ? fetchedThirdMap[thirdCacheKey] ?? '' : '');

  const labels =
    uiLang === 'ru'
      ? {
          title: 'Студия открытки стиха',
          langsTitle: 'Языки на карточке',
          langCounts: [
            {count: 1 as const, label: '1 язык'},
            {count: 2 as const, label: '2 языка'},
            {count: 3 as const, label: '3 языка'},
          ],
          formatTitle: 'Формат карточки',
          formats: [
            {id: 'auto' as const, label: 'Авто', hint: 'Под стих'},
            {id: 'square' as const, label: '1:1', hint: 'Квадрат'},
            {id: 'portrait' as const, label: '4:5', hint: 'Портрет'},
          ],
          themeTitle: 'Оформление',
          stressTitle: 'Ударения в русском тексте',
          stressSub: 'Чёткие типографские ударения для чтения вслух',
          download: 'Скачать PNG',
          copyLink: 'Скопировать ссылку на стих',
          copiedLink: 'Ссылка скопирована',
        }
      : uiLang === 'zh'
        ? {
            title: '经文卡片工作室',
            langsTitle: '卡片语言数量',
            langCounts: [
              {count: 1 as const, label: '1 种语言'},
              {count: 2 as const, label: '2 种语言'},
              {count: 3 as const, label: '3 种语言'},
            ],
            formatTitle: '卡片版式',
            formats: [
              {id: 'auto' as const, label: '自动', hint: '自适应'},
              {id: 'square' as const, label: '1:1', hint: '方形'},
              {id: 'portrait' as const, label: '4:5', hint: '竖版'},
            ],
            themeTitle: '配色主题',
            stressTitle: '显示俄语重音符号',
            stressSub: '清晰重音标注，方便大声朗读',
            download: '下载高清 PNG',
            copyLink: '复制经文精准链接',
            copiedLink: '已复制经文链接',
          }
        : {
            title: 'Verse Card Studio',
            langsTitle: 'Languages on Card',
            langCounts: [
              {count: 1 as const, label: '1 Lang'},
              {count: 2 as const, label: '2 Langs'},
              {count: 3 as const, label: '3 Langs'},
            ],
            formatTitle: 'Card Format',
            formats: [
              {id: 'auto' as const, label: 'Auto', hint: 'Fits verse'},
              {id: 'square' as const, label: '1:1', hint: 'Square'},
              {id: 'portrait' as const, label: '4:5', hint: 'Portrait'},
            ],
            themeTitle: 'Card Theme',
            stressTitle: 'Include Russian Stress Marks',
            stressSub: 'Crisp typographic accents for reading aloud',
            download: 'Download High-Res PNG',
            copyLink: 'Copy Link to Verse',
            copiedLink: 'Verse Link Copied',
          };

  const shareLink = useMemo(() => {
    if (resolvedCoord) {
      return buildVerseDeepLink(resolvedCoord.book, resolvedCoord.chapter, resolvedCoord.verse);
    }
    return typeof window !== 'undefined' ? window.location.href : 'https://thewordslovo.web.app';
  }, [resolvedCoord]);

  useEffect(() => {
    let active = true;
    void ensureCardFontsLoaded().then(() => {
      if (active) setFontsEpoch((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  const cardBlocks = useMemo<VerseCardTextBlock[]>(() => {
    const selected: Array<{raw: string; code: string}> = [];
    if (showLang1 && ruText.trim()) selected.push({raw: ruText, code: code1});
    if (showLang2 && enText.trim()) selected.push({raw: enText, code: code2});
    if (showLang3 && activeThirdRaw.trim()) selected.push({raw: activeThirdRaw, code: code3});
    if (selected.length === 0 && ruText.trim()) selected.push({raw: ruText, code: code1});

    return selected.map((item, idx) => {
      const isPrimary = idx === 0;
      const isRu = CORE_RU_CODES.has(item.code);
      const processed = isRu
        ? includeStress
          ? applyStressToSentence(item.raw)
          : stripStress(item.raw)
        : item.raw;
      const trimmed = processed.trim();
      const text =
        isPrimary && isRu && !(trimmed.startsWith('«') && trimmed.endsWith('»'))
          ? `«${trimmed}»`
          : trimmed;
      return {
        text,
        isPrimary,
        isRussian: isRu,
        isCjk: item.code === 'CUV' || item.code === 'CNV' || /[\u4e00-\u9fff]/.test(trimmed),
      };
    });
  }, [ruText, enText, activeThirdRaw, code1, code2, code3, showLang1, showLang2, showLang3, includeStress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const layout = resolveMultiLangVerseCardLayout(ctx, {
      blocks: cardBlocks,
      format,
    });

    const {width: w, height: h} = layout;
    canvas.width = w;
    canvas.height = h;
    setResolvedDims((prev) =>
      prev.width === w && prev.height === h && prev.label === layout.formatLabel
        ? prev
        : {width: w, height: h, label: layout.formatLabel}
    );

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, activeTheme.bgTop);
    grad.addColorStop(1, activeTheme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft radial sunlight glow
    const glow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.25,
      40,
      w * 0.5,
      h * 0.35,
      Math.max(w, h) * 0.56
    );
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Double sacred-manuscript frame
    ctx.strokeStyle = activeTheme.border;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(42, 42, w - 84, h - 84);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(56, 56, w - 112, h - 112);
    ctx.globalAlpha = 1;

    // Small olive cross emblem at top center
    ctx.strokeStyle = activeTheme.accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 86);
    ctx.lineTo(w / 2, 124);
    ctx.moveTo(w / 2 - 15, 99);
    ctx.lineTo(w / 2 + 15, 99);
    ctx.stroke();

    // Reference header
    ctx.fillStyle = activeTheme.accent;
    ctx.font = `700 25px ${CARD_SERIF_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(refLabel.toUpperCase(), w / 2, 162);

    // Render 1, 2, or 3 balanced verse language blocks
    layout.blocks.forEach((block, bIdx) => {
      if (block.dividerBeforeY !== null) {
        const halfLen = bIdx === 1 ? 84 : 54;
        ctx.strokeStyle = activeTheme.border;
        ctx.globalAlpha = bIdx === 1 ? 0.55 : 0.36;
        ctx.lineWidth = bIdx === 1 ? 2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(w / 2 - halfLen, block.dividerBeforeY);
        ctx.lineTo(w / 2 + halfLen, block.dividerBeforeY);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const useItalic = bIdx > 0 && !block.isCjk;
      ctx.fillStyle = bIdx === 0 ? activeTheme.textMain : activeTheme.textSub;
      ctx.font =
        bIdx === 0
          ? `600 ${block.fontSize}px ${block.isCjk ? CARD_CJK_FONT : CARD_SERIF_FONT}`
          : block.isCjk
            ? `400 ${block.fontSize}px ${CARD_CJK_FONT}`
            : `italic ${block.fontSize}px ${CARD_SERIF_FONT}`;

      let y = block.baseline0;
      for (const line of block.lines) {
        drawStressedTextLine(ctx, line, w / 2, y, block.fontSize, {
          align: 'center',
          italic: useItalic,
        });
        y += block.lineHeight;
      }
    });

    // Footer watermark
    ctx.fillStyle = activeTheme.accent;
    ctx.globalAlpha = 0.85;
    ctx.font = `600 20px ${CARD_SANS_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('SLOVO · RUSSIAN THROUGH SCRIPTURE', w / 2, layout.yFooter);
    ctx.globalAlpha = 1;
  }, [activeTheme, cardBlocks, format, refLabel, fontsEpoch]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    const safeSlug =
      refLabel
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '') || 'verse';
    link.download = `slovo-${safeSlug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    notify(
      uiLang === 'ru'
        ? 'Открытка сохранена в PNG'
        : uiLang === 'zh'
          ? '经文卡片已保存为 PNG'
          : 'Verse card saved as PNG',
      'success'
    );
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      notify(labels.copiedLink, 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(
        uiLang === 'ru'
          ? 'Не удалось скопировать автоматически'
          : uiLang === 'zh'
            ? '无法自动复制链接'
            : 'Could not copy automatically',
        'info'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-5 shadow-2xl max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--slovo-accent)]" />
            <h3 className="font-serif text-xl font-bold text-[var(--slovo-ink)]">
              {labels.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)] cursor-pointer"
            aria-label="Close Verse Card Studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 flex flex-col items-center">
            <div
              className="w-full max-w-full rounded-2xl overflow-hidden border border-[var(--slovo-border)] shadow-sm bg-[var(--slovo-surface)] flex items-center justify-center"
              style={{
                aspectRatio: `${resolvedDims.width} / ${resolvedDims.height}`,
                maxHeight: '62dvh',
              }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full block object-contain"
              />
            </div>
            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--slovo-muted)]">
              <Maximize2 className="w-3 h-3" />
              <span>
                {resolvedDims.width} × {resolvedDims.height}px · {resolvedDims.label}
              </span>
            </div>
          </div>

          <div className="md:col-span-5 space-y-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-muted)] mb-2">
                {labels.langsTitle}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  {key: 'cardShowLang1' as const, num: 1, code: code1, checked: showLang1},
                  {key: 'cardShowLang2' as const, num: 2, code: code2, checked: showLang2},
                  {key: 'cardShowLang3' as const, num: 3, code: code3, checked: showLang3},
                ].map((item) => {
                  const lockedLast = item.checked && checkedCount <= 1;
                  return (
                    <label
                      key={item.key}
                      className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border text-xs transition ${
                        lockedLast ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        item.checked
                          ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)]/10 text-[var(--slovo-ink)] font-semibold'
                          : 'border-[var(--slovo-border)] hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        disabled={lockedLast}
                        onChange={(e) => updateSettings({[item.key]: e.target.checked})}
                        className="w-3.5 h-3.5 accent-[var(--slovo-primary)] shrink-0"
                      />
                      <span className="font-mono">{item.num} · {item.code}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-muted)] mb-2">
                {labels.formatTitle}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {labels.formats.map((item) => {
                  const active = item.id === format;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormat(item.id)}
                      className={`px-2 py-2 rounded-xl border text-center transition cursor-pointer ${
                        active
                          ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)]/10 text-[var(--slovo-ink)] font-semibold'
                          : 'border-[var(--slovo-border)] hover:bg-[var(--slovo-surface)] text-[var(--slovo-ink)]'
                      }`}
                    >
                      <div className="text-xs leading-tight">{item.label}</div>
                      <div className="text-[10px] text-[var(--slovo-muted)] mt-0.5 leading-tight">
                        {item.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-muted)] mb-2">
                {labels.themeTitle}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CARD_THEMES.map((t) => {
                  const selected = t.id === themeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemeId(t.id)}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-left text-xs transition cursor-pointer ${
                        selected
                          ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)]/10 font-semibold text-[var(--slovo-ink)]'
                          : 'border-[var(--slovo-border)] hover:bg-[var(--slovo-surface)] text-[var(--slovo-ink)]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{background: `linear-gradient(135deg, ${t.bgTop}, ${t.bgBottom})`}}
                      />
                      <span className="truncate">{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)]/50 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[var(--slovo-ink)]">
                  {labels.stressTitle}
                </div>
                <div className="text-xs text-[var(--slovo-muted)]">
                  {labels.stressSub}
                </div>
              </div>
              <input
                type="checkbox"
                checked={includeStress}
                onChange={(e) => setIncludeStress(e.target.checked)}
                className="w-4 h-4 accent-[var(--slovo-primary)] shrink-0"
              />
            </label>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--slovo-primary)] text-white font-semibold hover:opacity-95 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {labels.download}
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] text-[var(--slovo-ink)] font-medium hover:border-[var(--slovo-primary)] transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[var(--slovo-primary)]" /> : <Link2 className="w-4 h-4" />}
                {copied ? labels.copiedLink : labels.copyLink}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
