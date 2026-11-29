import React, {useState} from 'react';
import {Lock, Check} from 'lucide-react';
import {AvatarConfig} from '../../types';
import {AVATAR_CATALOG} from '../../data/progression';
import {BiblicalAvatar} from './BiblicalAvatar';

interface Props {
  avatar: AvatarConfig;
  unlockedIds: string[];
  onChange: (next: AvatarConfig) => void;
}

const CATEGORIES: Array<{key: 'character' | 'robe' | 'frame' | 'accessory'; label: string}> = [
  {key: 'character', label: 'Персонаж'},
  {key: 'robe', label: 'Одежда'},
  {key: 'frame', label: 'Рамка'},
  {key: 'accessory', label: 'Предмет'},
];

export const AvatarCustomizer: React.FC<Props> = ({avatar, unlockedIds, onChange}) => {
  const [cat, setCat] = useState<'character' | 'robe' | 'frame' | 'accessory'>('character');
  const unlockedSet = new Set(unlockedIds);
  const items = AVATAR_CATALOG.filter((i) => i.category === cat);

  const selectItem = (id: string) => {
    if (!unlockedSet.has(id)) return;
    onChange({...avatar, [cat]: id});
  };

  return (
    <div className="surface-card p-6">
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="flex flex-col items-center gap-2">
          <BiblicalAvatar config={avatar} size={112} />
          <span className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
            Открыто {unlockedIds.length} / {AVATAR_CATALOG.length}
          </span>
        </div>

        <div className="flex-1 w-full">
          <div className="inline-flex gap-1 p-1 rounded-xl bg-[#EFECE5] dark:bg-[#202B31] mb-4 overflow-x-auto max-w-full">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCat(c.key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                  cat === c.key
                    ? 'bg-white dark:bg-[#171F24] text-[#145F57] dark:text-[#34B3A0] shadow-xs'
                    : 'text-[#596460] dark:text-[#98A6A1]'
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
                  className={`relative p-3 rounded-xl border text-left transition ${
                    isSelected
                      ? 'border-[#145F57] dark:border-[#34B3A0] bg-[#145F57]/8 dark:bg-[#34B3A0]/12 cursor-pointer'
                      : isUnlocked
                      ? 'border-[#E5E2DA] dark:border-[#26323A] hover:border-[#B87A24] cursor-pointer'
                      : 'border-[#E5E2DA]/70 dark:border-[#26323A]/70 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 pr-5">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                      style={{background: item.colorPrimary}}
                    />
                    <span className="text-sm font-medium truncate">{item.nameRu}</span>
                  </div>
                  <p className="text-xs text-[#596460] dark:text-[#98A6A1] leading-tight">
                    {isUnlocked ? (isSelected ? 'Выбрано' : 'Доступно') : item.unlockHintRu}
                  </p>
                  {isSelected && <Check className="w-4 h-4 text-[#145F57] dark:text-[#34B3A0] absolute top-3 right-3" />}
                  {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#8E9794] absolute top-3 right-3" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
