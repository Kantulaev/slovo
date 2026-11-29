/**
 * Warm, gentle Duolingo-inspired Web Audio API sound synthesizer.
 * Zero external MP3 dependencies, works 100% offline, never throws if AudioContext is locked.
 */

let audioCtx: AudioContext | null = null;
let soundsEnabled = true;

export function setSoundEffectsEnabled(enabled: boolean) {
  soundsEnabled = enabled;
}

export function areSoundEffectsEnabled(): boolean {
  return soundsEnabled;
}

function getCtx(): AudioContext | null {
  if (!soundsEnabled || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.11
) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Audio playback safely ignored if browser blocks autoplay
  }
}

/** Soft warm wood-marimba tap for buttons, stepping stones, and word tiles */
export function playTapSound() {
  playTone(520, 0, 0.06, 'triangle', 0.07);
}

/** Uplifting bright major chime when an answer is correct */
export function playCorrectSound() {
  playTone(523.25, 0, 0.14, 'triangle', 0.12); // C5
  playTone(659.25, 0.075, 0.16, 'triangle', 0.12); // E5
  playTone(783.99, 0.15, 0.24, 'sine', 0.11); // G5
}

/** Gentle, encouraging low double-tone for mistakes (never harsh) */
export function playGentleWrongSound() {
  playTone(311.13, 0, 0.13, 'sine', 0.08); // Eb4
  playTone(261.63, 0.11, 0.2, 'sine', 0.08); // C4
}

/** Soft harp pluck when advancing to the next lesson step */
export function playStepSound() {
  playTone(440, 0, 0.09, 'sine', 0.07);
  playTone(587.33, 0.05, 0.12, 'triangle', 0.07);
}

/** Joyful Duolingo-style celebratory arpeggio when finishing a 10-step lesson */
export function playLessonCompleteFanfare() {
  playTone(523.25, 0.0, 0.18, 'triangle', 0.12); // C5
  playTone(659.25, 0.09, 0.18, 'triangle', 0.12); // E5
  playTone(783.99, 0.18, 0.2, 'triangle', 0.12); // G5
  playTone(1046.5, 0.28, 0.45, 'sine', 0.13); // C6
  playTone(659.25, 0.28, 0.45, 'sine', 0.07); // E5 harmony
  playTone(783.99, 0.28, 0.45, 'sine', 0.07); // G5 harmony
}

/** Golden sparkling chime when claiming a treasure chest */
export function playChestOpenSound() {
  playTone(587.33, 0.0, 0.14, 'triangle', 0.11); // D5
  playTone(739.99, 0.08, 0.15, 'triangle', 0.11); // F#5
  playTone(880.0, 0.16, 0.18, 'triangle', 0.11); // A5
  playTone(1174.66, 0.24, 0.38, 'sine', 0.12); // D6
}
