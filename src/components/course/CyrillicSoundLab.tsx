import React, {useState} from 'react';
import {CheckCircle2, Sparkles, Volume2, X} from 'lucide-react';
import {CONFUSABLE_LETTER_DRILLS, CYRILLIC_ALPHABET, CyrillicLetterItem} from '../../data/studyData';
import {useApp} from '../../store/AppContext';
import {speakRussian} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound} from '../../utils/soundEffects';
import {pickL} from '../../utils/i18n';

interface CyrillicSoundLabProps {
  onClose: () => void;
}

export const CyrillicSoundLab: React.FC<CyrillicSoundLabProps> = ({onClose}) => {
  const {settings, awardXp} = useApp();
  const lang = settings.uiLang;
  const [mode, setMode] = useState<'alphabet' | 'trainer'>('alphabet');
  const [filter, setFilter] = useState<'all' | 'vowel' | 'consonant' | 'sign'>('all');
  const [selected, setSelected] = useState<CyrillicLetterItem>(CYRILLIC_ALPHABET[0]);

  const [drillIdx, setDrillIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [trainerDone, setTrainerDone] = useState(false);

  const visibleLetters = CYRILLIC_ALPHABET.filter(
    (l) => filter === 'all' || l.category === filter
  );

  const handleTapLetter = (item: CyrillicLetterItem) => {
    setSelected(item);
    speakRussian(item.exampleRu, {
      slow: true,
    });
  };

  const drill = CONFUSABLE_LETTER_DRILLS[drillIdx];

  const handlePickDrill = (letter: string) => {
    if (picked) return;
    setPicked(letter);
    if (letter === drill.correctLetter) {
      playCorrectSound();
      setScore((s) => s + 1);
    } else {
      playGentleWrongSound();
    }
  };

  const handleNextDrill = () => {
    if (drillIdx + 1 < CONFUSABLE_LETTER_DRILLS.length) {
      setDrillIdx(drillIdx + 1);
      setPicked(null);
    } else {
      setTrainerDone(true);
      awardXp(20, pickL(lang, 'Look-Alike Letter Trainer complete', 'Тренажёр похожих букв пройден', '易混字母听辨练习完成'));
    }
  };

  const filterLabel = (cat: 'all' | 'vowel' | 'consonant' | 'sign') => {
    if (cat === 'all') return pickL(lang, 'All 33 Letters', 'Все 33 буквы', '全部33个字母');
    if (cat === 'vowel') return pickL(lang, 'Vowels', 'Гласные', '元音');
    if (cat === 'consonant') return pickL(lang, 'Consonants', 'Согласные', '辅音');
    return pickL(lang, 'Signs', 'Знаки', '符号');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-primary)]">
              {pickL(lang, '33 Russian Letters · Audio Studio', '33 буквы алфавита · Аудиостудия', '33个俄语字母 · 语音实验室')}
            </div>
            <h3 className="font-serif text-2xl font-bold text-[var(--slovo-ink)]">
              {pickL(lang, 'Cyrillic Sound Lab', 'Звуковая лаборатория кириллицы', '西里尔字母发音实验室')}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] p-1">
              <button
                onClick={() => setMode('alphabet')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'alphabet'
                    ? 'bg-[var(--slovo-primary)] text-white'
                    : 'text-[var(--slovo-muted)] hover:text-[var(--slovo-ink)]'
                }`}
              >
                {pickL(lang, '33-Letter Grid', '33 буквы', '33字母表')}
              </button>
              <button
                onClick={() => setMode('trainer')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'trainer'
                    ? 'bg-[var(--slovo-primary)] text-white'
                    : 'text-[var(--slovo-muted)] hover:text-[var(--slovo-ink)]'
                }`}
              >
                {pickL(lang, 'Look-Alike Trainer', 'Похожие буквы', '易混字母练习')}
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
              aria-label={pickL(lang, 'Close Cyrillic Sound Lab', 'Закрыть лабораторию', '关闭实验室')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {mode === 'alphabet' ? (
          <div>
            {/* Selected letter spotlight */}
            <div className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] p-4 mb-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[var(--slovo-primary)]/12 border border-[var(--slovo-primary)]/25 flex items-center justify-center font-serif text-3xl font-bold text-[var(--slovo-primary)]">
                  {selected.upper}{selected.lower}
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--slovo-ink)]">
                    {pickL(lang, 'Sound:', 'Звук:', '发音：')}{' '}
                    {pickL(lang, selected.soundEn, selected.soundRu || selected.soundEn, selected.soundZh || selected.soundEn)}
                  </div>
                  <div className="font-serif text-lg font-semibold text-[var(--slovo-primary)]">
                    {selected.exampleRu}{' '}
                    <span className="font-sans text-sm font-normal text-[var(--slovo-muted)]">
                      — {pickL(lang, selected.exampleEn, selected.exampleRuGloss || selected.exampleEn, selected.exampleZh || selected.exampleEn)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => handleTapLetter(selected)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold hover:opacity-95 transition"
              >
                <Volume2 className="w-4 h-4" />
                {pickL(lang, 'Hear Example', 'Слушать пример', '听例词')}
              </button>
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap gap-2 mb-3 text-xs">
              {(['all', 'vowel', 'consonant', 'sign'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg border font-medium transition ${
                    filter === cat
                      ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)]/10 text-[var(--slovo-primary)]'
                      : 'border-[var(--slovo-border)] text-[var(--slovo-muted)] hover:text-[var(--slovo-ink)]'
                  }`}
                >
                  {filterLabel(cat)}
                </button>
              ))}
            </div>

            {/* Interactive 33-letter grid */}
            <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-8 gap-2">
              {visibleLetters.map((item) => {
                const isSel = item.upper === selected.upper;
                return (
                  <button
                    key={item.upper}
                    onClick={() => handleTapLetter(item)}
                    className={`p-2.5 rounded-xl border text-center transition ${
                      isSel
                        ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)] text-white shadow-sm'
                        : 'border-[var(--slovo-border)] bg-[var(--slovo-surface)] hover:border-[var(--slovo-primary)] text-[var(--slovo-ink)]'
                    }`}
                  >
                    <div className="font-serif text-xl font-bold leading-tight">
                      {item.upper}{item.lower}
                    </div>
                    <div className={`text-[10px] truncate mt-0.5 ${isSel ? 'text-white/85' : 'text-[var(--slovo-muted)]'}`}>
                      {pickL(lang, item.exampleEn, item.exampleRuGloss || item.exampleEn, item.exampleZh || item.exampleEn)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : trainerDone ? (
          <div className="text-center py-8 space-y-4">
            <CheckCircle2 className="w-12 h-12 mx-auto text-[var(--slovo-primary)]" />
            <h4 className="font-serif text-2xl font-bold text-[var(--slovo-ink)]">
              {pickL(
                lang,
                `Sharp Ears! ${score} / ${CONFUSABLE_LETTER_DRILLS.length} Correct`,
                `Отличный слух! ${score} из ${CONFUSABLE_LETTER_DRILLS.length}`,
                `听力很棒！答对 ${score} / ${CONFUSABLE_LETTER_DRILLS.length} 题`
              )}
            </h4>
            <p className="text-sm text-[var(--slovo-muted)]">
              {pickL(
                lang,
                'You practiced the trickiest Russian letter pairs (Ш/Щ, И/Й, В/Б, Е/Ё, П/Н, Ц/Ч).',
                'Вы отработали самые коварные пары букв русского алфавита (Ш/Щ, И/Й, В/Б, Е/Ё, П/Н, Ц/Ч).',
                '你已练习了最易混淆的俄语字母对（Ш/Щ、И/Й、В/Б、Е/Ё、П/Н、Ц/Ч）。'
              )}
            </p>
            <button
              onClick={() => {
                setDrillIdx(0);
                setPicked(null);
                setScore(0);
                setTrainerDone(false);
              }}
              className="px-5 py-2.5 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold"
            >
              {pickL(lang, 'Practice Again', 'Повторить', '再练一次')}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[var(--slovo-muted)]">
              <span>
                {pickL(
                  lang,
                  `Round ${drillIdx + 1} of ${CONFUSABLE_LETTER_DRILLS.length}`,
                  `Раунд ${drillIdx + 1} из ${CONFUSABLE_LETTER_DRILLS.length}`,
                  `第 ${drillIdx + 1} / ${CONFUSABLE_LETTER_DRILLS.length} 轮`
                )}
              </span>
              <span className="font-semibold text-[var(--slovo-accent)]">{drill.pairLabel}</span>
            </div>

            <div className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] p-6 text-center space-y-3">
              <div className="text-sm text-[var(--slovo-muted)]">
                {pickL(
                  lang,
                  'Listen to the Biblical word and pick the letter you hear:',
                  'Послушайте библейское слово и выберите нужную букву:',
                  '聆听圣经单词，选出听到的字母：'
                )}
              </div>
              <button
                onClick={() =>
                  speakRussian(drill.spokenWord, {
                    slow: true,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[var(--slovo-primary)] text-white font-semibold hover:opacity-95"
              >
                <Volume2 className="w-5 h-5" />
                {pickL(lang, 'Play Word Aloud', 'Прослушать слово', '朗读单词')}
              </button>
              {picked && (
                <div className="font-serif text-2xl font-bold text-[var(--slovo-ink)] pt-1">
                  {drill.spokenWord}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {drill.options.map((opt) => {
                const isRight = opt === drill.correctLetter;
                const isChosen = picked === opt;
                let cls = 'border-[var(--slovo-border)] bg-[var(--slovo-card)] hover:border-[var(--slovo-primary)] text-[var(--slovo-ink)]';
                if (picked) {
                  if (isRight) cls = 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';
                  else if (isChosen) cls = 'border-rose-400 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                }
                return (
                  <button
                    key={opt}
                    onClick={() => handlePickDrill(opt)}
                    disabled={Boolean(picked)}
                    className={`py-5 rounded-2xl border font-serif text-4xl font-bold transition ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {picked && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] p-3.5">
                <div className="flex items-center gap-2 text-sm text-[var(--slovo-ink)]">
                  <Sparkles className="w-4 h-4 text-[var(--slovo-accent)] shrink-0" />
                  {pickL(lang, drill.hintEn, drill.hintRu || drill.hintEn, drill.hintZh || drill.hintEn)}
                </div>
                <button
                  onClick={handleNextDrill}
                  className="px-4 py-2 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold"
                >
                  {drillIdx + 1 < CONFUSABLE_LETTER_DRILLS.length
                    ? pickL(lang, 'Next Pair', 'Следующая пара', '下一组')
                    : pickL(lang, 'Finish (+20 XP)', 'Завершить (+20 XP)', '完成 (+20 XP)')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
