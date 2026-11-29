import React, {useState} from 'react';
import {CheckCircle2, Sparkles, Volume2, X} from 'lucide-react';
import {CONFUSABLE_LETTER_DRILLS, CYRILLIC_ALPHABET, CyrillicLetterItem} from '../../data/studyData';
import {useApp} from '../../store/AppContext';
import {speakRussian} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound} from '../../utils/soundEffects';

interface CyrillicSoundLabProps {
  onClose: () => void;
}

export const CyrillicSoundLab: React.FC<CyrillicSoundLabProps> = ({onClose}) => {
  const {settings, awardXp} = useApp();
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
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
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
      awardXp(20, 'Look-Alike Letter Trainer complete');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-primary)]">
              33 Russian Letters · Audio Studio
            </div>
            <h3 className="font-serif text-2xl font-bold text-[var(--slovo-ink)]">
              Cyrillic Sound Lab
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
                33-Letter Grid
              </button>
              <button
                onClick={() => setMode('trainer')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'trainer'
                    ? 'bg-[var(--slovo-primary)] text-white'
                    : 'text-[var(--slovo-muted)] hover:text-[var(--slovo-ink)]'
                }`}
              >
                Look-Alike Trainer
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
              aria-label="Close Cyrillic Sound Lab"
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
                    Sound: {selected.soundEn}
                  </div>
                  <div className="font-serif text-lg font-semibold text-[var(--slovo-primary)]">
                    {selected.exampleRu}{' '}
                    <span className="font-sans text-sm font-normal text-[var(--slovo-muted)]">
                      — {selected.exampleEn}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => handleTapLetter(selected)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold hover:opacity-95 transition"
              >
                <Volume2 className="w-4 h-4" />
                Hear Example
              </button>
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap gap-2 mb-3 text-xs">
              {(['all', 'vowel', 'consonant', 'sign'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg border font-medium capitalize transition ${
                    filter === cat
                      ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)]/10 text-[var(--slovo-primary)]'
                      : 'border-[var(--slovo-border)] text-[var(--slovo-muted)] hover:text-[var(--slovo-ink)]'
                  }`}
                >
                  {cat === 'all' ? 'All 33 Letters' : `${cat}s`}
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
                      {item.exampleEn}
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
              Sharp Ears! {score} / {CONFUSABLE_LETTER_DRILLS.length} Correct
            </h4>
            <p className="text-sm text-[var(--slovo-muted)]">
              You practiced the trickiest Russian letter pairs (Ш/Щ, И/Й, В/Б, Е/Ё, П/Н, Ц/Ч).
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
              Practice Again
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[var(--slovo-muted)]">
              <span>Round {drillIdx + 1} of {CONFUSABLE_LETTER_DRILLS.length}</span>
              <span className="font-semibold text-[var(--slovo-accent)]">{drill.pairLabel}</span>
            </div>

            <div className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] p-6 text-center space-y-3">
              <div className="text-sm text-[var(--slovo-muted)]">
                Listen to the Biblical word and pick the letter you hear:
              </div>
              <button
                onClick={() =>
                  speakRussian(drill.spokenWord, {
                    engine: settings.ttsEngine,
                    geminiVoice: settings.geminiVoice,
                    slow: true,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[var(--slovo-primary)] text-white font-semibold hover:opacity-95"
              >
                <Volume2 className="w-5 h-5" />
                Play Word Aloud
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
                  {drill.hintEn}
                </div>
                <button
                  onClick={handleNextDrill}
                  className="px-4 py-2 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold"
                >
                  {drillIdx + 1 < CONFUSABLE_LETTER_DRILLS.length ? 'Next Pair' : 'Finish (+20 XP)'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
