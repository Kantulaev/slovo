import React, {useState} from 'react';
import {CheckCircle2, Share2, Sun, Volume2} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {getTodayKey} from '../../utils/srsAlgorithm';
import {getDailyMannaForDate} from '../../utils/studyEnhancements';
import {applyStressToSentence, transliterateRussian} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';
import {playCorrectSound, playGentleWrongSound} from '../../utils/soundEffects';
import {VerseCardModal} from '../common/VerseCardModal';

export const DailyMannaCard: React.FC = () => {
  const {profile, settings, completeDailyManna} = useApp();
  const today = getTodayKey();
  const manna = getDailyMannaForDate(today);
  const alreadyDone = profile.dailyMannaCompletedDate === today;

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [answeredRight, setAnsweredRight] = useState<boolean>(alreadyDone);
  const [speaking, setSpeaking] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);

  const handleListen = () => {
    setSpeaking(true);
    speakRussian(manna.ruText, {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      onEnd: () => setSpeaking(false),
    });
  };

  const handlePick = (idx: number) => {
    if (answeredRight) return;
    setSelectedIdx(idx);
    if (idx === manna.correctIdx) {
      playCorrectSound();
      setAnsweredRight(true);
      if (!alreadyDone) completeDailyManna(15);
    } else {
      playGentleWrongSound();
    }
  };

  return (
    <>
      <section className="rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--slovo-accent)]">
            <Sun className="w-4 h-4" />
            Daily Manna · {manna.refEn}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleListen}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] text-xs font-semibold text-[var(--slovo-ink)] hover:border-[var(--slovo-primary)] transition"
            >
              <Volume2 className={`w-3.5 h-3.5 ${speaking ? 'text-[var(--slovo-primary)]' : ''}`} />
              {speaking ? 'Listening...' : 'Listen'}
            </button>
            <button
              onClick={() => setShowCardModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] text-xs font-semibold text-[var(--slovo-ink)] hover:border-[var(--slovo-accent)] transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              Verse Card
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 space-y-1.5">
            <p className="font-serif text-xl font-semibold text-[var(--slovo-ink)] leading-snug">
              «{settings.showStressMarks ? applyStressToSentence(manna.ruText) : manna.ruText}»
            </p>
            {settings.showPhonetics && (
              <p className="text-xs text-[var(--slovo-primary)] font-medium">
                {transliterateRussian(manna.ruText)}
              </p>
            )}
            <p className="text-sm text-[var(--slovo-muted)] italic">{manna.enText}</p>
            <div className="pt-1 text-xs text-[var(--slovo-ink)]">
              <span className="font-semibold text-[var(--slovo-primary)]">Key Word:</span>{' '}
              <span className="font-serif font-semibold">{manna.keyWordRu}</span> — {manna.keyWordGloss}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)]/75 p-3.5">
            {answeredRight || alreadyDone ? (
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--slovo-primary)] py-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div>
                  <div>Daily Manna received (+15 XP)</div>
                  <div className="text-xs font-normal text-[var(--slovo-muted)]">
                    Come back tomorrow for a fresh verse!
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs font-semibold text-[var(--slovo-ink)] mb-2">
                  60-Second Check: {manna.questionEn}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {manna.optionsEn.map((opt, idx) => {
                    const isWrongPick = selectedIdx === idx && idx !== manna.correctIdx;
                    return (
                      <button
                        key={opt}
                        onClick={() => handlePick(idx)}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-medium text-left transition ${
                          isWrongPick
                            ? 'border-rose-400 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                            : 'border-[var(--slovo-border)] bg-[var(--slovo-card)] text-[var(--slovo-ink)] hover:border-[var(--slovo-primary)]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {showCardModal && (
        <VerseCardModal
          ruText={manna.ruText}
          enText={manna.enText}
          refLabel={manna.refEn}
          onClose={() => setShowCardModal(false)}
        />
      )}
    </>
  );
};
