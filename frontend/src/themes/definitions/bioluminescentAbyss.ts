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
  scene: 'abyss-bioluminescence',
  cursor: {
    preset: 'abyss-jelly',
    trail: 'water-ripples',
    trailColor: 'rgba(0, 245, 212, 0.72)',
    trailSecondaryColor: 'rgba(168, 85, 247, 0.5)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'bubbles',
    color: '#00f5d4',
    secondaryColor: '#a855f7'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 260, endFreq: 980, duration: 0.085, volume: 0.14 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [329.63, 493.88, 659.25], duration: 0.34, spacing: 0.055, volume: 0.08 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [329.63, 493.88, 659.25, 987.77], duration: 0.34, spacing: 0.055, volume: 0.08 }
  },
  easterEgg: {
    charm: '🪼',
    hint: 'Pulse the deep-sea sonar',
    messages: ['Bioluminescent bloom rippled through the trench 🪼', 'Sonar echo returned at 4,200m depth 🌊', 'Neon jellyfish squadron ascending ✨'],
    burstIcons: ['🪼', '🫧', '🌊', '💠'],
    special: 'prism_wave'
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
