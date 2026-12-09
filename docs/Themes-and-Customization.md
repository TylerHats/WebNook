# Themes & Customization Guide

WebNook features **34 handcrafted themes** organized into five bookshelf categories, plus deep customization controls for colors, card geometry, glass blur, glow, patterns, typography, and AST-sandboxed custom CSS.

## Theme Bookshelves (34 Themes)

- **General:** Modern Glass (`glassmorphism`), Nordic Editorial (`nordic-paper`), Art Deco Noir (`obsidian-gold`), Gamer Dark (`discord`), Liquid Crystal Glass (`liquid-glass`), Material You Expressive (`material-expressive`)
- **Retro:** Win9X Classic (`win9x`), Phosphor Terminal (`crt-terminal`), 90s VHS Mallwave (`vapor-mall`), Frutiger Aero Win 7 (`frutiger-aero`), 8-Bit Pixel Arcade (`pixel-arcade`), Fluent OS (`win11`)
- **Cute & Cozy:** Cozy Cat Café (`cat-cafe`), Mossy Greenhouse (`botanical-greenhouse`), Strawberry Bakery (`cottage-bakery`), Fluffy Cloud Dream (`cloud-dream`), Magical Girl Kawaii (`magical-girl`), Y2K Retro Pastel (`pastel`), Cozy Coffee (`coffee`), Midnight Velvet (`velvet`)
- **Futuristic:** Cyberpunk Y2K (`cyberpunk`), Synthwave Neon (`synthwave`), Orbital Nebula (`deep-space`), Bioluminescent Reef (`bioluminescent-abyss`)
- **Seasonal:** Winter Wonderland (`seasonal-winter`), Velvet Valentine (`valentines`), Lunar Lantern Festival (`lunar-new-year`), Midnight Fireworks (`new-year-fireworks`), Cozy Christmas Eve (`christmas`), Festival of Lights (`hanukkah`), Spooky Halloween Night (`halloween`), Spring Blossom (`spring`), Tropical Summer Sun (`summer`), Autumn Harvest (`autumn`)

## 5-Channel Palette & Style Pop Overrides

Inside **Customizer → Choose Nook Theme & Color Palettes**, you can customize:
1. **5 Color Pickers:** Base Background, Card Panel Surface, Accent Highlight, Main Text Color, and Card Border Color — with a **Reset to Theme Defaults** button to snap back cleanly to the selected theme's palette.
2. **Style & Pop Overrides:**
   - **Corner Shape:** `Theme Default`, `Sharp (2px)`, `Soft (10px)`, `Rounded (20px)`, `Expressive Pill (28px)`
   - **Backdrop Glass Blur:** `Theme Default`, `Crisp / No Blur`, `Subtle (8px)`, `Medium Frost (18px)`, `Heavy Crystal (30px)`
   - **Panel Accent Glow:** `Theme Default`, `Flat / No Glow`, `Soft Ambient Halo`, `Vibrant Neon Pop`
   - **Background Pattern:** `Theme Default`, `Solid / Clean`, `Polka Dot Matrix`, `Blueprint Grid`, `CRT Scanlines`, `Starfield Sparkle`, `Retro Diagonal Stripes`
   - **Typography Override:** `Outfit`, `Space Grotesk`, `Fredoka`, `Playfair Display`, `JetBrains Mono`, `VT323`, `Press Start 2P`
3. **Theme Sound Effects, Custom Cursors, Procedural Scenes & Easter Eggs:** Every theme includes toggleable bespoke synthesized Web Audio feedback (click, Guestbook, and celebration cues), custom SVG cursors & pointer trails (including authentic stepped Win9X cursor ghosts), procedural `<canvas>` + architectural perimeter scenes (glowing multi-edge Christmas fairy lights, volumetric Greenhouse sunbeams that illuminate passing dust motes, aurora ribbons, Outrun grids, and more), and a bottom-right interactive **Easter Egg charm** on all 34 themes (including Win9X!). `prefers-reduced-motion` is respected automatically.

> 🛠️ Want to build your own theme? See the [Creating Themes Guide](Creating-Themes.md) for the declarative Theme Engine v2 specification.

## Custom Card Layout, Media Gallery, Music & Custom HTML/CSS

- **Card Reordering & Custom Titles:** Reorder cards (`bio`, `media_gallery`, `music`, `friends`, `hobbies`, `movies`, `books`, `steam`, `markdown`, `html`), add up to multiple `media_gallery`, `markdown`, or `html` blocks, override titles per card, or toggle card visibility.
- **Media Gallery Cards (1–5 Mixed Photos & Videos):** Upload up to 5 mixed photos (`PNG`, `JPG`, `WebP`, animated `GIF`) and videos (`MP4`, `WebM`, `MOV`, up to 50 MB) per gallery card or click **Pick from Library** to reuse existing files from your Personal Media Library without using extra storage quota.
  - **Count-Based Adaptive Layouts:** Automatically adapts layout presets as items are added (`1`: Spotlight/Cinema/Natural Portrait; `2`: Side-by-Side/2:1 Split/Stacked; `3`: Hero Top/Hero Left/Strip; `4`: 2×2 Grid/Hero+3/Mosaic; `5`: 2+3 Collage/Hero+4/Showcase Filmstrip).
  - **Non-Mandatory Cropping & Retained Originals:** Photos open with a `1:1` Square Recommended cropper alongside `4:3`, `16:9`, `4:5`, Original Ratio, or **Use Full Original (No Crop)**. Originals are retained so you can adjust crops non-destructively at any time.
  - **Frames, Filters, Posters & Lightbox:** Pick from 7 frame styles (including **Theme-Styled Frame**, **Polaroid Matte**, **35mm Filmstrip**, **Frosted Glass**, and **Scrapbook Tape**), 7 CSS photo/video filters (`card` + per-item overrides), automatic H.264/AAC MP4 transcoding with `.webp` first-frame poster previews (for crisp iOS/mobile playback), captions, reordering, and a keyboard-navigable Lightbox (`Esc`, `←`, `→`).
- **Music Playlists:** Upload audio files (`MP3`, `WAV`, `OGG`, `FLAC`, `M4A`, `AAC`, `OPUS`, `WEBM`, up to 50 MB; automatically transcoded to 44.1 kHz MP3 when `ffmpeg` is present — uploading directly inside a Music card keeps your main background track untouched via `?card_only=true`) or link validated Spotify & Apple Music tracks. Clicking **Spotify** or **Apple Music** in the playback hint links directly to the web player.
- **Custom HTML & AST-Scoped CSS Sandbox:** Custom CSS overrides are parsed through a server-side `css-tree` AST sandbox that automatically prefixes rules under `.nook-user-scope` while preserving safe custom properties (`--*`) and `var()` fallbacks, blocking `@import`, `position: fixed`/`var()`, root/sibling escapes, and untrusted `url()` values. Click **Validate CSS** in the Customizer to inspect sandbox notes live. Custom HTML cards and embed URLs are sanitized via `sanitize-html` / DOMPurify and strict embed allowlists.

