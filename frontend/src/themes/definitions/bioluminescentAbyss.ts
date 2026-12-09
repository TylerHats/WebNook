import { ThemeDefinition } from '../types';

export const bioluminescentAbyssTheme: ThemeDefinition = {
  id: 'bioluminescent-abyss',
  name: 'Bioluminescent Reef',
  category: 'futuristic',
  description: 'Deep ocean twilight trench with glowing drifting jellyfish, sonar pings and neon plankton',
  badge: '🪼',
  palette: {
    bg: '#02101c',
    cardBg: 'rgba(6, 28, 46, 0.84)',
    accent: '#00f5d4',
    text: '#ccfbf1',
    border: '#0ea5e9'
  },
  supportsSounds: true,
  supportsAnimations: true,
  soundPreset: 'none',
  animationPreset: 'none',
  cssClass: 'theme-bioluminescent-abyss',
  previewStyle: {
    fontFamily: "'Outfit', sans-serif",
    borderRadius: '22px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#00f5d4',
    headerBg: 'linear-gradient(135deg, #062840 0%, #0f5257 60%, #1d1b59 100%)',
    cardBg: 'rgba(6, 28, 46, 0.9)',
    accentGlow: '0 0 18px rgba(0, 245, 212, 0.45)',
    badge: '🪼',
    decorIcons: ['🪼', '🫧', '🌊']
  },
  defaultCardTitles: {
    bio: 'Bathysphere Log',
    music: 'Submerged Ambient Waves',
    friends: 'Deep Sea Crew',
    hobbies: 'Reef Exploration',
    movies: 'Ocean Documentaries',
    books: 'Abyssal Atlas',
    steam: 'Subnautical Adventures'
  }
};
