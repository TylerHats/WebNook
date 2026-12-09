import { ThemeDefinition, CategoryInfo, ThemeCategory } from './types';
import { glassmorphismTheme } from './definitions/glassmorphism';
import { win9xTheme } from './definitions/win9x';
import { frutigerAeroTheme } from './definitions/frutigerAero';
import { catCafeTheme } from './definitions/catCafe';
import { cloudDreamTheme } from './definitions/cloudDream';
import { pixelArcadeTheme } from './definitions/pixelArcade';
import { magicalGirlTheme } from './definitions/magicalGirl';
import { synthwaveTheme } from './definitions/synthwave';
import { cyberpunkTheme } from './definitions/cyberpunk';
import { pastelTheme } from './definitions/pastel';
import { coffeeTheme } from './definitions/coffee';
import { velvetTheme } from './definitions/velvet';
import { seasonalWinterTheme } from './definitions/seasonalWinter';
import { christmasTheme } from './definitions/christmas';
import { hanukkahTheme } from './definitions/hanukkah';
import { halloweenTheme } from './definitions/halloween';
import { springTheme } from './definitions/spring';
import { summerTheme } from './definitions/summer';
import { autumnTheme } from './definitions/autumn';
import { win11Theme } from './definitions/win11';
import { discordTheme } from './definitions/discord';
import { liquidGlassTheme } from './definitions/liquidGlass';
import { materialExpressiveTheme } from './definitions/materialExpressive';
import { nordicPaperTheme } from './definitions/nordicPaper';
import { obsidianGoldTheme } from './definitions/obsidianGold';
import { crtTerminalTheme } from './definitions/crtTerminal';
import { vaporMallTheme } from './definitions/vaporMall';
import { botanicalGreenhouseTheme } from './definitions/botanicalGreenhouse';
import { cottageBakeryTheme } from './definitions/cottageBakery';
import { deepSpaceTheme } from './definitions/deepSpace';
import { bioluminescentAbyssTheme } from './definitions/bioluminescentAbyss';
import { valentinesTheme } from './definitions/valentines';
import { lunarNewYearTheme } from './definitions/lunarNewYear';
import { newYearFireworksTheme } from './definitions/newYearFireworks';

export const THEME_CATEGORIES: CategoryInfo[] = [
  {
    id: 'general',
    label: 'General',
    icon: '✨',
    description: 'Clean glass, Nordic editorial paper, Art Deco noir, & Material UI baselines'
  },
  {
    id: 'retro',
    label: 'Retro',
    icon: '📼',
    description: '90s OS desktops, phosphor CRT terminals, VHS mallwave, arcade pixels & aero glass'
  },
  {
    id: 'cute_cozy',
    label: 'Cute & Cozy',
    icon: '🐾',
    description: 'Cat cafes, botanical greenhouses, strawberry bakeries, fluffy clouds & magical kawaii'
  },
  {
    id: 'futuristic',
    label: 'Futuristic',
    icon: '⚡',
    description: 'Cyberpunk neon grids, synthwave outrun, orbital starfields & bioluminescent abyss'
  },
  {
    id: 'seasonal',
    label: 'Seasonal',
    icon: '❄️',
    description: 'Valentine, Lunar New Year, Midnight Fireworks, Christmas, Hanukkah, Halloween & 4 seasons'
  }
];

export const ALL_THEMES: ThemeDefinition[] = [
  glassmorphismTheme,
  nordicPaperTheme,
  obsidianGoldTheme,
  win9xTheme,
  win11Theme,
  discordTheme,
  liquidGlassTheme,
  materialExpressiveTheme,
  frutigerAeroTheme,
  crtTerminalTheme,
  vaporMallTheme,
  catCafeTheme,
  cloudDreamTheme,
  botanicalGreenhouseTheme,
  cottageBakeryTheme,
  pixelArcadeTheme,
  magicalGirlTheme,
  synthwaveTheme,
  cyberpunkTheme,
  deepSpaceTheme,
  bioluminescentAbyssTheme,
  pastelTheme,
  coffeeTheme,
  velvetTheme,
  seasonalWinterTheme,
  christmasTheme,
  hanukkahTheme,
  valentinesTheme,
  lunarNewYearTheme,
  newYearFireworksTheme,
  halloweenTheme,
  springTheme,
  summerTheme,
  autumnTheme
];

export const getThemeById = (id: string): ThemeDefinition => {
  const norm = (id || '').toLowerCase().trim().replace(/^theme-/, '');
  if (norm === 'win98' || norm === 'win95' || norm === 'win9x') return win9xTheme;
  if (norm === 'fluent-eleven') return win11Theme;
  if (norm === 'vibecord') return discordTheme;
  return ALL_THEMES.find(t => t.id.toLowerCase() === norm) || glassmorphismTheme;
};

export const getThemesByCategory = (category: ThemeCategory): ThemeDefinition[] => {
  return ALL_THEMES.filter(t => t.category === category);
};

export const getCategoryForTheme = (themeId: string): ThemeCategory => {
  const theme = getThemeById(themeId);
  return theme ? theme.category : 'general';
};
