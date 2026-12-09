import React, { useState, useEffect, useRef } from 'react';
import { playCyberpunkSparkBurst, playFireworkBurst, playThemeSound } from '../../utils/themeSoundEngine';

interface ThemeAnimationOverlayProps {
  theme: string;
  soundsEnabled?: boolean;
}

interface DriftParticle {
  icon: string;
  left: string;
  size: string;
  speed: string;
  delay: string;
}

interface PositionedIcon {
  icon: string;
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  opacity: number;
  size: string;
  anim: string;
}

const DRIFT_THEMES: Record<string, { direction: 'up' | 'down'; opacity: number; items: DriftParticle[] }> = {
  christmas: {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '❄️', left: '5%', size: '1.2rem', speed: '8s', delay: '-1s' },
      { icon: '✨', left: '18%', size: '1.5rem', speed: '11s', delay: '-4s' },
      { icon: '❄️', left: '32%', size: '1.4rem', speed: '9s', delay: '-2.5s' },
      { icon: '🎄', left: '48%', size: '1.6rem', speed: '12s', delay: '-5.5s' },
      { icon: '❄️', left: '62%', size: '1.3rem', speed: '7.8s', delay: '-3s' },
      { icon: '🎁', left: '76%', size: '1.5rem', speed: '10.5s', delay: '-1.5s' },
      { icon: '❄️', left: '90%', size: '1.4rem', speed: '8.5s', delay: '-6s' }
    ]
  },
  hanukkah: {
    direction: 'up',
    opacity: 0.45,
    items: [
      { icon: '🕎', left: '10%', size: '1.6rem', speed: '9s', delay: '0s' },
      { icon: '✨', left: '30%', size: '1.3rem', speed: '7s', delay: '-3s' },
      { icon: '✡️', left: '50%', size: '1.5rem', speed: '11s', delay: '-1.5s' },
      { icon: '🕎', left: '70%', size: '1.6rem', speed: '8.5s', delay: '-5s' },
      { icon: '✨', left: '88%', size: '1.4rem', speed: '10s', delay: '-2s' }
    ]
  },
  halloween: {
    direction: 'up',
    opacity: 0.42,
    items: [
      { icon: '🎃', left: '8%', size: '1.6rem', speed: '10s', delay: '0s' },
      { icon: '🦇', left: '26%', size: '1.4rem', speed: '7.5s', delay: '-2s' },
      { icon: '👻', left: '46%', size: '1.7rem', speed: '11s', delay: '-4s' },
      { icon: '🎃', left: '68%', size: '1.5rem', speed: '8.5s', delay: '-1s' },
      { icon: '🦇', left: '86%', size: '1.4rem', speed: '9.5s', delay: '-3.5s' }
    ]
  },
  spring: {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '🌸', left: '6%', size: '1.4rem', speed: '8s', delay: '-0.5s' },
      { icon: '🦋', left: '24%', size: '1.3rem', speed: '10s', delay: '-3s' },
      { icon: '🌸', left: '44%', size: '1.5rem', speed: '7.5s', delay: '-1.8s' },
      { icon: '🌱', left: '65%', size: '1.2rem', speed: '9s', delay: '-4.2s' },
      { icon: '🌸', left: '84%', size: '1.4rem', speed: '8.2s', delay: '-2.2s' }
    ]
  },
  summer: {
    direction: 'up',
    opacity: 0.38,
    items: [
      { icon: '☀️', left: '12%', size: '1.7rem', speed: '11s', delay: '0s' },
      { icon: '🌊', left: '34%', size: '1.4rem', speed: '8.5s', delay: '-2.5s' },
      { icon: '🏝️', left: '56%', size: '1.6rem', speed: '10s', delay: '-5s' },
      { icon: '☀️', left: '80%', size: '1.5rem', speed: '9s', delay: '-1.5s' }
    ]
  },
  autumn: {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '🍁', left: '8%', size: '1.5rem', speed: '7.5s', delay: '-1s' },
      { icon: '🍂', left: '28%', size: '1.4rem', speed: '9.5s', delay: '-3.5s' },
      { icon: '🌾', left: '48%', size: '1.3rem', speed: '8s', delay: '-0.2s' },
      { icon: '🍁', left: '68%', size: '1.6rem', speed: '10s', delay: '-4s' },
      { icon: '🍂', left: '88%', size: '1.4rem', speed: '8.5s', delay: '-2s' }
    ]
  },
  'liquid-glass': {
    direction: 'up',
    opacity: 0.35,
    items: [
      { icon: '💧', left: '10%', size: '1.5rem', speed: '9s', delay: '0s' },
      { icon: '✨', left: '35%', size: '1.3rem', speed: '7.5s', delay: '-2s' },
      { icon: '🔮', left: '60%', size: '1.6rem', speed: '11s', delay: '-4s' },
      { icon: '💧', left: '85%', size: '1.4rem', speed: '8.5s', delay: '-1s' }
    ]
  },
  coffee: {
    direction: 'up',
    opacity: 0.36,
    items: [
      { icon: '☕', left: '10%', size: '1.6rem', speed: '9s', delay: '0s' },
      { icon: '💨', left: '24%', size: '1.4rem', speed: '7s', delay: '-1.5s' },
      { icon: '🫘', left: '42%', size: '1.3rem', speed: '7.8s', delay: '-2.5s' },
      { icon: '🥐', left: '62%', size: '1.5rem', speed: '11s', delay: '-1s' },
      { icon: '💨', left: '84%', size: '1.45rem', speed: '8.2s', delay: '-3.5s' }
    ]
  },
  velvet: {
    direction: 'up',
    opacity: 0.42,
    items: [
      { icon: '🔮', left: '8%', size: '1.5rem', speed: '9s', delay: '0s' },
      { icon: '🌙', left: '30%', size: '1.7rem', speed: '12s', delay: '-3s' },
      { icon: '✨', left: '52%', size: '1.4rem', speed: '7.5s', delay: '-1.5s' },
      { icon: '🔮', left: '74%', size: '1.6rem', speed: '10s', delay: '-4.5s' },
      { icon: '🌙', left: '90%', size: '1.5rem', speed: '8.5s', delay: '-2s' }
    ]
  },
  pastel: {
    direction: 'up',
    opacity: 0.45,
    items: [
      { icon: '🎀', left: '12%', size: '1.5rem', speed: '8.5s', delay: '0s' },
      { icon: '💖', left: '34%', size: '1.4rem', speed: '10s', delay: '-2.5s' },
      { icon: '✨', left: '58%', size: '1.3rem', speed: '7.5s', delay: '-1s' },
      { icon: '🎀', left: '82%', size: '1.5rem', speed: '9s', delay: '-3.5s' }
    ]
  },
  'seasonal-winter': {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '❄️', left: '8%', size: '1.4rem', speed: '8.5s', delay: '-1s' },
      { icon: '🧊', left: '30%', size: '1.3rem', speed: '10s', delay: '-3.5s' },
      { icon: '❄️', left: '54%', size: '1.5rem', speed: '7.8s', delay: '-2s' },
      { icon: '✨', left: '76%', size: '1.4rem', speed: '9.2s', delay: '-4.8s' }
    ]
  },
  'nordic-paper': {
    direction: 'down',
    opacity: 0.28,
    items: [
      { icon: '🕊️', left: '10%', size: '1.3rem', speed: '11s', delay: '-1s' },
      { icon: '📄', left: '36%', size: '1.25rem', speed: '13s', delay: '-4s' },
      { icon: '🖋️', left: '66%', size: '1.3rem', speed: '12s', delay: '-2.5s' },
      { icon: '☕', left: '88%', size: '1.2rem', speed: '10.5s', delay: '-6s' }
    ]
  },
  'cottage-bakery': {
    direction: 'up',
    opacity: 0.42,
    items: [
      { icon: '🍓', left: '8%', size: '1.45rem', speed: '8.8s', delay: '-0.5s' },
      { icon: '🧁', left: '28%', size: '1.5rem', speed: '10.2s', delay: '-3.2s' },
      { icon: '🥐', left: '50%', size: '1.4rem', speed: '9.4s', delay: '-1.6s' },
      { icon: '🫖', left: '72%', size: '1.35rem', speed: '11.2s', delay: '-4.8s' },
      { icon: '🎀', left: '90%', size: '1.3rem', speed: '8.2s', delay: '-2.4s' }
    ]
  },
  valentines: {
    direction: 'up',
    opacity: 0.46,
    items: [
      { icon: '🌹', left: '8%', size: '1.5rem', speed: '9.5s', delay: '-1s' },
      { icon: '💌', left: '26%', size: '1.4rem', speed: '8.2s', delay: '-3.5s' },
      { icon: '💘', left: '48%', size: '1.6rem', speed: '11s', delay: '-2s' },
      { icon: '✨', left: '68%', size: '1.25rem', speed: '7.5s', delay: '-4.2s' },
      { icon: '🌹', left: '86%', size: '1.45rem', speed: '9s', delay: '-0.8s' }
    ]
  }
};

const FIREFLY_ORBS = [
  { top: '18%', left: '14%', size: '9px', speed: '4.5s', delay: '0s', color: '#fde047' },
  { top: '34%', left: '82%', size: '11px', speed: '5.2s', delay: '-1.4s', color: '#6ee7b7' },
  { top: '58%', left: '10%', size: '8px', speed: '4.8s', delay: '-2.6s', color: '#fde047' },
  { top: '72%', left: '88%', size: '10px', speed: '6s', delay: '-0.8s', color: '#a7f3d0' },
  { top: '26%', left: '54%', size: '7px', speed: '5.5s', delay: '-3.1s', color: '#fef08a' },
  { top: '84%', left: '32%', size: '9px', speed: '4.9s', delay: '-1.9s', color: '#6ee7b7' },
  { top: '12%', left: '72%', size: '8px', speed: '5.8s', delay: '-2.2s', color: '#fde047' },
  { top: '46%', left: '92%', size: '10px', speed: '4.4s', delay: '-0.4s', color: '#34d399' }
];

const SPACE_STARS = [
  { top: '8%', left: '12%', size: 2, delay: '0s' },
  { top: '14%', left: '34%', size: 3, delay: '-1.2s' },
  { top: '9%', left: '68%', size: 2, delay: '-0.6s' },
  { top: '21%', left: '89%', size: 3, delay: '-2.1s' },
  { top: '29%', left: '6%', size: 2, delay: '-1.8s' },
  { top: '38%', left: '93%', size: 2, delay: '-0.9s' },
  { top: '47%', left: '14%', size: 3, delay: '-2.7s' },
  { top: '54%', left: '84%', size: 2, delay: '-1.5s' },
  { top: '66%', left: '9%', size: 2, delay: '-0.3s' },
  { top: '74%', left: '91%', size: 3, delay: '-2.4s' },
  { top: '83%', left: '22%', size: 2, delay: '-1.1s' },
  { top: '88%', left: '74%', size: 3, delay: '-1.9s' },
  { top: '19%', left: '49%', size: 2, delay: '-0.5s' },
  { top: '61%', left: '44%', size: 2, delay: '-2.2s' }
];

const ABYSS_JELLIES = [
  { left: '9%', size: 44, speed: '13s', delay: '-1s', glow: '#00f5d4' },
  { left: '34%', size: 34, speed: '16s', delay: '-6s', glow: '#a855f7' },
  { left: '66%', size: 48, speed: '14.5s', delay: '-3.5s', glow: '#38bdf8' },
  { left: '86%', size: 38, speed: '12s', delay: '-8.2s', glow: '#00f5d4' }
];

  const CLICK_BURST_CONFIG: Record<string, { kind: 'ring' | 'emoji'; content?: string; color?: string }> = {
  'nordic-paper': { kind: 'ring', color: '#c2410c' },
  'botanical-greenhouse': { kind: 'emoji', content: '🌱' },
  'cottage-bakery': { kind: 'emoji', content: '🍓' },
  'bioluminescent-abyss': { kind: 'ring', color: '#00f5d4' },
  'liquid-glass': { kind: 'ring', color: '#38bdf8' },
  'magical-girl': { kind: 'emoji', content: '✨' },
  pastel: { kind: 'emoji', content: '🦋' },
  spring: { kind: 'emoji', content: '🌸' },
  summer: { kind: 'emoji', content: '🫧' },
  autumn: { kind: 'emoji', content: '🍁' },
  halloween: { kind: 'emoji', content: '🦇' },
  christmas: { kind: 'emoji', content: '❄️' },
  valentines: { kind: 'emoji', content: '💖' },
  'new-year-fireworks': { kind: 'emoji', content: '✨' }
};

type EggSpecial =
  | 'cat_walk'
  | 'fish_swim'
  | 'rainbow_arc'
  | 'bat_flock'
  | 'firework_finale'
  | 'cyber_overclock'
  | 'double_meteor'
  | 'petal_gust'
  | 'snow_flurry'
  | 'prism_wave';

interface EasterEggConfig {
  charm: string;
  hint: string;
  messages: string[];
  burstIcons: string[];
  special?: EggSpecial;
}

const EASTER_EGGS: Record<string, EasterEggConfig> = {
  glassmorphism: {
    charm: '💠',
    hint: 'Tap the prism crystal',
    messages: ['Prism refracted into soft aurora!', 'Crystal resonance tuned ✨', 'Clear glass, cozy vibes 💠'],
    burstIcons: ['💎', '✨', '💠', '🔮']
  },
  discord: {
    charm: '🎮',
    hint: 'Join the voice lobby',
    messages: ['Player joined #chill-vc 🎙️', 'Achievement unlocked: Cozy Lurker 🏆', 'GG! Status set to Vibing 🟢'],
    burstIcons: ['🎮', '🎙️', '⚡', '🟢']
  },
  win11: {
    charm: '🪟',
    hint: 'Mica glass chime',
    messages: ['Mica wallpaper bloom refreshed ✨', 'Rounded corners: maximally crisp 🪟', 'Smooth acrylic clarity active 💠'],
    burstIcons: ['🪟', '✨', '💠']
  },
  'liquid-glass': {
    charm: '🔮',
    hint: 'Disturb the liquid lens',
    messages: ['Tidal lens ripple sent 🌊', 'Pure optical refraction engaged 🔮', 'Bioluminescent droplet echo 💧'],
    burstIcons: ['💧', '🔮', '🫧', '✨'],
    special: 'prism_wave'
  },
  'material-expressive': {
    charm: '🎨',
    hint: 'Remix dynamic palette',
    messages: ['Dynamic Material tokens remixed 🎨', 'Squircle bounce calibrated 💜', 'Expressive elevation boosted ✨'],
    burstIcons: ['🎨', '💜', '✨', '🟢']
  },
  'nordic-paper': {
    charm: '🖋️',
    hint: 'Flip the archival page',
    messages: ['Footnote discovered on page 42 📄', 'Fresh fountain ink refilled 🖋️', 'Quiet afternoon tea edition ☕'],
    burstIcons: ['🖋️', '📄', '☕', '🕊️']
  },
  'obsidian-gold': {
    charm: '⚜️',
    hint: 'Toast the roaring 20s',
    messages: ['VIP invitation to the midnight speakeasy 🥂', 'Art Deco filigree polished ⚜️', 'Golden jazz horn solo triggered 🎷'],
    burstIcons: ['⚜️', '🥂', '✨', '💛']
  },
  'frutiger-aero': {
    charm: '🐠',
    hint: 'Spot a glossy aquarium friend',
    messages: ['Splash! A sunny aquarium friend swam by 🐠', 'Welcome back to 2007 glossy bliss 🫧', 'Ultra-pure aqua energy restored 💧'],
    burstIcons: ['🐠', '🫧', '💧', '✨'],
    special: 'fish_swim'
  },
  'pixel-arcade': {
    charm: '🕹️',
    hint: 'Enter the secret 1-UP code',
    messages: ['↑ ↑ ↓ ↓ ← → B A :: +1UP! 🍄', 'HIGH SCORE: 999,990 PTS 🏆', 'BONUS STAGE UNLOCKED! 👾'],
    burstIcons: ['🪙', '⭐', '🍄', '👾']
  },
  'crt-terminal': {
    charm: '📟',
    hint: 'Run hidden SYSOP command',
    messages: ['[SYSOP]: NOOK_OS v3.5 // ALL SYSTEMS RAD', '[DMA]: PHOSPHOR OVERCLOCK ENABLED ✓', '[BBS]: 0 DIAL-UP DROPS TODAY 📟'],
    burstIcons: ['>_', '💾', '0xFF', '✓']
  },
  'vapor-mall': {
    charm: '🗿',
    hint: 'Rewind the VHS deck',
    messages: ['A E S T H E T I C  R E W I N D 📼', 'Now browsing: Sunset Food Court 🌴', 'Tracking adjusted to Crystal Clear 💿'],
    burstIcons: ['📼', '🌴', '💿', '🗿']
  },
  'cat-cafe': {
    charm: '🧶',
    hint: 'Toss a ball of yarn',
    messages: ['A café kitty zoomed after the yarn! 🐱', 'Purr-fect espresso foam art earned ☕', 'Unlocked secret treat jar! 🧁'],
    burstIcons: ['🐾', '🐱', '☕', '🧁'],
    special: 'cat_walk'
  },
  'cloud-dream': {
    charm: '🌈',
    hint: 'Summon a sky rainbow',
    messages: ['A pastel rainbow appeared across the sky! 🌈', 'Floating atop cumulonimbus fluff ☁️', 'Sweet daydream mode activated ✨'],
    burstIcons: ['🌈', '☁️', '✨', '🩵'],
    special: 'rainbow_arc'
  },
  'magical-girl': {
    charm: '🪄',
    hint: 'Cast star prism beam',
    messages: ['✨ STAR PRISM MAKEOVER COMPLETE! ✨', 'Friendship aura +100 💖', 'Moonlight tiara shimmer unleashed 👑'],
    burstIcons: ['🪄', '✨', '💖', '👑', '🎀']
  },
  pastel: {
    charm: '🎀',
    hint: 'Open the secret sticker diary',
    messages: ['Y2K Tamagotchi is super happy! 🦋', 'Found holographic secret ribbon 🎀', 'Pastel sparkle stamp collected 💖'],
    burstIcons: ['🎀', '💖', '🦋', '🌸']
  },
  coffee: {
    charm: '🥐',
    hint: 'Pull a secret espresso shot',
    messages: ['Fresh oat-caramel latte art poured ☕', 'Warm butter croissant straight from the oven 🥐', 'Rainy café corner booth reserved ✨'],
    burstIcons: ['☕', '🥐', '🫘', '✨']
  },
  velvet: {
    charm: '🔮',
    hint: 'Draw a midnight tarot card',
    messages: ['Tarot Draw: ★ The Star — Bright inspiration ahead', 'Tarot Draw: ☽ The Moon — Cozy midnight intuition', 'Tarot Draw: ✨ Ace of Cups — Warm connections near'],
    burstIcons: ['🔮', '🌙', '⭐', '💜']
  },
  'botanical-greenhouse': {
    charm: '🪴',
    hint: 'Mist the rare fern collection',
    messages: ['New monstera leaf unfurled! 🌿', 'Golden fireflies gathered in the sunbeam ✨', 'Conservatory mist level: dreamy 🌱'],
    burstIcons: ['🌿', '🌱', '🪴', '✨']
  },
  'cottage-bakery': {
    charm: '🧁',
    hint: 'Ring the pastry counter bell',
    messages: ['Secret Menu: Strawberry Mille-Feuille unlocked 🍓', 'Warm brioche batch ready! 🥐', 'Apron tied, kettle singing 🫖'],
    burstIcons: ['🍓', '🧁', '🥐', '💖']
  },
  cyberpunk: {
    charm: '⚡',
    hint: 'Trigger cyberdeck overclock',
    messages: ['ICE BREACHED // SPARK OVERLOAD ⚡', 'Kiroshi optics synced to 2077 Hz 🔮', 'Chrome deck running cool 💾'],
    burstIcons: ['⚡', '💥', '🔮', '💾'],
    special: 'cyber_overclock'
  },
  synthwave: {
    charm: '🕶️',
    hint: 'Flip to Side B cassette',
    messages: ['Now Spinning: Midnight Turbo Side B 💿', 'Top down on the Outrun highway 🌆', 'Laser grid set to Infinite Horizon 🌴'],
    burstIcons: ['🌆', '🌴', '💿', '🕶️']
  },
  'deep-space': {
    charm: '🛸',
    hint: 'Scan deep-space anomaly',
    messages: ['Twin meteor shower spotted off Orion! ☄️', 'Friendly UFO waving back 🛸', 'Warp drive humming in F-sharp 🪐'],
    burstIcons: ['🪐', '☄️', '🛸', '✨'],
    special: 'double_meteor'
  },
  'bioluminescent-abyss': {
    charm: '🫧',
    hint: 'Pulse the reef plankton',
    messages: ['Abyssal jelly choir illuminated! 🪼', 'Sonar echo returned warm cyan glow 💠', 'Deep trench serenity unlocked 🌊'],
    burstIcons: ['🪼', '🫧', '💠', '🌊'],
    special: 'prism_wave'
  },
  'seasonal-winter': {
    charm: '⛄',
    hint: 'Shake the snowglobe',
    messages: ['Magical snowglobe shaken! ❄️', 'Aurora Borealis shimmer intensified ✨', 'Mittens warm by the frost window ⛄'],
    burstIcons: ['❄️', '⛄', '✨', '🧊'],
    special: 'snow_flurry'
  },
  christmas: {
    charm: '🎁',
    hint: 'Peek under the holiday tree',
    messages: ['Found a peppermint hot cocoa mug! ☕', 'Sleigh bells echoed across the rooftop 🔔', 'Golden tree star glowing bright 🎄'],
    burstIcons: ['🎄', '🎁', '❄️', '🔔']
  },
  hanukkah: {
    charm: '🪙',
    hint: 'Spin the virtual Dreidel',
    messages: ['Dreidel Spin: נ (Nes) — A great miracle!', 'Dreidel Spin: ג (Gadol) — Gimmel wins the pot! 🪙', 'Dreidel Spin: ה (Hayah) — Half pot cheer!', 'Dreidel Spin: ש (Sham) — Warm candlelight ✨'],
    burstIcons: ['🕎', '✡️', '🪙', '✨']
  },
  valentines: {
    charm: '💌',
    hint: 'Unseal the secret love note',
    messages: ['Secret Valentine: "You make this corner brighter!" 💖', 'Box of velvet truffles opened 🌹', 'Sweetheart arrow hit bullseye 💘'],
    burstIcons: ['💘', '💌', '🌹', '💖']
  },
  'lunar-new-year': {
    charm: '🧧',
    hint: 'Open a lucky red envelope',
    messages: ['Hongbao Blessing: Good fortune & joy! 🧧', 'Golden lanterns swaying in luck 🏮', 'Spring plum blossoms blooming early 🌸'],
    burstIcons: ['🧧', '🏮', '🌸', '✨']
  },
  'new-year-fireworks': {
    charm: '🥂',
    hint: 'Launch grand finale fireworks',
    messages: ['3... 2... 1... HAPPY NEW YEAR! 🎆', 'Champagne toast & midnight confetti 🥂', 'Grand finale salvo launched! 🎇'],
    burstIcons: ['🎆', '🎇', '🥂', '✨'],
    special: 'firework_finale'
  },
  halloween: {
    charm: '🕯️',
    hint: 'Summon the midnight bat flock',
    messages: ['Eek! A midnight bat flock swooped past! 🦇', 'Secret cauldron bubble brew ready 🎃', 'Ghostly high-five received 👻'],
    burstIcons: ['🎃', '🦇', '👻', '🍬'],
    special: 'bat_flock'
  },
  spring: {
    charm: '🦋',
    hint: 'Send a cherry blossom breeze',
    messages: ['Sakura petal breeze swept past! 🌸', 'Friendly monarch butterfly landed nearby 🦋', 'Fresh spring sprouts blooming 🌱'],
    burstIcons: ['🌸', '🦋', '🌱', '✨'],
    special: 'petal_gust'
  },
  summer: {
    charm: '🐚',
    hint: 'Listen to the conch shell',
    messages: ['Found a sunlit message in a bottle! 🏝️', 'You hear calm tropical surf inside 🌊', 'Golden sunset beach bonfire lit ☀️'],
    burstIcons: ['☀️', '🌊', '🐚', '🌴']
  },
  autumn: {
    charm: '🥧',
    hint: 'Jump in the leaf pile',
    messages: ['Crunched into the coziest autumn leaf pile! 🍁', 'Fresh pumpkin spice slice served 🥧', 'Crisp sweater-weather breeze arrived 🍂'],
    burstIcons: ['🍁', '🍂', '🥧', '☕']
  }
};

const STATIC_ICON_THEMES: Record<string, PositionedIcon[]> = {
  win98: [
    { icon: '💻', top: '15%', left: '4%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 8s ease-in-out infinite' },
    { icon: '🗑️', top: '45%', right: '5%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 10s ease-in-out infinite 2s' },
    { icon: '🌐', bottom: '20%', left: '6%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 9s ease-in-out infinite 4s' },
    { icon: '☎️', top: '75%', right: '8%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 11s ease-in-out infinite 1s' }
  ],
  win11: [
    { icon: '🪟', top: '12%', left: '5%', opacity: 0.2, size: '2.2rem', anim: 'win9xIconFloat 10s ease-in-out infinite' },
    { icon: '✨', top: '75%', right: '6%', opacity: 0.2, size: '2.2rem', anim: 'win9xIconFloat 12s ease-in-out infinite 2s' }
  ],
  discord: [
    { icon: '💬', top: '15%', right: '7%', opacity: 0.22, size: '2rem', anim: 'sparkleShimmer 4s ease-in-out infinite' },
    { icon: '🟢', bottom: '18%', left: '6%', opacity: 0.25, size: '1.8rem', anim: 'sparkleShimmer 3s ease-in-out infinite 1s' }
  ],
  'material-expressive': [
    { icon: '🎨', top: '10%', left: '8%', opacity: 0.25, size: '2.2rem', anim: 'sparkleShimmer 3.5s ease-in-out infinite' },
    { icon: '📱', bottom: '15%', right: '8%', opacity: 0.25, size: '2rem', anim: 'sparkleShimmer 4.5s ease-in-out infinite 1.5s' }
  ]
};

const MAGICAL_ITEMS = [
  { icon: '✨', top: '7%', left: '4%', opacity: 0.6, delay: '0s', scale: '1.3rem' },
  { icon: '🌙', top: '15%', left: '88%', opacity: 0.55, delay: '1.2s', scale: '1.7rem' },
  { icon: '🪄', top: '32%', left: '5%', opacity: 0.5, delay: '0.5s', scale: '1.5rem' },
  { icon: '🌸', top: '55%', left: '92%', opacity: 0.45, delay: '1.8s', scale: '1.4rem' },
  { icon: '💖', top: '74%', left: '3%', opacity: 0.5, delay: '0.8s', scale: '1.5rem' },
  { icon: '👑', top: '86%', left: '87%', opacity: 0.55, delay: '2.1s', scale: '1.6rem' },
  { icon: '🎀', top: '18%', left: '76%', opacity: 0.45, delay: '1.4s', scale: '1.4rem' },
  { icon: '🔮', top: '48%', left: '6%', opacity: 0.5, delay: '0.3s', scale: '1.5rem' },
  { icon: '⭐️', top: '82%', left: '12%', opacity: 0.6, delay: '1.6s', scale: '1.3rem' },
  { icon: '✨', top: '27%', left: '93%', opacity: 0.55, delay: '0.9s', scale: '1.4rem' },
  { icon: '🌸', top: '64%', left: '86%', opacity: 0.45, delay: '2.4s', scale: '1.5rem' },
  { icon: '💖', top: '42%', left: '91%', opacity: 0.5, delay: '1.1s', scale: '1.3rem' },
  { icon: '🌙', top: '92%', left: '72%', opacity: 0.55, delay: '0.2s', scale: '1.6rem' },
  { icon: '🪄', top: '6%', left: '22%', opacity: 0.5, delay: '1.7s', scale: '1.4rem' },
  { icon: '🎀', top: '94%', left: '38%', opacity: 0.45, delay: '0.6s', scale: '1.5rem' },
  { icon: '✨', top: '4%', left: '83%', opacity: 0.6, delay: '1.3s', scale: '1.4rem' }
];

const RETRO_ARCADE_ITEMS = [
  { icon: '👾', top: '8%', left: '3%', opacity: 0.45, delay: '0s' },
  { icon: '🪙', top: '18%', left: '88%', opacity: 0.4, delay: '0.4s' },
  { icon: '❤️', top: '35%', left: '2%', opacity: 0.45, delay: '1.2s' },
  { icon: '🕹️', top: '55%', left: '92%', opacity: 0.35, delay: '0.8s' },
  { icon: '🍄', top: '72%', left: '4%', opacity: 0.5, delay: '1.6s' },
  { icon: '⭐️', top: '88%', left: '89%', opacity: 0.45, delay: '0.2s' },
  { icon: '👾', top: '12%', left: '78%', opacity: 0.4, delay: '1.4s' },
  { icon: '🪙', top: '48%', left: '5%', opacity: 0.45, delay: '0.6s' },
  { icon: '🕹️', top: '82%', left: '12%', opacity: 0.35, delay: '1.8s' },
  { icon: '❤️', top: '25%', left: '94%', opacity: 0.45, delay: '0.3s' },
  { icon: '🍄', top: '65%', left: '87%', opacity: 0.4, delay: '1.1s' },
  { icon: '⭐️', top: '42%', left: '91%', opacity: 0.5, delay: '0.9s' },
  { icon: '👾', top: '92%', left: '75%', opacity: 0.4, delay: '1.5s' },
  { icon: '🪙', top: '5%', left: '18%', opacity: 0.35, delay: '0.7s' },
  { icon: '❤️', top: '95%', left: '32%', opacity: 0.4, delay: '1.3s' },
  { icon: '🕹️', top: '3%', left: '82%', opacity: 0.45, delay: '0.5s' }
];

const RISING_CATS = [
  { icon: '🐾', left: '8%', size: '1.4rem', speed: '7s', delay: '-1s' },
  { icon: '🐱', left: '22%', size: '1.8rem', speed: '9.5s', delay: '-4.2s' },
  { icon: '☕', left: '37%', size: '1.3rem', speed: '6.8s', delay: '-2.5s' },
  { icon: '🧁', left: '52%', size: '1.5rem', speed: '8.2s', delay: '-5.8s' },
  { icon: '🐈', left: '66%', size: '1.7rem', speed: '10.5s', delay: '-1.8s' },
  { icon: '🐾', left: '81%', size: '1.4rem', speed: '7.5s', delay: '-3.6s' },
  { icon: '🎀', left: '93%', size: '1.3rem', speed: '9s', delay: '-6.5s' },
  { icon: '🐱', left: '14%', size: '1.6rem', speed: '11s', delay: '-8s' },
  { icon: '☕', left: '46%', size: '1.5rem', speed: '8.6s', delay: '-0.5s' },
  { icon: '🐾', left: '74%', size: '1.8rem', speed: '7.8s', delay: '-4.8s' }
];

const AERO_BUBBLES = [
  { left: '10%', size: '36px', speed: '9s', delay: '0s' },
  { left: '28%', size: '24px', speed: '11.5s', delay: '-3s' },
  { left: '52%', size: '44px', speed: '10s', delay: '-1.5s' },
  { left: '74%', size: '28px', speed: '8.5s', delay: '-4.2s' },
  { left: '89%', size: '34px', speed: '12s', delay: '-2.2s' }
];

function normalizeThemeKey(raw?: string): string {
  const s = (raw || '').toLowerCase().trim().replace(/^theme-/, '');
  if (s === 'win95' || s === 'win9x') return 'win98';
  if (s === 'fluent-eleven') return 'win11';
  if (s === 'vibecord') return 'discord';
  return s;
}

export const ThemeAnimationOverlay: React.FC<ThemeAnimationOverlayProps> = ({ theme, soundsEnabled = true }) => {
  const [clickPaws, setClickPaws] = useState<{ id: number; x: number; y: number }[]>([]);
  const [clickCoins, setClickCoins] = useState<{ id: number; x: number; y: number }[]>([]);
  const [clickBursts, setClickBursts] = useState<{ id: number; x: number; y: number; kind: 'ring' | 'emoji'; content?: string; color?: string }[]>([]);
  const [cyberSparks, setCyberSparks] = useState<{ id: number; top: string; left: string; particles: { vx: number; vy: number; size: number; color: string; delay: number; duration: number }[] }[]>([]);
  const [fireworks, setFireworks] = useState<{ id: number; top: string; left: string; rays: { dx: number; dy: number; color: string; size: number }[] }[]>([]);
  const [eggCount, setEggCount] = useState(0);
  const [eggMessage, setEggMessage] = useState<string | null>(null);
  const [eggShower, setEggShower] = useState<{ id: number; left: string; icon: string; size: string; speed: string }[]>([]);
  const [activeEggSpecial, setActiveEggSpecial] = useState<{ key: EggSpecial; id: number } | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const themeKey = normalizeThemeKey(theme);

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  };

  useEffect(() => {
    setEggMessage(null);
    setEggShower([]);
    setActiveEggSpecial(null);
    setEggCount(0);
  }, [themeKey]);

  const spawnCyberSpark = (forceVisible = false) => {
    if (!forceVisible && typeof document !== 'undefined' && document.hidden) return;
    const corners = [
      { top: '12%', left: '8%' },
      { top: '16%', left: '48%' },
      { top: '20%', left: '92%' },
      { top: '48%', left: '6%' },
      { top: '52%', left: '52%' },
      { top: '58%', left: '94%' },
      { top: '82%', left: '10%' },
      { top: '85%', left: '88%' }
    ];
    const chosen = corners[Math.floor(Math.random() * corners.length)];
    const colors = ['#ffe600', '#ffff33', '#ffd700', '#ffffff'];
    const particles = Array.from({ length: 32 }, () => ({
      vx: (Math.random() - 0.5) * 240,
      vy: 90 + Math.random() * 250,
      size: 2.5 + Math.random() * 4.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      delay: Math.random() * 0.25,
      duration: 1.1 + Math.random() * 0.5
    }));
    const newSpark = { id: Date.now() + Math.random(), ...chosen, particles };
    setCyberSparks(prev => [...prev.slice(-4), newSpark]);
    if (soundsEnabled) playCyberpunkSparkBurst();
    scheduleTimeout(() => {
      setCyberSparks(prev => prev.filter(s => s.id !== newSpark.id));
    }, 2200);
  };

  const spawnFirework = (forceVisible = false) => {
    if (!forceVisible && typeof document !== 'undefined' && document.hidden) return;
    const top = `${10 + Math.random() * 48}%`;
    const left = `${10 + Math.random() * 80}%`;
    const palette = ['#facc15', '#ec4899', '#38bdf8', '#a78bfa', '#34d399', '#fb7185'];
    const rays = Array.from({ length: 16 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 16 + (Math.random() - 0.5) * 0.18;
      const radius = 48 + Math.random() * 58;
      return {
        dx: Math.cos(angle) * radius,
        dy: Math.sin(angle) * radius,
        color: palette[(idx + Math.floor(Math.random() * palette.length)) % palette.length],
        size: 3 + Math.random() * 3
      };
    });
    const fw = { id: Date.now() + Math.random(), top, left, rays };
    setFireworks(prev => [...prev.slice(-5), fw]);
    if (soundsEnabled) playFireworkBurst();
    scheduleTimeout(() => {
      setFireworks(prev => prev.filter(item => item.id !== fw.id));
    }, 1500);
  };

  useEffect(() => {
    return () => {
      for (const t of timersRef.current) {
        clearTimeout(t);
      }
      timersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;
    let lastMousePos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    const handleWindowClick = (e: MouseEvent) => {
      lastMousePos = { x: e.clientX, y: e.clientY };

      if (themeKey === 'cat-cafe') {
        const newPaw = { id: Date.now() + Math.random(), x: e.clientX, y: e.clientY };
        setClickPaws(prev => [...prev.slice(-15), newPaw]);
        scheduleTimeout(() => setClickPaws(prev => prev.filter(p => p.id !== newPaw.id)), 1800);
      } else {
        const burstCfg = CLICK_BURST_CONFIG[themeKey];
        if (burstCfg) {
          const newBurst = { id: Date.now() + Math.random(), x: e.clientX, y: e.clientY, ...burstCfg };
          setClickBursts(prev => [...prev.slice(-11), newBurst]);
          scheduleTimeout(() => setClickBursts(prev => prev.filter(b => b.id !== newBurst.id)), 950);
        }
      }
    };

    const handleThemeSound = (e: Event) => {
      const customEv = e as CustomEvent;
      if (customEv.detail?.sound === 'coin') {
        const posX = customEv.detail?.x !== undefined ? customEv.detail.x : lastMousePos.x;
        const posY = customEv.detail?.y !== undefined ? customEv.detail.y : lastMousePos.y;
        const newCoin = { id: Date.now() + Math.random(), x: posX, y: posY };
        setClickCoins(prev => [...prev.slice(-15), newCoin]);
        scheduleTimeout(() => setClickCoins(prev => prev.filter(c => c.id !== newCoin.id)), 1400);
      }
    };

    window.addEventListener('click', handleWindowClick);
    window.addEventListener('webnook-theme-sound', handleThemeSound);

    return () => {
      window.removeEventListener('click', handleWindowClick);
      window.removeEventListener('webnook-theme-sound', handleThemeSound);
    };
  }, [themeKey, prefersReducedMotion]);

  useEffect(() => {
    if (themeKey !== 'cyberpunk' || prefersReducedMotion) return;

    const interval = setInterval(() => spawnCyberSpark(false), 9500);
    const initTimer = scheduleTimeout(() => spawnCyberSpark(false), 1500);

    return () => {
      clearInterval(interval);
      clearTimeout(initTimer);
      timersRef.current.delete(initTimer);
    };
  }, [themeKey, soundsEnabled, prefersReducedMotion]);

  useEffect(() => {
    if (themeKey !== 'new-year-fireworks' || prefersReducedMotion) return;

    const interval = setInterval(() => spawnFirework(false), 4600);
    const initTimer = scheduleTimeout(() => spawnFirework(false), 900);

    return () => {
      clearInterval(interval);
      clearTimeout(initTimer);
      timersRef.current.delete(initTimer);
    };
  }, [themeKey, soundsEnabled, prefersReducedMotion]);

  if (!theme || prefersReducedMotion) return null;

  const eggConfig = EASTER_EGGS[themeKey];

  const handleTriggerEasterEgg = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!eggConfig) return;

    playThemeSound(themeKey, soundsEnabled, 'easter_egg', { x: e.clientX, y: e.clientY });
    const msgIdx = eggCount % eggConfig.messages.length;
    setEggCount(c => c + 1);
    setEggMessage(eggConfig.messages[msgIdx]);
    scheduleTimeout(() => {
      setEggMessage(curr => (curr === eggConfig.messages[msgIdx] ? null : curr));
    }, 3400);

    const showerBatch = Array.from({ length: 10 }, (_, idx) => ({
      id: Date.now() + idx + Math.random(),
      left: `${6 + idx * 9 + (Math.random() * 4 - 2)}%`,
      icon: eggConfig.burstIcons[idx % eggConfig.burstIcons.length],
      size: `${1.25 + (idx % 3) * 0.35}rem`,
      speed: `${2.1 + (idx % 4) * 0.45}s`
    }));
    setEggShower(prev => [...prev.slice(-14), ...showerBatch]);
    scheduleTimeout(() => {
      const ids = new Set(showerBatch.map(b => b.id));
      setEggShower(prev => prev.filter(item => !ids.has(item.id)));
    }, 3600);

    if (eggConfig.special) {
      const spId = Date.now() + Math.random();
      setActiveEggSpecial({ key: eggConfig.special, id: spId });
      if (eggConfig.special === 'cyber_overclock') {
        spawnCyberSpark(true);
        scheduleTimeout(() => spawnCyberSpark(true), 240);
      } else if (eggConfig.special === 'firework_finale') {
        spawnFirework(true);
        scheduleTimeout(() => spawnFirework(true), 220);
        scheduleTimeout(() => spawnFirework(true), 460);
      }
      scheduleTimeout(() => {
        setActiveEggSpecial(curr => (curr?.id === spId ? null : curr));
      }, 4200);
    }
  };

  const renderAmbientLayer = () => {
    if (themeKey === 'cyberpunk') return null;

    if (themeKey === 'cat-cafe') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {RISING_CATS.map((cat, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                bottom: '-10%',
                left: cat.left,
                fontSize: cat.size,
                opacity: 0.38,
                animation: `floatUpDrift ${cat.speed} linear infinite`,
                animationDelay: cat.delay
              }}
            >
              {cat.icon}
            </div>
          ))}
        </div>
      );
    }

    if (themeKey === 'cloud-dream') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {[...Array(8)].map((_, i) => {
            const width = 60 + (i % 4) * 22;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  top: `${4 + i * 11}%`,
                  left: '-200px',
                  opacity: 0.95,
                  filter: 'drop-shadow(0 8px 18px rgba(2, 132, 199, 0.45))',
                  animation: `cloudFloatRight ${20 + (i % 4) * 7}s linear infinite`,
                  animationDelay: `-${i * 2.8}s`
                }}
              >
                <svg width={width} height={width * 0.55} viewBox="0 0 100 55" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M18 42 C8 42 3 32 12 25 C8 15 22 8 35 15 C42 6 62 6 68 15 C78 7 92 14 88 25 C96 32 92 42 80 42 Z"
                    fill="#ffffff"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                  />
                  <path d="M26 22 C32 16 42 16 48 22" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
                  <path d="M52 19 C60 14 70 15 74 21" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
                  <path d="M18 32 C25 28 32 30 36 34" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
            );
          })}
        </div>
      );
    }

    if (themeKey === 'pixel-arcade') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {RETRO_ARCADE_ITEMS.map((item, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                top: item.top,
                left: item.left,
                fontSize: i % 2 === 0 ? '1.6rem' : '1.3rem',
                opacity: item.opacity,
                animation: 'pixelPulse 2s steps(2, start) infinite',
                animationDelay: item.delay
              }}
            >
              {item.icon}
            </div>
          ))}
        </div>
      );
    }

    if (themeKey === 'magical-girl') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {MAGICAL_ITEMS.map((item, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                top: item.top,
                left: item.left,
                fontSize: item.scale,
                opacity: item.opacity,
                animation: 'sparkleShimmer 2.8s ease-in-out infinite alternate',
                animationDelay: item.delay
              }}
            >
              {item.icon}
            </div>
          ))}
        </div>
      );
    }

    if (themeKey === 'frutiger-aero') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {AERO_BUBBLES.map((b, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                bottom: '-12%',
                left: b.left,
                width: b.size,
                height: b.size,
                borderRadius: '50%',
                background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.85), rgba(125,211,252,0.28) 60%, rgba(14,165,233,0.12))',
                border: '1px solid rgba(255,255,255,0.65)',
                boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.8), 0 4px 12px rgba(14,165,233,0.2)',
                opacity: 0.45,
                animation: `floatUpDrift ${b.speed} linear infinite`,
                animationDelay: b.delay
              }}
            />
          ))}
        </div>
      );
    }

    if (themeKey === 'liquid-glass') {
      const orbs = [
        { left: '12%', size: '54px', speed: '11s', delay: '0s', bg: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.9), rgba(56,189,248,0.38) 55%, rgba(192,132,252,0.22))' },
        { left: '38%', size: '36px', speed: '9.5s', delay: '-3s', bg: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.9), rgba(192,132,252,0.38) 55%, rgba(45,212,191,0.2))' },
        { left: '66%', size: '48px', speed: '12.5s', delay: '-5s', bg: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.9), rgba(45,212,191,0.36) 55%, rgba(56,189,248,0.2))' },
        { left: '88%', size: '30px', speed: '8.8s', delay: '-1.8s', bg: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.9), rgba(56,189,248,0.4) 55%, transparent)' }
      ];
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {orbs.map((o, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                bottom: '-12%',
                left: o.left,
                width: o.size,
                height: o.size,
                borderRadius: '50%',
                background: o.bg,
                border: '1px solid rgba(255,255,255,0.65)',
                boxShadow: 'inset 0 2px 5px rgba(255,255,255,0.8), 0 6px 18px rgba(56,189,248,0.28)',
                opacity: 0.42,
                animation: `floatUpDrift ${o.speed} linear infinite`,
                animationDelay: o.delay
              }}
            />
          ))}
        </div>
      );
    }

    if (themeKey === 'synthwave') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              top: '8%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '220px',
              height: '220px',
              borderRadius: '50%',
              background:
                'repeating-linear-gradient(180deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 14px, rgba(13,2,33,0.45) 14px, rgba(13,2,33,0.45) 18px), linear-gradient(180deg, rgba(251,146,60,0.36) 0%, rgba(236,72,153,0.24) 68%, transparent 100%)',
              boxShadow: '0 0 60px rgba(236, 72, 153, 0.28)'
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: '32%',
              backgroundImage:
                'linear-gradient(rgba(255, 42, 133, 0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 245, 212, 0.14) 1px, transparent 1px)',
              backgroundSize: '42px 26px',
              maskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)',
              WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)'
            }}
          />
        </div>
      );
    }

    if (themeKey === 'glassmorphism') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              top: '-10%',
              left: '12%',
              width: '320px',
              height: '320px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(99,102,241,0.18), transparent 68%)',
              filter: 'blur(24px)',
              animation: 'win9xIconFloat 8s ease-in-out infinite'
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '5%',
              right: '10%',
              width: '280px',
              height: '280px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(56,189,248,0.14), transparent 68%)',
              filter: 'blur(24px)',
              animation: 'win9xIconFloat 10s ease-in-out infinite 2s'
            }}
          />
        </div>
      );
    }

    if (themeKey === 'obsidian-gold') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          <svg
            width="240"
            height="240"
            viewBox="0 0 200 200"
            style={{ position: 'absolute', top: '-70px', right: '-70px', opacity: 0.14, animation: 'decoSpinSlow 70s linear infinite' }}
          >
            <circle cx="100" cy="100" r="88" stroke="#d4af37" strokeWidth="1.5" fill="none" strokeDasharray="6 6" />
            <polygon points="100,12 124,76 188,100 124,124 100,188 76,124 12,100 76,76" stroke="#d4af37" strokeWidth="1.5" fill="none" />
            <polygon points="100,32 118,82 168,100 118,118 100,168 82,118 32,100 82,82" stroke="#f7e6b2" strokeWidth="1" fill="none" />
          </svg>
          <div style={{ position: 'absolute', bottom: '-90px', left: '-90px', width: '220px', height: '220px', border: '1px solid rgba(212,175,55,0.18)', transform: 'rotate(45deg)' }} />
        </div>
      );
    }

    if (themeKey === 'crt-terminal') {
      const glyphs = ['0x4A', '1011', 'SYS', 'MEM_OK', '0xFF', 'TTY0', 'ACK'];
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: '68px',
              background: 'linear-gradient(180deg, transparent 0%, rgba(51, 255, 102, 0.1) 50%, transparent 100%)',
              animation: 'crtScanSweep 6.5s linear infinite'
            }}
          />
          <div style={{ position: 'absolute', top: '68px', right: '18px', fontFamily: 'monospace', fontSize: '0.72rem', color: '#33ff66', opacity: 0.45, letterSpacing: '0.08em' }}>
            [NOOK_OS // CRT_OK <span style={{ animation: 'pixelPulse 1.1s steps(2, start) infinite' }}>_</span>]
          </div>
          {glyphs.map((g, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                bottom: '-8%',
                left: `${6 + idx * 14}%`,
                fontFamily: 'monospace',
                fontSize: '0.85rem',
                color: '#33ff66',
                opacity: 0.22,
                animation: `floatUpDrift ${8 + (idx % 3) * 2.2}s linear infinite`,
                animationDelay: `-${idx * 1.4}s`
              }}
            >
              {g}
            </div>
          ))}
        </div>
      );
    }

    if (themeKey === 'vapor-mall') {
      const icons = ['📼', '🌴', '🗿', '💾', '💿'];
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: '44px',
              background: 'linear-gradient(180deg, transparent, rgba(72, 229, 194, 0.14), rgba(255, 117, 151, 0.12), transparent)',
              animation: 'vhsTrackingBar 11s ease-in-out infinite'
            }}
          />
          <div style={{ position: 'absolute', top: '72px', left: '18px', fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 700, color: '#48e5c2', opacity: 0.48, letterSpacing: '0.08em' }}>
            PLAY ▶ SP
          </div>
          <div style={{ position: 'absolute', bottom: '18px', right: '18px', fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 700, color: '#ff7597', opacity: 0.48 }}>
            <span style={{ animation: 'pixelPulse 1.8s infinite' }}>●</span> VHS HI-FI
          </div>
          {icons.map((ic, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                bottom: '-10%',
                left: `${10 + idx * 19}%`,
                fontSize: '1.45rem',
                opacity: 0.34,
                animation: `floatUpDrift ${9.5 + (idx % 3) * 2}s linear infinite`,
                animationDelay: `-${idx * 2.1}s`
              }}
            >
              {ic}
            </div>
          ))}
        </div>
      );
    }

    if (themeKey === 'botanical-greenhouse') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              top: '-15%',
              left: '8%',
              width: '26%',
              height: '130%',
              background: 'linear-gradient(180deg, rgba(254, 240, 138, 0.09) 0%, transparent 72%)',
              transform: 'rotate(-22deg)'
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '-15%',
              left: '44%',
              width: '20%',
              height: '130%',
              background: 'linear-gradient(180deg, rgba(167, 243, 208, 0.07) 0%, transparent 68%)',
              transform: 'rotate(-22deg)'
            }}
          />
          {FIREFLY_ORBS.map((orb, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                top: orb.top,
                left: orb.left,
                width: orb.size,
                height: orb.size,
                borderRadius: '50%',
                background: orb.color,
                boxShadow: `0 0 14px ${orb.color}, 0 0 24px ${orb.color}`,
                animation: `fireflyPulse ${orb.speed} ease-in-out infinite`,
                animationDelay: orb.delay
              }}
            />
          ))}
        </div>
      );
    }

    if (themeKey === 'deep-space') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {SPACE_STARS.map((st, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                top: st.top,
                left: st.left,
                width: `${st.size}px`,
                height: `${st.size}px`,
                borderRadius: '50%',
                background: '#ffffff',
                boxShadow: '0 0 8px rgba(199, 210, 254, 0.9)',
                animation: `sparkleShimmer ${2.6 + (idx % 3)}s ease-in-out infinite`,
                animationDelay: st.delay
              }}
            />
          ))}
          <svg width="130" height="90" viewBox="0 0 130 90" style={{ position: 'absolute', top: '12%', right: '6%', opacity: 0.24 }}>
            <circle cx="65" cy="45" r="22" fill="#6366f1" />
            <ellipse cx="65" cy="45" rx="52" ry="12" transform="rotate(-18 65 45)" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
          </svg>
          <div
            style={{
              position: 'absolute',
              top: '14%',
              left: '78%',
              width: '72px',
              height: '2px',
              background: 'linear-gradient(90deg, #ffffff, transparent)',
              boxShadow: '0 0 8px #38bdf8',
              animation: 'shootingStar 7.5s linear infinite'
            }}
          />
        </div>
      );
    }

    if (themeKey === 'bioluminescent-abyss') {
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {ABYSS_JELLIES.map((j, idx) => (
            <svg
              key={idx}
              width={j.size}
              height={j.size * 1.4}
              viewBox="0 0 50 70"
              style={{
                position: 'absolute',
                bottom: '-14%',
                left: j.left,
                filter: `drop-shadow(0 0 10px ${j.glow})`,
                animation: `jellyFloat ${j.speed} linear infinite`,
                animationDelay: j.delay
              }}
            >
              <path d="M8 28 C8 10, 42 10, 42 28 Z" fill={`${j.glow}44`} stroke={j.glow} strokeWidth="2" />
              <path d="M15 28 Q12 45 18 62 M25 28 Q27 46 23 66 M35 28 Q38 45 32 62" stroke={j.glow} strokeWidth="1.6" fill="none" strokeLinecap="round" />
            </svg>
          ))}
        </div>
      );
    }

    if (themeKey === 'lunar-new-year') {
      const lanterns = ['9%', '29%', '69%', '89%'];
      return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {lanterns.map((leftPos, idx) => (
            <svg
              key={idx}
              width="44"
              height="72"
              viewBox="0 0 44 72"
              style={{
                position: 'absolute',
                top: '56px',
                left: leftPos,
                opacity: 0.42,
                transformOrigin: 'top center',
                animation: `lanternSway ${3.8 + idx * 0.4}s ease-in-out infinite`,
                animationDelay: `-${idx * 0.9}s`
              }}
            >
              <line x1="22" y1="0" x2="22" y2="12" stroke="#fbbf24" strokeWidth="2" />
              <rect x="16" y="10" width="12" height="4" rx="2" fill="#fbbf24" />
              <ellipse cx="22" cy="30" rx="14" ry="18" fill="#dc2626" stroke="#fbbf24" strokeWidth="2" />
              <ellipse cx="22" cy="30" rx="7" ry="17" fill="none" stroke="#f59e0b" strokeWidth="1.2" />
              <rect x="16" y="46" width="12" height="4" rx="2" fill="#fbbf24" />
              <line x1="20" y1="50" x2="18" y2="66" stroke="#fbbf24" strokeWidth="1.6" />
              <line x1="24" y1="50" x2="26" y2="66" stroke="#fbbf24" strokeWidth="1.6" />
            </svg>
          ))}
          {['✨', '🌸', '🏮', '✨'].map((ic, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                bottom: '-10%',
                left: `${16 + idx * 22}%`,
                fontSize: '1.35rem',
                opacity: 0.36,
                animation: `floatUpDrift ${8.5 + idx}s linear infinite`,
                animationDelay: `-${idx * 1.8}s`
              }}
            >
              {ic}
            </div>
          ))}
        </div>
      );
    }

    if (themeKey === 'new-year-fireworks') return null;

    const staticIcons = STATIC_ICON_THEMES[themeKey];
    const driftCfg = DRIFT_THEMES[themeKey];

    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        {themeKey === 'seasonal-winter' && (
          <div
            style={{
              position: 'absolute',
              top: '-40px',
              left: '-10%',
              right: '-10%',
              height: '220px',
              background: 'radial-gradient(ellipse at 35% 40%, rgba(52, 211, 153, 0.24), transparent 55%), radial-gradient(ellipse at 70% 35%, rgba(56, 189, 248, 0.28), transparent 55%)',
              filter: 'blur(26px)',
              animation: 'auroraWave 12s ease-in-out infinite'
            }}
          />
        )}

        {themeKey === 'christmas' && (
          <svg width="100%" height="58" viewBox="0 0 1200 58" preserveAspectRatio="none" style={{ position: 'absolute', top: '52px', left: 0, opacity: 0.68 }}>
            <path d="M0,12 Q150,42 300,14 T600,14 T900,14 T1200,14" fill="none" stroke="#166534" strokeWidth="2.5" />
            {[90, 210, 360, 490, 620, 760, 910, 1050, 1150].map((cx, idx) => {
              const colors = ['#ef4444', '#facc15', '#22c55e', '#38bdf8'];
              const fill = colors[idx % colors.length];
              return (
                <circle
                  key={idx}
                  cx={cx}
                  cy={idx % 2 === 0 ? 25 : 19}
                  r="5.5"
                  fill={fill}
                  style={{ animation: `fairyTwinkle ${1.6 + (idx % 3) * 0.4}s ease-in-out infinite`, animationDelay: `-${idx * 0.3}s` }}
                />
              );
            })}
          </svg>
        )}

        {themeKey === 'hanukkah' && (
          <svg width="180" height="82" viewBox="0 0 180 82" style={{ position: 'absolute', bottom: '10px', right: '22px', opacity: 0.34 }}>
            <line x1="90" y1="22" x2="90" y2="74" stroke="#facc15" strokeWidth="4" />
            <rect x="64" y="72" width="52" height="6" rx="3" fill="#facc15" />
            {[-56, -42, -28, -14, 14, 28, 42, 56].map((dx, i) => (
              <g key={i}>
                <path d={`M90,54 Q${90 + dx * 0.65},62 ${90 + dx},32`} fill="none" stroke="#facc15" strokeWidth="2.2" />
                <ellipse cx={90 + dx} cy="25" rx="3" ry="6" fill="#fbbf24" style={{ animation: `flameFlicker ${1.2 + (i % 3) * 0.25}s ease-in-out infinite` }} />
              </g>
            ))}
            <ellipse cx="90" cy="15" rx="3.8" ry="7.5" fill="#fde047" style={{ animation: 'flameFlicker 1.1s ease-in-out infinite' }} />
          </svg>
        )}

        {themeKey === 'halloween' && (
          <div
            style={{
              position: 'absolute',
              top: '76px',
              right: '7%',
              width: '86px',
              height: '86px',
              borderRadius: '50%',
              background: 'radial-gradient(circle at 38% 38%, rgba(254, 215, 170, 0.36), rgba(249, 115, 22, 0.16) 65%, transparent)',
              boxShadow: '0 0 42px rgba(249, 115, 22, 0.25)'
            }}
          />
        )}

        {themeKey === 'summer' && (
          <>
            <div
              style={{
                position: 'absolute',
                top: '60px',
                right: '8%',
                width: '140px',
                height: '140px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(251, 191, 36, 0.28), transparent 68%)',
                filter: 'blur(8px)'
              }}
            />
            <svg width="115%" height="70" viewBox="0 0 1200 70" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.22, animation: 'waveSway 6s ease-in-out infinite' }}>
              <path d="M0,36 Q150,12 300,36 T600,36 T900,36 T1200,36 L1200,70 L0,70 Z" fill="#38bdf8" />
            </svg>
          </>
        )}

        {themeKey === 'coffee' && (
          <div style={{ position: 'absolute', bottom: '18px', right: '26px', display: 'flex', gap: '10px', opacity: 0.35 }}>
            {[0, 0.6, 1.2].map((delay, i) => (
              <div
                key={i}
                style={{
                  width: '12px',
                  height: '38px',
                  borderRadius: '999px',
                  background: 'linear-gradient(180deg, rgba(251, 191, 36, 0.45), transparent)',
                  filter: 'blur(3px)',
                  animation: `steamRise 3.2s ease-out infinite`,
                  animationDelay: `-${delay}s`
                }}
              />
            ))}
          </div>
        )}

        {themeKey === 'win11' && (
          <div
            style={{
              position: 'absolute',
              bottom: '-12%',
              left: '20%',
              width: '60%',
              height: '42%',
              borderRadius: '50%',
              background: 'radial-gradient(ellipse, rgba(56, 189, 248, 0.16), rgba(99, 102, 241, 0.12), transparent 70%)',
              filter: 'blur(30px)',
              animation: 'auroraWave 14s ease-in-out infinite'
            }}
          />
        )}

        {themeKey === 'material-expressive' && (
          <div
            style={{
              position: 'absolute',
              top: '14%',
              right: '8%',
              width: '150px',
              height: '150px',
              borderRadius: '38px',
              border: '2px dashed rgba(208, 188, 255, 0.2)',
              animation: 'decoSpinSlow 45s linear infinite'
            }}
          />
        )}

        {staticIcons &&
          staticIcons.map((item, i) => (
            <div
              key={`st-${i}`}
              style={{
                position: 'absolute',
                top: item.top,
                bottom: item.bottom,
                left: item.left,
                right: item.right,
                opacity: item.opacity,
                fontSize: item.size,
                animation: item.anim
              }}
            >
              {item.icon}
            </div>
          ))}

        {driftCfg &&
          driftCfg.items.map((item, i) => {
            const isDown = driftCfg.direction === 'down';
            return (
              <div
                key={`dr-${i}`}
                style={{
                  position: 'absolute',
                  ...(isDown ? { top: '-10%' } : { bottom: '-10%' }),
                  left: item.left,
                  fontSize: item.size,
                  opacity: driftCfg.opacity,
                  animation: `floatUpDrift ${item.speed} linear infinite${isDown ? ' reverse' : ''}`,
                  animationDelay: item.delay
                }}
              >
                {item.icon}
              </div>
            );
          })}
      </div>
    );
  };

  return (
    <>
      {renderAmbientLayer()}

      {/* Cyberpunk Spontaneous Spark Showers */}
      {themeKey === 'cyberpunk' && cyberSparks.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {cyberSparks.map(spark => (
            <div key={spark.id} style={{ position: 'absolute', top: spark.top, left: spark.left, pointerEvents: 'none' }}>
              <div
                style={{
                  position: 'absolute',
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  background: '#ffffff',
                  boxShadow: '0 0 20px #ffe600, 0 0 35px #ffff33',
                  transform: 'translate(-50%, -50%)',
                  animation: 'pawDropFade 0.45s ease-out forwards'
                }}
              />
              {spark.particles.map((p, pIdx) => (
                <div
                  key={pIdx}
                  style={{
                    position: 'absolute',
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    borderRadius: '50%',
                    backgroundColor: p.color,
                    boxShadow: `0 0 10px ${p.color}, 0 0 4px #ffffaa`,
                    transform: 'translate(-50%, -50%)',
                    '--vx': `${p.vx}px`,
                    '--vy': `${p.vy}px`,
                    animation: `cyberpunkSparkRain ${p.duration}s cubic-bezier(0.15, 0.75, 0.4, 1) ${p.delay}s forwards`
                  } as React.CSSProperties}
                />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Midnight Fireworks Sky Bursts */}
      {themeKey === 'new-year-fireworks' && fireworks.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {fireworks.map(fw => (
            <div key={fw.id} style={{ position: 'absolute', top: fw.top, left: fw.left }}>
              {fw.rays.map((ray, rIdx) => (
                <div
                  key={rIdx}
                  style={{
                    position: 'absolute',
                    width: `${ray.size}px`,
                    height: `${ray.size}px`,
                    borderRadius: '50%',
                    backgroundColor: ray.color,
                    boxShadow: `0 0 10px ${ray.color}`,
                    '--dx': `${ray.dx}px`,
                    '--dy': `${ray.dy}px`,
                    animation: 'fireworkSpark 1.35s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                  } as React.CSSProperties}
                />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Cat Cafe Click Paws */}
      {clickPaws.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickPaws.map(paw => (
            <div
              key={paw.id}
              style={{
                position: 'fixed',
                left: paw.x - 14,
                top: paw.y - 14,
                fontSize: '1.6rem',
                animation: 'pawDropFade 1.8s ease-out forwards'
              }}
            >
              🐾
            </div>
          ))}
        </div>
      )}

      {/* Pixel Arcade Coins */}
      {clickCoins.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickCoins.map(coin => (
            <div
              key={coin.id}
              style={{
                position: 'fixed',
                left: coin.x - 14,
                top: coin.y - 14,
                fontSize: '1.6rem',
                animation: 'marioCoinPop 1.4s cubic-bezier(0.25, 1, 0.5, 1) forwards'
              }}
            >
              🪙
            </div>
          ))}
        </div>
      )}

      {/* Interactive Theme Click Bursts */}
      {clickBursts.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickBursts.map(b =>
            b.kind === 'ring' ? (
              <div
                key={b.id}
                style={{
                  position: 'fixed',
                  left: b.x,
                  top: b.y,
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  border: `2px solid ${b.color || '#ffffff'}`,
                  boxShadow: `0 0 12px ${b.color || '#ffffff'}66`,
                  animation: 'inkRipple 0.75s ease-out forwards'
                }}
              />
            ) : (
              <div
                key={b.id}
                style={{
                  position: 'fixed',
                  left: b.x,
                  top: b.y,
                  fontSize: '1.45rem',
                  animation: 'clickFloatPop 0.9s ease-out forwards'
                }}
              >
                {b.content}
              </div>
            )
          )}
        </div>
      )}

      {/* Easter Egg Fountain Shower */}
      {eggShower.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {eggShower.map(item => (
            <div
              key={item.id}
              style={{
                position: 'fixed',
                bottom: '12px',
                left: item.left,
                fontSize: item.size,
                animation: `floatUpDrift ${item.speed} ease-out forwards`
              }}
            >
              {item.icon}
            </div>
          ))}
        </div>
      )}

      {/* Easter Egg Special Setpieces (non-Win9X) */}
      {activeEggSpecial && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {activeEggSpecial.key === 'cat_walk' && (
            <div style={{ position: 'fixed', bottom: '18px', left: '-60px', fontSize: '2.4rem', animation: 'catWalkScreen 3.8s linear forwards' }}>
              🐈🧶
            </div>
          )}
          {activeEggSpecial.key === 'fish_swim' && (
            <div style={{ position: 'fixed', top: '28%', left: '-12vw', fontSize: '2.6rem', filter: 'drop-shadow(0 6px 14px rgba(14,165,233,0.45))', animation: 'aeroFishSwim 3.8s ease-in-out forwards' }}>
              🐠🫧
            </div>
          )}
          {activeEggSpecial.key === 'rainbow_arc' && (
            <div
              style={{
                position: 'fixed',
                top: '14%',
                left: '50%',
                width: '320px',
                height: '160px',
                borderRadius: '320px 320px 0 0',
                background: 'radial-gradient(circle at 50% 100%, transparent 48%, rgba(244,114,182,0.45) 50%, rgba(251,146,60,0.45) 57%, rgba(250,204,21,0.45) 64%, rgba(74,222,128,0.45) 71%, rgba(56,189,248,0.48) 78%, rgba(192,132,252,0.45) 85%, transparent 88%)',
                animation: 'rainbowArcFade 3.6s ease-in-out forwards'
              }}
            />
          )}
          {activeEggSpecial.key === 'bat_flock' &&
            ['20%', '35%', '52%'].map((topPos, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: topPos,
                  left: '-10vw',
                  fontSize: `${1.8 + idx * 0.25}rem`,
                  animation: `batSwoop ${2.8 + idx * 0.35}s ease-in-out forwards`,
                  animationDelay: `${idx * 0.14}s`
                }}
              >
                🦇🦇
              </div>
            ))}
          {activeEggSpecial.key === 'double_meteor' &&
            ['18%', '42%'].map((topPos, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: topPos,
                  left: `${82 - idx * 14}%`,
                  width: '90px',
                  height: '2px',
                  background: 'linear-gradient(90deg, #ffffff, transparent)',
                  boxShadow: '0 0 12px #38bdf8',
                  animation: 'shootingStar 1.8s linear forwards',
                  animationDelay: `${idx * 0.35}s`
                }}
              />
            ))}
          {activeEggSpecial.key === 'petal_gust' &&
            ['25%', '48%', '68%'].map((topPos, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: topPos,
                  left: '-8vw',
                  fontSize: '1.8rem',
                  animation: `petalGust ${2.8 + idx * 0.3}s ease-out forwards`,
                  animationDelay: `${idx * 0.12}s`
                }}
              >
                🌸
              </div>
            ))}
          {activeEggSpecial.key === 'snow_flurry' &&
            [12, 26, 42, 58, 74, 88].map((leftPct, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: '-6%',
                  left: `${leftPct}%`,
                  fontSize: '1.65rem',
                  animation: `floatUpDrift ${2.4 + (idx % 3) * 0.4}s linear reverse forwards`
                }}
              >
                ❄️
              </div>
            ))}
          {activeEggSpecial.key === 'prism_wave' && (
            <div
              style={{
                position: 'fixed',
                bottom: '16px',
                left: '16px',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                border: '2px solid #00f5d4',
                boxShadow: '0 0 24px rgba(0, 245, 212, 0.7)',
                animation: 'inkRipple 1.1s ease-out forwards'
              }}
            />
          )}
        </div>
      )}

      {/* Discreet Corner Hidden Easter Egg Charm (Never shown on Win9X) */}
      {eggConfig && themeKey !== 'win98' && (
        <div style={{ position: 'fixed', bottom: '16px', left: '16px', zIndex: 40, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.45rem', pointerEvents: 'none' }}>
          {eggMessage && (
            <div
              role="status"
              style={{
                background: 'var(--bg-panel-solid, rgba(15, 23, 42, 0.92))',
                color: 'var(--text-main, #ffffff)',
                border: '1px solid var(--border-color, rgba(255,255,255,0.25))',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
                borderRadius: '999px',
                padding: '0.35rem 0.85rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                maxWidth: '280px',
                animation: 'eggToastPop 3.4s ease-out forwards'
              }}
            >
              {eggMessage}
            </div>
          )}
          <button
            type="button"
            onClick={handleTriggerEasterEgg}
            title={eggConfig.hint}
            aria-label={eggConfig.hint}
            className="theme-easter-egg-charm"
            style={{
              pointerEvents: 'auto',
              width: '34px',
              height: '34px',
              borderRadius: '999px',
              background: 'var(--bg-panel-solid, rgba(15, 23, 42, 0.72))',
              border: '1px solid var(--border-color, rgba(255,255,255,0.22))',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.28)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.05rem',
              cursor: 'pointer'
            }}
          >
            {eggConfig.charm}
          </button>
        </div>
      )}
    </>
  );
};
