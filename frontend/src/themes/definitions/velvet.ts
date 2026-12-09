import { ThemeDefinition } from '../types';

export const velvetTheme: ThemeDefinition = {
  id: 'velvet',
  name: 'Midnight Velvet',
  category: 'cute_cozy',
  description: 'Deep violet, plum tones, and glowing amethyst highlights',
  badge: '🌙',
  palette: {
    bg: '#09090b',
    cardBg: '#18181b',
    accent: '#a855f7',
    text: '#fafafa',
    border: '#3f3f46'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-velvet',
  previewStyle: {
    fontFamily: "'Playfair Display', serif",
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: 'rgba(192, 132, 252, 0.42)',
    headerBg: 'linear-gradient(135deg, #581c87 0%, #a855f7 100%)',
    cardBg: '#181028',
    accentGlow: '0 0 15px rgba(168, 85, 247, 0.45)',
    badge: '🌙',
    decorIcons: ['🌙', '🔮', '✨']
  },
  scene: 'velvet-celestial',
  cursor: {
    preset: 'moon-crescent',
    trail: 'ink-dots',
    trailColor: 'rgba(192, 132, 252, 0.6)',
    trailSecondaryColor: 'rgba(253, 230, 138, 0.45)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'star-burst',
    color: '#c084fc',
    secondaryColor: '#fde68a'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [329.63, 440.0, 554.37], duration: 0.28, spacing: 0.05, volume: 0.1 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [293.66, 349.23, 440, 523.25], duration: 0.36, spacing: 0.06, volume: 0.085 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [293.66, 349.23, 440, 523.25], duration: 0.36, spacing: 0.06, volume: 0.085 }
  },
  easterEgg: {
    charm: '🔮',
    hint: 'Draw a midnight tarot card',
    messages: ['Card drawn: The Star — auspicious night ahead! 🌙', 'Amethyst pendulum resonates softly 🔮', 'Velvet twilight fortune whispered ✨'],
    burstIcons: ['🔮', '🌙', '✨', '💜'],
    special: 'deco_shimmer'
  },
  defaultCardTitles: {
    bio: 'Moonlit Bio',
    music: 'Nocturne Vinyls',
    friends: 'Inner Circle',
    hobbies: 'Evening Passions',
    movies: 'Late Night Screenings',
    books: 'Velvet Library',
    steam: 'Midnight Games'
  }
};
