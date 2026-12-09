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
  soundPreset: 'none',
  animationPreset: 'none',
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
