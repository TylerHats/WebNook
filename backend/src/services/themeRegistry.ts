export interface BackendThemeMeta {
  id: string;
  name: string;
  category: string;
  description: string;
  badge?: string;
  supportsSounds: boolean;
  supportsAnimations: boolean;
}

export const BACKEND_THEME_CATEGORIES = [
  { id: 'general', label: 'General', icon: '✨' },
  { id: 'retro', label: 'Retro', icon: '📼' },
  { id: 'cute_cozy', label: 'Cute & Cozy', icon: '🐾' },
  { id: 'futuristic', label: 'Futuristic', icon: '⚡' },
  { id: 'seasonal', label: 'Seasonal', icon: '❄️' }
];

export const BACKEND_THEMES: BackendThemeMeta[] = [
  { id: 'glassmorphism', name: 'Modern Glass', category: 'general', description: 'Frosted glass with dark blurred backdrops', badge: '✨', supportsSounds: true, supportsAnimations: true },
  { id: 'nordic-paper', name: 'Nordic Editorial', category: 'general', description: 'Warm archival book paper, clean editorial rules and burnt-sienna terracotta accents', badge: '📰', supportsSounds: true, supportsAnimations: true },
  { id: 'obsidian-gold', name: 'Art Deco Noir', category: 'general', description: 'Roaring 20s gilded obsidian, brass filigree framing and warm ivory typography', badge: '🏛️', supportsSounds: true, supportsAnimations: true },
  { id: 'win9x', name: 'Win9X Classic', category: 'retro', description: 'Classic 90s teal desktop with animated file transfers & bevels', badge: '💻', supportsSounds: true, supportsAnimations: true },
  { id: 'frutiger-aero', name: 'Frutiger Aero (Win 7)', category: 'retro', description: 'Glossy Windows 7 glass with aqua blue sky gradients', badge: '💧', supportsSounds: true, supportsAnimations: true },
  { id: 'crt-terminal', name: 'Phosphor Terminal', category: 'retro', description: 'Authentic 1980s P1 emerald phosphor CRT terminal with scan beam and keystroke clicks', badge: '🖥️', supportsSounds: true, supportsAnimations: true },
  { id: 'vapor-mall', name: '90s VHS Mallwave', category: 'retro', description: 'Dreamy VHS twilight plum, seafoam arcade chrome and soft neon coral highlights', badge: '📼', supportsSounds: true, supportsAnimations: true },
  { id: 'pixel-arcade', name: '8-Bit Pixel Arcade', category: 'retro', description: 'Blocky 3D offset pixel borders with retro arcade bleeps', badge: '👾', supportsSounds: true, supportsAnimations: true },
  { id: 'cat-cafe', name: 'Cozy Cat Café', category: 'cute_cozy', description: 'Warm peach & cream with dashed pink borders & paw prints', badge: '🐾', supportsSounds: true, supportsAnimations: true },
  { id: 'cloud-dream', name: 'Fluffy Cloud Dream', category: 'cute_cozy', description: 'Organic bubbly cloud corners with sky blue gradient', badge: '☁️', supportsSounds: true, supportsAnimations: true },
  { id: 'botanical-greenhouse', name: 'Mossy Greenhouse', category: 'cute_cozy', description: 'Sun-dappled conservatory greens, warm honeydew light beams and drifting forest dust motes', badge: '🌿', supportsSounds: true, supportsAnimations: true },
  { id: 'cottage-bakery', name: 'Strawberry Bakery', category: 'cute_cozy', description: 'Warm vanilla cream gingham, strawberry jam accents and sweet patisserie recipe cards', badge: '🍓', supportsSounds: true, supportsAnimations: true },
  { id: 'magical-girl', name: 'Magical Girl Kawaii', category: 'cute_cozy', description: 'Pastel pink & gold scalloped borders with star sparkles', badge: '✨', supportsSounds: true, supportsAnimations: true },
  { id: 'pastel', name: 'Y2K Retro Pastel', category: 'cute_cozy', description: 'Warm soft pinks and playful pastel accents', badge: '🎀', supportsSounds: true, supportsAnimations: true },
  { id: 'coffee', name: 'Cozy Coffee', category: 'cute_cozy', description: 'Warm amber tones and dark roasts', badge: '☕', supportsSounds: true, supportsAnimations: true },
  { id: 'velvet', name: 'Midnight Velvet', category: 'cute_cozy', description: 'Deep violet, plum and glowing amethysts', badge: '🌙', supportsSounds: true, supportsAnimations: true },
  { id: 'synthwave', name: 'Synthwave Neon', category: 'futuristic', description: 'Neon magenta glow with synthwave purples', badge: '🌆', supportsSounds: true, supportsAnimations: true },
  { id: 'cyberpunk', name: 'Cyberpunk Y2K', category: 'futuristic', description: 'Neon laser sweep borders & electric spark pulses', badge: '⚡', supportsSounds: true, supportsAnimations: true },
  { id: 'deep-space', name: 'Orbital Nebula', category: 'futuristic', description: 'Deep-space observatory HUD with twinkling constellations, ringed planet & shooting stars', badge: '🪐', supportsSounds: true, supportsAnimations: true },
  { id: 'bioluminescent-abyss', name: 'Bioluminescent Reef', category: 'futuristic', description: 'Deep ocean twilight trench with glowing drifting jellyfish, sonar pings and neon plankton', badge: '🪼', supportsSounds: true, supportsAnimations: true },
  { id: 'seasonal-winter', name: 'Winter Wonderland', category: 'seasonal', description: 'Cozy frosty ice blues & snowy white cards', badge: '❄️', supportsSounds: true, supportsAnimations: true },
  { id: 'christmas', name: 'Cozy Christmas Eve', category: 'seasonal', description: 'Festive pine green & holly red with snowy frosted panels & sleigh bell sounds', badge: '🎄', supportsSounds: true, supportsAnimations: true },
  { id: 'hanukkah', name: 'Festival of Lights (Hanukkah)', category: 'seasonal', description: 'Royal sapphire blue & metallic gold shimmer with glowing Menorah spark chimes', badge: '🕎', supportsSounds: true, supportsAnimations: true },
  { id: 'valentines', name: 'Velvet Valentine', category: 'seasonal', description: 'Romantic rose velvet, champagne satin borders, drifting love notes & delicate harp plucks', badge: '💘', supportsSounds: true, supportsAnimations: true },
  { id: 'lunar-new-year', name: 'Lunar Lantern Festival', category: 'seasonal', description: 'Imperial crimson lacquer, radiant lantern gold trim, swaying lanterns & pentatonic guzheng', badge: '🏮', supportsSounds: true, supportsAnimations: true },
  { id: 'new-year-fireworks', name: 'Midnight Fireworks', category: 'seasonal', description: 'Midnight sapphire celebration sky with bursting firework showers and champagne sparkles', badge: '🎆', supportsSounds: true, supportsAnimations: true },
  { id: 'halloween', name: 'Spooky Halloween Night', category: 'seasonal', description: 'Midnight obsidian & pumpkin orange with eerie violet glow & haunting synth creaks', badge: '🎃', supportsSounds: true, supportsAnimations: true },
  { id: 'spring', name: 'Spring Blossom', category: 'seasonal', description: 'Sakura blossom pink & meadow green with floating petals & windchime audio', badge: '🌸', supportsSounds: true, supportsAnimations: true },
  { id: 'summer', name: 'Tropical Summer Sun', category: 'seasonal', description: 'Ocean turquoise & warm golden sand with sunburst reflections & tropical wave surge', badge: '☀️', supportsSounds: true, supportsAnimations: true },
  { id: 'autumn', name: 'Autumn Harvest & Leaves', category: 'seasonal', description: 'Deep maple crimson, burnt orange & amber with falling leaves & leaf rustle acoustic clicks', badge: '🍁', supportsSounds: true, supportsAnimations: true },
  { id: 'win11', name: 'Fluent OS', category: 'retro', description: 'Mica translucent slate panels, soft rounded 16px corners & Fluent UI startup chime', badge: '🪟', supportsSounds: true, supportsAnimations: true },
  { id: 'discord', name: 'Gamer Dark', category: 'general', description: 'Dark charcoal chat interface with iconic Blurple accents & gamer ping notification audio', badge: '💬', supportsSounds: true, supportsAnimations: true },
  { id: 'liquid-glass', name: 'Liquid Crystal Glass', category: 'general', description: 'Ultra-pure glossy liquid glassmorphism with iridescent specular highlights & ripple pops', badge: '💧', supportsSounds: true, supportsAnimations: true },
  { id: 'material-expressive', name: 'Material You Expressive', category: 'general', description: 'Android Material 3 Expressive pill shapes, tonal pastel palettes & haptic pop feedback', badge: '🎨', supportsSounds: true, supportsAnimations: true }
];
