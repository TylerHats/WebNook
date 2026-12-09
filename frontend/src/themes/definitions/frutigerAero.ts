import { ThemeDefinition } from '../types';

export const frutigerAeroTheme: ThemeDefinition = {
  id: 'frutiger-aero',
  name: 'Frutiger Aero (Win 7)',
  category: 'retro',
  description: 'Glossy Windows 7 glass with aqua blue sky gradients and glassy buttons',
  badge: '💧',
  palette: {
    bg: '#1c3b6f',
    cardBg: 'rgba(255, 255, 255, 0.85)',
    accent: '#0080ff',
    text: '#0c2340',
    border: 'rgba(255, 255, 255, 0.9)'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-frutiger-aero',
  previewStyle: {
    fontFamily: "'Outfit', sans-serif",
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#ffffff',
    headerBg: 'linear-gradient(180deg, #66b2ff 0%, #0078d7 100%)',
    cardBg: 'rgba(255, 255, 255, 0.88)',
    accentGlow: '0 4px 15px rgba(0, 128, 255, 0.4)',
    badge: '💧',
    decorIcons: ['💧', '🫧', '🌊']
  },
  scene: 'frutiger-aero-aquarium',
  cursor: {
    preset: 'aero-glass',
    trail: 'water-ripples',
    trailColor: 'rgba(56, 189, 248, 0.72)',
    trailSecondaryColor: 'rgba(134, 239, 172, 0.5)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'bubbles',
    color: '#38bdf8',
    secondaryColor: '#86efac'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 400, endFreq: 1200, duration: 0.06, volume: 0.14 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [587.33, 880, 1174.66, 1760], duration: 0.28, spacing: 0.045, volume: 0.08 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [587.33, 880, 1174.66, 1760], duration: 0.28, spacing: 0.045, volume: 0.08 }
  },
  easterEgg: {
    charm: '🐠',
    hint: 'Spot a glossy aquarium friend',
    messages: ['Splash! A sunny aquarium friend swam by 🐠', 'Welcome back to 2007 glossy bliss 🫧', 'Ultra-pure aqua energy restored 💧'],
    burstIcons: ['🐠', '🫧', '💧', '✨'],
    special: 'fish_swim'
  },
  defaultCardTitles: {
    bio: 'Aero User Profile',
    music: 'Media Player 12',
    friends: 'Messenger Contacts',
    hobbies: 'Desktop Gadgets',
    movies: 'Video Library',
    books: 'Digital Reader',
    steam: 'Games Explorer'
  }
};
