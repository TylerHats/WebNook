import { ThemeDefinition } from '../types';

export const magicalGirlTheme: ThemeDefinition = {
  id: 'magical-girl',
  name: 'Magical Girl Kawaii',
  category: 'cute_cozy',
  description: 'Pastel pink & gold scalloped double borders with shimmering star chimes & sparkles',
  badge: '✨',
  palette: {
    bg: '#fff0f6',
    cardBg: '#fff8fa',
    accent: '#ec4899',
    text: '#831843',
    border: '#facc15'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-magical-girl',
  previewStyle: {
    fontFamily: "'Fredoka', sans-serif",
    borderRadius: '18px',
    borderStyle: 'double',
    borderWidth: '3px',
    borderColor: '#f472b6',
    headerBg: 'linear-gradient(135deg, #f472b6 0%, #facc15 100%)',
    cardBg: '#fff8fa',
    badge: '✨',
    decorIcons: ['✨', '🌙', '🪄']
  },
  scene: 'magical-girl-prism',
  cursor: {
    preset: 'star-wand',
    trail: 'sparkle-dust',
    trailColor: 'rgba(250, 204, 21, 0.85)',
    trailSecondaryColor: 'rgba(244, 114, 182, 0.72)',
    trailDensity: 'high'
  },
  clickBurst: {
    style: 'star-burst',
    color: '#facc15',
    secondaryColor: '#f472b6'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [523.25, 659.25, 783.99, 1046.5, 1318.51], duration: 0.25, spacing: 0.05, volume: 0.1 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [659.25, 783.99, 987.77, 1318.5, 1567.98], duration: 0.26, spacing: 0.045, volume: 0.085 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [659.25, 783.99, 987.77, 1318.5, 1567.98], duration: 0.26, spacing: 0.045, volume: 0.085 }
  },
  easterEgg: {
    charm: '🪄',
    hint: 'Cast Moon Prism Transformation!',
    messages: ['✨ Moon Prism Power :: Make Up! 🪄', 'Starlight shield charged to 100% 💖', 'Rainbow ribbon barrier activated 🌈'],
    burstIcons: ['🪄', '✨', '💖', '🌙'],
    special: 'rainbow_arc'
  },
  defaultCardTitles: {
    bio: 'Starlight Profile',
    music: 'Crystal Chime Playlist',
    friends: 'Guardian Squad',
    hobbies: 'Charms & Daydreams',
    movies: 'Sparkle Cinema',
    books: 'Spellbound Stories',
    steam: 'Kawaii Quest Log'
  }
};
