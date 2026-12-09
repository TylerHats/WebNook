import { ThemeDefinition } from '../types';

export const cyberpunkTheme: ThemeDefinition = {
  id: 'cyberpunk',
  name: 'Cyberpunk Y2K',
  category: 'futuristic',
  description: 'Neon yellow pulse borders, electric spark crackles & high voltage arc showers',
  badge: '⚡',
  palette: {
    bg: '#090411',
    cardBg: 'rgba(18, 9, 34, 0.88)',
    accent: '#ff007f',
    text: '#d8fcff',
    border: '#00f3ff'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-cyberpunk',
  previewStyle: {
    fontFamily: "'Space Grotesk', sans-serif",
    borderRadius: '4px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#00f3ff',
    headerBg: 'linear-gradient(90deg, #ff007f 0%, #00f3ff 100%)',
    cardBg: 'rgba(18, 9, 34, 0.9)',
    accentGlow: '0 0 15px rgba(0, 243, 255, 0.7)',
    badge: '⚡',
    decorIcons: ['⚡', '🦾', '💠']
  },
  scene: 'cyberpunk-rain',
  cursor: {
    preset: 'neon-crosshair',
    trail: 'neon-ribbon',
    trailColor: 'rgba(0, 243, 255, 0.75)',
    trailSecondaryColor: 'rgba(255, 0, 127, 0.65)',
    trailDensity: 'high'
  },
  clickBurst: {
    style: 'glitch-slice',
    color: '#00f3ff',
    secondaryColor: '#ffe600'
  },
  sound: {
    click: { kind: 'preset', presetName: 'cyberSpark' },
    guestbook: { kind: 'preset', presetName: 'cyberGlitch' },
    easterEgg: { kind: 'preset', presetName: 'cyberGlitch' },
    ambientEvent: 'cyber_spark'
  },
  easterEgg: {
    charm: '🦾',
    hint: 'Overclock neural grid',
    messages: ['HIGH VOLTAGE ARC OVERCLOCK TRIGGERED ⚡', 'NETRUNNER BREACH: ICE BYPASSED 🦾', 'SUBNET OVERDRIVE ONLINE 💠'],
    burstIcons: ['⚡', '🦾', '💠', '🔋'],
    special: 'cyber_overclock'
  },
  defaultCardTitles: {
    bio: 'Netrunner // Dossier',
    music: 'Synthwave Deck.wav',
    friends: 'Linked Squad',
    hobbies: 'Cyberware & Mods',
    movies: 'Holofilm Archive',
    books: 'DataShards',
    steam: 'Arcade Neural Link'
  }
};
