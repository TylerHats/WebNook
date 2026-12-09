import { ThemeDefinition } from '../types';

export const pastelTheme: ThemeDefinition = {
  id: 'pastel',
  name: 'Y2K Retro Pastel',
  category: 'cute_cozy',
  description: 'Warm soft pinks and playful pastel accents with rounded bubbly borders',
  badge: '🎀',
  palette: {
    bg: '#fef2f2',
    cardBg: '#ffffff',
    accent: '#ec4899',
    text: '#1f2937',
    border: '#f472b6'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-pastel',
  previewStyle: {
    borderRadius: '24px',
    borderStyle: 'dashed',
    borderWidth: '2px',
    borderColor: '#f472b6',
    headerBg: 'linear-gradient(135deg, #fbcfe8 0%, #f472b6 100%)',
    cardBg: '#ffffff',
    badge: '🎀'
  },
  scene: 'pastel-y2k',
  cursor: {
    preset: 'pastel-heart',
    trail: 'sparkle-dust',
    trailColor: 'rgba(244, 114, 182, 0.72)',
    trailSecondaryColor: 'rgba(167, 139, 250, 0.6)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'hearts',
    color: '#ec4899',
    secondaryColor: '#f9a8d4'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 750, endFreq: 380, duration: 0.05, volume: 0.12 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [783.99, 987.77, 1174.66, 987.77], duration: 0.18, spacing: 0.05, volume: 0.09 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [783.99, 987.77, 1174.66, 987.77], duration: 0.18, spacing: 0.05, volume: 0.09 }
  },
  easterEgg: {
    charm: '🎀',
    hint: 'Open Y2K charm bracelet',
    messages: ['Unlocked secret Lisa-style sticker sheet! 🦋', 'Y2K flip-phone bedazzled 📱', 'Sweet pastel sparkles topped up 🎀'],
    burstIcons: ['🎀', '💖', '🦋', '✨'],
    special: 'petal_gust'
  }
};
