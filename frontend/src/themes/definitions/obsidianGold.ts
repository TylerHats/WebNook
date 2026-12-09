import { ThemeDefinition } from '../types';

export const obsidianGoldTheme: ThemeDefinition = {
  id: 'obsidian-gold',
  name: 'Art Deco Noir',
  category: 'general',
  description: 'Roaring 20s gilded obsidian, brass filigree framing and warm ivory typography',
  badge: '🏛️',
  palette: {
    bg: '#0c0b0e',
    cardBg: 'rgba(22, 20, 26, 0.92)',
    accent: '#d4af37',
    text: '#f5efe0',
    border: '#a68529'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-obsidian-gold',
  previewStyle: {
    fontFamily: "'Playfair Display', Georgia, serif",
    borderRadius: '4px',
    borderStyle: 'double',
    borderWidth: '3px',
    borderColor: '#d4af37',
    headerBg: 'linear-gradient(135deg, #1b1812 0%, #3d3012 55%, #16141a 100%)',
    cardBg: 'rgba(22, 20, 26, 0.96)',
    accentGlow: '0 0 18px rgba(212, 175, 55, 0.35)',
    badge: '🏛️',
    decorIcons: ['⚜️', '✨', '🥂']
  },
  defaultCardTitles: {
    bio: 'Monogram & Dossier',
    music: 'Jazz Lounge Phonograph',
    friends: 'Gilded Inner Circle',
    hobbies: 'Fine Pursuits',
    movies: 'Silver Screen Classics',
    books: 'Folio Library',
    steam: 'Evening Diversions'
  }
};
