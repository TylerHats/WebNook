import { ThemeDefinition } from '../types';

export const synthwaveTheme: ThemeDefinition = {
  id: 'synthwave',
  name: 'Synthwave Neon',
  category: 'futuristic',
  description: 'Neon magenta glow with synthwave purples and electric cyan accents',
  badge: '🌆',
  palette: {
    bg: '#0d0221',
    cardBg: '#190b34',
    accent: '#ff007f',
    text: '#00f5d4',
    border: '#ff007f'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-synthwave',
  previewStyle: {
    fontFamily: "'Space Grotesk', sans-serif",
    borderRadius: '12px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#f43f5e',
    headerBg: 'linear-gradient(90deg, #ff2a85 0%, #f97316 55%, #7b2cbf 100%)',
    cardBg: '#1a0a38',
    accentGlow: '0 0 15px rgba(255, 42, 133, 0.6)',
    badge: '🌆',
    decorIcons: ['🌆', '🌴', '💿']
  },
  scene: 'synthwave-horizon',
  cursor: {
    preset: 'synth-triangle',
    trail: 'neon-ribbon',
    trailColor: 'rgba(255, 42, 133, 0.78)',
    trailSecondaryColor: 'rgba(0, 245, 212, 0.65)',
    trailDensity: 'high'
  },
  clickBurst: {
    style: 'star-burst',
    color: '#ff2a85',
    secondaryColor: '#00f5d4'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sawtooth', startFreq: 110, endFreq: 55, duration: 0.11, volume: 0.09 },
    guestbook: { kind: 'sequence', waveform: 'sawtooth', notes: [220, 277.18, 329.63, 440, 554.37], duration: 0.24, spacing: 0.05, volume: 0.055 },
    easterEgg: { kind: 'sequence', waveform: 'sawtooth', notes: [220, 277.18, 329.63, 440, 554.37], duration: 0.24, spacing: 0.05, volume: 0.055 }
  },
  easterEgg: {
    charm: '🕶️',
    hint: 'Engage Outrun turbo boost',
    messages: ['88 MPH OUTRUN TURBO ENGAGED 🏎️💨', 'Endless neon sunset horizon unlocked 🌆', 'Analog laser grid synced to 120 BPM 🎹'],
    burstIcons: ['🌆', '🕶️', '💿', '⚡'],
    special: 'synth_overdrive'
  },
  defaultCardTitles: {
    bio: 'Neon Driver Bio',
    music: 'Outrun Cassette Deck',
    friends: 'Nightcruise Crew',
    hobbies: 'Synth & Arcade',
    movies: 'Midnight VHS Picks',
    books: 'Retro Sci-Fi Shelf',
    steam: 'Cyber Arcade Scores'
  }
};
