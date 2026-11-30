import React, {useId, useState} from 'react';
import {motion, useReducedMotion, AnimatePresence} from 'framer-motion';
import {Companion3DId} from '../../types';
import {playTapSound} from '../../utils/soundEffects';

export type MascotMood = 'idle' | 'speaking' | 'celebrate' | 'encourage' | 'thinking';

interface Props {
  character: Companion3DId;
  mood?: MascotMood;
  size?: number;
  interactive?: boolean;
  onTapCheer?: () => void;
  className?: string;
}

const SPARKLE_OFFSETS = [
  {x: -24, y: -22, delay: 0, size: 7, color: '#F2B84B'},
  {x: 26, y: -20, delay: 0.08, size: 6, color: '#63C598'},
  {x: 0, y: -32, delay: 0.04, size: 8, color: '#D98A2B'},
  {x: -28, y: 4, delay: 0.12, size: 5, color: '#F2B84B'},
  {x: 28, y: 6, delay: 0.1, size: 5, color: '#49A078'},
];

/**
 * Expressive animated 2D Biblical companion mascot powered by Framer Motion springs.
 * Features breathing idle physics, natural blinking, mood reactions, and tap-to-cheer bounce.
 */
export const AnimatedMascot: React.FC<Props> = ({
  character,
  mood = 'idle',
  size = 64,
  interactive = true,
  onTapCheer,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const [tapBounce, setTapBounce] = useState(0);

  const effectiveMood: MascotMood = tapBounce > 0 ? 'celebrate' : mood;

  const handleClick = () => {
    if (!interactive) return;
    playTapSound();
    setTapBounce((n) => n + 1);
    onTapCheer?.();
    window.setTimeout(() => {
      setTapBounce((n) => Math.max(0, n - 1));
    }, 900);
  };

  const bodyAnim = reduced
    ? {}
    : effectiveMood === 'celebrate'
    ? {y: [0, -9, 0, -5, 0], rotate: [0, -5, 5, -2, 0], scale: [1, 1.08, 0.98, 1.03, 1]}
    : effectiveMood === 'speaking'
    ? {y: [0, -3, 0], rotate: [-2, 2.5, -2]}
    : effectiveMood === 'encourage'
    ? {rotate: [0, -6, 0], y: [0, -2, 0]}
    : effectiveMood === 'thinking'
    ? {rotate: [0, 4, 0], y: [0, -2, 0]}
    : {y: [0, -3.5, 0]};

  const bodyTransition =
    effectiveMood === 'celebrate'
      ? {duration: 0.72, ease: 'easeOut' as const}
      : effectiveMood === 'speaking'
      ? {duration: 0.95, repeat: Infinity, ease: 'easeInOut' as const}
      : {duration: 3.0, repeat: Infinity, ease: 'easeInOut' as const};

  const label =
    character === 'david'
      ? 'David the Shepherd companion'
      : character === 'scribe'
      ? 'Ezra the Scribe companion'
      : 'Dove of Peace companion';

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      disabled={!interactive}
      aria-label={label}
      whileHover={interactive && !reduced ? {scale: 1.08} : undefined}
      whileTap={interactive && !reduced ? {scale: 0.92} : undefined}
      className={`relative inline-flex items-center justify-center shrink-0 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A4F] rounded-full ${
        interactive ? 'cursor-pointer' : 'cursor-default'
      } ${className}`}
      style={{width: size, height: size}}
    >
      {/* Celebratory floating sparkles */}
      <AnimatePresence>
        {!reduced && effectiveMood === 'celebrate' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {SPARKLE_OFFSETS.map((sp, i) => (
              <motion.span
                key={`${tapBounce}-${i}`}
                initial={{x: 0, y: 0, scale: 0, opacity: 1}}
                animate={{
                  x: (sp.x * size) / 64,
                  y: (sp.y * size) / 64,
                  scale: [0, 1.35, 0],
                  opacity: [0, 1, 0],
                  rotate: [0, 90, 180],
                }}
                exit={{opacity: 0}}
                transition={{duration: 0.75, delay: sp.delay, ease: 'easeOut'}}
                className="absolute rounded-full"
                style={{
                  width: Math.max(4, (sp.size * size) / 64),
                  height: Math.max(4, (sp.size * size) / 64),
                  backgroundColor: sp.color,
                }}
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Speaking acoustic waves */}
      {!reduced && effectiveMood === 'speaking' && (
        <motion.span
          aria-hidden="true"
          animate={{scale: [0.95, 1.18, 0.95], opacity: [0.45, 0.12, 0.45]}}
          transition={{duration: 1.1, repeat: Infinity, ease: 'easeInOut'}}
          className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#D98A2B]"
        />
      )}

      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        animate={bodyAnim}
        transition={bodyTransition}
        className="overflow-visible"
      >
        <defs>
          <radialGradient id={`halo-${uid}`} cx="50%" cy="40%" r="55%">
            <stop
              offset="0%"
              stopColor={
                effectiveMood === 'celebrate'
                  ? '#FFE699'
                  : effectiveMood === 'encourage'
                  ? '#F8DDA6'
                  : '#D7EFE2'
              }
              stopOpacity="0.9"
            />
            <stop offset="100%" stopColor="#FAF3E3" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={character === 'scribe' ? '#EBF0F7' : character === 'dove' ? '#FDF5E4' : '#E9F5EE'} />
            <stop offset="100%" stopColor={character === 'scribe' ? '#D6E2F0' : character === 'dove' ? '#F5E4C2' : '#D2EADF'} />
          </linearGradient>
          <clipPath id={`clip-${uid}`}>
            <circle cx="60" cy="60" r="52" />
          </clipPath>
        </defs>

        {/* Warm glowing coin medallion background */}
        <circle
          cx="60"
          cy="60"
          r="54"
          fill={`url(#bg-${uid})`}
          stroke={
            effectiveMood === 'celebrate'
              ? '#D98A2B'
              : effectiveMood === 'speaking'
              ? '#2D6A4F'
              : '#DFD2B6'
          }
          strokeWidth="3.5"
        />
        <circle cx="60" cy="54" r="46" fill={`url(#halo-${uid})`} />

        {/* === CHARACTER 1: DAVID THE SHEPHERD === */}
        {character === 'david' && (
          <g clipPath={`url(#clip-${uid})`}>
            {/* Flowing green shepherd robe + golden sash */}
            <path d="M22 118 C26 84, 42 74, 60 74 C78 74, 94 84, 98 118 Z" fill="#1F6F54" />
            <path d="M40 76 L64 116 L80 116 L54 75 Z" fill="#D98A2B" opacity="0.92" />
            {/* Neck & sculpted warm face */}
            <rect x="53" y="62" width="14" height="14" rx="5" fill="#E3B38F" />
            <ellipse cx="60" cy="49" rx="18" ry="19" fill="#E3B38F" />
            {/* Dark curly hair */}
            <path d="M41 47 C40 27, 80 27, 79 47 C72 37, 48 37, 41 47 Z" fill="#462F22" />
            {/* Royal golden circlet */}
            <path d="M43 39 Q60 33 77 39" fill="none" stroke="#E7AD46" strokeWidth="4" strokeLinecap="round" />
            <circle cx="60" cy="35.5" r="3" fill="#FFF3C4" />
            {/* Warm rosy cheeks */}
            <ellipse cx="48" cy="54" rx="3.2" ry="1.8" fill="#E38A7B" opacity="0.4" />
            <ellipse cx="72" cy="54" rx="3.2" ry="1.8" fill="#E38A7B" opacity="0.4" />
            {/* Expressive blinking eyes */}
            <motion.g
              animate={reduced ? undefined : {scaleY: [1, 1, 1, 0.12, 1]}}
              transition={{duration: 4.2, repeat: Infinity, times: [0, 0.86, 0.9, 0.93, 0.97]}}
              style={{transformOrigin: '60px 49px'}}
            >
              {effectiveMood === 'celebrate' ? (
                <>
                  <path d="M49 49 Q53 45 57 49" fill="none" stroke="#2B211B" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M63 49 Q67 45 71 49" fill="none" stroke="#2B211B" strokeWidth="2.4" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="53" cy="49" r="2.5" fill="#2B211B" />
                  <circle cx="67" cy="49" r="2.5" fill="#2B211B" />
                  <circle cx="54" cy="48" r="0.8" fill="#FFFFFF" />
                  <circle cx="68" cy="48" r="0.8" fill="#FFFFFF" />
                </>
              )}
            </motion.g>
            {/* Friendly beard + expressive mouth */}
            <path
              d="M44 55 C44 68, 52 74, 60 74 C68 74, 76 68, 76 55 C71 61, 66 63, 60 63 C54 63, 49 61, 44 55 Z"
              fill="#462F22"
              opacity="0.9"
            />
            {effectiveMood === 'speaking' ? (
              <motion.ellipse
                cx="60"
                cy="58"
                rx="4.2"
                ry="3"
                fill="#7D3E32"
                animate={reduced ? undefined : {ry: [1.5, 4, 2, 3.5, 1.5]}}
                transition={{duration: 0.65, repeat: Infinity}}
              />
            ) : (
              <path
                d={effectiveMood === 'celebrate' ? 'M53 56 Q60 63 67 56' : 'M54 57 Q60 61.5 66 57'}
                fill="none"
                stroke="#6E3B2C"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
            )}
            {/* Animated Golden Lyre swaying gently */}
            <motion.g
              transform="translate(76, 66)"
              animate={
                reduced
                  ? undefined
                  : effectiveMood === 'celebrate' || effectiveMood === 'speaking'
                  ? {rotate: [-6, 8, -6]}
                  : {rotate: [-2, 2, -2]}
              }
              transition={{duration: 1.6, repeat: Infinity, ease: 'easeInOut'}}
              style={{transformOrigin: '12px 22px'}}
            >
              <path d="M4 24 Q1 4 12 4 Q23 4 20 24 Z" fill="none" stroke="#E5A83E" strokeWidth="3.5" />
              <rect x="4" y="21" width="16" height="5" rx="2" fill="#C7821D" />
              <line x1="9" y1="6" x2="9" y2="21" stroke="#FFF4D1" strokeWidth="1.2" />
              <line x1="12" y1="5" x2="12" y2="21" stroke="#FFF4D1" strokeWidth="1.2" />
              <line x1="15" y1="6" x2="15" y2="21" stroke="#FFF4D1" strokeWidth="1.2" />
            </motion.g>
          </g>
        )}

        {/* === CHARACTER 2: EZRA THE SCRIBE === */}
        {character === 'scribe' && (
          <g clipPath={`url(#clip-${uid})`}>
            {/* Deep indigo scholar robe with gold stole */}
            <path d="M20 118 C25 84, 42 74, 60 74 C78 74, 95 84, 100 118 Z" fill="#2A4266" />
            <path d="M51 75 L51 118 M69 75 L69 118" stroke="#E2AB49" strokeWidth="4" />
            {/* Face & warm scholar turban */}
            <rect x="53" y="62" width="14" height="14" rx="5" fill="#D9A882" />
            <ellipse cx="60" cy="51" rx="17" ry="18" fill="#D9A882" />
            {/* Layered Linen Turban */}
            <ellipse cx="60" cy="34" rx="22" ry="12" fill="#F4EDE0" stroke="#CBBFA9" strokeWidth="1.5" />
            <path d="M40 36 Q60 28 80 36" fill="none" stroke="#D98A2B" strokeWidth="3" />
            {/* Wise silver beard */}
            <path
              d="M44 56 C44 72, 52 79, 60 79 C68 79, 76 72, 76 56 C71 62, 66 64, 60 64 C54 64, 49 62, 44 56 Z"
              fill="#D4CEC4"
            />
            {/* Blinking scholarly eyes */}
            <motion.g
              animate={reduced ? undefined : {scaleY: [1, 1, 1, 0.12, 1]}}
              transition={{duration: 4.8, repeat: Infinity, times: [0, 0.85, 0.89, 0.92, 0.96]}}
              style={{transformOrigin: '60px 49px'}}
            >
              {effectiveMood === 'celebrate' ? (
                <>
                  <path d="M49 49 Q53 45 57 49" fill="none" stroke="#2B211B" strokeWidth="2.3" strokeLinecap="round" />
                  <path d="M63 49 Q67 45 71 49" fill="none" stroke="#2B211B" strokeWidth="2.3" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="53" cy="49" r="2.3" fill="#2B211B" />
                  <circle cx="67" cy="49" r="2.3" fill="#2B211B" />
                  <circle cx="54" cy="48" r="0.8" fill="#FFFFFF" />
                  <circle cx="68" cy="48" r="0.8" fill="#FFFFFF" />
                </>
              )}
            </motion.g>
            {/* Smile */}
            <path
              d={effectiveMood === 'celebrate' ? 'M54 57 Q60 62.5 66 57' : 'M55 57.5 Q60 61 65 57.5'}
              fill="none"
              stroke="#6E4634"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Unfurled Glowing Scroll gently lifting */}
            <motion.g
              transform="translate(36, 78)"
              animate={reduced ? undefined : {y: [0, -2.5, 0]}}
              transition={{duration: 2.4, repeat: Infinity, ease: 'easeInOut'}}
            >
              <rect x="6" y="4" width="36" height="26" rx="3" fill="#FCF3DC" stroke="#A67A3C" strokeWidth="2" />
              <rect x="2" y="1" width="6" height="32" rx="3" fill="#704624" />
              <rect x="40" y="1" width="6" height="32" rx="3" fill="#704624" />
              <line x1="13" y1="11" x2="35" y2="11" stroke="#8E6833" strokeWidth="1.8" />
              <line x1="13" y1="17" x2="35" y2="17" stroke="#8E6833" strokeWidth="1.8" />
              <line x1="13" y1="23" x2="29" y2="23" stroke="#8E6833" strokeWidth="1.8" />
            </motion.g>
          </g>
        )}

        {/* === CHARACTER 3: DOVE OF PEACE === */}
        {character === 'dove' && (
          <g clipPath={`url(#clip-${uid})`}>
            {/* Soft warm sanctuary glow */}
            <circle cx="60" cy="58" r="32" fill="#FFF7DF" opacity="0.7" />
            {/* Back Wing flapping gently */}
            <motion.path
              d="M54 56 C44 30, 18 28, 16 42 C24 52, 38 62, 54 62 Z"
              fill="#EAE4D7"
              stroke="#C9BEA8"
              strokeWidth="1.4"
              animate={
                reduced
                  ? undefined
                  : effectiveMood === 'celebrate'
                  ? {rotate: [0, -18, 8, -16, 0]}
                  : {rotate: [0, -8, 0]}
              }
              transition={{duration: effectiveMood === 'celebrate' ? 0.65 : 2.1, repeat: Infinity, ease: 'easeInOut'}}
              style={{transformOrigin: '54px 58px'}}
            />
            {/* Dove Body */}
            <ellipse cx="60" cy="64" rx="22" ry="15" fill="#FFFFFF" stroke="#D5CBB7" strokeWidth="1.5" />
            {/* Tail feathers */}
            <path d="M40 68 L22 76 L26 62 Z" fill="#F4EFE4" stroke="#D5CBB7" strokeWidth="1.2" />
            {/* Front Wing flapping gracefully */}
            <motion.path
              d="M56 58 C68 28, 98 26, 102 42 C92 54, 74 65, 56 64 Z"
              fill="#FFFFFF"
              stroke="#D5CBB7"
              strokeWidth="1.5"
              animate={
                reduced
                  ? undefined
                  : effectiveMood === 'celebrate'
                  ? {rotate: [0, 18, -8, 16, 0]}
                  : {rotate: [0, 9, 0]}
              }
              transition={{duration: effectiveMood === 'celebrate' ? 0.65 : 2.1, repeat: Infinity, ease: 'easeInOut'}}
              style={{transformOrigin: '58px 60px'}}
            />
            {/* Dove Head */}
            <circle cx="76" cy="48" r="12" fill="#FFFFFF" stroke="#D5CBB7" strokeWidth="1.5" />
            {/* Blinking Eye */}
            <motion.circle
              cx="79"
              cy="46"
              r="2.2"
              fill="#2B211B"
              animate={reduced ? undefined : {scaleY: [1, 1, 1, 0.15, 1]}}
              transition={{duration: 3.9, repeat: Infinity, times: [0, 0.87, 0.91, 0.94, 0.98]}}
              style={{transformOrigin: '79px 46px'}}
            />
            <circle cx="79.8" cy="45.2" r="0.7" fill="#FFFFFF" />
            {/* Golden Beak + Olive Branch */}
            <path d="M87 48 L96 51 L87 54 Z" fill="#E39D3B" />
            <g transform="translate(88, 52)">
              <path d="M0 0 Q10 6 18 2" fill="none" stroke="#2D6A4F" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="8" cy="1" rx="4.5" ry="2.2" transform="rotate(-25 8 1)" fill="#49A078" />
              <ellipse cx="14" cy="6" rx="4.5" ry="2.2" transform="rotate(20 14 6)" fill="#2D6A4F" />
            </g>
            {/* Brass Sanctuary Lamp below */}
            <path d="M44 96 Q60 104 76 96 L72 88 L48 88 Z" fill="#C98A2B" />
            <motion.path
              d="M60 76 Q66 84 60 88 Q54 84 60 76 Z"
              fill="#FFAF38"
              animate={reduced ? undefined : {scale: [1, 1.15, 0.95, 1.1, 1]}}
              transition={{duration: 1.5, repeat: Infinity}}
              style={{transformOrigin: '60px 86px'}}
            />
          </g>
        )}
      </motion.svg>
    </motion.button>
  );
};
