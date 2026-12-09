import { ThemeDefinition } from '../types';

export const christmasTheme: ThemeDefinition = {
  id: 'christmas',
  name: 'Cozy Christmas Eve',
  category: 'seasonal',
  description: 'Festive pine green & holly red with perimeter glowing fairy lights & sleigh bell sounds',
  badge: '🎄',
  palette: {
    bg: '#064e3b',
    cardBg: 'rgba(15, 23, 42, 0.78)',
    accent: '#dc2626',
    text: '#ffffff',
    border: '#f59e0b'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-christmas',
  previewStyle: {
    fontFamily: "'Playfair Display', serif",
    borderRadius: '16px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#f59e0b',
    headerBg: 'linear-gradient(90deg, #064e3b 0%, #dc2626 100%)',
    cardBg: 'rgba(15, 23, 42, 0.85)',
    accentGlow: '0 0 16px rgba(220, 38, 38, 0.4)',
    badge: '🎄',
    decorIcons: ['🎄', '❄️', '🎁']
  },
  scene: 'christmas-fairy-lights',
  cursor: {
    preset: 'holly-star',
    trail: 'ember-sparks',
    trailColor: 'rgba(250, 204, 21, 0.85)',
    trailSecondaryColor: 'rgba(220, 38, 38, 0.7)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'star-burst',
    color: '#fde047',
    secondaryColor: '#dc2626'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [1046.5, 1318.5, 1567.98, 2093.0], duration: 0.24, spacing: 0.05, volume: 0.1 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [659.25, 659.25, 659.25, 783.99, 523.25], duration: 0.18, spacing: 0.065, volume: 0.09 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [659.25, 659.25, 659.25, 783.99, 523.25], duration: 0.18, spacing: 0.065, volume: 0.09 }
  },
  easterEgg: {
    charm: '🎅',
    hint: 'Jingle the sleigh bells',
    messages: ['Jingle bells! Santa spotted above the pine roof 🛷', 'Warm cookies & cocoa left out by the tree 🍪', 'Snowfall outside while the fireplace crackles 🔥'],
    burstIcons: ['❄️', '🎄', '🎁', '🔔'],
    special: 'snow_flurry'
  },
  defaultCardTitles: {
    bio: 'Holiday Greetings',
    music: 'Fireside Carols',
    friends: 'Nice List Crew',
    hobbies: 'Winter Crafts',
    movies: 'Holiday Classics',
    books: 'Winter Tales',
    steam: 'Snowy Co-Op Games'
  }
};
