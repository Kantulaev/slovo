import React, {useState} from 'react';
import {Check, Coins, Dices, Lock, Palette, RotateCcw, Sparkles, Unlock} from 'lucide-react';
import {AvatarConfig, AvatarItem, AvatarStyleId} from '../../types';
import {
  AVATAR_CATALOG,
  AVATAR_STYLES,
  DEFAULT_AVATAR,
  HERO_TITLES,
} from '../../data/progression';
import {BiblicalAvatar} from './BiblicalAvatar';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {useApp} from '../../store/AppContext';

interface Props {
  avatar: AvatarConfig;
  unlockedIds: string[];
  onChange: (next: AvatarConfig) => void;
}

type StudioTab = 'character' | 'robe' | 'frame' | 'accessory' | 'aura' | 'pet' | 'title';

const TABS: Array<{key: StudioTab; label: string}> = [
  {key: 'character', label: 'Герой'},
  {key: 'robe', label: 'Одеяние'},
  {key: 'frame', label: 'Рамка'},
  {key: 'accessory', label: 'Реликвия'},
  {key: 'aura', label: 'Аура'},
  {key: 'pet', label: 'Спутник'},
  {key: 'title', label: 'Титул'},
];

const BG_PALETTES = [
  {name: 'Шалфей', hex: '#E9F5EE'},
  {name: 'Пергамент', hex: '#F6EEDF'},
  {name: 'Лазурь', hex: '#E3F1F8'},
  {name: 'Закат', hex: '#FCE8D5'},
  {name: 'Лаванда', hex: '#EEEAF8'},
  {name: 'Ночь', hex: '#23312B'},
];

const SKIN_TONES = [
  {name: 'Светлый', hex: '#F5D6BA'},
  {name: 'Персиковый', hex: '#E9BE9A'},
  {name: 'Оливковый', hex: '#D8A47F'},
  {name: 'Смуглый', hex: '#B87E57'},
  {name: 'Тёмный', hex: '#7A4E33'},
];

const HAIR_COLORS = [
  {name: 'Каштан', hex: '#4A3426'},
  {name: 'Ворон', hex: '#1E1B1A'},
  {name: 'Пшеница', hex: '#C99A4E'},
  {name: 'Рыжий', hex: '#9D4A28'},
  {name: 'Серебро', hex: '#A5ADB0'},
];

const RARITY_STYLES: Record<NonNullable<AvatarItem['rarity']>, string> = {
  common: 'text-[#6B766C] bg-[#EFE7D4] dark:bg-[#222C26] dark:text-[#98A69C]',
  rare: 'text-[#256787] bg-[#E3F1F8] dark:bg-[#162C38] dark:text-[#7AC0E0]',
  epic: 'text-[#81527A] bg-[#F5EAF4] dark:bg-[#2F1D2D] dark:text-[#DC9ED3]',
  mythic: 'text-[#9B5A1A] bg-[#FDF4E2] dark:bg-[#332510] dark:text-[#F3C86B]',
};

export const AvatarCustomizer: React.FC<Props> = ({avatar, unlockedIds, onChange}) => {
  const {profile, unlockAvatarItemWithTalents} = useApp();
  const [tab, setTab] = useState<StudioTab>('character');
  const unlockedSet = new Set(unlockedIds);
  const talents = profile.talents ?? 0;

  const activeStyle: AvatarStyleId = avatar.style ?? 'classic';
  const activeTitle = HERO_TITLES.find((t) => t.id === (avatar.titleId ?? 'title_wayfarer')) ?? HERO_TITLES[0];

  const selectItem = (category: AvatarItem['category'], id: string) => {
    if (!unlockedSet.has(id)) return;
    playTapSound();
    onChange({...avatar, [category]: id});
  };

  const handleUnlockItem = (e: React.MouseEvent, item: AvatarItem) => {
    e.stopPropagation();
    if (unlockAvatarItemWithTalents(item.id)) {
      onChange({...avatar, [item.category]: item.id});
    }
  };

  const randomizeHero = () => {
    playCorrectSound();
    const pickUnlocked = (cat: AvatarItem['category'], fallback: string) => {
      const pool = AVATAR_CATALOG.filter((i) => i.category === cat && unlockedSet.has(i.id));
      if (pool.length === 0) return fallback;
      return pool[Math.floor(Math.random() * pool.length)].id;
    };
    const randomStyle = AVATAR_STYLES[Math.floor(Math.random() * AVATAR_STYLES.length)].id;
    const randomSeed = `slovo-${Math.random().toString(36).slice(2, 8)}`;
    const randomBg = BG_PALETTES[Math.floor(Math.random() * BG_PALETTES.length)].hex;

    onChange({
      ...avatar,
      style: randomStyle,
      seed: randomSeed,
      bgColor: randomBg,
      character: pickUnlocked('character', avatar.character),
      robe: pickUnlocked('robe', avatar.robe),
      frame: pickUnlocked('frame', avatar.frame),
      accessory: pickUnlocked('accessory', avatar.accessory),
      aura: pickUnlocked('aura', avatar.aura ?? 'aura_none'),
      pet: pickUnlocked('pet', avatar.pet ?? 'pet_none'),
    });
  };

  const items = tab !== 'title' ? AVATAR_CATALOG.filter((i) => i.category === tab) : [];

  return (
    <div className="surface-card p-5 sm:p-6 space-y-6">
      {/* Top Hero Stage + Style Switcher */}
      <div className="flex flex-col lg:flex-row gap-6 items-center lg:items-start">
        {/* Live Preview Pedestal */}
        <div className="w-full lg:w-64 shrink-0 p-5 rounded-3xl bg-gradient-to-b from-[#F8F3E6] to-[#EFE6D2] dark:from-[#1B2520] dark:to-[#131B17] border border-[#E5DAC2] dark:border-[#2C3A32] flex flex-col items-center text-center gap-3">
          <div className="relative py-2">
            <BiblicalAvatar config={avatar} size={136} />
          </div>

          <div className="space-y-1">
            <div
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white shadow-xs"
              style={{backgroundColor: activeTitle.color}}
            >
              <Sparkles className="w-3 h-3" />
              <span>{activeTitle.titleRu}</span>
            </div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums pt-0.5">
              Открыто: <strong>{unlockedIds.length}</strong> / {AVATAR_CATALOG.length}
            </div>
          </div>

          <div className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF8] dark:bg-[#171E1A] border border-[#E7DEC9] dark:border-[#2C3A32] text-xs font-bold text-[#B87A24] dark:text-[#F3C86B]">
            <Coins className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">{talents} Талантов</span>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full pt-1">
            <button
              type="button"
              onClick={randomizeHero}
              className="btn-primary text-xs py-2 px-3 flex items-center justify-center gap-1.5"
            >
              <Dices className="w-3.5 h-3.5" />
              <span>Случайно</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onChange(DEFAULT_AVATAR);
              }}
              className="btn-secondary text-xs py-2 px-3 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сброс</span>
            </button>
          </div>
        </div>

        {/* Right Controls: Style Switcher, Colors/Seed & Tabs */}
        <div className="flex-1 w-full space-y-5 min-w-0">
          {/* 1. Art Style Switcher (7 Free Styles!) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
                Стиль персонажа (все открыты)
              </span>
              <span className="text-[11px] font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                {AVATAR_STYLES.find((s) => s.id === activeStyle)?.descRu}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AVATAR_STYLES.map((st) => {
                const selected = activeStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onChange({...avatar, style: st.id, seed: avatar.seed || 'slovo-pilgrim'});
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                      selected
                        ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white border-transparent shadow-xs'
                        : 'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] hover:border-[#2D6A4F]'
                    }`}
                  >
                    <span>{st.nameRu}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded-full ${
                        selected ? 'bg-white/20 text-white' : 'bg-[#EFE7D4] dark:bg-[#222C26] text-[#6B766C]'
                      }`}
                    >
                      {st.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Seed Generator + Custom Colors Bar */}
          <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
            {activeStyle !== 'classic' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#556157] dark:text-[#A4B2A8]">Вариация внешности:</span>
                <input
                  type="text"
                  value={avatar.seed ?? ''}
                  onChange={(e) => onChange({...avatar, seed: e.target.value})}
                  placeholder="Любое слово или имя..."
                  className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#1A201D] text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onChange({...avatar, seed: `hero-${Math.random().toString(36).slice(2, 8)}`});
                  }}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Новое лицо</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#6B766C]" />
                <span className="font-semibold">Фон:</span>
                {BG_PALETTES.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => {
                      playTapSound();
                      onChange({...avatar, bgColor: c.hex});
                    }}
                    className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                      avatar.bgColor === c.hex ? 'ring-2 ring-[#2D6A4F] ring-offset-1 scale-110' : 'border-black/20'
                    }`}
                    style={{backgroundColor: c.hex}}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-semibold">Кожа:</span>
                {SKIN_TONES.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => {
                      playTapSound();
                      onChange({...avatar, skinColor: c.hex});
                    }}
                    className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                      avatar.skinColor === c.hex ? 'ring-2 ring-[#2D6A4F] ring-offset-1 scale-110' : 'border-black/20'
                    }`}
                    style={{backgroundColor: c.hex}}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-semibold">Волосы:</span>
                {HAIR_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => {
                      playTapSound();
                      onChange({...avatar, hairColor: c.hex});
                    }}
                    className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                      avatar.hairColor === c.hex ? 'ring-2 ring-[#2D6A4F] ring-offset-1 scale-110' : 'border-black/20'
                    }`}
                    style={{backgroundColor: c.hex}}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 3. Category Tabs */}
          <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F3ECD9] dark:bg-[#222C26] overflow-x-auto max-w-full">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  playTapSound();
                  setTab(t.key);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  tab === t.key
                    ? 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#2D6A4F] dark:text-[#66BA93] shadow-xs'
                    : 'text-[#6B766C] dark:text-[#98A69C]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* 4. Item Cards Grid */}
          {tab === 'title' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {HERO_TITLES.map((title) => {
                const isSelected = (avatar.titleId ?? 'title_wayfarer') === title.id;
                return (
                  <button
                    key={title.id}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onChange({...avatar, titleId: title.id});
                    }}
                    className={`p-3 rounded-2xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'border-[#2D6A4F] dark:border-[#66BA93] bg-[#E9F5EE]/70 dark:bg-[#142A20]'
                        : 'border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#D98A2B]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold" style={{color: title.color}}>
                        {title.titleRu}
                      </div>
                      <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">{title.titleEn}</div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {items.map((item) => {
                const isUnlocked = unlockedSet.has(item.id);
                const currentVal =
                  tab === 'aura'
                    ? avatar.aura ?? 'aura_none'
                    : tab === 'pet'
                    ? avatar.pet ?? 'pet_none'
                    : avatar[tab];
                const isSelected = currentVal === item.id;
                const rarity = item.rarity ?? 'common';
                const cost = item.talentCost ?? 40;

                return (
                  <div
                    key={item.id}
                    onClick={() => isUnlocked && selectItem(item.category, item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && isUnlocked) {
                        e.preventDefault();
                        selectItem(item.category, item.id);
                      }
                    }}
                    className={`relative p-3 rounded-2xl border text-left transition flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'border-[#2D6A4F] dark:border-[#66BA93] bg-[#E9F5EE]/70 dark:bg-[#142A20] cursor-pointer'
                        : isUnlocked
                        ? 'border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#D98A2B] cursor-pointer'
                        : 'border-[#E7DEC9]/75 dark:border-[#2C3A32]/75 bg-[#FCF9F2]/60 dark:bg-[#141A17]/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1 pr-5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${item.colorPrimary}, ${item.colorSecondary})`,
                          }}
                        />
                        <span className="text-xs sm:text-sm font-semibold truncate">{item.nameRu}</span>
                      </div>
                      <span
                        className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-full ${RARITY_STYLES[rarity]}`}
                      >
                        {rarity}
                      </span>
                    </div>

                    {isUnlocked ? (
                      <p className="text-[11px] text-[#6B766C] dark:text-[#98A69C] leading-tight">
                        {isSelected ? 'Выбрано' : item.nameEn}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleUnlockItem(e, item)}
                        disabled={talents < cost}
                        className={`w-full mt-1 py-1 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                          talents >= cost
                            ? 'bg-[#D98A2B] hover:bg-[#C27820] text-white cursor-pointer'
                            : 'bg-[#EFE7D4] dark:bg-[#222C26] text-[#8E9790] cursor-not-allowed'
                        }`}
                      >
                        <Unlock className="w-3 h-3" />
                        <span>Открыть · {cost}</span>
                      </button>
                    )}

                    {isSelected && (
                      <Check className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] absolute top-3 right-3" />
                    )}
                    {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#8E9790] absolute top-3 right-3" />}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
