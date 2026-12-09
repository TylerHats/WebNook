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
  soundPreset: 'none',
  animationPreset: 'none',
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
