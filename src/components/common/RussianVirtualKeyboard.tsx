import React, {useState} from 'react';
import {Delete, Keyboard, Space} from 'lucide-react';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  onInsert: (char: string) => void;
  onBackspace: () => void;
  defaultOpen?: boolean;
}

const STANDARD_ROWS = [
  ['й', 'ц', 'у', 'к', 'е', 'н', 'г', 'ш', 'щ', 'з', 'х', 'ъ'],
  ['ф', 'ы', 'в', 'а', 'п', 'р', 'о', 'л', 'д', 'ж', 'э', 'ё'],
  ['я', 'ч', 'с', 'м', 'и', 'т', 'ь', 'б', 'ю'],
];

const PHONETIC_ROWS = [
  ['я', 'ш', 'е', 'р', 'т', 'ы', 'у', 'и', 'о', 'п', 'ю', 'щ'],
  ['а', 'с', 'д', 'ф', 'г', 'ч', 'й', 'к', 'л', 'ж', 'э', 'ё'],
  ['з', 'х', 'ц', 'в', 'б', 'н', 'м', 'ь', 'ъ'],
];

export const RussianVirtualKeyboard: React.FC<Props> = ({
  onInsert,
  onBackspace,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [layout, setLayout] = useState<'phonetic' | 'standard'>('phonetic');
  const rows = layout === 'phonetic' ? PHONETIC_ROWS : STANDARD_ROWS;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setOpen((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer"
        >
          <Keyboard className="w-3.5 h-3.5" />
          <span>{open ? 'Hide Russian Keyboard' : 'Open Russian Keyboard'}</span>
        </button>

        {open && (
          <div className="inline-flex rounded-lg border border-[#E7DEC9] dark:border-[#2C3A32] overflow-hidden text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setLayout('phonetic');
              }}
              className={`px-2.5 py-1 cursor-pointer transition ${
                layout === 'phonetic'
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#FFFDF8] dark:bg-[#171E1A] text-[#5C5449] dark:text-[#A9A093]'
              }`}
            >
              Phonetic (A→А)
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setLayout('standard');
              }}
              className={`px-2.5 py-1 cursor-pointer transition ${
                layout === 'standard'
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#FFFDF8] dark:bg-[#171E1A] text-[#5C5449] dark:text-[#A9A093]'
              }`}
            >
              ЙЦУКЕН
            </button>
          </div>
        )}
      </div>

      {open && (
        <div className="p-1.5 sm:p-2.5 rounded-2xl bg-[#F5EFE1] dark:bg-[#141B17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1.5 select-none">
          {rows.map((row, rIdx) => (
            <div key={rIdx} className="flex items-center justify-center gap-0.5 sm:gap-1">
              {row.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onInsert(ch);
                  }}
                  className="flex-1 min-w-0 max-w-[38px] h-9 rounded-lg bg-[#FFFDF8] dark:bg-[#1E2822] border border-[#DFD4BF] dark:border-[#303E36] text-xs sm:text-sm font-serif font-semibold text-[#222B24] dark:text-[#F4EFE6] hover:border-[#2D6A4F] active:scale-95 transition cursor-pointer"
                >
                  {ch}
                </button>
              ))}
            </div>
          ))}
          <div className="flex items-center justify-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onInsert(' ');
              }}
              className="flex-1 max-w-[180px] h-9 rounded-lg bg-[#FFFDF8] dark:bg-[#1E2822] border border-[#DFD4BF] dark:border-[#303E36] text-xs font-semibold text-[#5C5449] dark:text-[#B1BDB4] inline-flex items-center justify-center gap-1.5 hover:border-[#2D6A4F] active:scale-95 transition cursor-pointer"
            >
              <Space className="w-3.5 h-3.5" />
              <span>Space</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onBackspace();
              }}
              aria-label="Backspace"
              className="px-3.5 h-9 rounded-lg bg-[#FDF2DF] dark:bg-[#2E2414] border border-[#E7C675] dark:border-[#5C471E] text-xs font-semibold text-[#7A4212] dark:text-[#F2B84B] inline-flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer"
            >
              <Delete className="w-3.5 h-3.5" />
              <span>Erase</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
