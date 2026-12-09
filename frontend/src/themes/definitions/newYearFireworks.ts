import { ThemeDefinition } from '../types';

export const newYearFireworksTheme: ThemeDefinition = {
  id: 'new-year-fireworks',
  name: 'Midnight Fireworks',
  category: 'seasonal',
  description: 'Midnight sapphire celebration sky with bursting firework showers and champagne sparkles',
  badge: '🎆',
  palette: {
    bg: '#070b1e',
    cardBg: 'rgba(15, 22, 48, 0.86)',
    accent: '#facc15',
    text: '#f8fafc',
    border: '#a78bfa'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-new-year-fireworks',
  previewStyle: {
    fontFamily: "'Space Grotesk', sans-serif",
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#a78bfa',
    headerBg: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 50%, #ca8a04 100%)',
    cardBg: 'rgba(15, 22, 48, 0.92)',
    accentGlow: '0 0 18px rgba(250, 204, 21, 0.45)',
    badge: '🎆',
    decorIcons: ['🎆', '🥂', '🎇']
  },
  defaultCardTitles: {
    bio: 'New Year Resolutions',
    music: 'Countdown Anthem Mix',
    friends: 'Midnight Toast Crew',
    hobbies: 'Goals & Milestones',
    movies: 'Top Marathons',
    books: 'Reading Challenge',
    steam: 'Year-In-Review Hits'
  }
};
