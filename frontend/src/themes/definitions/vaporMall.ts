import { ThemeDefinition } from '../types';

export const vaporMallTheme: ThemeDefinition = {
  id: 'vapor-mall',
  name: '90s VHS Mallwave',
  category: 'retro',
  description: 'Dreamy VHS twilight plum, seafoam arcade chrome and soft neon coral highlights',
  badge: '📼',
  palette: {
    bg: '#1c1433',
    cardBg: 'rgba(38, 28, 68, 0.88)',
    accent: '#48e5c2',
    text: '#fdf2f8',
    border: '#ff7597'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-vapor-mall',
  previewStyle: {
    fontFamily: "'Space Grotesk', sans-serif",
    borderRadius: '10px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#ff7597',
    headerBg: 'linear-gradient(90deg, #ff7597 0%, #9d4edd 50%, #48e5c2 100%)',
    cardBg: 'rgba(38, 28, 68, 0.92)',
    accentGlow: '0 0 16px rgba(72, 229, 194, 0.45)',
    badge: '📼',
    decorIcons: ['📼', '🌴', '💿']
  },
  defaultCardTitles: {
    bio: 'Broadcast Profile [SP]',
    music: 'Food Court Cassette',
    friends: 'Mall Atrium Squad',
    hobbies: 'Late Night Aesthetics',
    movies: 'Video Store Rentals',
    books: 'Zine Rack',
    steam: 'Neon Arcade Tokens'
  }
};
