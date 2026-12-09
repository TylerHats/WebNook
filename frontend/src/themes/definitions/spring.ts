import { ThemeDefinition } from '../types';

export const springTheme: ThemeDefinition = {
  id: 'spring',
  name: 'Spring Blossom',
  category: 'seasonal',
  description: 'Sakura blossom pink & meadow green with floating petals & windchime audio',
  badge: '🌸',
  palette: {
    bg: '#fdf2f8',
    cardBg: 'rgba(255, 255, 255, 0.85)',
    accent: '#ec4899',
    text: '#831843',
    border: '#f472b6'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-spring',
  previewStyle: {
    fontFamily: 'Inter, sans-serif',
    borderRadius: '18px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#f472b6',
    headerBg: 'linear-gradient(90deg, #f472b6 0%, #34d399 100%)',
    cardBg: 'rgba(255, 255, 255, 0.9)',
    accentGlow: '0 0 16px rgba(236, 72, 153, 0.35)',
    badge: '🌸',
    decorIcons: ['🌸', '🦋', '🌱']
  },
  scene: 'spring-blossom',
  cursor: {
    preset: 'sakura-petal',
    trail: 'botanical-motes',
    trailColor: 'rgba(244, 114, 182, 0.7)',
    trailSecondaryColor: 'rgba(52, 211, 153, 0.5)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'petals',
    color: '#f472b6',
    secondaryColor: '#fbcfe8'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [783.99, 880.0, 1046.5, 1174.66, 1318.51], duration: 0.2, spacing: 0.04, volume: 0.1 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [1318.5, 1567.98, 1760, 1567.98, 2093], duration: 0.14, spacing: 0.045, volume: 0.075 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [1318.5, 1567.98, 1760, 1567.98, 2093], duration: 0.14, spacing: 0.045, volume: 0.075 }
  },
  easterEgg: {
    charm: '🦋',
    hint: 'Catch a cherry-blossom breeze',
    messages: ['Warm spring breeze sent sakura petals swirling! 🌸', 'A meadow butterfly landed nearby 🦋', 'Garden windchime sang in the sunlight ✨'],
    burstIcons: ['🌸', '🦋', '🌱', '✨'],
    special: 'petal_gust'
  }
};
