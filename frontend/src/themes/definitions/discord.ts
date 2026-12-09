import { ThemeDefinition } from '../types';

export const discordTheme: ThemeDefinition = {
  id: 'discord',
  name: 'Gamer Dark',
  category: 'general',
  description: 'Dark charcoal chat interface with iconic Blurple accents & gamer ping notification audio',
  badge: '💬',
  palette: {
    bg: '#1e1f22',
    cardBg: '#2b2d31',
    accent: '#5865f2',
    text: '#f2f3f5',
    border: '#383a40'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-discord',
  previewStyle: {
    fontFamily: "'gg sans', 'Noto Sans', sans-serif",
    borderRadius: '12px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#383a40',
    headerBg: '#2b2d31',
    cardBg: '#2b2d31',
    accentGlow: '0 4px 20px rgba(88, 101, 242, 0.4)',
    badge: '💬',
    decorIcons: ['💬', '🟢', '🎮']
  },
  scene: 'discord-pulse',
  cursor: {
    preset: 'gamer-pointer',
    trail: 'pixel-blocks',
    trailColor: 'rgba(88, 101, 242, 0.65)',
    trailSecondaryColor: 'rgba(34, 197, 94, 0.55)',
    trailDensity: 'low'
  },
  clickBurst: {
    style: 'particles',
    color: '#5865f2',
    secondaryColor: '#22c55e'
  },
  sound: {
    click: { kind: 'sequence', waveform: 'sine', notes: [440, 880], duration: 0.12, spacing: 0.06, volume: 0.12 },
    guestbook: { kind: 'sequence', waveform: 'sine', notes: [392, 523.25, 659.25], duration: 0.18, spacing: 0.055, volume: 0.09 },
    easterEgg: { kind: 'sequence', waveform: 'sine', notes: [392, 523.25, 659.25], duration: 0.18, spacing: 0.055, volume: 0.09 }
  },
  easterEgg: {
    charm: '🎮',
    hint: 'Join the voice lobby',
    messages: ['Player joined #chill-vc 🎙️', 'Achievement unlocked: Cozy Lurker 🏆', 'GG! Status set to Vibing 🟢'],
    burstIcons: ['🎮', '🎙️', '⚡', '🟢'],
    special: 'voice_pulse'
  },
  defaultCardTitles: {
    bio: '#about-me',
    music: '#music-lounge',
    movies: '#movie-night',
    hobbies: '#hobbies-chat',
    friends: '#top-friends',
    books: '#reading-nook',
    steam: '#steam-showcase',
    guestbook: '#guestbook-messages'
  }
};
