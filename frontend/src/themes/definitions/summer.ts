import { ThemeDefinition } from '../types';

export const summerTheme: ThemeDefinition = {
  id: 'summer',
  name: 'Tropical Summer Sun',
  category: 'seasonal',
  description: 'Ocean turquoise & warm golden sand with sunburst reflections & tropical wave surge',
  badge: '☀️',
  palette: {
    bg: '#082f49',
    cardBg: 'rgba(12, 74, 96, 0.75)',
    accent: '#38bdf8',
    text: '#f0f9ff',
    border: '#f59e0b'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-summer',
  previewStyle: {
    fontFamily: 'Inter, sans-serif',
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#f59e0b',
    headerBg: 'linear-gradient(90deg, #0284c7 0%, #f59e0b 100%)',
    cardBg: 'rgba(12, 74, 96, 0.85)',
    accentGlow: '0 0 16px rgba(56, 189, 248, 0.4)',
    badge: '☀️',
    decorIcons: ['☀️', '🌊', '🏝️']
  },
  scene: 'summer-tide',
  cursor: {
    preset: 'sun-shell',
    trail: 'water-ripples',
    trailColor: 'rgba(56, 189, 248, 0.72)',
    trailSecondaryColor: 'rgba(250, 204, 21, 0.55)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'bubbles',
    color: '#38bdf8',
    secondaryColor: '#fde047'
  },
  sound: {
    click: { kind: 'preset', presetName: 'summerOceanWave' },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [261.63, 329.63, 392, 523.25], duration: 0.24, spacing: 0.035, volume: 0.09 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [261.63, 329.63, 392, 523.25], duration: 0.24, spacing: 0.035, volume: 0.09 }
  },
  easterEgg: {
    charm: '🏖️',
    hint: 'Catch a sunny lagoon wave',
    messages: ['Lagoon breeze! Tropical surf rolled ashore 🌊', 'Golden sunset beach party started 🏝️', 'Ukulele chord strumming by the boardwalk 🌺'],
    burstIcons: ['☀️', '🌊', '🏝️', '🌺'],
    special: 'fish_swim'
  }
};
