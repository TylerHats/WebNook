import { ThemeDefinition } from '../types';

export const win9xTheme: ThemeDefinition = {
  id: 'win9x',
  name: 'Win9X Classic',
  category: 'retro',
  description: 'Classic 90s teal desktop with animated file transfers, bevels, cursor trails & retro chimes',
  badge: '💻',
  palette: {
    bg: '#008080',
    cardBg: '#c0c0c0',
    accent: '#000080',
    text: '#000000',
    border: '#ffffff'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-win9x',
  previewStyle: {
    fontFamily: "'MS Sans Serif', Tahoma, sans-serif",
    borderRadius: '0px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#ffffff',
    headerBg: 'linear-gradient(90deg, #000080 0%, #1084d0 100%)',
    cardBg: '#c0c0c0',
    badge: '💻',
    decorIcons: ['💻', '🗑️']
  },
  scene: 'win9x-desktop',
  cursor: {
    preset: 'win9x-arrow',
    trail: 'win9x-ghosts',
    trailColor: '#ffffff',
    trailSecondaryColor: '#000000',
    trailDensity: 'high'
  },
  clickBurst: {
    style: 'win9x-spark',
    color: '#000080',
    secondaryColor: '#ffffff'
  },
  sound: {
    click: { kind: 'preset', presetName: 'win9xClick' },
    guestbook: { kind: 'preset', presetName: 'win9xGuestbook' },
    easterEgg: { kind: 'preset', presetName: 'win9xTada' }
  },
  easterEgg: {
    buttonStyle: 'win9x',
    charm: '💾',
    hint: 'Run C:\\WINDOWS\\TADA.EXE',
    messages: [
      'C:\\TADA.WAV played successfully! 🎺',
      '640K ought to be enough for anybody 💾',
      'Dial-up connected @ 56.6 kbps! ☎️'
    ],
    burstIcons: ['💾', '💿', '🪟', '☎️', '🕹️'],
    special: 'win9x_cascade'
  },
  defaultCardTitles: {
    bio: '[BIO.TXT]',
    music: '[AUDIO_PLAYER.EXE]',
    movies: '[CINEMA.MPG]',
    hobbies: '[PASSIONS.LOG]',
    friends: '[TOP_FRIENDS.DLL]',
    books: '[LIBRARY.DOC]',
    steam: '[STEAM_GAMES.EXE]',
    guestbook: '[GUESTBOOK.HTM]'
  }
};
