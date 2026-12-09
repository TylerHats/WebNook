import { ThemeDefinition } from '../types';

export const autumnTheme: ThemeDefinition = {
  id: 'autumn',
  name: 'Autumn Harvest & Leaves',
  category: 'seasonal',
  description: 'Deep maple crimson, burnt orange & amber with falling leaves & leaf rustle acoustic clicks',
  badge: '🍁',
  palette: {
    bg: '#2d140a',
    cardBg: 'rgba(67, 24, 12, 0.8)',
    accent: '#ea580c',
    text: '#ffedd5',
    border: '#f59e0b'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-autumn',
  previewStyle: {
    fontFamily: 'Inter, sans-serif',
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#f59e0b',
    headerBg: 'linear-gradient(90deg, #991b1b 0%, #ea580c 100%)',
    cardBg: 'rgba(67, 24, 12, 0.85)',
    accentGlow: '0 0 16px rgba(234, 88, 12, 0.4)',
    badge: '🍁',
    decorIcons: ['🍁', '🍂', '🌾']
  },
  scene: 'autumn-breeze',
  cursor: {
    preset: 'maple-leaf',
    trail: 'botanical-motes',
    trailColor: 'rgba(234, 88, 12, 0.72)',
    trailSecondaryColor: 'rgba(245, 158, 11, 0.55)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'petals',
    color: '#ea580c',
    secondaryColor: '#f59e0b'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'triangle', startFreq: 280, endFreq: 140, duration: 0.06, volume: 0.14 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [329.63, 392, 493.88, 587.33, 739.99], duration: 0.28, spacing: 0.045, volume: 0.085 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [329.63, 392, 493.88, 587.33, 739.99], duration: 0.28, spacing: 0.045, volume: 0.085 }
  },
  easterEgg: {
    charm: '🥧',
    hint: 'Jump in the leaf pile',
    messages: ['Crunched into the coziest autumn leaf pile! 🍁', 'Fresh pumpkin spice slice served 🥧', 'Crisp sweater-weather breeze arrived 🍂'],
    burstIcons: ['🍁', '🍂', '🥧', '☕'],
    special: 'petal_gust'
  }
};
