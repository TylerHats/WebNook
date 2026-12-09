import { ThemeDefinition } from '../types';

export const coffeeTheme: ThemeDefinition = {
  id: 'coffee',
  name: 'Cozy Coffee',
  category: 'cute_cozy',
  description: 'Warm amber tones, espresso roasts, and rich dark chocolate accents',
  badge: '☕',
  palette: {
    bg: '#1c1917',
    cardBg: '#292524',
    accent: '#d97706',
    text: '#f5f5f4',
    border: '#78350f'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-coffee',
  previewStyle: {
    fontFamily: "'Playfair Display', serif",
    borderRadius: '14px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#854d0e',
    headerBg: 'linear-gradient(135deg, #78350f 0%, #d97706 100%)',
    cardBg: '#2c221e',
    badge: '☕',
    decorIcons: ['☕', '🫘', '🥐']
  },
  scene: 'coffee-roastery',
  cursor: {
    preset: 'coffee-bean',
    trail: 'botanical-motes',
    trailColor: 'rgba(217, 119, 6, 0.55)',
    trailSecondaryColor: 'rgba(253, 230, 138, 0.4)',
    trailDensity: 'low'
  },
  clickBurst: {
    style: 'ring',
    color: '#d97706',
    secondaryColor: '#fde68a'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 620, endFreq: 310, duration: 0.05, volume: 0.14 },
    guestbook: { kind: 'preset', presetName: 'coffeePourSteam' },
    easterEgg: { kind: 'preset', presetName: 'coffeePourSteam' }
  },
  easterEgg: {
    charm: '🥐',
    hint: 'Pull a fresh espresso shot',
    messages: ['Fresh double-shot espresso poured! ☕', 'Warm flaky croissant served straight from the oven 🥐', 'Acoustic cafe playlist queued 🎶'],
    burstIcons: ['☕', '🥐', '🫘', '✨'],
    special: 'steam_burst'
  },
  defaultCardTitles: {
    bio: 'Barista Notes',
    music: 'Morning Espresso Jazz',
    friends: 'Coffeehouse Table',
    hobbies: 'Brewing & Crafts',
    movies: 'Rainy Day Cinema',
    books: 'Café Reading Stack',
    steam: 'After-Hours Play'
  }
};
