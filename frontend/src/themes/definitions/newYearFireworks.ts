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
  scene: 'fireworks-sky',
  cursor: {
    preset: 'sparkler-tip',
    trail: 'neon-ribbon',
    trailColor: 'rgba(250, 204, 21, 0.82)',
    trailSecondaryColor: 'rgba(236, 72, 153, 0.65)',
    trailDensity: 'high'
  },
  clickBurst: {
    style: 'particles',
    color: '#facc15',
    secondaryColor: '#ec4899'
  },
  sound: {
    click: { kind: 'preset', presetName: 'fireworkPop' },
    guestbook: { kind: 'preset', presetName: 'fireworkBurst' },
    easterEgg: { kind: 'preset', presetName: 'fireworkBurst' },
    ambientEvent: 'firework_burst'
  },
  easterEgg: {
    charm: '🥂',
    hint: 'Launch grand midnight finale!',
    messages: ['3... 2... 1... GRAND FINALE LAUNCHED! 🎆', 'Champagne toast to a brilliant year ahead! 🥂', 'Golden sparkler sky lit end-to-end 🎇'],
    burstIcons: ['🎆', '🥂', '🎇', '✨'],
    special: 'firework_finale'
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
