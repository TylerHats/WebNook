import { ThemeDefinition } from '../types';

export const crtTerminalTheme: ThemeDefinition = {
  id: 'crt-terminal',
  name: 'Phosphor Terminal',
  category: 'retro',
  description: 'Authentic 1980s P1 emerald phosphor CRT terminal with scan beam and keystroke clicks',
  badge: '🖥️',
  palette: {
    bg: '#050b06',
    cardBg: 'rgba(7, 20, 10, 0.92)',
    accent: '#33ff66',
    text: '#7dff9b',
    border: '#1f7a38'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-crt-terminal',
  previewStyle: {
    fontFamily: "'VT323', 'JetBrains Mono', monospace",
    borderRadius: '2px',
    borderStyle: 'solid',
    borderWidth: '1px',
    borderColor: '#33ff66',
    headerBg: 'linear-gradient(90deg, #072911 0%, #0d451d 100%)',
    cardBg: 'rgba(5, 16, 8, 0.96)',
    accentGlow: '0 0 14px rgba(51, 255, 102, 0.45)',
    badge: '🖥️',
    decorIcons: ['💾', '>_', '📟']
  },
  scene: 'crt-matrix-terminal',
  cursor: {
    preset: 'crt-block',
    trail: 'pixel-blocks',
    trailColor: 'rgba(51, 255, 102, 0.65)',
    trailSecondaryColor: 'rgba(125, 255, 155, 0.35)',
    trailDensity: 'medium'
  },
  clickBurst: {
    style: 'pixels',
    color: '#33ff66',
    secondaryColor: '#bbf7d0'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'square', startFreq: 1450, endFreq: 520, duration: 0.025, volume: 0.07 },
    guestbook: { kind: 'sequence', waveform: 'square', notes: [880, 1320], duration: 0.075, spacing: 0.08, volume: 0.06 },
    easterEgg: { kind: 'sequence', waveform: 'square', notes: [880, 1320], duration: 0.075, spacing: 0.08, volume: 0.06 }
  },
  easterEgg: {
    charm: '📟',
    hint: 'Execute sysctl_ping()',
    messages: ['> ROOT SHELL GRANTED // WELCOME_SYSOP', '> PHOSPHOR REFRESH: 60Hz LOCKED', '> ALL DAEMONS GREEN [200 OK]'],
    burstIcons: ['🖥️', '💾', '📟', '⚡'],
    special: 'crt_reboot'
  },
  defaultCardTitles: {
    bio: 'README.TXT // SYSOP',
    music: 'MOD_PLAYER.EXE',
    friends: '/ETC/PEERS',
    hobbies: 'CRON_PROCESSES',
    movies: 'ASCII_CINEMA.DAT',
    books: 'MAN_PAGES.ARCHIVE',
    steam: 'MAINFRAME_GAMES'
  }
};
