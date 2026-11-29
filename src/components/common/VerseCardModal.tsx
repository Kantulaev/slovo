import React, {useEffect, useRef, useState} from 'react';
import {Check, Copy, Download, Sparkles, X} from 'lucide-react';
import {applyStressToSentence, stripStress} from '../../utils/russianLinguistics';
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

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

interface VerseCardModalProps {
  ruText: string;
  enText: string;
  refLabel: string;
  onClose: () => void;
}

export const VerseCardModal: React.FC<VerseCardModalProps> = ({
  ruText,
  enText,
  refLabel,
  onClose,
}) => {
  const {settings, notify} = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [themeId, setThemeId] = useState<string>('sunlit-linen');
  const [includeStress, setIncludeStress] = useState<boolean>(settings.showStressMarks);
  const [copied, setCopied] = useState(false);

  const activeTheme = CARD_THEMES.find((t) => t.id === themeId) ?? CARD_THEMES[0];
  const displayRu = includeStress ? applyStressToSentence(ruText) : stripStress(ruText);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 1080;
    canvas.width = size;
    canvas.height = size;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, activeTheme.bgTop);
    grad.addColorStop(1, activeTheme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Soft radial sunlight glow
    const glow = ctx.createRadialGradient(size * 0.5, size * 0.25, 40, size * 0.5, size * 0.35, 580);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    // Double sacred-manuscript frame
    ctx.strokeStyle = activeTheme.border;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, size - 96, size - 96);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(64, 64, size - 128, size - 128);
    ctx.globalAlpha = 1;

    // Small olive cross emblem at top center
    ctx.strokeStyle = activeTheme.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(size / 2, 118);
    ctx.lineTo(size / 2, 166);
    ctx.moveTo(size / 2 - 18, 134);
    ctx.lineTo(size / 2 + 18, 134);
    ctx.stroke();

    // Reference header
    ctx.fillStyle = activeTheme.accent;
    ctx.font = '600 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(refLabel.toUpperCase(), size / 2, 224);

    // Russian verse body
    const ruFontSize = displayRu.length > 130 ? 40 : displayRu.length > 80 ? 48 : 56;
    ctx.fillStyle = activeTheme.textMain;
    ctx.font = `600 ${ruFontSize}px Georgia, "Times New Roman", serif`;
    const ruLines = wrapCanvasText(ctx, `«${displayRu}»`, size - 210);
    const ruLineHeight = Math.round(ruFontSize * 1.38);

    // English parallel body
    const enFontSize = enText.length > 130 ? 27 : 31;
    ctx.font = `italic ${enFontSize}px Georgia, serif`;
    const enLines = wrapCanvasText(ctx, enText, size - 220);
    const enLineHeight = Math.round(enFontSize * 1.42);

    const totalTextHeight =
      ruLines.length * ruLineHeight + 56 + enLines.length * enLineHeight;
    let y = Math.max(295, Math.round((size - totalTextHeight) / 2) + 20);

    ctx.fillStyle = activeTheme.textMain;
    ctx.font = `600 ${ruFontSize}px Georgia, "Times New Roman", serif`;
    for (const line of ruLines) {
      ctx.fillText(line, size / 2, y);
      y += ruLineHeight;
    }

    // Subtle divider line
    y += 10;
    ctx.strokeStyle = activeTheme.border;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(size / 2 - 90, y);
    ctx.lineTo(size / 2 + 90, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    y += 50;

    ctx.fillStyle = activeTheme.textSub;
    ctx.font = `italic ${enFontSize}px Georgia, serif`;
    for (const line of enLines) {
      ctx.fillText(line, size / 2, y);
      y += enLineHeight;
    }

    // Footer watermark
    ctx.fillStyle = activeTheme.accent;
    ctx.globalAlpha = 0.85;
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('SLOVO · RUSSIAN THROUGH SCRIPTURE', size / 2, size - 102);
    ctx.globalAlpha = 1;
  }, [activeTheme, displayRu, enText, refLabel]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `slovo-${refLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    notify('Verse card saved as PNG', 'success');
  };

  const handleCopy = async () => {
    const payload = `${displayRu}\n${enText}\n— ${refLabel} (BTI / BSB)`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      notify('Verse copied to clipboard', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Could not copy automatically', 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--slovo-accent)]" />
            <h3 className="font-serif text-xl font-bold text-[var(--slovo-ink)]">
              Verse Card Studio
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
            aria-label="Close Verse Card Studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <div className="rounded-2xl overflow-hidden border border-[var(--slovo-border)] shadow-sm bg-[var(--slovo-surface)]">
            <canvas
              ref={canvasRef}
              className="w-full h-auto block aspect-square"
            />
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-muted)] mb-2">
                Card Theme
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CARD_THEMES.map((t) => {
                  const selected = t.id === themeId;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setThemeId(t.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-sm transition ${
                        selected
                          ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)]/10 font-semibold text-[var(--slovo-ink)]'
                          : 'border-[var(--slovo-border)] hover:bg-[var(--slovo-surface)] text-[var(--slovo-ink)]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                        style={{background: `linear-gradient(135deg, ${t.bgTop}, ${t.bgBottom})`}}
                      />
                      <span className="truncate">{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)]/50 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[var(--slovo-ink)]">
                  Include Russian Stress Marks
                </div>
                <div className="text-xs text-[var(--slovo-muted)]">
                  Helpful accent marks for reading aloud
                </div>
              </div>
              <input
                type="checkbox"
                checked={includeStress}
                onChange={(e) => setIncludeStress(e.target.checked)}
                className="w-4 h-4 accent-[var(--slovo-primary)]"
              />
            </label>

            <div className="space-y-2 pt-1">
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--slovo-primary)] text-white font-semibold hover:opacity-95 transition"
              >
                <Download className="w-4 h-4" />
                Download High-Res PNG
              </button>
              <button
                onClick={handleCopy}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] text-[var(--slovo-ink)] font-medium hover:border-[var(--slovo-primary)] transition"
              >
                {copied ? <Check className="w-4 h-4 text-[var(--slovo-primary)]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied Verse Text' : 'Copy Bilingual Verse'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
