# Creating Themes Guide (Theme Engine v2)

WebNook's **Theme Engine v2** is declarative: each theme is defined as a self-contained module in `frontend/src/themes/definitions/` specifying its palette, bookshelf preview card, ambient scene, custom SVG cursor & pointer trail, click burst, Web Audio synthesis recipe, and bottom-right interactive Easter Egg.

---

## Architecture Overview

| Component / File | Purpose |
| :--- | :--- |
| `frontend/src/themes/types.ts` | Strongly typed `ThemeDefinition`, `AmbientSceneType`, `ThemeCursorConfig`, `ThemeClickBurstConfig`, `SoundSynthSpec`, and `ThemeEasterEggConfig` interfaces. |
| `frontend/src/themes/cursors.ts` | Compact `24×24` CSP-safe inline SVG cursor registry (`CURSOR_PRESETS`) plus `drawWin9xArrow()` for pixel ghost trails. |
| `frontend/src/themes/definitions/*.ts` | Individual declarative theme modules (`34` built-in themes). |
| `frontend/src/themes/registry.ts` | Exports `THEME_CATEGORIES`, `ALL_THEMES`, `getThemeById()`, and category helpers. |
| `frontend/src/utils/themeSoundEngine.ts` | Interprets each theme's `SoundSynthSpec` recipes (`tone`, `sweep`, `sequence`, `chord`, `noise_burst`, `preset`). |
| `frontend/src/components/nook/ThemeAmbientCanvas.tsx` | Full-viewport procedural 2D `<canvas>` backdrop scenes (drifting sunbeam dust motes, scrolling Outrun grids, aurora ribbons, bioluminescence, etc.). |
| `frontend/src/components/nook/ThemeAmbientScenes.tsx` | Architectural perimeter SVG/DOM overlays (Christmas scalloped perimeter fairy lights, greenhouse frond silhouettes, Win9X desktop icons, Menorah, etc.). |
| `frontend/src/components/nook/ThemeCursorTrail.tsx` | Sets `--theme-cursor` / `--theme-cursor-pointer` on desktop fine-pointer devices and draws auto-sleeping `<canvas>` cursor trails. |
| `frontend/src/components/nook/ThemeAnimationOverlay.tsx` | Composes canvas scenes, SVG scenes, cursor trails, click bursts, and the bottom-right Easter Egg charm button. |
| `frontend/src/styles/themeEngine.css` | CSS Custom Properties and component styling scoped under `.theme-<id>`. |

---

## Step 1: Create Your Theme Definition

Create `frontend/src/themes/definitions/myNewTheme.ts`:

```ts
import { ThemeDefinition } from '../types';

export const myNewTheme: ThemeDefinition = {
  id: 'my-new-theme',
  name: 'Sunset Conservatory',
  category: 'cute_cozy', // 'general' | 'retro' | 'cute_cozy' | 'futuristic' | 'seasonal'
  description: 'Warm sunset amber glasshouse with drifting motes and chime feedback',
  badge: '🌇',
  palette: {
    bg: '#1c1218',
    cardBg: 'rgba(42, 24, 34, 0.88)',
    accent: '#fb923c',
    text: '#fff7ed',
    border: '#fdba74'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-my-new-theme',
  previewStyle: {
    fontFamily: "'Fredoka', 'Outfit', sans-serif",
    borderRadius: '18px',
    borderStyle: 'solid',
    borderWidth: '2px',
    borderColor: '#fdba74',
    headerBg: 'linear-gradient(135deg, #7c2d12 0%, #fb923c 100%)',
    cardBg: 'rgba(42, 24, 34, 0.92)',
    accentGlow: '0 0 16px rgba(251, 146, 60, 0.4)',
    badge: '🌇',
    decorIcons: ['🌇', '🌿', '✨']
  },
  scene: 'greenhouse-sunbeams', // Or add a brand-new AmbientSceneType!
  cursor: {
    preset: 'leaf-quill',
    trail: 'botanical-motes',
    trailColor: 'rgba(253, 186, 116, 0.7)',
    trailSecondaryColor: 'rgba(254, 240, 138, 0.5)',
    trailDensity: 'medium' // 'low' | 'medium' | 'high'
  },
  clickBurst: {
    style: 'petals',
    color: '#fb923c',
    secondaryColor: '#fef08a'
  },
  sound: {
    click: { kind: 'sweep', waveform: 'sine', startFreq: 520, endFreq: 780, duration: 0.08, volume: 0.1 },
    guestbook: { kind: 'sequence', waveform: 'triangle', notes: [392, 493.88, 587.33, 783.99], duration: 0.24, spacing: 0.045, volume: 0.085 },
    easterEgg: { kind: 'sequence', waveform: 'triangle', notes: [523.25, 659.25, 783.99, 1046.5], duration: 0.26, spacing: 0.045, volume: 0.09 }
  },
  easterEgg: {
    charm: '🌇',
    hint: 'Catch the golden hour breeze',
    messages: ['Golden hour sunbeams warmed the room! 🌇', 'Evening chimes tuned gently ✨'],
    burstIcons: ['🌇', '✨', '🌿'],
    special: 'sunbeam_bloom'
  },
  defaultCardTitles: {
    bio: 'Studio Journal',
    music: 'Golden Hour Spin',
    friends: 'Circle of Friends',
    hobbies: 'Projects & Crafts',
    movies: 'Cozy Watchlist',
    books: 'Reading Stack',
    steam: 'Evening Games'
  }
};
```

### Reference: Cursors & Pointer Trails
- **Built-in SVG Cursor Presets (`CursorPresetId`)**: Defined in `frontend/src/themes/cursors.ts` as `24×24` high-contrast SVGs with explicit hotspots (`hotX`, `hotY`). To add a brand-new cursor shape:
  1. Add your ID to `CursorPresetId` in `frontend/src/themes/types.ts`.
  2. Add an entry in `CURSOR_PRESETS` inside `frontend/src/themes/cursors.ts` (keep stroke contrast strong so it stays legible over both light and dark panels, and keep dimensions `24×24` so Chromium/Firefox hardware cursor limits are respected).
- **Available Trail Modes (`CursorTrailType`)**:
  - `win9x-ghosts` — Classic stepped Windows 95/98 pixel pointer trail (`drawWin9xArrow`)
  - `sparkle-dust` — Twinkling 4-point stars
  - `neon-ribbon` — Glowing dual-tone smooth velocity polyline
  - `pixel-blocks` — Grid-snapped retro blocks
  - `water-ripples` — Expanding translucent water rings
  - `ink-dots` — Calligraphic ink droplets
  - `botanical-motes` — Floating sunlit dust/petals
  - `ember-sparks` — Rising glowing embers
  - `soft-halo` — Soft frosted gradient aura
  - `none` — Disables pointer trail

### Reference: Click Bursts & Audio Recipes
- **Click Burst Styles (`ClickBurstStyle`)**: `'ring' | 'particles' | 'star-burst' | 'bubbles' | 'hearts' | 'petals' | 'pixels' | 'paw-stamp' | 'coin-pop' | 'win9x-spark' | 'glitch-slice'`.
- **Declarative Sound Modes (`SoundSynthSpec`)**:
  - `tone` / `sweep`: `{ kind: 'sweep', waveform: 'sine', startFreq: 400, endFreq: 900, duration: 0.07, volume: 0.12 }`
  - `sequence`: `{ kind: 'sequence', waveform: 'triangle', notes: [523.25, 659.25, 783.99], duration: 0.22, spacing: 0.045, volume: 0.085 }`
  - `chord`: `{ kind: 'chord', waveform: 'sine', notes: [261.63, 329.63, 392], duration: 0.34, volume: 0.07 }`
  - `noise_burst`: `{ kind: 'noise_burst', duration: 0.045, filterFreq: 1800, volume: 0.12 }`
  - `preset`: `{ kind: 'preset', presetName: '...' }` referencing complex multi-node synths in `SOUND_PRESETS` inside `themeSoundEngine.ts` (e.g. `win9xClick`, `win9xGuestbook`, `win9xTada`, `catMeow`, `catPurr`, `catTrill`, `cyberSpark`, `cyberGlitch`, `fireworkPop`, `fireworkBurst`, `vhsTapeClick`, `vhsWarpChord`, `nordicPaperTurn`, `coffeePourSteam`, `halloweenTheremin`, `summerOceanWave`, `lunarGuzheng`, `greenhouseKalimba`, `valentineHarp`, `spaceWarp`, `pixelCoin`, `pixelLevelUp`).
  - Optional `clickRareEvent` triggers alternate FX + synchronized overlay events (`'coin'`, `'meow'`) at `chance` probability.
  - Optional `ambientEvent`: `'cyber_spark' | 'firework_burst'` schedules periodic full-screen discharge/rocket bursts when the tab is active.

### Reference: Ambient Scenes & Easter Eggs
- **Adding a Custom Ambient Scene**: Add a descriptive union member to `AmbientSceneType` in `types.ts`, then handle it inside `ThemeAmbientCanvas.tsx` (for procedural motion — particle physics, light beams, perspective grids, ripples) and/or `ThemeAmbientScenes.tsx` (for fixed perimeter SVG/DOM ornaments like garlands, window trims, or corner silhouettes). Keep `prefersReducedMotion` and `document.hidden` guards intact!
- **Easter Egg Charm Button**: Rendered in the bottom-right corner (`bottom: 16px; right: 16px`) for every theme. Set `buttonStyle: 'win9x'` for a classic gray beveled square button or omit (`'round'`) for a rounded glass pill. Available `EggSpecial` setpieces include `win9x_cascade`, `sunbeam_bloom`, `cat_walk`, `fish_swim`, `rainbow_arc`, `bat_flock`, `firework_finale`, `cyber_overclock`, `double_meteor`, `petal_gust`, `snow_flurry`, `prism_wave`, `ink_flourish`, `deco_shimmer`, `voice_pulse`, `material_pop`, `crt_reboot`, `vhs_rewind`, `arcade_1up`, `sugar_flurry`, `steam_burst`, and `synth_overdrive`.

---

## Step 2: Add Theme Stylesheet Rules (`themeEngine.css`)

Add a `.theme-<id>` block in `frontend/src/styles/themeEngine.css` defining all core CSS variables (`--bg-primary`, `--bg-panel`, `--bg-panel-solid`, `--text-main`, `--text-muted`, `--accent-color`, `--accent-hover`, `--border-color`, `--border-radius-main`, `--border-radius-btn`, `--font-family-main`, `--backdrop-blur`, `--box-shadow`) plus card `.nook-panel`, `.nook-panel-header`, `.btn-primary`, and `.btn-secondary` overrides.

> [!IMPORTANT]
> **Preserve User Style & Pop Overrides:** Never put `!important` on `border-radius`, `backdrop-filter`, `font-family`, or `background-color` inside `.theme-<id>` rules! `buildNookRootProps()` injects user overrides as CSS custom properties on the theme root element, and `!important` will break Customizer pickers.

Also keep mobile responsiveness (`@media (max-width: 768px)`) and `@media (prefers-reduced-motion: reduce)` fallbacks in mind if you add new keyframe animations.

---

## Step 3: Register in `registry.ts` & Backend Registry

1. Open `frontend/src/themes/registry.ts`.
2. Import your exported theme object (`import { myNewTheme } from './definitions/myNewTheme';`), re-export it, and add it to `ALL_THEMES`.
3. Open `backend/src/services/themeRegistry.ts` and add the matching theme metadata entry to `BACKEND_THEMES` so `GET /api/themes` and backend theme validation stay in sync with the frontend.
4. Optionally update `frontend/src/pages/HomePage.tsx` and docs if you change the total count badge.

---

## Step 4: Verify Build & Constraints

Run `npm run build` from the repository root (`tsc && vite build` + backend `tsc`) to verify zero TypeScript errors, valid CSS syntax, clean chunk splitting (`themes` chunk stays lazy-loaded for Nook pages), and full compatibility.
