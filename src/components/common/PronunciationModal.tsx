import React, {useEffect, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {Mic, MicOff, Volume2, X, CheckCircle2, Loader2, Sparkles, Play, Repeat} from 'lucide-react';
import {applyStressToSentence} from '../../utils/russianLinguistics';
import {
  evaluatePronunciationWithGemini,
  GeminiPronunciationResult,
  getSupportedRecordingMimeType,
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  speakRussian,
  startRussianRecognition,
} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {RussianVirtualKeyboard} from './RussianVirtualKeyboard';

interface Props {
  ruText: string;
  verseRef: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const PronunciationModal: React.FC<Props> = ({ruText, verseRef, onClose, onSuccess}) => {
  const {settings, awardXp} = useApp();
  const [recording, setRecording] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [result, setResult] = useState<GeminiPronunciationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [comparingAB, setComparingAB] = useState(false);

  const stopSttRef = useRef<(() => void) | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const liveTranscriptRef = useRef('');
  const compareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
    };
  }, [userAudioUrl]);

  useEffect(() => {
    return () => {
      if (compareTimerRef.current !== null) window.clearTimeout(compareTimerRef.current);
      stopSttRef.current?.();
      stopSttRef.current = null;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore stop error during unmount
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const playUserRecording = () => {
    if (!userAudioUrl) return;
    playTapSound();
    const el = new Audio(userAudioUrl);
    el.setAttribute('playsinline', '');
    el.play().catch(() => {});
  };

  const handleCompareAB = async () => {
    if (!userAudioUrl || comparingAB) return;
    playTapSound();
    setComparingAB(true);
    await speakRussian(ruText, {
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      onEnd: () => {
        if (compareTimerRef.current !== null) window.clearTimeout(compareTimerRef.current);
        compareTimerRef.current = window.setTimeout(() => {
          const el = new Audio(userAudioUrl);
          el.setAttribute('playsinline', '');
          el.onended = () => setComparingAB(false);
          el.onerror = () => setComparingAB(false);
          el.play().catch(() => setComparingAB(false));
        }, 320);
      },
    });
  };

  const sttSupported = isSpeechRecognitionSupported();
  const mediaSupported = isMediaRecorderSupported();

  const stopAllCapture = () => {
    stopSttRef.current?.();
    stopSttRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setRecording(false);
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        resolve(res.split(',')[1] || '');
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const handleToggleMic = async () => {
    playTapSound();
    if (recording) {
      stopAllCapture();
      return;
    }

    setErrorMsg('');
    liveTranscriptRef.current = '';
    setLiveTranscript('');
    setResult(null);

    if (mediaSupported && navigator.onLine) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true});
        streamRef.current = stream;
        const preferredMime = getSupportedRecordingMimeType();
        const recorder = preferredMime
          ? new MediaRecorder(stream, {mimeType: preferredMime})
          : new MediaRecorder(stream);
        const activeMime = recorder.mimeType || preferredMime || 'audio/mp4';
        recorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, {type: activeMime});
          if (blob.size < 400) return;
          setUserAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
          setEvaluating(true);
          try {
            const base64 = await blobToBase64(blob);
            const evalRes = await evaluatePronunciationWithGemini({
              targetText: ruText,
              audioBase64: base64,
              mimeType: activeMime,
              transcript: liveTranscriptRef.current || undefined,
            });
            setResult(evalRes);
            if (evalRes.score >= 70) {
              playCorrectSound();
              awardXp(15, 'Clear Russian pronunciation');
              onSuccess?.();
            }
          } catch {
            setErrorMsg('Could not evaluate the recording — please try again gently.');
          } finally {
            setEvaluating(false);
          }
        };

        if (sttSupported) {
          stopSttRef.current = startRussianRecognition({
            onTranscript: (txt) => {
              liveTranscriptRef.current = txt;
              setLiveTranscript(txt);
            },
            onError: () => {},
            onEnd: () => {},
          });
        }

        recorder.start();
        setRecording(true);
        return;
      } catch {
        setErrorMsg('Microphone permission was unavailable. You can still practice below.');
        return;
      }
    }

    if (sttSupported) {
      setRecording(true);
      let latestText = '';
      stopSttRef.current = startRussianRecognition({
        onTranscript: (txt) => {
          latestText = txt;
          liveTranscriptRef.current = txt;
          setLiveTranscript(txt);
        },
        onError: (err) => {
          setRecording(false);
          setErrorMsg(
            err === 'not-allowed'
              ? 'Please allow microphone access in your browser.'
              : 'Could not hear clearly — try speaking a little closer.'
          );
        },
        onEnd: async () => {
          setRecording(false);
          if (latestText.trim()) {
            setEvaluating(true);
            const evalRes = await evaluatePronunciationWithGemini({
              targetText: ruText,
              transcript: latestText,
            });
            setResult(evalRes);
            if (evalRes.score >= 70) {
              playCorrectSound();
              awardXp(15, 'Russian speaking practice');
              onSuccess?.();
            }
            setEvaluating(false);
          }
        },
      });
    }
  };

  const handleManualCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    setEvaluating(true);
    const evalRes = await evaluatePronunciationWithGemini({
      targetText: ruText,
      transcript: manualInput.trim(),
    });
    setResult(evalRes);
    if (evalRes.score >= 70) {
      playCorrectSound();
      awardXp(12, 'Dictation practice');
      onSuccess?.();
    }
    setEvaluating(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={() => {
        stopAllCapture();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Russian pronunciation trainer"
    >
      <motion.div
        initial={{scale: 0.96, opacity: 0}}
        animate={{scale: 1, opacity: 1}}
        transition={{duration: 0.16}}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg surface-card p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-bold">Pronunciation Trainer</h3>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5">
              {verseRef} · Evaluated with Gemini Speech &amp; Web Speech
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopAllCapture();
              onClose();
            }}
            aria-label="Close pronunciation trainer"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Verse Card */}
        <div className="p-4 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
          <p className="font-serif text-xl leading-relaxed">
            {settings.showStressMarks ? applyStressToSentence(ruText) : ruText}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                speakRussian(ruText, {
                  rate: settings.ttsRate,
                  voiceName: settings.ttsVoiceName,
                })
              }
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Volume2 className="w-3.5 h-3.5" /> Play Sample
            </button>
            <button
              type="button"
              onClick={() =>
                speakRussian(ruText, {
                  slow: true,
                  voiceName: settings.ttsVoiceName,
                })
              }
              className="btn-secondary text-xs py-1.5 px-3"
            >
              0.7× Slow
            </button>
          </div>
        </div>

        {/* Microphone Action */}
        {(mediaSupported || sttSupported) && (
          <div className="flex flex-col items-center gap-2.5 py-2">
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={evaluating}
              aria-label={recording ? 'Stop voice recording' : 'Start voice recording'}
              className={`w-16 h-16 rounded-full flex items-center justify-center transition cursor-pointer ${
                recording
                  ? 'bg-[#C44536] text-white shadow-md scale-105'
                  : 'bg-[#2D6A4F] hover:bg-[#23543E] dark:bg-[#3A8A67] text-white shadow-sm'
              }`}
            >
              {evaluating ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : recording ? (
                <MicOff className="w-7 h-7" />
              ) : (
                <Mic className="w-7 h-7" />
              )}
            </button>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] text-center">
              {evaluating
                ? 'Analyzing your pronunciation...'
                : recording
                ? 'Recording · read the Russian verse aloud, then tap again to check'
                : 'Tap the microphone and read the Russian verse aloud'}
            </p>
            {liveTranscript && !result && (
              <p className="text-sm italic text-[#4F5B52] dark:text-[#B1BDB4]">“{liveTranscript}”</p>
            )}
          </div>
        )}

        {errorMsg && <p className="text-xs text-[#A6443A] dark:text-[#F09A90] text-center">{errorMsg}</p>}

        {/* Result Breakdown */}
        {result && (
          <div className="p-4 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#2D6A4F] dark:text-[#66BA93]" />
                <span className="font-semibold text-sm">Pronunciation Accuracy</span>
              </div>
              <span className="font-mono text-lg font-bold tabular-nums text-[#2D6A4F] dark:text-[#66BA93]">
                {result.score}%
              </span>
            </div>

            {result.transcript && (
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">Heard: “{result.transcript}”</p>
            )}

            {userAudioUrl && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={playUserRecording} className="btn-secondary text-xs py-1.5 px-3">
                  <Play className="w-3.5 h-3.5" />
                  <span>Play My Voice</span>
                </button>
                <button
                  type="button"
                  onClick={handleCompareAB}
                  disabled={comparingAB}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  <Repeat className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
                  <span>{comparingAB ? 'Comparing Native → Mine...' : 'Compare A/B (Native → Mine)'}</span>
                </button>
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
                Tap any word below to hear its slow pronunciation:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.words.map((w, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      speakRussian(w.word, {
                        slow: true,
                        voiceName: settings.ttsVoiceName,
                      });
                    }}
                    title="Tap to hear this word slowly"
                    className={`px-2 py-0.5 rounded-md text-sm font-serif cursor-pointer hover:opacity-85 transition ${
                      w.status === 'match'
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : w.status === 'close'
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                        : 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200'
                    }`}
                  >
                    {w.word}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-sm text-[#3F4A41] dark:text-[#D1DACF] leading-relaxed">
              {result.score >= 85
                ? 'Clear, confident Russian pronunciation! Keep building rhythm with the next verse.'
                : result.score >= 65
                ? 'Good effort! Listen to the slow 0.7× sample once more to refine the highlighted syllables.'
                : 'No rush — listen to the slow audio sample and read aloud phrase by phrase.'}
            </p>

            {result.stressTips.length > 0 && (
              <div className="pt-2 border-t border-[#E7DEC9] dark:border-[#2C3A32] space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C7791C] dark:text-[#E7AD56]">
                  <Sparkles className="w-3.5 h-3.5" /> Stress &amp; Rhythm Notes
                </div>
                {result.stressTips.map((tip, i) => (
                  <p key={i} className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                    · {tip}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Graceful Fallback: Shadowing / Dictation Input */}
        <form onSubmit={handleManualCheck} className="pt-3 border-t border-[#E7DEC9] dark:border-[#2C3A32] space-y-2.5">
          <label htmlFor="manual-pron-input" className="block text-xs font-medium text-[#6B766C] dark:text-[#98A69C]">
            No microphone? Shadow aloud or test yourself by typing what you heard:
          </label>
          <div className="flex gap-2">
            <input
              id="manual-pron-input"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Type the Russian verse..."
              className="flex-1 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#151C18] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            <button type="submit" disabled={evaluating || !manualInput.trim()} className="btn-secondary text-xs">
              Check
            </button>
          </div>
          <RussianVirtualKeyboard
            onInsert={(ch) => setManualInput((v) => v + ch)}
            onBackspace={() => setManualInput((v) => v.slice(0, -1))}
          />
          <button
            type="button"
            onClick={() => {
              playCorrectSound();
              awardXp(10, 'Read aloud practice');
              onSuccess?.();
              onClose();
            }}
            className="w-full btn-ghost text-xs text-[#2D6A4F] dark:text-[#66BA93]"
          >
            I spoke this Russian verse aloud with the audio (+10 XP)
          </button>
        </form>
      </motion.div>
    </div>
  );
};
