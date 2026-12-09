import { ThemeDefinition } from '../types';

export const glassmorphismTheme: ThemeDefinition = {
  id: 'glassmorphism',
  name: 'Modern Glass',
  category: 'general',
  description: 'Frosted glass with dark blurred backdrops and sleek indigo glows',
  badge: '✨',
  palette: {
    bg: '#12131C',
    cardBg: 'rgba(255, 255, 255, 0.06)',
    accent: '#6366f1',
    text: '#ffffff',
    border: 'rgba(255, 255, 255, 0.14)'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-glassmorphism',
  previewStyle: {
    fontFamily: "'Outfit', sans-serif",
    borderRadius: '20px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: 'rgba(255, 255, 255, 0.2)',
    headerBg: 'linear-gradient(135deg, rgba(99, 102, 241, 0.3), rgba(168, 85, 247, 0.2))',
    cardBg: 'rgba(255, 255, 255, 0.08)',
    accentGlow: '0 4px 15px rgba(99, 102, 241, 0.4)',
    badge: '✨'
  },
  scene: 'glassmorphism-prisms',
  cursor: {
    preset: 'prism-drop',
    trail: 'soft-halo',
    trailColor: 'rgba(129, 140, 248, 0.5)',
    trailSecondaryColor: 'rgba(56, 189, 248, 0.35)',
    trailDensity: 'low'
  },
  clickBurst: {
    style: 'ring',
    color: '#818cf8',
    secondaryColor: '#38bdf8'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [880, 1318.5], duration: 0.14, spacing: 0.02, volume: 0.075 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [523.25, 659.25, 783.99, 1046.5], duration: 0.28, spacing: 0.045, volume: 0.08 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [523.25, 659.25, 783.99, 1046.5], duration: 0.28, spacing: 0.045, volume: 0.08 }
  },
  easterEgg: {
    charm: '💠',
    hint: 'Tap the prism crystal',
    messages: ['Prism refracted into soft aurora!', 'Crystal resonance tuned ✨', 'Clear glass, cozy vibes 💠'],
    burstIcons: ['💎', '✨', '💠', '🔮'],
    special: 'prism_wave'
  }
};
