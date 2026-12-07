import React from 'react';
import {UILanguage} from '../../types';
import {pickL} from '../../utils/i18n';

interface ChapterHeaderProps {
  bookId: number;
  bookName: string;
  chapter: number;
  scholarMode: boolean;
  isRuUi: boolean;
  uiLang?: UILanguage;
}

export const ChapterHeader: React.FC<ChapterHeaderProps> = ({
  bookName,
  chapter,
  isRuUi,
  uiLang,
}) => {
  const lang: UILanguage = uiLang ?? (isRuUi ? 'ru' : 'en');
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h1 className="font-serif text-xl sm:text-2xl font-bold">
        {pickL(
          lang,
          `${bookName}, Chapter ${chapter}`,
          `${bookName}, глава ${chapter}`,
          `${bookName} 第${chapter}章`
        )}
      </h1>
    </div>
  );
};
