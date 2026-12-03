import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Check, Download, Share2, Sparkles, X} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {getLevelInfo} from '../../data/progression';
import {COURSE_NODES} from '../../data/curriculum365';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {
  CARD_SANS_FONT,
  CARD_SERIF_FONT,
  drawStressedTextLine,
  ensureCardFontsLoaded,
} from '../../utils/canvasStressText';

interface Props {
  onClose: () => void;
}

export const AchievementCardModal: React.FC<Props> = ({onClose}) => {
  const {profile, srsCards, notify} = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [fontsEpoch, setFontsEpoch] = useState(0);

  const levelInfo = getLevelInfo(profile.xp);
  const completedLessons = Object.values(profile.completedRounds).reduce((s, a) => s + a.length, 0);
  const totalLessons = COURSE_NODES.reduce((s, n) => s + n.lessonsCount, 0);

  useEffect(() => {
    let active = true;
    void ensureCardFontsLoaded().then(() => {
      if (active) setFontsEpoch((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 1080;
    const h = 1080;
    canvas.width = w;
    canvas.height = h;

    // Warm sunlit parchment background
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#FCF8EE');
    grad.addColorStop(1, '#EFE5CE');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle double border frame
    ctx.strokeStyle = '#2D6A4F';
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, w - 96, h - 96);
    ctx.strokeStyle = '#D98A2B';
    ctx.lineWidth = 2;
    ctx.strokeRect(66, 66, w - 132, h - 132);

    // Brand header
    ctx.fillStyle = '#2D6A4F';
    ctx.font = `700 42px ${CARD_SERIF_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SLOVO · Russian via Living Scripture', w / 2, 155);

    ctx.fillStyle = '#8A6F4E';
    ctx.font = `600 26px ${CARD_SANS_FONT}`;
    ctx.fillText('MILESTONE CERTIFICATE', w / 2, 206);

    // Learner display name & Rank
    ctx.fillStyle = '#1E2721';
    ctx.font = `700 68px ${CARD_SERIF_FONT}`;
    ctx.fillText(profile.displayName.slice(0, 26), w / 2, 330);

    ctx.fillStyle = '#2D6A4F';
    ctx.font = `700 34px ${CARD_SANS_FONT}`;
    ctx.fillText(`Level ${levelInfo.level} · ${levelInfo.rank.titleEn}`, w / 2, 392);

    // 4 Stat Cards
    const stats = [
      {label: 'TOTAL XP', value: `${profile.xp}`},
      {label: 'DAY STREAK', value: `${profile.streak} days`},
      {label: 'LESSONS', value: `${completedLessons}/${totalLessons}`},
      {label: 'SRS WORDS', value: `${srsCards.length}`},
    ];
    const cardW = 410;
    const cardH = 155;
    const startX = 115;
    const startY = 460;
    stats.forEach((st, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = startX + col * (cardW + 30);
      const y = startY + row * (cardH + 28);

      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 24);
      ctx.fill();
      ctx.strokeStyle = '#E1D5BC';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#6B766C';
      ctx.font = `700 22px ${CARD_SANS_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(st.label, x + cardW / 2, y + 54);

      ctx.fillStyle = col === 1 && row === 0 ? '#C7791C' : '#2D6A4F';
      ctx.font = `700 52px ${CARD_SERIF_FONT}`;
      ctx.fillText(st.value, x + cardW / 2, y + 118);
    });

    // Scripture Motto
    ctx.fillStyle = '#2D6A4F';
    ctx.font = `italic 34px ${CARD_SERIF_FONT}`;
    drawStressedTextLine(ctx, '«В нача́ле всего́ бы́ло Сло́во»', w / 2, 888, 34, {
      align: 'center',
      italic: true,
    });

    ctx.fillStyle = '#6B766C';
    ctx.font = `26px ${CARD_SANS_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('“In the beginning was the Word” · John 1:1', w / 2, 938);

    ctx.fillStyle = '#9A8F7D';
    ctx.font = '600 22px monospace';
    ctx.fillText(`Friend Code: ${profile.friendCode}`, w / 2, 996);
  }, [profile, levelInfo, completedLessons, totalLessons, srsCards.length, fontsEpoch]);

  const handleDownload = () => {
    playCorrectSound();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `slovo-milestone-lvl${levelInfo.level}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    notify('Milestone card downloaded!', 'success');
  };

  const handleShare = async () => {
    playTapSound();
    const text = `I reached Level ${levelInfo.level} (${levelInfo.rank.titleEn}) on SLOVO learning Russian through Scripture! ${profile.xp} XP · ${profile.streak}-day streak · Friend Code: ${profile.friendCode}`;
    if (navigator.share) {
      try {
        await navigator.share({title: 'SLOVO Milestone', text, url: window.location.origin});
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      notify('Milestone summary copied to clipboard', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(text, 'info');
    }
  };

  const modalNode = (
    <div
      className="fixed inset-0 z-50 w-screen h-[100dvh] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Shareable Milestone Card"
    >
      <div
        className="w-full max-w-md bg-[#FFFDF8] dark:bg-[#1A231E] rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-serif text-lg font-bold">
            <Sparkles className="w-5 h-5 text-[#D98A2B]" />
            <span>Share Your Milestone</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close milestone card"
            className="p-1.5 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          className="w-full aspect-square rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-xs"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={handleDownload} className="btn-primary text-xs py-2.5">
            <Download className="w-4 h-4" />
            <span>Save PNG</span>
          </button>
          <button type="button" onClick={handleShare} className="btn-secondary text-xs py-2.5">
            {copied ? <Check className="w-4 h-4 text-[#2D6A4F]" /> : <Share2 className="w-4 h-4" />}
            <span>{copied ? 'Copied!' : 'Share Summary'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
