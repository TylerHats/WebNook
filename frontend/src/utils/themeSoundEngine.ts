// WebNook Declarative Web Audio API Theme Sound Synthesizer
// Executes SoundSynthSpec recipes defined cleanly inside each ThemeDefinition.

import { getThemeById } from '../themes/registry';
import { SoundSynthSpec } from '../themes/types';

let audioCtx: AudioContext | null = null;
let guzhengIdx = 0;

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Short noise burst utility for mechanical, analog, paper, and firework audio */
function playNoiseBurst(
  durationSec: number,
  filterType: BiquadFilterType,
  freqHz: number,
  q: number,
  peakGain: number,
  delaySec = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freqHz, ctx.currentTime + delaySec);
  filter.Q.setValueAtTime(q, ctx.currentTime + delaySec);

  const gain = ctx.createGain();
  const startAt = ctx.currentTime + delaySec;
  gain.gain.setValueAtTime(0.001, startAt);
  gain.gain.linearRampToValueAtTime(peakGain, startAt + Math.min(0.012, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0008, startAt + durationSec);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(startAt);
  source.stop(startAt + durationSec);
}

/** Shared multi-note sequence player */
function playNoteSequence(
  notes: number[],
  type: OscillatorType = 'sine',
  duration = 0.24,
  stepSec = 0.045,
  peakGain = 0.085,
  detune = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + idx * stepSec;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (detune) osc.detune.setValueAtTime(detune, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  });
}

/* ========================================================
   PRESET SYNTHESIZERS (For Complex Multi-Node Effects)
   ======================================================== */

export function playWin9xClick() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(440, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.05);
}

export function playWin9xGuestbook() {
  playNoteSequence([261.63, 329.63, 392.0, 523.25], 'triangle', 0.3, 0.08, 0.14);
}

/** Joyful 90s Win95/98 TADA brassy chord fanfare */
export function playWin9xTada() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;

  // Quick C5 grace pickup -> full warm G-C-E-G fanfare chord
  const pickup = ctx.createOscillator();
  const pGain = ctx.createGain();
  pickup.type = 'triangle';
  pickup.frequency.setValueAtTime(392.0, t);
  pGain.gain.setValueAtTime(0.1, t);
  pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  pickup.connect(pGain);
  pGain.connect(ctx.destination);
  pickup.start(t);
  pickup.stop(t + 0.09);

  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(freq, t + 0.08);
    g.gain.setValueAtTime(0.001, t + 0.08);
    g.gain.linearRampToValueAtTime(idx % 2 === 0 ? 0.1 : 0.04, t + 0.11);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t + 0.08);
    osc.stop(t + 0.64);
  });
}

export function playCatCafeClick() {
  playSynthSpec({ kind: 'sweep', waveform: 'sine', startFreq: 600, endFreq: 300, duration: 0.06, volume: 0.14 });
}

export function playCatCafeMeow() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = 'sine';
  osc2.type = 'triangle';

  osc1.frequency.setValueAtTime(680, t);
  osc1.frequency.linearRampToValueAtTime(1120, t + 0.12);
  osc1.frequency.exponentialRampToValueAtTime(600, t + 0.36);

  osc2.frequency.setValueAtTime(684, t);
  osc2.frequency.linearRampToValueAtTime(1126, t + 0.12);
  osc2.frequency.exponentialRampToValueAtTime(604, t + 0.36);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1600, t);
  filter.frequency.linearRampToValueAtTime(2200, t + 0.12);
  filter.frequency.exponentialRampToValueAtTime(1200, t + 0.36);

  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.12, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(t);
  osc2.start(t);
  osc1.stop(t + 0.39);
  osc2.stop(t + 0.39);
}

export function playCatCafePurr() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, ctx.currentTime);
  osc.frequency.linearRampToValueAtTime(150, ctx.currentTime + 0.15);
  osc.frequency.linearRampToValueAtTime(110, ctx.currentTime + 0.3);
  gain.gain.setValueAtTime(0.18, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.3);
}

export function playCyberpunkSpark() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;

  const bufferSize = Math.floor(ctx.sampleRate * 0.12);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(2400, t);
  filter.frequency.exponentialRampToValueAtTime(6500, t + 0.1);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.16, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

  const zapOsc = ctx.createOscillator();
  const zapGain = ctx.createGain();
  zapOsc.type = 'sawtooth';
  zapOsc.frequency.setValueAtTime(2800, t);
  zapOsc.frequency.exponentialRampToValueAtTime(350, t + 0.07);
  zapGain.gain.setValueAtTime(0.1, t);
  zapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  zapOsc.connect(zapGain);
  zapGain.connect(ctx.destination);

  noise.start(t);
  zapOsc.start(t);
  noise.stop(t + 0.12);
  zapOsc.stop(t + 0.08);
}

export function playCyberpunkSparkBurst() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;

  const bufferSize = Math.floor(ctx.sampleRate * 0.28);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const isArcPop = Math.random() > 0.92 ? Math.random() * 2 - 1 : 0;
    data[i] = ((Math.random() * 2 - 1) * 0.3 + isArcPop * 0.7) * Math.exp(-i / (bufferSize * 0.35));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(3000, t);
  filter.frequency.exponentialRampToValueAtTime(7500, t + 0.25);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.22, t);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.27);

  [0, 0.04, 0.09, 0.15].forEach((offset, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(4200 - idx * 700, t + offset);
    osc.frequency.exponentialRampToValueAtTime(600 + idx * 300, t + offset + 0.08);
    g.gain.setValueAtTime(0.12, t + offset);
    g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.08);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t + offset);
    osc.stop(t + offset + 0.09);
  });

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(t);
  noise.stop(t + 0.28);
}

export function playFireworkBurst() {
  playNoiseBurst(0.18, 'bandpass', 2600, 0.8, 0.075, 0);
  playNoteSequence([783.99, 987.77, 1174.66], 'sine', 0.22, 0.03, 0.055);
}

function playCyberpunkGlitch() {
  playNoiseBurst(0.06, 'highpass', 3000, 1.5, 0.09, 0);
  playNoteSequence([987.77, 1318.5, 1975.5], 'sawtooth', 0.14, 0.03, 0.06);
}

function playVhsTapeClick() {
  playSynthSpec({ kind: 'sweep', waveform: 'triangle', startFreq: 210, endFreq: 75, duration: 0.05, volume: 0.14 });
  playNoiseBurst(0.02, 'highpass', 3200, 1.5, 0.08, 0.01);
}

function playVhsWarpChord() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [349.23, 440, 523.25].forEach(freq => {
    [-6, 6].forEach(detuneCents => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime(detuneCents, ctx.currentTime);
      gain.gain.setValueAtTime(0.025, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    });
  });
}

function playNordicPaperTurn() {
  playNoiseBurst(0.09, 'bandpass', 1200, 1.2, 0.12, 0);
  playNoiseBurst(0.08, 'highpass', 2400, 0.9, 0.08, 0.055);
}

function playCoffeePourSteam() {
  playNoiseBurst(0.22, 'bandpass', 2400, 1.0, 0.065, 0);
  playNoteSequence([659.25, 987.77], 'sine', 0.2, 0.09, 0.075);
}

function playHalloweenTheremin() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(620, ctx.currentTime);
  osc.frequency.linearRampToValueAtTime(490, ctx.currentTime + 0.14);
  osc.frequency.linearRampToValueAtTime(690, ctx.currentTime + 0.28);
  osc.frequency.linearRampToValueAtTime(410, ctx.currentTime + 0.42);
  gain.gain.setValueAtTime(0.085, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.44);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.44);
}

function playSummerOceanWave() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(350, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.08);
  osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.15);
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.15);
}

function playLunarGuzheng() {
  const pentatonic = [587.33, 659.25, 739.99, 880, 987.77, 1174.66];
  const freq = pentatonic[guzhengIdx % pentatonic.length];
  guzhengIdx += 1;
  playSynthSpec({ kind: 'tone', waveform: 'triangle', startFreq: freq, duration: 0.26, volume: 0.12 });
}

function playGreenhouseKalimba() {
  const scale = [392, 440, 493.88, 587.33, 659.25];
  const base = scale[Math.floor(Math.random() * scale.length)];
  playSynthSpec({ kind: 'tone', waveform: 'sine', startFreq: base, duration: 0.16, volume: 0.13 });
}

function playValentineHarp() {
  const notes = [659.25, 783.99, 880, 987.77];
  const note = notes[Math.floor(Math.random() * notes.length)];
  playSynthSpec({ kind: 'tone', waveform: 'triangle', startFreq: note, duration: 0.22, volume: 0.09 });
}

function playFireworkPop() {
  playSynthSpec({ kind: 'sweep', waveform: 'sine', startFreq: 320, endFreq: 1120, duration: 0.055, volume: 0.11 });
  playNoiseBurst(0.035, 'highpass', 3400, 1.0, 0.05, 0.02);
}

function playSpaceWarp() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [261.63, 392, 523.25, 783.99].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = ctx.currentTime + idx * 0.04;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, start + 0.25);
    gain.gain.setValueAtTime(0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.25);
  });
}

const SOUND_PRESETS: Record<string, () => void> = {
  win9xClick: playWin9xClick,
  win9xGuestbook: playWin9xGuestbook,
  win9xTada: playWin9xTada,
  catClick: playCatCafeClick,
  catMeow: playCatCafeMeow,
  catPurr: playCatCafePurr,
  catTrill: () => playNoteSequence([740, 880, 987.77, 1174.66], 'sine', 0.14, 0.04, 0.095),
  cyberSpark: playCyberpunkSpark,
  cyberGlitch: playCyberpunkGlitch,
  fireworkPop: playFireworkPop,
  fireworkBurst: playFireworkBurst,
  vhsTapeClick: playVhsTapeClick,
  vhsWarpChord: playVhsWarpChord,
  nordicPaperTurn: playNordicPaperTurn,
  coffeePourSteam: playCoffeePourSteam,
  halloweenTheremin: playHalloweenTheremin,
  summerOceanWave: playSummerOceanWave,
  lunarGuzheng: playLunarGuzheng,
  greenhouseKalimba: playGreenhouseKalimba,
  valentineHarp: playValentineHarp,
  spaceWarp: playSpaceWarp,
  pixelCoin: () => playNoteSequence([987.77, 1318.51], 'square', 0.18, 0.08, 0.11),
  pixelLevelUp: () => playNoteSequence([329.63, 392, 659.25, 523.25, 587.33, 783.99], 'square', 0.12, 0.055, 0.07)
};

/**
 * Declarative Web Audio synthesizer interpreting SoundSynthSpec recipes.
 */
export function playSynthSpec(spec: SoundSynthSpec): void {
  if (spec.kind === 'preset' && spec.presetName && SOUND_PRESETS[spec.presetName]) {
    SOUND_PRESETS[spec.presetName]();
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (spec.kind === 'noise_burst') {
    playNoiseBurst(
      spec.duration ?? 0.05,
      'bandpass',
      spec.filterFreq ?? 1800,
      1.6,
      spec.volume ?? 0.12,
      0
    );
    return;
  }

  if (spec.kind === 'sequence' && spec.notes && spec.notes.length > 0) {
    playNoteSequence(
      spec.notes,
      spec.waveform ?? 'sine',
      spec.duration ?? 0.22,
      spec.spacing ?? 0.045,
      spec.volume ?? 0.085,
      spec.detune ?? 0
    );
    return;
  }

  if (spec.kind === 'chord' && spec.notes && spec.notes.length > 0) {
    playNoteSequence(
      spec.notes,
      spec.waveform ?? 'sine',
      spec.duration ?? 0.34,
      0,
      spec.volume ?? 0.07,
      spec.detune ?? 0
    );
    return;
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const dur = spec.duration ?? 0.08;
  const f1 = Math.max(40, spec.startFreq ?? 440);
  const f2 = Math.max(40, spec.endFreq ?? f1);

  osc.type = spec.waveform ?? 'sine';
  osc.frequency.setValueAtTime(f1, ctx.currentTime);
  if (spec.kind === 'sweep' && f2 !== f1) {
    osc.frequency.exponentialRampToValueAtTime(f2, ctx.currentTime + dur);
  }
  if (spec.detune) osc.detune.setValueAtTime(spec.detune, ctx.currentTime);

  gain.gain.setValueAtTime(0.001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(spec.volume ?? 0.12, ctx.currentTime + Math.min(0.015, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

/**
 * Primary Theme Audio Dispatcher — reads sound recipes directly from ThemeDefinition.
 */
export function playThemeSound(
  themeId: string,
  isEnabled: boolean = true,
  action: 'click' | 'guestbook' | 'easter_egg' = 'click',
  coords?: { x?: number; y?: number }
) {
  if (!isEnabled) return;

  const def = getThemeById(themeId);
  const recipe = def.sound;

  if (action === 'easter_egg') {
    playSynthSpec(recipe.easterEgg);
    if (recipe.clickRareEvent && recipe.clickRareEvent.eventName === 'coin' && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('webnook-theme-sound', {
          detail: { theme: def.id, sound: 'coin', x: coords?.x, y: coords?.y }
        })
      );
    }
    return;
  }

  if (action === 'guestbook') {
    playSynthSpec(recipe.guestbook);
    if (recipe.clickRareEvent && recipe.clickRareEvent.eventName === 'coin' && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('webnook-theme-sound', {
          detail: { theme: def.id, sound: 'coin', x: coords?.x, y: coords?.y }
        })
      );
    }
    return;
  }

  if (recipe.clickRareEvent && Math.random() < recipe.clickRareEvent.chance) {
    playSynthSpec(recipe.clickRareEvent.synth);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('webnook-theme-sound', {
          detail: {
            theme: def.id,
            sound: recipe.clickRareEvent.eventName,
            x: coords?.x,
            y: coords?.y
          }
        })
      );
    }
    return;
  }

  playSynthSpec(recipe.click);
}
