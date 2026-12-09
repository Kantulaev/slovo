import React, {useEffect, useMemo, useRef, useState} from 'react';
import {CheckCircle2, Mic, MicOff, Play, Repeat, RotateCcw, Sparkles, Volume2, X} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {splitVerseIntoPhrases} from '../../utils/studyEnhancements';
import {
  applyStressToSentence,
  stripStress,
  transliterateRussian,
} from '../../utils/russianLinguistics';
import {
  evaluatePronunciationWithGemini,
  GeminiPronunciationResult,
  getSupportedRecordingMimeType,
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  speakRussian,
  startRussianRecognition,
  stopSpeech,
} from '../../services/speechService';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {RussianVirtualKeyboard} from './RussianVirtualKeyboard';

interface ShadowingStudioModalProps {
  ruText: string;
  enText: string;
  refLabel: string;
  onClose: () => void;
}

function getTrickySoundTips(phrase: string): string[] {
  const lower = stripStress(phrase).toLowerCase();
  const tips: string[] = [];
  if (lower.includes('ы')) tips.push('«ы»: pull the tongue slightly back while saying "ee"');
  if (lower.includes('щ')) tips.push('«щ»: long, soft "shch" with tongue raised toward the palate');
  if (lower.includes('ь')) tips.push('«ь»: gently soften (palatalize) the consonant before it');
  if (lower.includes('р')) tips.push('«р»: light tap of the tongue tip behind upper teeth');
  if (lower.includes('ё')) tips.push('«ё»: always carries the main stress ("yo")');
  return tips.slice(0, 2);
}

export const ShadowingStudioModal: React.FC<ShadowingStudioModalProps> = ({
  ruText,
  enText,
  refLabel,
  onClose,
}) => {
  const {settings, awardXp} = useApp();
  const phrases = useMemo(() => splitVerseIntoPhrases(stripStress(ruText)), [ruText]);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'listening' | 'echo' | 'recording' | 'checking'>('ready');
  const [echoBeat, setEchoBeat] = useState(3);
  const [transcript, setTranscript] = useState('');
  const [typedFallback, setTypedFallback] = useState('');
  const [result, setResult] = useState<GeminiPronunciationResult | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [comparingAB, setComparingAB] = useState(false);

  const stopRecRef = useRef<(() => void) | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const compareTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef('');

  const currentPhrase = phrases[idx] ?? ruText;
  const tips = useMemo(() => getTrickySoundTips(currentPhrase), [currentPhrase]);

  useEffect(() => {
    return () => {
      stopSpeech();
      stopRecRef.current?.();
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (compareTimerRef.current) window.clearTimeout(compareTimerRef.current);
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        try {
          mediaRecRef.current.stop();
        } catch {
          // Ignore unmount stop errors
        }
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
    };
  }, [userAudioUrl]);

  const resetPhraseState = () => {
    setResult(null);
    transcriptRef.current = '';
    setTranscript('');
    setTypedFallback('');
    setUserAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPhase('ready');
  };

  const handleCompareAB = async () => {
    if (!userAudioUrl || comparingAB) return;
    playTapSound();
    setComparingAB(true);
    await speakRussian(currentPhrase, {
      slow: true,
      rate: 0.8,
      voiceName: settings.ttsVoiceName,
      onEnd: () => {
        if (compareTimerRef.current) window.clearTimeout(compareTimerRef.current);
        compareTimerRef.current = window.setTimeout(() => {
          const el = new Audio(userAudioUrl);
          el.setAttribute('playsinline', '');
          el.onended = () => setComparingAB(false);
          el.onerror = () => setComparingAB(false);
          el.play().catch(() => setComparingAB(false));
        }, 300);
      },
    });
  };

  const handleGuidedEcho = async () => {
    resetPhraseState();
    setPhase('listening');
    await speakRussian(currentPhrase, {
      slow: true,
      rate: 0.75,
      voiceName: settings.ttsVoiceName,
      onEnd: () => {
        setPhase('echo');
        setEchoBeat(3);
        let beat = 3;
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = window.setInterval(() => {
          beat -= 1;
          if (beat <= 0) {
            if (timerRef.current) window.clearInterval(timerRef.current);
            setPhase('ready');
          } else {
            setEchoBeat(beat);
          }
        }, 1050);
      },
    });
  };

  const handleStartMic = async () => {
    setResult(null);
    transcriptRef.current = '';
    setTranscript('');
    setPhase('recording');

    if (isMediaRecorderSupported()) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true});
        const preferredMime = getSupportedRecordingMimeType();
        const rec = preferredMime
          ? new MediaRecorder(stream, {mimeType: preferredMime})
          : new MediaRecorder(stream);
        const activeMime = rec.mimeType || preferredMime || 'audio/mp4';
        chunksRef.current = [];
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        rec.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          setPhase('checking');
          const blob = new Blob(chunksRef.current, {type: activeMime});
          if (blob.size > 300) {
            setUserAudioUrl((prev) => {
              if (prev) URL.revokeObjectURL(prev);
              return URL.createObjectURL(blob);
            });
          }
          const reader = new FileReader();
          reader.onloadend = async () => {
            const base64 = String(reader.result || '').split(',')[1] || '';
            const evalRes = await evaluatePronunciationWithGemini({
              targetText: currentPhrase,
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              transcript: transcriptRef.current,
            });
            setResult(evalRes);
            setPhase('ready');
            if (evalRes.score >= 70) {
              playCorrectSound();
              setCompletedCount((c) => c + 1);
            }
          };
          reader.readAsDataURL(blob);
        };
        mediaRecRef.current = rec;
        rec.start();
      } catch {
        setPhase('ready');
      }
    }

    if (isSpeechRecognitionSupported()) {
      stopRecRef.current = startRussianRecognition({
        onTranscript: (t) => {
          transcriptRef.current = t;
          setTranscript(t);
        },
        onError: () => {},
        onEnd: () => {},
      });
    }
  };

  const handleStopMic = async () => {
    stopRecRef.current?.();
    stopRecRef.current = null;
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
      return;
    }
    setPhase('checking');
    const evalRes = await evaluatePronunciationWithGemini({
      targetText: currentPhrase,
      transcript: transcript || typedFallback,
    });
    setResult(evalRes);
    setPhase('ready');
    if (evalRes.score >= 70) {
      playCorrectSound();
      setCompletedCount((c) => c + 1);
    }
  };

  const handleCheckTyped = async () => {
    if (!typedFallback.trim()) return;
    setPhase('checking');
    const evalRes = await evaluatePronunciationWithGemini({
      targetText: currentPhrase,
      transcript: typedFallback.trim(),
    });
    setResult(evalRes);
    setPhase('ready');
    if (evalRes.score >= 70) {
      playCorrectSound();
      setCompletedCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    if (idx + 1 < phrases.length) {
      setIdx(idx + 1);
      resetPhraseState();
    } else {
      awardXp(20, 'Shadowing Studio completed');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-primary)]">
              Shadowing Studio · {refLabel}
            </div>
            <h3 className="font-serif text-xl font-bold text-[var(--slovo-ink)]">
              Listen Slowly, Breathe & Echo
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
            aria-label="Close Shadowing Studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Phrase progress bar */}
        <div className="flex items-center gap-1.5 mb-5">
          {phrases.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setIdx(i);
                resetPhraseState();
              }}
              className={`h-2 flex-1 rounded-full transition ${
                i < idx
                  ? 'bg-[var(--slovo-primary)]'
                  : i === idx
                  ? 'bg-[var(--slovo-accent)]'
                  : 'bg-[var(--slovo-border)]'
              }`}
              aria-label={`Phrase ${i + 1}`}
            />
          ))}
        </div>

        {/* Target phrase card */}
        <div className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] p-5 mb-4 text-center">
          <div className="text-xs text-[var(--slovo-muted)] mb-2">
            Phrase {idx + 1} of {phrases.length}
          </div>
          <div className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--slovo-ink)] leading-snug mb-2">
            {settings.showStressMarks ? applyStressToSentence(currentPhrase) : currentPhrase}
          </div>
          <div className="text-sm text-[var(--slovo-primary)] font-medium mb-2">
            {transliterateRussian(currentPhrase)}
          </div>
          <div className="text-xs text-[var(--slovo-muted)] italic">{enText}</div>
        </div>

        {/* Echo rhythm banner */}
        {phase === 'echo' && (
          <div className="mb-4 rounded-xl border border-[var(--slovo-accent)]/40 bg-[var(--slovo-accent)]/10 p-3 text-center">
            <div className="text-sm font-semibold text-[var(--slovo-ink)]">
              Now echo aloud softly... ({echoBeat})
            </div>
            <div className="flex justify-center gap-1.5 mt-2">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="w-1.5 rounded-full bg-[var(--slovo-accent)] animate-pulse"
                  style={{height: `${14 + ((bar + echoBeat) % 3) * 8}px`}}
                />
              ))}
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap gap-2.5 mb-4">
          <button
            onClick={handleGuidedEcho}
            disabled={phase === 'recording' || phase === 'checking'}
            className="flex-1 min-w-[160px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--slovo-primary)] text-white font-semibold hover:opacity-95 transition disabled:opacity-50"
          >
            <Volume2 className="w-4 h-4" />
            {phase === 'listening' ? 'Playing 0.75×...' : 'Listen 0.75× + Echo'}
          </button>

          {phase === 'recording' ? (
            <button
              onClick={handleStopMic}
              className="flex-1 min-w-[160px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition"
            >
              <MicOff className="w-4 h-4" />
              Stop & Check
            </button>
          ) : (
            <button
              onClick={handleStartMic}
              disabled={phase === 'checking'}
              className="flex-1 min-w-[160px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[var(--slovo-primary)] text-[var(--slovo-primary)] font-semibold hover:bg-[var(--slovo-primary)]/10 transition disabled:opacity-50"
            >
              <Mic className="w-4 h-4" />
              {phase === 'checking' ? 'Evaluating...' : 'Record My Voice'}
            </button>
          )}
        </div>

        {/* Tricky Russian sound tips */}
        {tips.length > 0 && (
          <div className="rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)]/60 p-3 mb-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-muted)] mb-1">
              Sound Focus
            </div>
            <ul className="space-y-1 text-xs text-[var(--slovo-ink)]">
              {tips.map((t, i) => (
                <li key={i}>• {t}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Quiet-room text practice fallback + Russian Virtual Keyboard */}
        <div className="space-y-2 mb-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={typedFallback}
              onChange={(e) => setTypedFallback(e.target.value)}
              placeholder="No mic? Type what you heard in Russian..."
              className="flex-1 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)] px-3 py-2 text-sm text-[var(--slovo-ink)]"
            />
            <button
              onClick={handleCheckTyped}
              disabled={!typedFallback.trim() || phase === 'checking'}
              className="px-3.5 py-2 rounded-xl border border-[var(--slovo-border)] text-sm font-medium text-[var(--slovo-ink)] hover:border-[var(--slovo-primary)] disabled:opacity-40 cursor-pointer"
            >
              Check
            </button>
          </div>
          <RussianVirtualKeyboard
            onInsert={(ch) => setTypedFallback((v) => v + ch)}
            onBackspace={() => setTypedFallback((v) => v.slice(0, -1))}
          />
        </div>

        {/* Evaluation Result */}
        {result && (
          <div className="rounded-2xl border border-[var(--slovo-primary)]/30 bg-[var(--slovo-primary)]/8 p-4 mb-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--slovo-primary)]">
                <Sparkles className="w-4 h-4" />
                Clarity Score: {result.score}%
              </div>
              <button
                onClick={resetPhraseState}
                className="text-xs text-[var(--slovo-muted)] hover:text-[var(--slovo-ink)] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>

            {userAudioUrl && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    const el = new Audio(userAudioUrl);
                    el.setAttribute('playsinline', '');
                    el.play().catch(() => {});
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Play Mine</span>
                </button>
                <button
                  type="button"
                  onClick={handleCompareAB}
                  disabled={comparingAB}
                  className="px-3 py-1.5 rounded-xl border border-[var(--slovo-primary)]/40 bg-[var(--slovo-card)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Repeat className="w-3.5 h-3.5 text-[var(--slovo-primary)]" />
                  <span>{comparingAB ? 'Comparing...' : 'Compare Native → Mine'}</span>
                </button>
              </div>
            )}

            <p className="text-sm text-[var(--slovo-ink)]">{result.feedbackRu}</p>
            <div className="flex flex-wrap gap-1.5">
              {result.words.map((w, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    speakRussian(w.word, {
                      slow: true,
                      voiceName: settings.ttsVoiceName,
                    });
                  }}
                  title="Tap to hear slowly"
                  className={`px-2 py-0.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85 transition ${
                    w.status === 'match'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : w.status === 'close'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {w.word}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[var(--slovo-border)]">
          <div className="text-xs text-[var(--slovo-muted)]">
            {completedCount > 0 ? `${completedCount} phrase(s) echoed clearly` : 'Take your time — calm voice, clear vowels'}
          </div>
          <button
            onClick={handleNext}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--slovo-accent)] text-white text-sm font-semibold hover:opacity-95 transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            {idx + 1 < phrases.length ? 'Next Phrase' : 'Finish (+20 XP)'}
          </button>
        </div>
      </div>
    </div>
  );
};
