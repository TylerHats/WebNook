import { ThemeDefinition } from '../types';

export const cottageBakeryTheme: ThemeDefinition = {
  id: 'cottage-bakery',
  name: 'Strawberry Bakery',
  category: 'cute_cozy',
  description: 'Warm vanilla cream gingham, strawberry jam accents and sweet patisserie recipe cards',
  badge: '🍓',
  palette: {
    bg: '#fff7ef',
    cardBg: 'rgba(255, 255, 255, 0.94)',
    accent: '#e11d48',
    text: '#4a2511',
    border: '#fda4af'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-cottage-bakery',
  previewStyle: {
    fontFamily: "'Fredoka', 'Outfit', sans-serif",
    borderRadius: '22px',
    borderStyle: 'dashed',
    borderWidth: '2px',
    borderColor: '#fb7185',
    headerBg: 'linear-gradient(135deg, #ffe4e6 0%, #fecdd3 100%)',
    cardBg: '#ffffff',
    accentGlow: '0 8px 20px rgba(244, 63, 94, 0.16)',
    badge: '🍓',
    decorIcons: ['🍓', '🧁', '🥐']
  },
  scene: 'bakery-patisserie',
  cursor: {
    preset: 'strawberry-pip',
    trail: 'botanical-motes',
    trailColor: 'rgba(251, 113, 133, 0.6)',
    trailSecondaryColor: 'rgba(253, 230, 138, 0.65)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'hearts',
    color: '#fb7185',
    secondaryColor: '#fde68a'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [1396.91, 2093], duration: 0.22, spacing: 0.015, volume: 0.09 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [587.33, 739.99, 880], duration: 0.16, spacing: 0.04, volume: 0.1 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [587.33, 739.99, 880, 1174.66], duration: 0.18, spacing: 0.04, volume: 0.1 }
  },
  easterEgg: {
    charm: '🧁',
    hint: 'Ring the patisserie counter bell',
    messages: ['Ding! Fresh strawberry shortcake just came out! 🍓', 'Warm croissants pulled straight from the oven 🥐', 'Extra powdered sugar dusted on top ✨'],
    burstIcons: ['🍓', '🧁', '🥐', '🫖'],
    special: 'sugar_flurry'
  },
  defaultCardTitles: {
    bio: "Baker's Recipe Card",
    music: 'Morning Cafe Tunes',
    friends: 'Tea Party Regulars',
    hobbies: 'Sweet Creations',
    movies: 'Comfort Rewatches',
    books: 'Pastry Cookbook Shelf',
    steam: 'Cozy Kitchen Quests'
  }
};
