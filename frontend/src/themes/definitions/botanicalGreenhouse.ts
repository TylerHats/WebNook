import { ThemeDefinition } from '../types';

export const botanicalGreenhouseTheme: ThemeDefinition = {
  id: 'botanical-greenhouse',
  name: 'Mossy Greenhouse',
  category: 'cute_cozy',
  description: 'Sun-dappled conservatory greens, warm honeydew light beams and drifting forest dust motes',
  badge: '🌿',
  palette: {
    bg: '#101f17',
    cardBg: 'rgba(22, 42, 31, 0.88)',
    accent: '#6ee7b7',
    text: '#ecfdf5',
    border: '#4d7c5f'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-botanical-greenhouse',
  previewStyle: {
    fontFamily: "'Fredoka', 'Outfit', sans-serif",
    borderRadius: '20px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#4d7c5f',
    headerBg: 'linear-gradient(135deg, #1b4332 0%, #2d6a4f 100%)',
    cardBg: 'rgba(22, 42, 31, 0.92)',
    accentGlow: '0 0 16px rgba(110, 231, 183, 0.35)',
    badge: '🌿',
    decorIcons: ['🌿', '🪴', '✨']
  },
  scene: 'greenhouse-sunbeams',
  cursor: {
    preset: 'leaf-quill',
    trail: 'botanical-motes',
    trailColor: 'rgba(254, 240, 138, 0.65)',
    trailSecondaryColor: 'rgba(110, 231, 183, 0.5)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'petals',
    color: '#6ee7b7',
    secondaryColor: '#fef08a'
  },
  sound: {
    click: { kind: 'preset', presetName: 'greenhouseKalimba' },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [392, 493.88, 587.33, 783.99], duration: 0.24, spacing: 0.045, volume: 0.09 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [392, 493.88, 587.33, 783.99], duration: 0.24, spacing: 0.045, volume: 0.09 }
  },
  easterEgg: {
    charm: '🪴',
    hint: 'Mist the conservatory ferns',
    messages: ['Morning sunbeams warmed every leaf ☀️', 'Fireflies gathered around the conservatory 🌿', 'Fresh rain mist watered the monsteras 🪴'],
    burstIcons: ['🌿', '🪴', '✨', '🌱'],
    special: 'sunbeam_bloom'
  },
  defaultCardTitles: {
    bio: 'Garden Journal',
    music: 'Solarium Acoustics',
    friends: 'Gardeners Club',
    hobbies: 'Pressed Leaves & Tea',
    movies: 'Rainy Day Films',
    books: 'Field Herbarium',
    steam: 'Cozy Sprout Games'
  }
};
