import { ThemeDefinition } from '../types';

export const lunarNewYearTheme: ThemeDefinition = {
  id: 'lunar-new-year',
  name: 'Lunar Lantern Festival',
  category: 'seasonal',
  description: 'Imperial crimson lacquer, radiant lantern gold trim, swaying lanterns & pentatonic guzheng',
  badge: '🏮',
  palette: {
    bg: '#2a0608',
    cardBg: 'rgba(62, 10, 14, 0.9)',
    accent: '#fbbf24',
    text: '#fef3c7',
    border: '#f59e0b'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-lunar-new-year',
  previewStyle: {
    fontFamily: "'Playfair Display', Georgia, serif",
    borderRadius: '14px',
    borderStyle: 'double',
    borderWidth: '3px',
    borderColor: '#fbbf24',
    headerBg: 'linear-gradient(135deg, #991b1b 0%, #dc2626 60%, #b45309 100%)',
    cardBg: 'rgba(62, 10, 14, 0.94)',
    accentGlow: '0 0 18px rgba(251, 191, 36, 0.45)',
    badge: '🏮',
    decorIcons: ['🏮', '🧧', '🌸']
  },
  defaultCardTitles: {
    bio: 'Spring Greetings',
    music: 'Lantern Courtyard Melody',
    friends: 'Reunion Banquet Table',
    hobbies: 'Calligraphy & Folk Arts',
    movies: 'Festival Cinema Picks',
    books: 'Myth & Literature',
    steam: 'Festive Favorites'
  }
};
