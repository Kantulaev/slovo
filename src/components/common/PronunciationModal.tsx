import React, {useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {Mic, MicOff, Volume2, X, CheckCircle2, Loader2, Sparkles} from 'lucide-react';
import {applyStressToSentence} from '../../utils/russianLinguistics';
import {
  evaluatePronunciationWithGemini,
  GeminiPronunciationResult,
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  speakRussian,
  startRussianRecognition,
} from '../../services/speechService';
import {useApp} from '../../store/AppContext';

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

  const stopSttRef = useRef<(() => void) | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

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
    if (recording) {
      stopAllCapture();
      return;
    }

    setErrorMsg('');
    setLiveTranscript('');
    setResult(null);

    // Prefer MediaRecorder + Gemini Audio Transcription & Evaluation when online
    if (mediaSupported && navigator.onLine) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true});
        streamRef.current = stream;
        const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
        const recorder = new MediaRecorder(stream, {mimeType: mime});
        recorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, {type: mime});
          if (blob.size < 400) return;
          setEvaluating(true);
          try {
            const base64 = await blobToBase64(blob);
            const evalRes = await evaluatePronunciationWithGemini({
              targetText: ruText,
              audioBase64: base64,
              mimeType: mime,
              transcript: liveTranscript || undefined,
            });
            setResult(evalRes);
            if (evalRes.score >= 70) {
              awardXp(15, 'Отличное произношение');
              onSuccess?.();
            }
          } catch {
            setErrorMsg('Не удалось проверить запись — попробуйте ещё раз спокойно.');
          } finally {
            setEvaluating(false);
          }
        };

        // Also run Web Speech Recognition in parallel if supported for instant live captions
        if (sttSupported) {
          stopSttRef.current = startRussianRecognition({
            onTranscript: (txt) => setLiveTranscript(txt),
            onError: () => {},
            onEnd: () => {},
          });
        }

        recorder.start();
        setRecording(true);
        return;
      } catch {
        setErrorMsg('Нет доступа к микрофону. Вы можете воспользоваться практикой повторения ниже.');
        return;
      }
    }

    // Fallback: Web Speech Recognition only
    if (sttSupported) {
      setRecording(true);
      let latestText = '';
      stopSttRef.current = startRussianRecognition({
        onTranscript: (txt) => {
          latestText = txt;
          setLiveTranscript(txt);
        },
        onError: (err) => {
          setRecording(false);
          setErrorMsg(
            err === 'not-allowed'
              ? 'Разрешите доступ к микрофону в браузере.'
              : 'Не удалось расслышать — попробуйте ещё раз.'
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
              awardXp(15, 'Произношение');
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
      awardXp(12, 'Практика речи');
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
      aria-label="Тренажёр произношения"
    >
      <motion.div
        initial={{scale: 0.96, opacity: 0}}
        animate={{scale: 1, opacity: 1}}
        transition={{duration: 0.16}}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg surface-card p-6 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-bold">Тренажёр произношения</h3>
            <p className="text-xs text-[#596460] dark:text-[#98A6A1] mt-0.5">
              {verseRef} · Проверка речи через Gemini и Web Speech
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopAllCapture();
              onClose();
            }}
            aria-label="Закрыть тренажёр произношения"
            className="p-2 rounded-xl hover:bg-[#EFECE5] dark:hover:bg-[#202B31] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Verse Card */}
        <div className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] space-y-3">
          <p className="font-serif text-xl leading-relaxed">
            {settings.showStressMarks ? applyStressToSentence(ruText) : ruText}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                speakRussian(ruText, {
                  engine: settings.ttsEngine,
                  geminiVoice: settings.geminiVoice,
                  rate: settings.ttsRate,
                  voiceName: settings.ttsVoiceName,
                })
              }
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Volume2 className="w-3.5 h-3.5" /> Образец
            </button>
            <button
              type="button"
              onClick={() =>
                speakRussian(ruText, {
                  engine: settings.ttsEngine,
                  geminiVoice: settings.geminiVoice,
                  slow: true,
                  voiceName: settings.ttsVoiceName,
                })
              }
              className="btn-secondary text-xs py-1.5 px-3"
            >
              0.7× Медленно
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
              aria-label={recording ? 'Остановить запись голоса' : 'Начать запись голоса'}
              className={`w-16 h-16 rounded-full flex items-center justify-center transition cursor-pointer ${
                recording
                  ? 'bg-[#B8463B] text-white shadow-md scale-105'
                  : 'bg-[#145F57] hover:bg-[#0F4C45] dark:bg-[#238D7E] text-white shadow-sm'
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
            <p className="text-xs text-[#596460] dark:text-[#98A6A1] text-center">
              {evaluating
                ? 'Анализируем произношение...'
                : recording
                ? 'Идёт запись · прочитайте стих и нажмите снова, чтобы проверить'
                : 'Нажмите на микрофон и прочитайте стих вслух'}
            </p>
            {liveTranscript && !result && (
              <p className="text-sm italic text-[#4C5652] dark:text-[#A9B5B0]">«{liveTranscript}»</p>
            )}
          </div>
        )}

        {errorMsg && (
          <p className="text-xs text-[#A6443A] dark:text-[#F09A90] text-center">{errorMsg}</p>
        )}

        {/* Result Breakdown */}
        {result && (
          <div className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#11181C] border border-[#E5E2DA] dark:border-[#26323A] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#145F57] dark:text-[#34B3A0]" />
                <span className="font-semibold text-sm">Точность произношения</span>
              </div>
              <span className="font-mono text-lg font-bold tabular-nums text-[#145F57] dark:text-[#34B3A0]">
                {result.score}%
              </span>
            </div>

            {result.transcript && (
              <p className="text-xs text-[#596460] dark:text-[#98A6A1]">
                Распознано: «{result.transcript}»
              </p>
            )}

            <div className="flex flex-wrap gap-1.5">
              {result.words.map((w, idx) => (
                <span
                  key={idx}
                  className={`px-2 py-0.5 rounded-md text-sm font-serif ${
                    w.status === 'match'
                      ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                      : w.status === 'close'
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                      : 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200'
                  }`}
                >
                  {w.word}
                </span>
              ))}
            </div>

            <p className="text-sm text-[#353E3B] dark:text-[#CBD3CF] leading-relaxed">
              {result.feedbackRu}
            </p>

            {result.stressTips.length > 0 && (
              <div className="pt-2 border-t border-[#E5E2DA] dark:border-[#26323A] space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B87A24] dark:text-[#E3AD54]">
                  <Sparkles className="w-3.5 h-3.5" /> Советы по ударениям
                </div>
                {result.stressTips.map((tip, i) => (
                  <p key={i} className="text-xs text-[#596460] dark:text-[#98A6A1]">
                    · {tip}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Graceful Fallback: Shadowing / Dictation Input */}
        <form onSubmit={handleManualCheck} className="pt-3 border-t border-[#E5E2DA] dark:border-[#26323A] space-y-2.5">
          <label htmlFor="manual-pron-input" className="block text-xs font-medium text-[#596460] dark:text-[#98A6A1]">
            Без микрофона? Повторите стих вслух или проверьте запись текстом:
          </label>
          <div className="flex gap-2">
            <input
              id="manual-pron-input"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Введите прослушанный стих..."
              className="flex-1 rounded-xl border border-[#E5E2DA] dark:border-[#26323A] bg-white dark:bg-[#11181C] px-3 py-2 text-sm focus:outline-none focus:border-[#145F57]"
            />
            <button type="submit" disabled={evaluating || !manualInput.trim()} className="btn-secondary text-xs">
              Проверить
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              awardXp(10, 'Практика повторения вслух');
              onSuccess?.();
              onClose();
            }}
            className="w-full btn-ghost text-xs text-[#145F57] dark:text-[#34B3A0]"
          >
            Я проговорил(а) стих вслух вслед за диктором (+10 XP)
          </button>
        </form>
      </motion.div>
    </div>
  );
};
