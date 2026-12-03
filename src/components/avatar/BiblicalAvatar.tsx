import React, {useId, useMemo} from 'react';
import {createAvatar} from '@dicebear/core';
import {
  adventurer,
  avataaars,
  lorelei,
  personas,
  toonHead,
  pixelArt,
} from '@dicebear/collection';
import {AvatarConfig, AvatarStyleId} from '../../types';
import {AVATAR_CATALOG} from '../../data/progression';

interface Props {
  config: AvatarConfig;
  size?: number;
  className?: string;
}

const DICEBEAR_STYLE_MAP: Record<Exclude<AvatarStyleId, 'classic'>, unknown> = {
  adventurer,
  lorelei,
  avataaars,
  personas,
  toonHead,
  pixelArt,
};

const SAFE_HEX6_RE = /^[0-9A-Fa-f]{6}$/;

function sanitizeHex6(hex?: string): string | undefined {
  if (!hex) return undefined;
  const cleaned = hex.replace('#', '').trim();
  return SAFE_HEX6_RE.test(cleaned) ? cleaned : undefined;
}

function sanitizeAvatarSeed(seed?: string): string {
  if (!seed) return 'slovo-pilgrim';
  const cleaned = seed.replace(/[^a-zA-Z0-9_\u0400-\u04FF-]/g, '').slice(0, 48);
  return cleaned || 'slovo-pilgrim';
}

export const BiblicalAvatar: React.FC<Props> = ({config, size = 72, className = ''}) => {
  const uid = useId().replace(/:/g, '');
  const charItem = AVATAR_CATALOG.find((i) => i.id === config.character) ?? AVATAR_CATALOG[0];
  const robeItem = AVATAR_CATALOG.find((i) => i.id === config.robe) ?? AVATAR_CATALOG[12];
  const frameItem = AVATAR_CATALOG.find((i) => i.id === config.frame) ?? AVATAR_CATALOG[22];
  const accItem = AVATAR_CATALOG.find((i) => i.id === config.accessory);
  const auraItem = AVATAR_CATALOG.find((i) => i.id === (config.aura ?? 'aura_none'));
  const petItem = AVATAR_CATALOG.find((i) => i.id === (config.pet ?? 'pet_none'));

  const styleId: AvatarStyleId = config.style ?? 'classic';

  const dicebearUri = useMemo(() => {
    if (styleId === 'classic') return null;
    const styleObj = DICEBEAR_STYLE_MAP[styleId];
    if (!styleObj) return null;

    const options: Record<string, unknown> = {
      seed: `${sanitizeAvatarSeed(config.seed)}-${config.character}`,
      size: 120,
      radius: 50,
    };

    const bgHex = sanitizeHex6(config.bgColor);
    if (bgHex) {
      options.backgroundColor = [bgHex];
    } else {
      options.backgroundColor = [sanitizeHex6(robeItem.colorPrimary) || 'E9F5EE'];
    }
    const skinHex = sanitizeHex6(config.skinColor);
    if (skinHex) options.skinColor = [skinHex];
    const hairHex = sanitizeHex6(config.hairColor);
    if (hairHex) options.hairColor = [hairHex];

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return createAvatar(styleObj as any, options).toDataUri();
    } catch {
      return null;
    }
  }, [styleId, config.seed, config.character, config.bgColor, config.skinColor, config.hairColor, robeItem.colorPrimary]);

  const skinFill = config.skinColor || charItem.colorPrimary;
  const hairFill = config.hairColor || charItem.colorSecondary;
  const bgTint = config.bgColor || '#F8F7F4';

  const isBearded =
    config.character === 'char_shepherd' ||
    config.character === 'char_scribe' ||
    config.character === 'char_fisherman' ||
    config.character === 'char_paul' ||
    config.character === 'char_watchman';

  const hasVeil =
    config.character === 'char_pilgrim' ||
    config.character === 'char_prophetess' ||
    config.character === 'char_esther' ||
    config.character === 'char_lydia';

  const hasHeadband = config.character === 'char_david' || config.character === 'char_esther';
  const hasAngelHalo = config.character === 'char_seraph';

  const auraId = auraItem?.id ?? 'aura_none';
  const petId = petItem?.id ?? 'pet_none';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 select-none overflow-visible ${className}`}
      aria-label="Hero avatar"
    >
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={bgTint} />
          <stop offset="100%" stopColor={frameItem.colorPrimary} stopOpacity="0.35" />
        </radialGradient>
        <radialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor={auraItem?.colorPrimary ?? '#F6D17A'} stopOpacity="0.48" />
          <stop offset="100%" stopColor={auraItem?.colorSecondary ?? '#FFF'} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`clip-${uid}`}>
          <circle cx="60" cy="60" r="50" />
        </clipPath>
      </defs>

      {/* Outer Aura Glows */}
      {auraId !== 'aura_none' && (
        <g>
          <circle cx="60" cy="60" r="64" fill={`url(#aura-${uid})`} />
          {auraId === 'aura_starlight' && (
            <g fill="#F6D17A">
              <circle cx="14" cy="24" r="2.2" />
              <circle cx="106" cy="26" r="2.5" />
              <circle cx="104" cy="96" r="2" />
              <circle cx="16" cy="92" r="1.8" />
              <path d="M60 2 L62 7 L67 9 L62 11 L60 16 L58 11 L53 9 L58 7 Z" fill="#FFE89E" />
            </g>
          )}
          {auraId === 'aura_embers' && (
            <g fill="#FF9F43" opacity="0.85">
              <circle cx="18" cy="36" r="2.3" />
              <circle cx="102" cy="40" r="2" />
              <circle cx="24" cy="18" r="1.7" />
              <circle cx="96" cy="18" r="2.2" />
            </g>
          )}
          {auraId === 'aura_prism' && (
            <circle
              cx="60"
              cy="60"
              r="59.5"
              fill="none"
              stroke="#52B788"
              strokeWidth="2"
              strokeDasharray="6 4"
              opacity="0.75"
            />
          )}
          {auraId === 'aura_seraphic' && (
            <g stroke="#FFE08A" strokeWidth="1.8" opacity="0.85">
              <circle cx="60" cy="60" r="60" fill="none" strokeDasharray="3 5" />
              <path d="M60 1 L62 6 L60 11 L58 6 Z" fill="#FFF3C4" />
              <path d="M1 60 L6 58 L11 60 L6 62 Z" fill="#FFF3C4" />
              <path d="M119 60 L114 58 L109 60 L114 62 Z" fill="#FFF3C4" />
            </g>
          )}
        </g>
      )}

      {/* Frame Ring */}
      <circle cx="60" cy="60" r="56" fill={frameItem.colorPrimary} stroke={frameItem.colorSecondary} strokeWidth="3.2" />
      {(config.frame === 'frame_celestial' || config.frame === 'frame_phoenix') && (
        <circle cx="60" cy="60" r="53" fill="none" stroke="#FFF8DC" strokeWidth="1.6" strokeDasharray="4 4" />
      )}
      {config.frame === 'frame_stained_glass' && (
        <circle cx="60" cy="60" r="53" fill="none" stroke="#F3C86B" strokeWidth="2" strokeDasharray="8 3" />
      )}
      {(config.frame === 'frame_olive' || config.frame === 'frame_laurel') && (
        <g
          stroke={config.frame === 'frame_laurel' ? '#9B651A' : '#2F5933'}
          strokeWidth="1.8"
          fill={config.frame === 'frame_laurel' ? '#F3C86B' : '#6AA86D'}
        >
          <ellipse cx="12" cy="58" rx="5" ry="2.5" transform="rotate(-30 12 58)" />
          <ellipse cx="108" cy="58" rx="5" ry="2.5" transform="rotate(30 108 58)" />
          <ellipse cx="19" cy="83" rx="5" ry="2.5" transform="rotate(-60 19 83)" />
          <ellipse cx="101" cy="83" rx="5" ry="2.5" transform="rotate(60 101 83)" />
          <ellipse cx="18" cy="36" rx="4.5" ry="2.2" transform="rotate(25 18 36)" />
          <ellipse cx="102" cy="36" rx="4.5" ry="2.2" transform="rotate(-25 102 36)" />
        </g>
      )}

      {/* Clipped Medallion Interior */}
      <g clipPath={`url(#clip-${uid})`}>
        <circle cx="60" cy="60" r="50" fill={`url(#bg-${uid})`} />
        {auraId === 'aura_emerald' && (
          <circle cx="60" cy="55" r="38" fill="#66BA93" opacity="0.22" />
        )}
        {(config.frame === 'frame_celestial' || config.frame === 'frame_gold' || auraId === 'aura_sunlight') && (
          <circle cx="60" cy="46" r="28" fill="#F6D17A" opacity="0.35" />
        )}

        {dicebearUri ? (
          <image href={dicebearUri} x="10" y="10" width="100" height="100" preserveAspectRatio="xMidYMid slice" />
        ) : (
          <g>
            {/* Robe */}
            <path d="M22 114 C25 84, 42 74, 60 74 C78 74, 95 84, 98 114 Z" fill={robeItem.colorPrimary} />
            <path d="M44 76 L60 114 L76 76 C70 74, 50 74, 44 76 Z" fill={robeItem.colorSecondary} opacity="0.88" />
            {hasVeil && (
              <path d="M36 52 C36 28, 84 28, 84 52 L88 84 C74 78, 46 78, 32 84 Z" fill={robeItem.colorSecondary} />
            )}
            <rect x="53" y="64" width="14" height="14" rx="5" fill={skinFill} />
            <ellipse cx="60" cy="50" rx="18" ry="20" fill={skinFill} />
            {!hasVeil && (
              <path d="M42 48 C42 29, 78 29, 78 48 C72 38, 48 38, 42 48 Z" fill={hairFill} />
            )}
            {hasHeadband && (
              <g>
                <path d="M43 38 Q60 32 77 38" fill="none" stroke="#E7AD46" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="60" cy="34.5" r="2.6" fill="#FFF3C4" />
              </g>
            )}
            {hasAngelHalo && (
              <ellipse cx="60" cy="24" rx="15" ry="4" fill="none" stroke="#F6D17A" strokeWidth="3" />
            )}
            {/* Eyes & Smile */}
            <circle cx="53" cy="49" r="2.2" fill="#2A2421" />
            <circle cx="67" cy="49" r="2.2" fill="#2A2421" />
            <ellipse cx="48" cy="54" rx="3" ry="1.6" fill="#E38A7B" opacity="0.32" />
            <ellipse cx="72" cy="54" rx="3" ry="1.6" fill="#E38A7B" opacity="0.32" />
            <path d="M54 58 Q60 63 66 58" fill="none" stroke="#6E4432" strokeWidth="2" strokeLinecap="round" />
            {isBearded && (
              <path
                d="M44 55 C44 68, 52 74, 60 74 C68 74, 76 68, 76 55 C71 62, 66 64, 60 64 C54 64, 49 62, 44 55 Z"
                fill={hairFill}
                opacity="0.9"
              />
            )}
          </g>
        )}

        {/* Sacred Relics / Accessories (layered for BOTH Classic & DiceBear!) */}
        {accItem && accItem.id === 'acc_lamp' && (
          <g transform="translate(80, 76)">
            <ellipse cx="10" cy="12" rx="10" ry="5" fill="#B87A24" />
            <path d="M18 9 Q23 2 18 0 Q14 4 18 9 Z" fill="#FF9F43" />
          </g>
        )}
        {accItem && accItem.id === 'acc_staff' && (
          <g transform="translate(22, 34)">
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
        {accItem && accItem.id === 'acc_anchor' && (
          <g transform="translate(78, 72)" stroke="#256787" strokeWidth="2.4" fill="none" strokeLinecap="round">
            <circle cx="10" cy="5" r="2.8" />
            <line x1="10" y1="8" x2="10" y2="23" />
            <line x1="5" y1="12" x2="15" y2="12" />
            <path d="M3 18 Q10 27 17 18" />
          </g>
        )}
        {accItem && accItem.id === 'acc_crown' && (
          <g transform="translate(42, 16)">
            <path d="M2 15 L6 4 L14 11 L18 2 L22 11 L30 4 L34 15 Z" fill="#F3C86B" stroke="#9B651A" strokeWidth="1.5" />
          </g>
        )}
        {accItem && accItem.id === 'acc_menorah' && (
          <g transform="translate(74, 70)" stroke="#D98A2B" strokeWidth="1.8" fill="none" strokeLinecap="round">
            <line x1="14" y1="5" x2="14" y2="24" />
            <line x1="8" y1="24" x2="20" y2="24" />
            <path d="M4 9 Q4 18 14 18 Q24 18 24 9" />
            <path d="M8 9 Q8 14 14 14 Q20 14 20 9" />
            <circle cx="4" cy="7" r="1.4" fill="#FF9F43" stroke="none" />
            <circle cx="8" cy="7" r="1.4" fill="#FF9F43" stroke="none" />
            <circle cx="14" cy="3" r="1.5" fill="#FF9F43" stroke="none" />
            <circle cx="20" cy="7" r="1.4" fill="#FF9F43" stroke="none" />
            <circle cx="24" cy="7" r="1.4" fill="#FF9F43" stroke="none" />
          </g>
        )}
        {accItem && accItem.id === 'acc_dove' && (
          <g transform="translate(74, 24)">
            <path d="M2 14 Q10 4 22 8 Q16 14 20 20 Q10 18 2 14 Z" fill="#FFFFFF" stroke="#B7C4BC" strokeWidth="1" />
            <circle cx="17" cy="10" r="1.2" fill="#2A2421" />
          </g>
        )}
      </g>

      {/* Companion Pet Badge (Bottom-Right Corner) */}
      {petId !== 'pet_none' && (
        <g transform="translate(82, 82)">
          <circle cx="16" cy="16" r="15" fill="#FFFDF8" stroke={frameItem.colorSecondary} strokeWidth="2.2" />
          {petId === 'pet_lamb' && (
            <g transform="translate(5, 6)">
              <circle cx="11" cy="11" r="6.5" fill="#F8F5EE" stroke="#C5B69B" strokeWidth="1.2" />
              <circle cx="11" cy="12" r="4" fill="#4A3B32" />
              <circle cx="9.6" cy="11.5" r="0.9" fill="#FFF" />
              <circle cx="12.4" cy="11.5" r="0.9" fill="#FFF" />
              <ellipse cx="6.5" cy="10" rx="2.2" ry="1.3" fill="#4A3B32" transform="rotate(-25 6.5 10)" />
              <ellipse cx="15.5" cy="10" rx="2.2" ry="1.3" fill="#4A3B32" transform="rotate(25 15.5 10)" />
            </g>
          )}
          {petId === 'pet_dove' && (
            <g transform="translate(5, 7)">
              <path d="M2 11 Q9 2 19 6 Q14 11 17 16 Q9 15 2 11 Z" fill="#E9F5EE" stroke="#2D6A4F" strokeWidth="1.2" />
              <circle cx="15" cy="7.5" r="1.1" fill="#2A2421" />
            </g>
          )}
          {petId === 'pet_butterfly' && (
            <g transform="translate(5, 6)">
              <ellipse cx="7" cy="9" rx="4.5" ry="5.5" fill="#F3C86B" stroke="#C7791C" strokeWidth="1" transform="rotate(-20 7 9)" />
              <ellipse cx="15" cy="9" rx="4.5" ry="5.5" fill="#F3C86B" stroke="#C7791C" strokeWidth="1" transform="rotate(20 15 9)" />
              <line x1="11" y1="4" x2="11" y2="17" stroke="#5A3A1A" strokeWidth="2" strokeLinecap="round" />
            </g>
          )}
          {petId === 'pet_owl' && (
            <g transform="translate(5, 5)">
              <ellipse cx="11" cy="12" rx="6.5" ry="7.5" fill="#8A6F4D" />
              <circle cx="8.5" cy="10" r="2.3" fill="#FFFDF8" />
              <circle cx="13.5" cy="10" r="2.3" fill="#FFFDF8" />
              <circle cx="8.5" cy="10" r="1" fill="#2A2421" />
              <circle cx="13.5" cy="10" r="1" fill="#2A2421" />
              <path d="M10 12.5 L11 14.5 L12 12.5 Z" fill="#D98A2B" />
            </g>
          )}
          {petId === 'pet_fox' && (
            <g transform="translate(5, 6)">
              <polygon points="4,4 8,10 3,12" fill="#D97736" />
              <polygon points="18,4 14,10 19,12" fill="#D97736" />
              <ellipse cx="11" cy="12" rx="6.5" ry="5.5" fill="#D97736" />
              <path d="M6 13 Q11 18 16 13 Q11 15 6 13 Z" fill="#FFFDF8" />
              <circle cx="9" cy="11" r="1" fill="#2A2421" />
              <circle cx="13" cy="11" r="1" fill="#2A2421" />
            </g>
          )}
          {petId === 'pet_lion' && (
            <g transform="translate(4, 4)">
              <circle cx="12" cy="12" r="9" fill="#B87A24" />
              <circle cx="12" cy="12" r="6" fill="#F3C86B" />
              <circle cx="10" cy="11" r="1" fill="#2A2421" />
              <circle cx="14" cy="11" r="1" fill="#2A2421" />
              <polygon points="11,13 13,13 12,14.5" fill="#6E4432" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
};
