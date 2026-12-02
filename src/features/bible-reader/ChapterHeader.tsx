import React from 'react';
import {getChapterCefrLevel} from '../../services/ruNlpEngine';

interface ChapterHeaderProps {
  bookId: number;
  bookName: string;
  chapter: number;
  scholarMode: boolean;
  isRuUi: boolean;
}

export const ChapterHeader: React.FC<ChapterHeaderProps> = ({
  bookId,
  bookName,
  chapter,
  scholarMode,
  isRuUi,
}) => {
  const cefr = getChapterCefrLevel(bookId, chapter);
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div className="flex items-center gap-2.5 flex-wrap">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">
          {bookName}, Chapter {chapter}
        </h1>
        {cefr && (
          <span
            title={isRuUi ? 'Сложность главы (CEFR)' : 'Chapter Russian Difficulty (CEFR)'}
            className="px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] border border-[#C6E2D1] dark:border-[#254E3A]"
          >
            {cefr}
          </span>
        )}
      </div>
      <span className="text-xs text-[#6B766C] dark:text-[#98A69C]">
        {scholarMode
          ? 'Scholar Mode · Click any Russian word for Concordance, Original Text & Morphology'
          : 'Tap any Russian word for grammar & declensions · Highlight or add notes below'}
      </span>
    </div>
  );
};
