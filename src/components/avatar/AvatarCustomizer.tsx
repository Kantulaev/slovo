import React, {useState} from 'react';
import {Lock, Check} from 'lucide-react';
import {AvatarConfig} from '../../types';
import {AVATAR_CATALOG} from '../../data/progression';
import {BiblicalAvatar} from './BiblicalAvatar';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  avatar: AvatarConfig;
  unlockedIds: string[];
  onChange: (next: AvatarConfig) => void;
}

const CATEGORIES: Array<{key: 'character' | 'robe' | 'frame' | 'accessory'; label: string}> = [
  {key: 'character', label: 'Character'},
  {key: 'robe', label: 'Attire'},
  {key: 'frame', label: 'Frame'},
  {key: 'accessory', label: 'Symbol'},
];

export const AvatarCustomizer: React.FC<Props> = ({avatar, unlockedIds, onChange}) => {
  const [cat, setCat] = useState<'character' | 'robe' | 'frame' | 'accessory'>('character');
  const unlockedSet = new Set(unlockedIds);
  const items = AVATAR_CATALOG.filter((i) => i.category === cat);

  const selectItem = (id: string) => {
    if (!unlockedSet.has(id)) return;
    playTapSound();
    onChange({...avatar, [cat]: id});
  };

  return (
    <div className="surface-card p-6">
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="flex flex-col items-center gap-2">
          <BiblicalAvatar config={avatar} size={112} />
          <span className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
            Unlocked {unlockedIds.length} / {AVATAR_CATALOG.length}
          </span>
        </div>

        <div className="flex-1 w-full">
          <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F3ECD9] dark:bg-[#222C26] mb-4 overflow-x-auto max-w-full">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  playTapSound();
                  setCat(c.key);
                }}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  cat === c.key
                    ? 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#2D6A4F] dark:text-[#66BA93] shadow-xs'
                    : 'text-[#6B766C] dark:text-[#98A69C]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {items.map((item) => {
              const isUnlocked = unlockedSet.has(item.id);
              const isSelected = avatar[cat] === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectItem(item.id)}
                  disabled={!isUnlocked}
                  className={`relative p-3 rounded-2xl border text-left transition ${
                    isSelected
                      ? 'border-[#2D6A4F] dark:border-[#66BA93] bg-[#E9F5EE]/70 dark:bg-[#142A20] cursor-pointer'
                      : isUnlocked
                      ? 'border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#D98A2B] cursor-pointer'
                      : 'border-[#E7DEC9]/70 dark:border-[#2C3A32]/70 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 pr-5">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                      style={{background: item.colorPrimary}}
                    />
                    <span className="text-sm font-semibold truncate">{item.nameEn}</span>
                  </div>
                  <p className="text-xs text-[#6B766C] dark:text-[#98A69C] leading-tight">
                    {isUnlocked ? (isSelected ? 'Selected' : 'Unlocked') : `Reach Level ${item.unlockLevel} or Chest`}
                  </p>
                  {isSelected && <Check className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] absolute top-3 right-3" />}
                  {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#8E9790] absolute top-3 right-3" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
