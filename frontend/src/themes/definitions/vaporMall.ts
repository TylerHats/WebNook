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
  scene: 'vhs-mallwave',
  cursor: {
    preset: 'vhs-arrow',
    trail: 'neon-ribbon',
    trailColor: 'rgba(72, 229, 194, 0.72)',
    trailSecondaryColor: 'rgba(255, 117, 151, 0.55)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'glitch-slice',
    color: '#48e5c2',
    secondaryColor: '#ff7597'
  },
  sound: {
    click: { kind: 'preset', presetName: 'vhsTapeClick' },
    guestbook: { kind: 'preset', presetName: 'vhsWarpChord' },
    easterEgg: { kind: 'preset', presetName: 'vhsWarpChord' }
  },
  easterEgg: {
    charm: '📼',
    hint: 'Rewind cassette tape',
    messages: ['⏪ Rewound to 1994 Food Court Atrium', 'PALM_FOUNTAIN_94.VHS loaded 🌴', 'Tracking stabilized on Channel 3 📼'],
    burstIcons: ['📼', '🌴', '💿', '✨'],
    special: 'vhs_rewind'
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
