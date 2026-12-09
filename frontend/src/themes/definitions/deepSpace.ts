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
  scene: 'deep-space-warp',
  cursor: {
    preset: 'orbital-reticle',
    trail: 'ink-dots',
    trailColor: 'rgba(56, 189, 248, 0.65)',
    trailSecondaryColor: 'rgba(199, 210, 254, 0.5)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'star-burst',
    color: '#38bdf8',
    secondaryColor: '#e0e7ff'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 740, endFreq: 520, duration: 0.16, volume: 0.1 },
    guestbook: { kind: 'preset', presetName: 'spaceWarp' },
    easterEgg: { kind: 'preset', presetName: 'spaceWarp' }
  },
  easterEgg: {
    charm: '☄️',
    hint: 'Engage starship hyperdrive',
    messages: ['Meteor shower charted across sector 7G! ☄️', 'Hyperdrive thrusters aligned to Orion 🛰️', 'Voyager beacon telemetry: ALL CLEAR 🪐'],
    burstIcons: ['🪐', '☄️', '🛰️', '✨'],
    special: 'double_meteor'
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
