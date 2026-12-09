import { ThemeDefinition } from '../types';

export const valentinesTheme: ThemeDefinition = {
  id: 'valentines',
  name: 'Velvet Valentine',
  category: 'seasonal',
  description: 'Romantic rose velvet, champagne satin borders, drifting love notes & delicate harp plucks',
  badge: '💘',
  palette: {
    bg: '#240814',
    cardBg: 'rgba(54, 13, 30, 0.88)',
    accent: '#fb7185',
    text: '#fff1f2',
    border: '#fda4af'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-valentines',
  previewStyle: {
    fontFamily: "'Playfair Display', 'Fredoka', serif",
    borderRadius: '22px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#fda4af',
    headerBg: 'linear-gradient(135deg, #9f1239 0%, #e11d48 100%)',
    cardBg: 'rgba(54, 13, 30, 0.92)',
    accentGlow: '0 0 18px rgba(251, 113, 133, 0.48)',
    badge: '💘',
    decorIcons: ['💘', '🌹', '💌']
  },
  defaultCardTitles: {
    bio: 'Love Letter & Intro',
    music: 'Slow Dance Mixtape',
    friends: 'Dearest Valentines',
    hobbies: 'Chocolates & Keepsakes',
    movies: 'Rom-Com Favorites',
    books: 'Poetry & Romance',
    steam: 'Co-Op Date Games'
  }
};
