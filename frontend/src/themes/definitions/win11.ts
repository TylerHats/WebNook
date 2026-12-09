import { ThemeDefinition } from '../types';

export const win11Theme: ThemeDefinition = {
  id: 'win11',
  name: 'Fluent OS',
  category: 'retro',
  description: 'Mica translucent slate panels, soft rounded 16px corners & Fluent UI startup chime',
  badge: '🪟',
  palette: {
    bg: '#0f172a',
    cardBg: 'rgba(30, 41, 59, 0.65)',
    accent: '#0284c7',
    text: '#f8fafc',
    border: 'rgba(255, 255, 255, 0.15)'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-win11',
  previewStyle: {
    fontFamily: "'Outfit', 'Segoe UI', sans-serif",
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: 'rgba(255, 255, 255, 0.18)',
    headerBg: 'linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)',
    cardBg: 'rgba(30, 41, 59, 0.75)',
    accentGlow: '0 8px 32px rgba(2, 132, 199, 0.35)',
    badge: '🪟',
    decorIcons: ['🪟', '✨']
  },
  scene: 'win11-mica-waves',
  cursor: {
    preset: 'fluent-arrow',
    trail: 'soft-halo',
    trailColor: 'rgba(56, 189, 248, 0.5)',
    trailSecondaryColor: 'rgba(99, 102, 241, 0.38)',
    trailDensity: 'low'
  },
  clickBurst: {
    style: 'ring',
    color: '#38bdf8',
    secondaryColor: '#ffffff'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 800, endFreq: 400, duration: 0.04, volume: 0.1 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [349.23, 440, 523.25, 698.46], duration: 0.34, spacing: 0.055, volume: 0.075 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [349.23, 440, 523.25, 698.46], duration: 0.34, spacing: 0.055, volume: 0.075 }
  },
  easterEgg: {
    charm: '🪟',
    hint: 'Mica glass chime',
    messages: ['Mica wallpaper bloom refreshed ✨', 'Rounded corners: maximally crisp 🪟', 'Smooth acrylic clarity active 💠'],
    burstIcons: ['🪟', '✨', '💠'],
    special: 'prism_wave'
  },
  defaultCardTitles: {
    bio: 'Fluent User Card',
    music: 'Focus Audio Mix',
    friends: 'Pinned Contacts',
    hobbies: 'Widgets & Interests',
    movies: 'Streaming Queue',
    books: 'Reading List',
    steam: 'Xbox & PC Library'
  }
};
