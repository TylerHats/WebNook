import { ThemeDefinition } from '../types';

export const deepSpaceTheme: ThemeDefinition = {
  id: 'deep-space',
  name: 'Orbital Nebula',
  category: 'futuristic',
  description: 'Deep-space observatory HUD with twinkling constellations, ringed planet & shooting stars',
  badge: '🪐',
  palette: {
    bg: '#050714',
    cardBg: 'rgba(12, 18, 42, 0.84)',
    accent: '#38bdf8',
    text: '#e0e7ff',
    border: '#6366f1'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-deep-space',
  previewStyle: {
    fontFamily: "'Space Grotesk', sans-serif",
    borderRadius: '14px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#6366f1',
    headerBg: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #0369a1 100%)',
    cardBg: 'rgba(12, 18, 42, 0.9)',
    accentGlow: '0 0 18px rgba(56, 189, 248, 0.45)',
    badge: '🪐',
    decorIcons: ['🪐', '🛰️', '☄️']
  },
  defaultCardTitles: {
    bio: 'Captain Telemetry Log',
    music: 'Deep Space Radio',
    friends: 'Bridge Crew Roster',
    hobbies: 'Astrophysics & Sims',
    movies: 'Sci-Fi Holodeck',
    books: 'Starship Archive',
    steam: 'Orbital Simulations'
  }
};
