import React, {useMemo, useState} from 'react';
import {CheckCircle2, Feather, Keyboard, Sparkles, Volume2, X} from 'lucide-react';
import {BibleVerseItem} from '../../types';
import {applyStressToSentence, stripStress} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {RussianVirtualKeyboard} from '../common/RussianVirtualKeyboard';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {fireLessonConfetti} from '../../utils/celebrationFx';

interface Props {
  bookId: number;
  bookName: string;
  chapter: number;
  verses: BibleVerseItem[];
  onClose: () => void;
}

const STOP_WORDS = new Set([
  'что', 'как', 'или', 'для', 'его', 'её', 'них', 'они', 'она', 'был', 'была', 'было', 'были',
  'есть', 'все', 'всё', 'это', 'так', 'кто', 'где', 'ибо', 'над', 'под', 'при', 'без', 'вам',
  'вас', 'нам', 'нас', 'меня', 'тебя', 'тебе', 'себя', 'свои', 'своих', 'если', 'тогда', 'потом',
]);

export const ChapterRetellingModal: React.FC<Props> = ({
  bookId,
  bookName,
  chapter,
  verses,
  onClose,
}) => {
  const {settings, awardXp, saveVerseAnnotation, notify} = useApp();
  const lang = settings.uiLang;
  const [draft, setDraft] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Extract 8 meaningful Russian key words from the current chapter
  const keyWords = useMemo(() => {
    const counts = new Map<string, {raw: string; count: number}>();
    for (const v of verses) {
      for (const tok of v.ruTokens) {
        const norm = stripStress(tok.clean).toLowerCase().replace(/[^а-яё]/g, '');
        if (norm.length < 4 || STOP_WORDS.has(norm)) continue;
        const cur = counts.get(norm);
        if (cur) cur.count += 1;
        else counts.set(norm, {raw: norm, count: 1});
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((item) => ({
        word: item.raw,
        stressed: applyStressToSentence(item.raw),
      }));
  }, [verses]);

  const matchedKeyWords = useMemo(() => {
    const lowDraft = stripStress(draft).toLowerCase();
    return keyWords.filter((kw) => {
      const stem = kw.word.length >= 5 ? kw.word.slice(0, kw.word.length - 1) : kw.word;
      return lowDraft.includes(stem);
    });
  }, [draft, keyWords]);

  const wordCount = useMemo(
    () => (draft.trim().match(/[а-яА-ЯёЁa-zA-Z]+/g) || []).length,
    [draft]
  );

  const handleSaveRetelling = () => {
    if (wordCount < 3) return;
    playCorrectSound();
    fireLessonConfetti();
    const firstVerse = verses[0]?.verse ?? 1;
    saveVerseAnnotation({
      coordKey: `${bookId}:${chapter}:${firstVerse}`,
      book: bookId,
      chapter,
      verse: firstVerse,
      note: `[Пересказ ${bookName} ${chapter}] ${draft.trim()}`,
    });
    const bonus = matchedKeyWords.length >= 3 ? 40 : 30;
    awardXp(
      bonus,
      pickL(lang, 'Chapter Free Retelling', 'Свободный пересказ главы', '章节自由俄语复述'),
      15
    );
    notify(
      pickL(
        lang,
        `Retelling saved to your Verse Journal! +${bonus} XP`,
        `Пересказ сохранён в журнал! +${bonus} XP`,
        `复述已保存至研经笔记！+${bonus} XP`
      ),
      'gold'
    );
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Free Retelling Studio"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] bg-[#FFFDF8] dark:bg-[#19221D] rounded-3xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE7D4] dark:border-[#25312A] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              <Feather className="w-3.5 h-3.5" />
              <span>
                {bookName} {chapter} · {pickL(lang, 'Free Retelling', 'Свободное письмо', '自由写作复述')}
              </span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
              {pickL(lang, 'Retell This Chapter in Russian', 'Перескажите главу своими словами', '用俄语复述本章内容')}
            </h2>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5">
              {pickL(
                lang,
                'Write 1–2 sentences in Russian in your own words. Tap chapter key words below to weave them in.',
                'Напишите 1–2 предложения по-русски. Нажимайте на ключевые слова главы, чтобы вставить их в текст.',
                '用您自己的话写 1–2 句俄语总结，可点击下方本章关键词快速插入。'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {submitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-2xl font-bold">
                  {pickL(lang, 'Wonderful Reflection!', 'Прекрасный пересказ!', '很棒的章节复述！')}
                </h3>
                <p className="text-sm text-[#556157] dark:text-[#A4B2A8]">
                  {pickL(
                    lang,
                    `You wove in ${matchedKeyWords.length} chapter key words and saved your reflection to your Journal.`,
                    `Вы использовали ${matchedKeyWords.length} ключевых слов главы и сохранили запись в дневник стихов.`,
                    `您融入了 ${matchedKeyWords.length} 个本章关键词，心得已保存至您的研经笔记。`
                  )}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] font-serif text-base text-left">
                «{draft.trim()}»
              </div>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    speakRussian(draft.trim(), {
                      rate: 0.9,
                      voiceName: settings.ttsVoiceName,
                    })
                  }
                  className="btn-secondary text-xs py-2 px-4"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{pickL(lang, 'Hear My Russian', 'Прослушать свой текст', '听我的俄语朗读')}</span>
                </button>
                <button type="button" onClick={onClose} className="btn-primary text-xs py-2 px-5">
                  {pickL(lang, 'Done', 'Готово', '完成')}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Key Chapter Words Chips */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#556157] dark:text-[#A4B2A8]">
                    {pickL(
                      lang,
                      'Chapter Key Words (tap to insert):',
                      'Ключевые слова главы (нажмите, чтобы вставить):',
                      '本章核心词（点击插入）：'
                    )}
                  </span>
                  <span className="font-bold text-[#2D6A4F] dark:text-[#66BA93] tabular-nums">
                    {matchedKeyWords.length} / {Math.min(3, keyWords.length)} {pickL(lang, 'bonus', 'бонус', '加成')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {keyWords.map((kw) => {
                    const used = matchedKeyWords.some((m) => m.word === kw.word);
                    return (
                      <button
                        key={kw.word}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setDraft((prev) =>
                            prev && !prev.endsWith(' ') ? `${prev} ${kw.word} ` : `${prev}${kw.word} `
                          );
                        }}
                        className={`px-2.5 py-1 rounded-xl text-xs font-serif font-semibold border transition cursor-pointer ${
                          used
                            ? 'bg-[#2D6A4F] text-white border-transparent'
                            : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#DFD4BC] dark:border-[#2C3A32] hover:border-[#2D6A4F]'
                        }`}
                      >
                        {used ? '✓ ' : '+ '}
                        {kw.stressed}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Writing Area */}
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={pickL(
                    lang,
                    'Example: В этой главе говорится о свете, мире и любви Бога...',
                    'Например: В этой главе говорится о том, что Слово и Свет дают людям жизнь...',
                    '例如：В этой главе говорится о свете, мире и любви Бога...'
                  )}
                  className="w-full rounded-2xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] p-4 font-serif text-base leading-relaxed focus:outline-none focus:border-[#2D6A4F]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowKeyboard((s) => !s)}
                      className="btn-ghost text-xs py-1 px-2.5"
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      <span>
                        {showKeyboard
                          ? pickL(lang, 'Hide Cyrillic Pad', 'Скрыть клавиатуру', '隐藏俄语键盘')
                          : pickL(lang, 'Cyrillic Pad', 'Русская клавиатура', '俄语虚拟键盘')}
                      </span>
                    </button>
                    {wordCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          speakRussian(draft.trim(), {
                            rate: 0.9,
                            voiceName: settings.ttsVoiceName,
                          })
                        }
                        className="btn-ghost text-xs py-1 px-2.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{pickL(lang, 'Read Aloud', 'Озвучить', '朗读')}</span>
                      </button>
                    )}
                  </div>
                  <span className="tabular-nums">
                    {wordCount} {pickL(lang, 'words', 'сл.', '词')}
                  </span>
                </div>
              </div>

              {showKeyboard && (
                <RussianVirtualKeyboard
                  onInsert={(ch) => setDraft((v) => v + ch)}
                  onBackspace={() => setDraft((v) => v.slice(0, -1))}
                />
              )}

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EFE7D4] dark:border-[#25312A]">
                <div className="text-xs text-[#6B766C] dark:text-[#98A69C] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#D98A2B]" />
                  <span>
                    {matchedKeyWords.length >= 3
                      ? pickL(
                          lang,
                          '+40 XP (3+ key words bonus!)',
                          '+40 XP (бонус за 3+ ключевых слова!)',
                          '+40 XP（使用 3 个以上关键词奖励！）'
                        )
                      : pickL(
                          lang,
                          '+30 XP (use 3 key words for +40 XP)',
                          '+30 XP (используйте 3 слова для +40 XP)',
                          '+30 XP（使用 3 个关键词可得 +40 XP）'
                        )}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={wordCount < 3}
                  onClick={handleSaveRetelling}
                  className="btn-primary text-xs py-2.5 px-5 disabled:opacity-45"
                >
                  {pickL(lang, 'Save Retelling', 'Сохранить пересказ', '保存复述')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
