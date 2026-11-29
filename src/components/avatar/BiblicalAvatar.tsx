import React from 'react';
import {AvatarConfig} from '../../types';
import {AVATAR_CATALOG} from '../../data/progression';

interface Props {
  config: AvatarConfig;
  size?: number;
  className?: string;
}

export const BiblicalAvatar: React.FC<Props> = ({config, size = 72, className = ''}) => {
  const charItem = AVATAR_CATALOG.find((i) => i.id === config.character) ?? AVATAR_CATALOG[0];
  const robeItem = AVATAR_CATALOG.find((i) => i.id === config.robe) ?? AVATAR_CATALOG[6];
  const frameItem = AVATAR_CATALOG.find((i) => i.id === config.frame) ?? AVATAR_CATALOG[12];
  const accItem = AVATAR_CATALOG.find((i) => i.id === config.accessory);

  const isBearded =
    config.character === 'char_shepherd' ||
    config.character === 'char_scribe' ||
    config.character === 'char_fisherman';
  const hasVeil = config.character === 'char_pilgrim' || config.character === 'char_prophetess';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 select-none ${className}`}
      aria-label="Библейский аватар"
    >
      <defs>
        <radialGradient id={`bg-${config.frame}-${size}`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#F8F7F4" />
          <stop offset="100%" stopColor={frameItem.colorPrimary} stopOpacity="0.35" />
        </radialGradient>
        <clipPath id={`clip-${size}-${config.character}-${config.frame}`}>
          <circle cx="60" cy="60" r="50" />
        </clipPath>
      </defs>

      <circle cx="60" cy="60" r="56" fill={frameItem.colorPrimary} stroke={frameItem.colorSecondary} strokeWidth="3" />
      {config.frame === 'frame_celestial' && (
        <circle cx="60" cy="60" r="53" fill="none" stroke="#FFF8DC" strokeWidth="1.5" strokeDasharray="4 4" />
      )}
      {config.frame === 'frame_olive' && (
        <g stroke="#2F5933" strokeWidth="2" fill="#6AA86D">
          <ellipse cx="14" cy="60" rx="5" ry="2.5" transform="rotate(-30 14 60)" />
          <ellipse cx="106" cy="60" rx="5" ry="2.5" transform="rotate(30 106 60)" />
          <ellipse cx="22" cy="84" rx="5" ry="2.5" transform="rotate(-60 22 84)" />
          <ellipse cx="98" cy="84" rx="5" ry="2.5" transform="rotate(60 98 84)" />
        </g>
      )}

      <g clipPath={`url(#clip-${size}-${config.character}-${config.frame})`}>
        <circle cx="60" cy="60" r="50" fill={`url(#bg-${config.frame}-${size})`} />
        {(config.frame === 'frame_celestial' || config.frame === 'frame_gold') && (
          <circle cx="60" cy="46" r="24" fill="#F6D17A" opacity="0.35" />
        )}
        <path d="M22 114 C25 84, 42 74, 60 74 C78 74, 95 84, 98 114 Z" fill={robeItem.colorPrimary} />
        <path d="M44 76 L60 114 L76 76 C70 74, 50 74, 44 76 Z" fill={robeItem.colorSecondary} opacity="0.85" />
        {hasVeil && (
          <path d="M36 52 C36 28, 84 28, 84 52 L88 84 C74 78, 46 78, 32 84 Z" fill={robeItem.colorSecondary} />
        )}
        <rect x="53" y="64" width="14" height="14" rx="5" fill={charItem.colorPrimary} />
        <ellipse cx="60" cy="50" rx="18" ry="20" fill={charItem.colorPrimary} />
        {!hasVeil && (
          <path d="M42 48 C42 29, 78 29, 78 48 C72 38, 48 38, 42 48 Z" fill={charItem.colorSecondary} />
        )}
        <circle cx="53" cy="49" r="2.2" fill="#2A2421" />
        <circle cx="67" cy="49" r="2.2" fill="#2A2421" />
        <path d="M54 58 Q60 63 66 58" fill="none" stroke="#6E4432" strokeWidth="2" strokeLinecap="round" />
        {isBearded && (
          <path
            d="M44 55 C44 68, 52 74, 60 74 C68 74, 76 68, 76 55 C71 62, 66 64, 60 64 C54 64, 49 62, 44 55 Z"
            fill={charItem.colorSecondary}
            opacity="0.88"
          />
        )}
        {accItem && accItem.id === 'acc_lamp' && (
          <g transform="translate(80, 76)">
            <ellipse cx="10" cy="12" rx="10" ry="5" fill="#B87A24" />
            <path d="M18 9 Q23 2 18 0 Q14 4 18 9 Z" fill="#FF9F43" />
          </g>
        )}
        {accItem && accItem.id === 'acc_staff' && (
          <g transform="translate(24, 34)">
            <path d="M6 76 L6 12 Q6 2 15 4 Q20 6 17 12" fill="none" stroke="#6E472B" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
        {accItem && accItem.id === 'acc_scroll' && (
          <g transform="translate(76, 72)">
            <rect x="2" y="4" width="20" height="22" rx="3" fill="#FAF0D7" stroke="#9E743D" strokeWidth="2" />
            <line x1="6" y1="10" x2="18" y2="10" stroke="#9E743D" strokeWidth="1.5" />
            <line x1="6" y1="15" x2="18" y2="15" stroke="#9E743D" strokeWidth="1.5" />
            <line x1="6" y1="20" x2="14" y2="20" stroke="#9E743D" strokeWidth="1.5" />
          </g>
        )}
        {accItem && accItem.id === 'acc_lyre' && (
          <g transform="translate(77, 70)">
            <path d="M4 22 Q2 4 12 4 Q22 4 20 22 Z" fill="none" stroke="#D9A14A" strokeWidth="3" />
            <line x1="9" y1="6" x2="9" y2="21" stroke="#FFF4D1" strokeWidth="1.2" />
            <line x1="12" y1="5" x2="12" y2="21" stroke="#FFF4D1" strokeWidth="1.2" />
            <line x1="15" y1="6" x2="15" y2="21" stroke="#FFF4D1" strokeWidth="1.2" />
          </g>
        )}
        {accItem && accItem.id === 'acc_quill' && (
          <g transform="translate(78, 66) rotate(22)">
            <path d="M12 0 Q20 12 10 28 Q4 14 12 0 Z" fill="#F8F7F4" stroke="#145F57" strokeWidth="1.5" />
            <line x1="11" y1="4" x2="10" y2="30" stroke="#145F57" strokeWidth="1.5" />
          </g>
        )}
        {accItem && accItem.id === 'acc_dove' && (
          <g transform="translate(74, 24)">
            <path d="M2 14 Q10 4 22 8 Q16 14 20 20 Q10 18 2 14 Z" fill="#FFFFFF" stroke="#B7C4BC" strokeWidth="1" />
            <circle cx="17" cy="10" r="1.2" fill="#2A2421" />
          </g>
        )}
      </g>
    </svg>
  );
};
