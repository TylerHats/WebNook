import { ThemeDefinition } from '../types';

export const hanukkahTheme: ThemeDefinition = {
  id: 'hanukkah',
  name: 'Festival of Lights (Hanukkah)',
  category: 'seasonal',
  description: 'Royal sapphire blue & metallic gold shimmer with glowing Menorah spark chimes',
  badge: '🕎',
  palette: {
    bg: '#0f172a',
    cardBg: 'rgba(30, 58, 138, 0.65)',
    accent: '#38bdf8',
    text: '#ffffff',
    border: '#facc15'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-hanukkah',
  previewStyle: {
    fontFamily: 'Inter, sans-serif',
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#facc15',
    headerBg: 'linear-gradient(90deg, #1d4ed8 0%, #0284c7 100%)',
    cardBg: 'rgba(30, 58, 138, 0.75)',
    accentGlow: '0 0 18px rgba(56, 189, 248, 0.4)',
    badge: '🕎',
    decorIcons: ['🕎', '✡️', '✨']
  },
  scene: 'hanukkah-menorah',
  cursor: {
    preset: 'dreidel-star',
    trail: 'sparkle-dust',
    trailColor: 'rgba(250, 204, 21, 0.82)',
    trailSecondaryColor: 'rgba(56, 189, 248, 0.65)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'star-burst',
    color: '#facc15',
    secondaryColor: '#38bdf8'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'triangle', notes: [523.25, 659.25, 783.99, 1046.5], duration: 0.28, spacing: 0.06, volume: 0.12 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [440, 493.88, 587.33, 659.25, 880], duration: 0.22, spacing: 0.05, volume: 0.085 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [440, 493.88, 587.33, 659.25, 880], duration: 0.22, spacing: 0.05, volume: 0.085 }
  },
  easterEgg: {
    charm: '🕎',
    hint: 'Spin the golden dreidel',
    messages: ['Dreidel landed on Gimel — everyone shares the gelt! 🪙', 'Another warm candle lit on the Menorah 🕯️', 'Chag Sameach! Eight bright nights of light ✨'],
    burstIcons: ['🕎', '✨', '✡️', '🪙'],
    special: 'deco_shimmer'
  }
};
