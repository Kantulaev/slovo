import {AmbientSoundType} from '../types';

/**
 * 100% procedural Web Audio API sanctuary ambient soundscape synthesizer.
 * Zero external audio files, works offline, gentle & meditative.
 */

let ambientCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let activeTimer: number | null = null;
let activeNodes: AudioNode[] = [];
let currentMode: AmbientSoundType = 'off';
let currentVolume = 0.28;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return null;
  if (!ambientCtx) {
    try {
      ambientCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (ambientCtx.state === 'suspended') {
    ambientCtx.resume().catch(() => {});
  }
  return ambientCtx;
}

export function stopAmbientSound() {
  if (activeTimer !== null) {
    window.clearInterval(activeTimer);
    activeTimer = null;
  }
  for (const node of activeNodes) {
    try {
      if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
        (node as AudioScheduledSourceNode).stop();
      }
      node.disconnect();
    } catch {
      // Safe cleanup
    }
  }
  activeNodes = [];
  if (masterGain) {
    try {
      masterGain.disconnect();
    } catch {
      // Safe cleanup
    }
    masterGain = null;
  }
  currentMode = 'off';
}

export function setAmbientVolume(vol: number) {
  currentVolume = Math.max(0.05, Math.min(1, vol));
  if (masterGain && ambientCtx) {
    masterGain.gain.setTargetAtTime(currentVolume * 0.25, ambientCtx.currentTime, 0.15);
  }
}

export function startAmbientSound(mode: AmbientSoundType, volume = 0.28) {
  currentVolume = Math.max(0.05, Math.min(1, volume));
  if (mode === 'off') {
    stopAmbientSound();
    return;
  }
  if (mode === currentMode && masterGain) {
    setAmbientVolume(currentVolume);
    return;
  }

  stopAmbientSound();
  const ctx = ensureContext();
  if (!ctx) return;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(currentVolume * 0.25, ctx.currentTime + 0.6);
  gain.connect(ctx.destination);
  masterGain = gain;
  currentMode = mode;

  if (mode === 'rain') {
    // Warm filtered pink-ish rain noise buffer (3-second seamless loop)
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.09;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, ctx.currentTime);

    src.connect(filter);
    filter.connect(gain);
    src.start();
    activeNodes.push(src, filter);
    return;
  }

  if (mode === 'sanctuary') {
    // Gentle warm fifth chord drone (C3 + G3 + E4) through a soft lowpass
    const freqs = [130.81, 196.0, 329.63];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, ctx.currentTime);
    filter.connect(gain);
    activeNodes.push(filter);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      g.gain.setValueAtTime(idx === 0 ? 0.22 : 0.12, ctx.currentTime);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      activeNodes.push(osc, g);
    });
    return;
  }

  if (mode === 'harp') {
    // Soft meditative Davidic pentatonic harp arpeggio notes every ~1.8s
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const pluck = () => {
      if (!ambientCtx || !masterGain || currentMode !== 'harp') return;
      const now = ambientCtx.currentTime;
      const freq = scale[Math.floor(Math.random() * scale.length)];
      const osc = ambientCtx.createOscillator();
      const env = ambientCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.28, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      osc.connect(env);
      env.connect(masterGain);
      osc.start(now);
      osc.stop(now + 2.5);
    };
    pluck();
    activeTimer = window.setInterval(pluck, 1900);
  }
}

export function getActiveAmbientMode(): AmbientSoundType {
  return currentMode;
}
