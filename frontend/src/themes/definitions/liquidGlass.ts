import { ThemeDefinition } from '../types';

export const liquidGlassTheme: ThemeDefinition = {
  id: 'liquid-glass',
  name: 'Liquid Crystal Glass',
  category: 'general',
  description: 'Ultra-pure glossy liquid glassmorphism with iridescent specular highlights & ripple pops',
  badge: '💧',
  palette: {
    bg: '#050814',
    cardBg: 'rgba(255, 255, 255, 0.08)',
    accent: '#38bdf8',
    text: '#ffffff',
    border: 'rgba(255, 255, 255, 0.25)'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-liquid-glass',
  previewStyle: {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
    borderRadius: '24px',
    borderStyle: 'solid',
    borderWidth: '1.5px',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    headerBg: 'linear-gradient(135deg, rgba(56, 189, 248, 0.4) 0%, rgba(192, 132, 252, 0.4) 100%)',
    cardBg: 'rgba(255, 255, 255, 0.12)',
    accentGlow: '0 12px 40px rgba(56, 189, 248, 0.5)',
    badge: '💧',
    decorIcons: ['💧', '✨', '🔮']
  },
  scene: 'liquid-glass-caustics',
  cursor: {
    preset: 'liquid-orb',
    trail: 'water-ripples',
    trailColor: 'rgba(56, 189, 248, 0.65)',
    trailSecondaryColor: 'rgba(192, 132, 252, 0.55)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'bubbles',
    color: '#38bdf8',
    secondaryColor: '#c084fc'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 450, endFreq: 900, duration: 0.07, volume: 0.12 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [440, 587.33, 739.99, 880, 1174.66], duration: 0.26, spacing: 0.04, volume: 0.085 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [440, 587.33, 739.99, 880, 1174.66], duration: 0.26, spacing: 0.04, volume: 0.085 }
  },
  easterEgg: {
    charm: '🔮',
    hint: 'Disturb the liquid lens',
    messages: ['Tidal lens ripple sent 🌊', 'Pure optical refraction engaged 🔮', 'Bioluminescent droplet echo 💧'],
    burstIcons: ['💧', '🔮', '🫧', '✨'],
    special: 'prism_wave'
  }
};
