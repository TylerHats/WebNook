import { ThemeDefinition } from '../types';

export const halloweenTheme: ThemeDefinition = {
  id: 'halloween',
  name: 'Spooky Halloween Night',
  category: 'seasonal',
  description: 'Midnight obsidian & pumpkin orange with eerie violet glow & haunting synth creaks',
  badge: '🎃',
  palette: {
    bg: '#0f051d',
    cardBg: 'rgba(30, 10, 50, 0.75)',
    accent: '#f97316',
    text: '#f3e8ff',
    border: '#a855f7'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-halloween',
  previewStyle: {
    fontFamily: "'Space Grotesk', sans-serif",
    borderRadius: '14px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#a855f7',
    headerBg: 'linear-gradient(90deg, #7e22ce 0%, #ea580c 100%)',
    cardBg: 'rgba(30, 10, 50, 0.85)',
    accentGlow: '0 0 18px rgba(249, 115, 22, 0.5)',
    badge: '🎃',
    decorIcons: ['🎃', '🦇', '👻']
  },
  scene: 'halloween-moonlit',
  cursor: {
    preset: 'bat-pointer',
    trail: 'ember-sparks',
    trailColor: 'rgba(249, 115, 22, 0.8)',
    trailSecondaryColor: 'rgba(168, 85, 247, 0.65)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'particles',
    color: '#f97316',
    secondaryColor: '#a855f7'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sawtooth', startFreq: 130.81, endFreq: 261.63, duration: 0.16, volume: 0.11 },
    guestbook: { kind: 'preset', presetName: 'halloweenTheremin' },
    easterEgg: { kind: 'preset', presetName: 'halloweenTheremin' }
  },
  easterEgg: {
    charm: '🦇',
    hint: 'Disturb the midnight belfry',
    messages: ['A flock of bats swooped out from the belfry! 🦇', 'Boo! Jack-o-lantern grin flickered brighter 🎃', 'Full harvest moon curse activated 🌕'],
    burstIcons: ['🦇', '🎃', '👻', '🕯️'],
    special: 'bat_flock'
  },
  defaultCardTitles: {
    bio: 'Crypt Keeper Bio',
    music: 'Midnight Spooky Mix',
    friends: 'Coven & Haunts',
    hobbies: 'Potions & Lore',
    movies: 'Fright Night Marathon',
    books: 'Grimoire Shelf',
    steam: 'Haunted Arcade'
  }
};
