import React from 'react';
import {getChapterCefrLevel} from '../../services/ruNlpEngine';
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
  bookId,
  bookName,
  chapter,
  scholarMode,
  isRuUi,
  uiLang,
}) => {
  const lang: UILanguage = uiLang ?? (isRuUi ? 'ru' : 'en');
  const cefr = getChapterCefrLevel(bookId, chapter);
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div className="flex items-center gap-2.5 flex-wrap">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">
          {pickL(
            lang,
            `${bookName}, Chapter ${chapter}`,
            `${bookName}, глава ${chapter}`,
            `${bookName} 第${chapter}章`
          )}
        </h1>
        {cefr && (
          <span
            title={pickL(
              lang,
              'Chapter Russian Difficulty (CEFR)',
              'Сложность главы (CEFR)',
              '本章俄语难度等级 (CEFR)'
            )}
            className="px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] border border-[#C6E2D1] dark:border-[#254E3A]"
          >
            {cefr}
          </span>
        )}
      </div>
      <span className="text-xs text-[#6B766C] dark:text-[#98A69C]">
        {scholarMode
          ? pickL(
              lang,
              'Scholar Mode · Click any Russian word for Concordance, Original Text & Morphology',
              'Режим исследователя · Нажмите на русское слово для разбора корня, оригинала и морфологии',
              '研经学者模式 · 点击任意俄语词汇查看汇编、原文与词态分析'
            )
          : pickL(
              lang,
              'Tap any Russian word for grammar & declensions · Highlight or add notes below',
              'Нажмите на любое русское слово для грамматики и падежей · Выделяйте и добавляйте заметки ниже',
              '点击任意俄语词汇查看语法与变格 · 可在下方高亮经文或添加笔记'
            )}
      </span>
    </div>
  );
};
