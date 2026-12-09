// WebNook Web Audio API Theme Sound Synthesizer
// Synthesizes retro button clicks, 8-bit arcade blips, cat purr pops, and magical chimes dynamically in browser!

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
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

/**
 * Windows 9x Classic Bevel Button Click
 */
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

/**
 * Windows 9x Classic Guestbook Dialup Startup Chime
 */
export function playWin9xGuestbook() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);

    gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.08);
    gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + idx * 0.08 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime + idx * 0.08);
    osc.stop(ctx.currentTime + idx * 0.08 + 0.3);
  });
}

/**
 * Cozy Cat Cafe Soft Bubble Pop Click
 */
export function playCatCafeClick() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(600, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.06);

  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + 0.06);
}

/**
 * Cute & Soft Kitten Meow Synthesizer
 */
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

  // High-pitched cute kitten frequency sweep ("m-e-o-w~")
  // Starts ~680Hz ("m"), glides up to ~1120Hz ("meee"), gently drops to ~600Hz ("ow~")
  osc1.frequency.setValueAtTime(680, t);
  osc1.frequency.linearRampToValueAtTime(1120, t + 0.12);
  osc1.frequency.exponentialRampToValueAtTime(600, t + 0.36);

  osc2.frequency.setValueAtTime(684, t);
  osc2.frequency.linearRampToValueAtTime(1126, t + 0.12);
  osc2.frequency.exponentialRampToValueAtTime(604, t + 0.36);

  // Soft low-pass filter to smooth out all harshness
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1600, t);
  filter.frequency.linearRampToValueAtTime(2200, t + 0.12);
  filter.frequency.exponentialRampToValueAtTime(1200, t + 0.36);

  // Soft, gentle volume envelope
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.12, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(t);
  osc2.start(t);

  const stopTime = t + 0.39;
  osc1.stop(stopTime);
  osc2.stop(stopTime);
}

/**
 * Cozy Cat Cafe Warm Purr Tone
 */
export function playCatCafePurr() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, ctx.currentTime);
  osc.frequency.linearRampToValueAtTime(150, ctx.currentTime + 0.15);
  osc.frequency.linearRampToValueAtTime(110, ctx.currentTime + 0.3);

  gain.gain.setValueAtTime(0.2, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + 0.3);
}

/**
 * 8-Bit Pixel Arcade Jump/Blip
 */
export function playPixelArcadeClick() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'square';
  osc.frequency.setValueAtTime(150, ctx.currentTime);
  osc.frequency.linearRampToValueAtTime(600, ctx.currentTime + 0.08);

  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + 0.08);
}

/**
 * 8-Bit Retro Coin Pickup Chime
 */
export function playPixelCoin() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [987.77, 1318.51].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);

    gain.gain.setValueAtTime(0.12, ctx.currentTime + idx * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime + idx * 0.08);
    osc.stop(ctx.currentTime + idx * 0.08 + 0.18);
  });
}

/**
 * Fluffy Cloud Dream Soft Cushion Pop
 */
export function playCloudDreamPop() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(480, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.07);

  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + 0.07);
}

/**
 * Magical Girl Kawaii Shimmering Sparkle Chime
 */
export function playMagicalChime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const freqs = [523.25, 659.25, 783.99, 1046.50, 1318.51];
  freqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.05);

    gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.05);
    gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + idx * 0.05 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.05 + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime + idx * 0.05);
    osc.stop(ctx.currentTime + idx * 0.05 + 0.25);
  });
}

/**
 * Synthesize Crisp Cyberpunk Electrical Spark Crackle
 */
export function playCyberpunkSpark() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;

  // Highpass electrical crackle noise burst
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
  gain.gain.setValueAtTime(0.18, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

  // Electrical pitch zap
  const zapOsc = ctx.createOscillator();
  const zapGain = ctx.createGain();
  zapOsc.type = 'sawtooth';
  zapOsc.frequency.setValueAtTime(2800, t);
  zapOsc.frequency.exponentialRampToValueAtTime(350, t + 0.07);

  zapGain.gain.setValueAtTime(0.12, t);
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

/**
 * Synthesize High-Voltage Electrical Arc Discharge & Spark Crackle Sound
 */
export function playCyberpunkSparkBurst() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;

  // Electrical arc noise sizzle (highpass filtered)
  const bufferSize = Math.floor(ctx.sampleRate * 0.28);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const isArcPop = Math.random() > 0.92 ? (Math.random() * 2 - 1) : 0;
    data[i] = ((Math.random() * 2 - 1) * 0.3 + isArcPop * 0.7) * Math.exp(-i / (bufferSize * 0.35));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(3000, t);
  filter.frequency.exponentialRampToValueAtTime(7500, t + 0.25);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.25, t);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.27);

  // Electrical pitch zaps (Rapid frequency modulation simulating high-voltage electrical arcing)
  [0, 0.04, 0.09, 0.15].forEach((offset, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';

    const startFreq = 4200 - idx * 700;
    const endFreq = 600 + idx * 300;
    osc.frequency.setValueAtTime(startFreq, t + offset);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + offset + 0.08);

    g.gain.setValueAtTime(0.14, t + offset);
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

/**
 * Main Sound Dispatcher for Themes
 */


/** Christmas Sleigh Bell & Festive Chime */
export function playChristmasChime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [1046.5, 1318.5, 1567.98, 2093.0];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.05);
    gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.05);
    gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + idx * 0.05 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.05 + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + idx * 0.05);
    osc.stop(ctx.currentTime + idx * 0.05 + 0.25);
  });
}

/** Hanukkah Menorah Spark Chime */
export function playHanukkahSparkle() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.06);
    gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.06);
    gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + idx * 0.06 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.06 + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + idx * 0.06);
    osc.stop(ctx.currentTime + idx * 0.06 + 0.3);
  });
}

/** Halloween Spooky Organ Riser & Creak */
export function playHalloweenCreak() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(130.81, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(261.63, ctx.currentTime + 0.15);
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.18);
}

/** Spring Blossom Windchime */
export function playSpringWindchime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [783.99, 880.0, 1046.5, 1174.66, 1318.51];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.04);
    gain.gain.setValueAtTime(0.1, ctx.currentTime + idx * 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.04 + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + idx * 0.04);
    osc.stop(ctx.currentTime + idx * 0.04 + 0.2);
  });
}

/** Summer Ocean Wave Surge */
export function playSummerOceanWave() {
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

/** Autumn Leaf Rustle Click */
export function playAutumnLeafRustle() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(280, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.06);
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.06);
}

/** Windows 11 Modern Fluent Soft Click */
export function playWin11Click() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(800, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.04);
  gain.gain.setValueAtTime(0.1, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.04);
}

/** Discord Dark Ping Sound */
export function playDiscordPing() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [440, 880];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.06);
    gain.gain.setValueAtTime(0.14, ctx.currentTime + idx * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.06 + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + idx * 0.06);
    osc.stop(ctx.currentTime + idx * 0.06 + 0.12);
  });
}

/** Liquid Crystal Bubble Ripple */
export function playLiquidRipple() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(450, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.07);
  gain.gain.setValueAtTime(0.14, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.07);
}

/** Material You Expressive Haptic Pop */
export function playMaterialHapticPop() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.16, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.05);
}

/** Cozy Coffee Ceramic Espresso Cup Clink */
export function playCoffeeClink() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(620, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(310, ctx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.14, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.05);
}

/** Midnight Velvet Amethyst Bell Chime */
export function playVelvetSynth() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [329.63, 440.0, 554.37];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.05);
    gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.05);
    gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + idx * 0.05 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.05 + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + idx * 0.05);
    osc.stop(ctx.currentTime + idx * 0.05 + 0.28);
  });
}

/** Y2K Retro Pastel Bubble Pop */
export function playPastelPop() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(750, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(380, ctx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.05);
}

/** Frutiger Aero Aqua Water Drop Chime */
export function playAeroWaterDrop() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(400, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.06);
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.06);
}

/** Winter Wonderland Ice Chime */
export function playWinterIceChime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [1046.5, 1318.5, 1567.98];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.04);
    gain.gain.setValueAtTime(0.1, ctx.currentTime + idx * 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.04 + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + idx * 0.04);
    osc.stop(ctx.currentTime + idx * 0.04 + 0.2);
  });
}

/**
 * Short noise burst utility for tactile mechanical/paper sounds
 */
function playNoiseBurst(durationSec: number, filterType: BiquadFilterType, freqHz: number, q: number, peakGain: number, delaySec = 0) {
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

/** Nordic Editorial Paper Tap & Page Turn */
export function playNordicPaperClick() {
  playNoiseBurst(0.045, 'bandpass', 1800, 1.8, 0.14);
}

export function playNordicPaperTurn() {
  playNoiseBurst(0.09, 'bandpass', 1200, 1.2, 0.12, 0);
  playNoiseBurst(0.08, 'highpass', 2400, 0.9, 0.08, 0.055);
}

/** Art Deco Noir Warm Brass Chime & Jazz Chord */
export function playArtDecoChime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [440, 659.25].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    const start = ctx.currentTime + idx * 0.02;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.18);
  });
}

export function playArtDecoChord() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [293.66, 369.99, 440, 554.37, 659.25].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const start = ctx.currentTime + idx * 0.05;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.34);
  });
}

/** Phosphor Terminal CRT Keystroke & Dual BIOS Beep */
export function playCrtKeyClick() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1450, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.025);
  gain.gain.setValueAtTime(0.07, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.025);
}

export function playCrtBiosBeep() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [880, 1320].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    const start = ctx.currentTime + idx * 0.08;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.06, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.075);
  });
}

/** 90s VHS Mallwave Tape Latch Click & Detuned Synth Swell */
export function playVhsTapeClick() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(210, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.14, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.05);
  playNoiseBurst(0.02, 'highpass', 3200, 1.5, 0.08, 0.01);
}

export function playVhsWarpChord() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [349.23, 440, 523.25].forEach((freq) => {
    [-6, 6].forEach((detuneCents) => {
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

/** Mossy Greenhouse Organic Kalimba Pluck & Garden Strum */
export function playGreenhouseKalimba() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const scale = [392, 440, 493.88, 587.33, 659.25];
  const base = scale[Math.floor(Math.random() * scale.length)];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(base, ctx.currentTime);
  gain.gain.setValueAtTime(0.14, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.16);
}

export function playGreenhouseStrum() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const start = ctx.currentTime + idx * 0.045;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.09, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

/** Strawberry Bakery Shop Bell & Sweet Pop */
export function playBakeryBell() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [1396.91, 2093].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = ctx.currentTime + idx * 0.015;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(idx === 0 ? 0.1 : 0.06, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.22);
  });
}

export function playBakeryPop() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [587.33, 739.99, 880].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = ctx.currentTime + idx * 0.04;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.1, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.16);
  });
}

/** Orbital Nebula Telemetry Sonar & Starship Warp */
export function playSpaceSonar() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(740, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.15);
  gain.gain.setValueAtTime(0.1, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.18);
}

export function playSpaceWarp() {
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

/** Bioluminescent Reef Underwater Bloop & Harmonic Sonar */
export function playAbyssBubble() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(260, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.085);
  gain.gain.setValueAtTime(0.14, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.085);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.085);
}

export function playAbyssChoir() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [329.63, 493.88, 659.25].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = ctx.currentTime + idx * 0.055;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.34);
  });
}

/** Velvet Valentine Delicate Music-Box Harp */
export function playValentineHarp() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [659.25, 783.99, 880, 987.77];
  const note = notes[Math.floor(Math.random() * notes.length)];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(note, ctx.currentTime);
  gain.gain.setValueAtTime(0.09, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.22);
}

export function playValentineChord() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [523.25, 659.25, 783.99, 987.77].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = ctx.currentTime + idx * 0.05;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.085, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.32);
  });
}

/** Lunar Lantern Festival Pentatonic Guzheng & Ceremonial Gong */
let guzhengIdx = 0;
export function playLunarGuzheng() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const pentatonic = [587.33, 659.25, 739.99, 880, 987.77, 1174.66];
  const freq = pentatonic[guzhengIdx % pentatonic.length];
  guzhengIdx += 1;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.26);
}

export function playLunarGong() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [220, 329.63, 440, 587.33].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  });
}

/** Midnight Fireworks Sparkle Pop & Burst Crackle */
export function playFireworkPop() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(1120, ctx.currentTime + 0.055);
  gain.gain.setValueAtTime(0.11, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.055);
  playNoiseBurst(0.035, 'highpass', 3400, 1.0, 0.05, 0.02);
}

export function playFireworkBurst() {
  const ctx = getAudioContext();
  if (!ctx) return;
  playNoiseBurst(0.18, 'bandpass', 2600, 0.8, 0.075, 0);
  [783.99, 987.77, 1174.66].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = ctx.currentTime + idx * 0.03;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.055, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.22);
  });
}

/** Shared chord helper for crisp multi-note theme audio cues */
function playNoteSequence(
  notes: number[],
  type: OscillatorType = 'sine',
  duration = 0.24,
  stepSec = 0.045,
  peakGain = 0.085
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + idx * stepSec;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(peakGain, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  });
}

/** Modern Glassmorphism Crystalline Click & Chord */
export function playGlassChime() {
  playNoteSequence([880, 1318.5], 'sine', 0.14, 0.02, 0.075);
}
export function playGlassChord() {
  playNoteSequence([523.25, 659.25, 783.99, 1046.5], 'sine', 0.28, 0.045, 0.08);
}

/** Synthwave Analog Bass Pluck & 80s Outrun Arpeggio */
export function playSynthwaveBass() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(110, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.11);
  gain.gain.setValueAtTime(0.09, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.12);
}
export function playSynthwaveArp() {
  playNoteSequence([220, 277.18, 329.63, 440, 554.37], 'sawtooth', 0.24, 0.05, 0.055);
}

/** Unique Guestbook & Easter Egg Celebratory Sounds for Existing Themes */
export function playCyberpunkGlitch() {
  playNoiseBurst(0.06, 'highpass', 3000, 1.5, 0.09, 0);
  playNoteSequence([987.77, 1318.5, 1975.5], 'sawtooth', 0.14, 0.03, 0.06);
}
export function playDiscordVoiceJoin() {
  playNoteSequence([392, 523.25, 659.25], 'sine', 0.18, 0.055, 0.09);
}
export function playWin11StartupChord() {
  playNoteSequence([349.23, 440, 523.25, 698.46], 'sine', 0.34, 0.055, 0.075);
}
export function playAeroChimeBloom() {
  playNoteSequence([587.33, 880, 1174.66, 1760], 'sine', 0.28, 0.045, 0.08);
}
export function playPixelLevelUp() {
  playNoteSequence([329.63, 392, 659.25, 523.25, 587.33, 783.99], 'square', 0.12, 0.055, 0.07);
}
export function playCatCafeTrill() {
  playNoteSequence([740, 880, 987.77, 1174.66], 'sine', 0.14, 0.04, 0.095);
}
export function playCloudRainbowHarp() {
  playNoteSequence([523.25, 587.33, 659.25, 783.99, 880, 1046.5], 'triangle', 0.24, 0.04, 0.075);
}
export function playMagicalTransform() {
  playNoteSequence([659.25, 783.99, 987.77, 1318.5, 1567.98], 'triangle', 0.26, 0.045, 0.085);
}
export function playPastelToyPiano() {
  playNoteSequence([783.99, 987.77, 1174.66, 987.77], 'sine', 0.18, 0.05, 0.09);
}
export function playCoffeePourSteam() {
  playNoiseBurst(0.22, 'bandpass', 2400, 1.0, 0.065, 0);
  playNoteSequence([659.25, 987.77], 'sine', 0.2, 0.09, 0.075);
}
export function playVelvetTarotChime() {
  playNoteSequence([293.66, 349.23, 440, 523.25], 'triangle', 0.36, 0.06, 0.085);
}
export function playLiquidCascade() {
  playNoteSequence([440, 587.33, 739.99, 880, 1174.66], 'sine', 0.26, 0.04, 0.085);
}
export function playMaterialTonalChord() {
  playNoteSequence([440, 554.37, 659.25, 880], 'triangle', 0.22, 0.04, 0.085);
}
export function playWinterAuroraBell() {
  playNoteSequence([880, 1174.66, 1318.5, 1760], 'sine', 0.32, 0.055, 0.075);
}
export function playChristmasJingle() {
  playNoteSequence([659.25, 659.25, 659.25, 783.99, 523.25], 'triangle', 0.18, 0.065, 0.09);
}
export function playHanukkahDreidel() {
  playNoteSequence([440, 493.88, 587.33, 659.25, 880], 'triangle', 0.22, 0.05, 0.085);
}
export function playHalloweenTheremin() {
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
export function playSpringBirdsong() {
  playNoteSequence([1318.5, 1567.98, 1760, 1567.98, 2093], 'sine', 0.14, 0.045, 0.075);
}
export function playSummerUkulele() {
  playNoteSequence([261.63, 329.63, 392, 523.25], 'triangle', 0.24, 0.035, 0.09);
}
export function playAutumnAcoustic() {
  playNoteSequence([329.63, 392, 493.88, 587.33, 739.99], 'triangle', 0.28, 0.045, 0.085);
}

export function playThemeSound(
  themeId: string,
  isEnabled: boolean = true,
  action: 'click' | 'guestbook' | 'easter_egg' = 'click',
  coords?: { x?: number; y?: number }
) {
  if (!isEnabled) return;

  const t = themeId || 'glassmorphism';
  const isSpecial = action === 'guestbook' || action === 'easter_egg';

  if (t === 'win98' || t === 'win9x') {
    if (action === 'guestbook') playWin9xGuestbook();
    else playWin9xClick();
  } else if (t === 'glassmorphism') {
    if (isSpecial) playGlassChord();
    else playGlassChime();
  } else if (t === 'cat-cafe') {
    if (action === 'easter_egg') playCatCafeTrill();
    else if (action === 'guestbook') playCatCafePurr();
    else {
      if (Math.random() < 0.25) {
        playCatCafeMeow();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('webnook-theme-sound', { detail: { theme: 'cat-cafe', sound: 'meow', x: coords?.x, y: coords?.y } }));
        }
      } else {
        playCatCafeClick();
      }
    }
  } else if (t === 'pixel-arcade') {
    if (action === 'easter_egg') {
      playPixelLevelUp();
    } else if (action === 'guestbook') {
      playPixelCoin();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('webnook-theme-sound', { detail: { theme: 'pixel-arcade', sound: 'coin', x: coords?.x, y: coords?.y } }));
      }
    } else {
      if (Math.random() < 0.25) {
        playPixelCoin();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('webnook-theme-sound', { detail: { theme: 'pixel-arcade', sound: 'coin', x: coords?.x, y: coords?.y } }));
        }
      } else {
        playPixelArcadeClick();
      }
    }
  } else if (t === 'cloud-dream') {
    if (isSpecial) playCloudRainbowHarp();
    else playCloudDreamPop();
  } else if (t === 'magical-girl') {
    if (isSpecial) playMagicalTransform();
    else playMagicalChime();
  } else if (t === 'cyberpunk') {
    if (isSpecial) playCyberpunkGlitch();
    else playCyberpunkSpark();
  } else if (t === 'synthwave') {
    if (isSpecial) playSynthwaveArp();
    else playSynthwaveBass();
  } else if (t === 'christmas') {
    if (isSpecial) playChristmasJingle();
    else playChristmasChime();
  } else if (t === 'hanukkah') {
    if (isSpecial) playHanukkahDreidel();
    else playHanukkahSparkle();
  } else if (t === 'halloween') {
    if (isSpecial) playHalloweenTheremin();
    else playHalloweenCreak();
  } else if (t === 'spring') {
    if (isSpecial) playSpringBirdsong();
    else playSpringWindchime();
  } else if (t === 'summer') {
    if (isSpecial) playSummerUkulele();
    else playSummerOceanWave();
  } else if (t === 'autumn') {
    if (isSpecial) playAutumnAcoustic();
    else playAutumnLeafRustle();
  } else if (t === 'win11' || t === 'fluent-eleven') {
    if (isSpecial) playWin11StartupChord();
    else playWin11Click();
  } else if (t === 'discord' || t === 'vibecord') {
    if (isSpecial) playDiscordVoiceJoin();
    else playDiscordPing();
  } else if (t === 'liquid-glass') {
    if (isSpecial) playLiquidCascade();
    else playLiquidRipple();
  } else if (t === 'material-expressive') {
    if (isSpecial) playMaterialTonalChord();
    else playMaterialHapticPop();
  } else if (t === 'coffee') {
    if (isSpecial) playCoffeePourSteam();
    else playCoffeeClink();
  } else if (t === 'velvet') {
    if (isSpecial) playVelvetTarotChime();
    else playVelvetSynth();
  } else if (t === 'pastel') {
    if (isSpecial) playPastelToyPiano();
    else playPastelPop();
  } else if (t === 'frutiger-aero') {
    if (isSpecial) playAeroChimeBloom();
    else playAeroWaterDrop();
  } else if (t === 'seasonal-winter') {
    if (isSpecial) playWinterAuroraBell();
    else playWinterIceChime();
  } else if (t === 'nordic-paper') {
    if (isSpecial) playNordicPaperTurn();
    else playNordicPaperClick();
  } else if (t === 'obsidian-gold') {
    if (isSpecial) playArtDecoChord();
    else playArtDecoChime();
  } else if (t === 'crt-terminal') {
    if (isSpecial) playCrtBiosBeep();
    else playCrtKeyClick();
  } else if (t === 'vapor-mall') {
    if (isSpecial) playVhsWarpChord();
    else playVhsTapeClick();
  } else if (t === 'botanical-greenhouse') {
    if (isSpecial) playGreenhouseStrum();
    else playGreenhouseKalimba();
  } else if (t === 'cottage-bakery') {
    if (isSpecial) playBakeryPop();
    else playBakeryBell();
  } else if (t === 'deep-space') {
    if (isSpecial) playSpaceWarp();
    else playSpaceSonar();
  } else if (t === 'bioluminescent-abyss') {
    if (isSpecial) playAbyssChoir();
    else playAbyssBubble();
  } else if (t === 'valentines') {
    if (isSpecial) playValentineChord();
    else playValentineHarp();
  } else if (t === 'lunar-new-year') {
    if (isSpecial) playLunarGong();
    else playLunarGuzheng();
  } else if (t === 'new-year-fireworks') {
    if (isSpecial) playFireworkBurst();
    else playFireworkPop();
  }
}
