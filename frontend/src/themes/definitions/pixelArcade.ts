import { ThemeDefinition } from '../types';

export const pixelArcadeTheme: ThemeDefinition = {
  id: 'pixel-arcade',
  name: '8-Bit Pixel Arcade',
  category: 'retro',
  description: 'Blocky offset 3D pixel borders with arcade bleeps, jump blips & floating coins',
  badge: '👾',
  palette: {
    bg: '#0c051a',
    cardBg: '#190a38',
    accent: '#ff007f',
    text: '#00ffcc',
    border: '#ff007f'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-pixel-arcade',
  previewStyle: {
    fontFamily: "'VT323', monospace",
    borderRadius: '0px',
    borderStyle: 'solid',
    borderWidth: '3px',
    borderColor: '#ff007f',
    headerBg: '#ff007f',
    cardBg: '#190a38',
    accentGlow: '4px 4px 0px #00ffcc',
    badge: '👾',
    decorIcons: ['👾', '🪙', '🍄']
  },
  scene: 'pixel-arcade-invaders',
  cursor: {
    preset: 'pixel-sword',
    trail: 'pixel-blocks',
    trailColor: 'rgba(0, 255, 204, 0.72)',
    trailSecondaryColor: 'rgba(255, 0, 127, 0.65)',
    trailDensity: 'high'
  },
  clickBurst: {
    style: 'pixels',
    color: '#00ffcc',
    secondaryColor: '#ff007f'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'square', startFreq: 150, endFreq: 600, duration: 0.08, volume: 0.11 },
    guestbook: { kind: 'preset', presetName: 'pixelCoin' },
    easterEgg: { kind: 'preset', presetName: 'pixelLevelUp' },
    clickRareEvent: {
      chance: 0.25,
      eventName: 'coin',
      synth: { kind: 'preset', presetName: 'pixelCoin' }
    }
  },
  easterEgg: {
    charm: '🕹️',
    hint: 'Enter the secret 1-UP code',
    messages: ['↑ ↑ ↓ ↓ ← → B A :: +1UP! 🍄', 'HIGH SCORE: 999,990 PTS 🏆', 'BONUS STAGE UNLOCKED! 👾'],
    burstIcons: ['🪙', '⭐', '🍄', '👾'],
    special: 'arcade_1up'
  },
  defaultCardTitles: {
    bio: 'PLAYER 1 STATS',
    music: '8-BIT CHIPTUNE JUKEBOX',
    friends: 'CO-OP PARTY',
    hobbies: 'SIDE QUESTS',
    movies: 'CUTSCENE REEL',
    books: 'STRATEGY GUIDES',
    steam: 'HIGH SCORE TABLE'
  }
};
