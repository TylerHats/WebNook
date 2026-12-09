import { ThemeDefinition } from '../types';

export const cloudDreamTheme: ThemeDefinition = {
  id: 'cloud-dream',
  name: 'Fluffy Cloud Dream',
  category: 'cute_cozy',
  description: 'Organic bubbly cloud corners with sky blue gradient and drifting cloud animations',
  badge: '☁️',
  palette: {
    bg: '#e0f2fe',
    cardBg: 'rgba(255, 255, 255, 0.9)',
    accent: '#3b82f6',
    text: '#0f172a',
    border: '#bae6fd'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-cloud-dream',
  previewStyle: {
    fontFamily: "'Fredoka', sans-serif",
    borderRadius: '24px 12px 24px 12px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#7dd3fc',
    headerBg: 'linear-gradient(135deg, #60a5fa 0%, #38bdf8 100%)',
    cardBg: 'rgba(255, 255, 255, 0.95)',
    badge: '☁️',
    decorIcons: ['☁️', '🎈']
  },
  scene: 'cloud-dream-sky',
  cursor: {
    preset: 'cloud-sparkle',
    trail: 'sparkle-dust',
    trailColor: 'rgba(255, 255, 255, 0.9)',
    trailSecondaryColor: 'rgba(56, 189, 248, 0.55)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'bubbles',
    color: '#38bdf8',
    secondaryColor: '#ffffff'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 480, endFreq: 880, duration: 0.07, volume: 0.12 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [523.25, 587.33, 659.25, 783.99, 880, 1046.5], duration: 0.24, spacing: 0.04, volume: 0.075 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [523.25, 587.33, 659.25, 783.99, 880, 1046.5], duration: 0.24, spacing: 0.04, volume: 0.075 }
  },
  easterEgg: {
    charm: '🌈',
    hint: 'Wish upon a cloud rainbow',
    messages: ['A daydream rainbow arched across the sky! 🌈', 'Floating on cloud nine ☁️', 'Soft blue skies & cushion breeze ✨'],
    burstIcons: ['☁️', '🌈', '🎈', '✨'],
    special: 'rainbow_arc'
  },
  defaultCardTitles: {
    bio: 'Daydream Bio',
    music: 'Skyward Lo-Fi Beats',
    friends: 'Cloud Companions',
    hobbies: 'Floaty Pastimes',
    movies: 'Sunday Sky Films',
    books: 'Softcover Shelf',
    steam: 'Cozy Sky Adventures'
  }
};
