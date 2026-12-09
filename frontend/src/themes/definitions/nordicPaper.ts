import { ThemeDefinition } from '../types';

export const nordicPaperTheme: ThemeDefinition = {
  id: 'nordic-paper',
  name: 'Nordic Editorial',
  category: 'general',
  description: 'Warm archival book paper, clean editorial rules and burnt-sienna terracotta accents',
  badge: '📰',
  palette: {
    bg: '#f6f1e7',
    cardBg: 'rgba(255, 253, 248, 0.96)',
    accent: '#c2410c',
    text: '#1c1917',
    border: '#d6cbb8'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-nordic-paper',
  previewStyle: {
    fontFamily: "'Playfair Display', Georgia, serif",
    borderRadius: '6px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#d6cbb8',
    headerBg: 'linear-gradient(135deg, #efe7d6 0%, #e4d8c1 100%)',
    cardBg: '#fffdf8',
    accentGlow: '0 6px 18px rgba(120, 90, 55, 0.12)',
    badge: '📰',
    decorIcons: ['🖋️', '📄', '🕊️']
  },
  scene: 'nordic-editorial',
  cursor: {
    preset: 'fountain-nib',
    trail: 'ink-dots',
    trailColor: 'rgba(194, 65, 12, 0.45)',
    trailSecondaryColor: 'rgba(120, 90, 55, 0.35)',
    trailDensity: 'low'
  },
  clickBurst: {
    style: 'ring',
    color: '#c2410c',
    secondaryColor: '#d6cbb8'
  },
  sound: {
    click: { kind: 'noise_burst', duration: 0.045, filterFreq: 1800, volume: 0.13 },
    guestbook: { kind: 'preset', presetName: 'nordicPaperTurn' },
    easterEgg: { kind: 'preset', presetName: 'nordicPaperTurn' }
  },
  easterEgg: {
    charm: '🖋️',
    hint: 'Flip the archival page',
    messages: ['Footnote discovered on page 42 📄', 'Fresh fountain ink refilled 🖋️', 'Quiet afternoon tea edition ☕'],
    burstIcons: ['🖋️', '📄', '☕', '🕊️'],
    special: 'ink_flourish'
  },
  defaultCardTitles: {
    bio: 'Editorial Note',
    music: 'Spinning Vinyls',
    friends: 'Correspondence Circle',
    hobbies: 'Studio & Craft',
    movies: 'Cinema Matinee',
    books: 'Reading Gazette',
    steam: 'Curated Games'
  }
};
