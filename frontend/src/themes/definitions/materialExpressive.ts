import { ThemeDefinition } from '../types';

export const materialExpressiveTheme: ThemeDefinition = {
  id: 'material-expressive',
  name: 'Material You Expressive',
  category: 'general',
  description: 'Android Material 3 Expressive pill shapes, tonal pastel palettes & haptic pop feedback',
  badge: '🎨',
  palette: {
    bg: '#1c1b1f',
    cardBg: 'rgba(230, 225, 229, 0.08)',
    accent: '#d0bcff',
    text: '#e6e1e5',
    border: 'rgba(208, 188, 255, 0.3)'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-material-expressive',
  previewStyle: {
    fontFamily: "'Roboto Flex', 'Google Sans', sans-serif",
    borderRadius: '28px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: 'rgba(208, 188, 255, 0.35)',
    headerBg: 'linear-gradient(90deg, #d0bcff 0%, #ffb4ab 100%)',
    cardBg: 'rgba(230, 225, 229, 0.12)',
    accentGlow: '0 8px 24px rgba(208, 188, 255, 0.4)',
    badge: '🎨',
    decorIcons: ['🎨', '📱', '✨']
  },
  scene: 'material-shapes',
  cursor: {
    preset: 'material-dot',
    trail: 'soft-halo',
    trailColor: 'rgba(208, 188, 255, 0.55)',
    trailSecondaryColor: 'rgba(255, 180, 171, 0.45)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'particles',
    color: '#d0bcff',
    secondaryColor: '#ffb4ab'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'triangle', startFreq: 520, endFreq: 260, duration: 0.05, volume: 0.14 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [440, 554.37, 659.25, 880], duration: 0.22, spacing: 0.04, volume: 0.085 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [440, 554.37, 659.25, 880], duration: 0.22, spacing: 0.04, volume: 0.085 }
  },
  easterEgg: {
    charm: '🎨',
    hint: 'Remix dynamic palette',
    messages: ['Dynamic Material tokens remixed 🎨', 'Squircle bounce calibrated 💜', 'Expressive elevation boosted ✨'],
    burstIcons: ['🎨', '💜', '✨', '🟢'],
    special: 'material_pop'
  }
};
