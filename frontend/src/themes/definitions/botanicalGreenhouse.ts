import { ThemeDefinition } from '../types';

export const botanicalGreenhouseTheme: ThemeDefinition = {
  id: 'botanical-greenhouse',
  name: 'Mossy Greenhouse',
  category: 'cute_cozy',
  description: 'Sun-dappled conservatory greens, warm honeydew light beams and drifting forest fireflies',
  badge: '🌿',
  palette: {
    bg: '#101f17',
    cardBg: 'rgba(22, 42, 31, 0.88)',
    accent: '#6ee7b7',
    text: '#ecfdf5',
    border: '#4d7c5f'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-botanical-greenhouse',
  previewStyle: {
    fontFamily: "'Fredoka', 'Outfit', sans-serif",
    borderRadius: '20px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#4d7c5f',
    headerBg: 'linear-gradient(135deg, #1b4332 0%, #2d6a4f 100%)',
    cardBg: 'rgba(22, 42, 31, 0.92)',
    accentGlow: '0 0 16px rgba(110, 231, 183, 0.35)',
    badge: '🌿',
    decorIcons: ['🌿', '🪴', '✨']
  },
  defaultCardTitles: {
    bio: 'Garden Journal',
    music: 'Solarium Acoustics',
    friends: 'Gardeners Club',
    hobbies: 'Pressed Leaves & Tea',
    movies: 'Rainy Day Films',
    books: 'Field Herbarium',
    steam: 'Cozy Sprout Games'
  }
};
