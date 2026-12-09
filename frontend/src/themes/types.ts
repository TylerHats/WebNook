export type ThemeCategory = 'general' | 'retro' | 'cute_cozy' | 'futuristic' | 'seasonal';

export interface ThemePalette {
  bg: string;
  cardBg: string;
  accent: string;
  text: string;
  border: string;
}

export interface ThemePreviewStyle {
  fontFamily?: string;
  borderRadius?: string;
  borderStyle?: string;
  borderWidth?: string;
  borderColor?: string;
  headerBg?: string;
  cardBg?: string;
  accentGlow?: string;
  badge?: string;
  decorIcons?: string[];
}

export type CursorPresetId =
  | 'default'
  | 'win9x-arrow'
  | 'prism-drop'
  | 'liquid-orb'
  | 'fountain-nib'
  | 'deco-diamond'
  | 'gamer-pointer'
  | 'material-dot'
  | 'crt-block'
  | 'vhs-arrow'
  | 'aero-glass'
  | 'pixel-sword'
  | 'fluent-arrow'
  | 'cat-paw'
  | 'leaf-quill'
  | 'strawberry-pip'
  | 'cloud-sparkle'
  | 'star-wand'
  | 'pastel-heart'
  | 'coffee-bean'
  | 'moon-crescent'
  | 'neon-crosshair'
  | 'synth-triangle'
  | 'orbital-reticle'
  | 'abyss-jelly'
  | 'snowflake-gem'
  | 'holly-star'
  | 'dreidel-star'
  | 'cupid-arrow'
  | 'gold-brush'
  | 'sparkler-tip'
  | 'bat-pointer'
  | 'sakura-petal'
  | 'sun-shell'
  | 'maple-leaf';

export type CursorTrailType =
  | 'none'
  | 'win9x-ghosts'
  | 'sparkle-dust'
  | 'neon-ribbon'
  | 'pixel-blocks'
  | 'water-ripples'
  | 'ink-dots'
  | 'botanical-motes'
  | 'ember-sparks'
  | 'soft-halo';

export interface ThemeCursorConfig {
  preset: CursorPresetId;
  trail: CursorTrailType;
  trailColor: string;
  trailSecondaryColor?: string;
  trailDensity?: 'low' | 'medium' | 'high';
}

export type AmbientSceneType =
  | 'win9x-desktop'
  | 'christmas-fairy-lights'
  | 'greenhouse-sunbeams'
  | 'glassmorphism-prisms'
  | 'nordic-editorial'
  | 'obsidian-deco'
  | 'discord-pulse'
  | 'liquid-glass-caustics'
  | 'material-shapes'
  | 'crt-matrix-terminal'
  | 'vhs-mallwave'
  | 'frutiger-aero-aquarium'
  | 'pixel-arcade-invaders'
  | 'win11-mica-waves'
  | 'cat-cafe-cozy'
  | 'bakery-patisserie'
  | 'cloud-dream-sky'
  | 'magical-girl-prism'
  | 'pastel-y2k'
  | 'coffee-roastery'
  | 'velvet-celestial'
  | 'cyberpunk-rain'
  | 'synthwave-horizon'
  | 'deep-space-warp'
  | 'abyss-bioluminescence'
  | 'winter-aurora'
  | 'hanukkah-menorah'
  | 'valentines-bokeh'
  | 'lunar-lanterns'
  | 'fireworks-sky'
  | 'halloween-moonlit'
  | 'spring-blossom'
  | 'summer-tide'
  | 'autumn-breeze';

export type ClickBurstStyle =
  | 'ring'
  | 'particles'
  | 'star-burst'
  | 'bubbles'
  | 'hearts'
  | 'petals'
  | 'pixels'
  | 'paw-stamp'
  | 'coin-pop'
  | 'win9x-spark'
  | 'glitch-slice';

export interface ThemeClickBurstConfig {
  style: ClickBurstStyle;
  color: string;
  secondaryColor?: string;
  icon?: string;
}

export interface SoundSynthSpec {
  kind: 'tone' | 'sequence' | 'chord' | 'noise_burst' | 'sweep' | 'preset';
  presetName?: string;
  waveform?: OscillatorType;
  notes?: number[];
  startFreq?: number;
  endFreq?: number;
  duration?: number;
  spacing?: number;
  volume?: number;
  filterFreq?: number;
  detune?: number;
}

export interface ThemeSoundRecipe {
  click: SoundSynthSpec;
  guestbook: SoundSynthSpec;
  easterEgg: SoundSynthSpec;
  clickRareEvent?: {
    chance: number;
    eventName: string;
    synth: SoundSynthSpec;
  };
  ambientEvent?: 'cyber_spark' | 'firework_burst';
}

export type EggSpecial =
  | 'win9x_cascade'
  | 'cat_walk'
  | 'fish_swim'
  | 'rainbow_arc'
  | 'bat_flock'
  | 'firework_finale'
  | 'cyber_overclock'
  | 'double_meteor'
  | 'petal_gust'
  | 'snow_flurry'
  | 'prism_wave'
  | 'sunbeam_bloom'
  | 'ink_flourish'
  | 'deco_shimmer'
  | 'voice_pulse'
  | 'material_pop'
  | 'crt_reboot'
  | 'vhs_rewind'
  | 'arcade_1up'
  | 'sugar_flurry'
  | 'steam_burst'
  | 'synth_overdrive';

export interface ThemeEasterEggConfig {
  charm: string;
  hint: string;
  messages: string[];
  burstIcons: string[];
  special?: EggSpecial;
  buttonStyle?: 'round' | 'win9x';
}

export interface ThemeDefinition {
  id: string;
  name: string;
  category: ThemeCategory;
  description: string;
  badge?: string;
  palette: ThemePalette;
  supportsSounds: boolean;
  supportsAnimations: boolean;
  cssClass: string;
  previewStyle: ThemePreviewStyle;
  scene: AmbientSceneType;
  cursor: ThemeCursorConfig;
  clickBurst: ThemeClickBurstConfig;
  sound: ThemeSoundRecipe;
  easterEgg: ThemeEasterEggConfig;
  defaultCardTitles?: Record<string, string>;
}

export interface CategoryInfo {
  id: ThemeCategory;
  label: string;
  icon: string;
  description: string;
}
