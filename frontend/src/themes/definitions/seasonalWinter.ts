import { ThemeDefinition } from '../types';

export const seasonalWinterTheme: ThemeDefinition = {
  id: 'seasonal-winter',
  name: 'Winter Wonderland',
  category: 'seasonal',
  description: 'Cozy frosty ice blues, aurora skies, snowy white cards and crystalline silver accents',
  badge: '❄️',
  palette: {
    bg: '#0f172a',
    cardBg: 'rgba(30, 41, 59, 0.85)',
    accent: '#38bdf8',
    text: '#f8fafc',
    border: '#7dd3fc'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-seasonal-winter',
  previewStyle: {
    borderRadius: '20px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#7dd3fc',
    headerBg: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
    cardBg: 'rgba(30, 41, 59, 0.9)',
    accentGlow: '0 0 15px rgba(56, 189, 248, 0.5)',
    badge: '❄️',
    decorIcons: ['❄️', '⛄']
  },
  scene: 'winter-aurora',
  cursor: {
    preset: 'snowflake-gem',
    trail: 'sparkle-dust',
    trailColor: 'rgba(186, 230, 253, 0.85)',
    trailSecondaryColor: 'rgba(52, 211, 153, 0.55)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'star-burst',
    color: '#7dd3fc',
    secondaryColor: '#ffffff'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [1046.5, 1318.5, 1567.98], duration: 0.2, spacing: 0.04, volume: 0.1 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [880, 1174.66, 1318.5, 1760], duration: 0.32, spacing: 0.055, volume: 0.075 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [880, 1174.66, 1318.5, 1760], duration: 0.32, spacing: 0.055, volume: 0.075 }
  },
  easterEgg: {
    charm: '⛄',
    hint: 'Summon aurora snow flurry',
    messages: ['Northern lights shimmered overhead! 🌌', 'Fresh powder snow flurry drifting down ❄️', 'Hot cocoa by the frost window ☕'],
    burstIcons: ['❄️', '⛄', '🧊', '✨'],
    special: 'snow_flurry'
  }
};
