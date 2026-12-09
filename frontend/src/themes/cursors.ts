import { CursorPresetId } from './types';

interface SvgCursorEntry {
  hotX: number;
  hotY: number;
  svg: string;
  pointerHotX?: number;
  pointerHotY?: number;
  pointerSvg?: string;
}

const wrapSvg = (inner: string, size = 24) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>`;

/**
 * Shared classic Windows 95/98 pixelated arrow & pointing hand SVG definitions
 */
const WIN9X_ARROW_INNER =
  `<path d="M2 1L2 19L6.5 14.8L9.6 21.5L12.3 20.3L9.3 13.7L15 13.7Z" fill="#ffffff" stroke="#000000" stroke-width="1.6" stroke-linejoin="miter"/>`;

const WIN9X_HAND_INNER =
  `<path d="M8 2L10.5 2L10.5 10L16 10L18.5 11.5L18.5 17.5L15 22L8 22L5 17L5 12L8 12Z" fill="#ffffff" stroke="#000000" stroke-width="1.5" stroke-linejoin="miter"/><rect x="8" y="2" width="2.5" height="9" fill="#ffffff" stroke="#000000" stroke-width="1.2"/>`;

function makeArrowInner(fill: string, stroke: string, accentDot?: string): string {
  return `<path d="M3 2L3 18.5L7.6 14.3L10.8 21L13.3 19.9L10.2 13.3L16 13.3Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>${
    accentDot ? `<circle cx="17.5" cy="6.5" r="2.2" fill="${accentDot}" stroke="${stroke}" stroke-width="0.9"/>` : ''
  }`;
}

export const CURSOR_PRESETS: Record<Exclude<CursorPresetId, 'default'>, SvgCursorEntry> = {
  'win9x-arrow': {
    hotX: 2,
    hotY: 1,
    svg: wrapSvg(WIN9X_ARROW_INNER),
    pointerHotX: 8,
    pointerHotY: 2,
    pointerSvg: wrapSvg(WIN9X_HAND_INNER)
  },
  'prism-drop': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(`<path d="M4 2L17 10.5L10.2 12.6L7.6 19.5Z" fill="#a5f3fc" stroke="#1e1b4b" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 2L10.2 12.6" stroke="#ffffff" stroke-width="1"/>`)
  },
  'liquid-orb': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(`<path d="M4 2L17 9.5L10.6 12.5L7.6 19Z" fill="#38bdf8" stroke="#0f172a" stroke-width="1.4" stroke-linejoin="round"/><circle cx="17" cy="17" r="2.6" fill="#c084fc" stroke="#ffffff" stroke-width="0.9"/>`)
  },
  'fountain-nib': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(`<path d="M3 2L16.5 8.5L12.5 13L15 16L11 20L8.5 17.5L3 2Z" fill="#c2410c" stroke="#1c1917" stroke-width="1.3" stroke-linejoin="round"/><line x1="3" y1="2" x2="9.5" y2="10.5" stroke="#fffdf8" stroke-width="1.2"/><circle cx="9.8" cy="10.8" r="1.4" fill="#fffdf8"/>`)
  },
  'deco-diamond': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(`<path d="M4 2L17 8.5L11 12.5L7.5 19Z" fill="#d4af37" stroke="#0c0b0e" stroke-width="1.5"/><path d="M5.5 4.2L13 9L9.8 11.2Z" fill="#fef3c7"/>`)
  },
  'gamer-pointer': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(makeArrowInner('#5865f2', '#0f172a', '#22c55e'))
  },
  'material-dot': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(`<path d="M3 2L18 9.5L11.2 12.2L8.4 19.2Z" fill="#d0bcff" stroke="#1c1b1f" stroke-width="1.5" stroke-linejoin="round"/><circle cx="17.5" cy="17.5" r="2.6" fill="#ffb4ab" stroke="#1c1b1f" stroke-width="1"/>`)
  },
  'crt-block': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(`<path d="M3 2L3 18L7.5 14L11 20L13.5 18.8L10.2 13L15.5 13Z" fill="#33ff66" stroke="#021406" stroke-width="1.5" stroke-linejoin="miter"/>`)
  },
  'vhs-arrow': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(`<path d="M5 3L5 19L9.5 15L12.5 21L15 20L12 14L17.5 14Z" fill="#ff7597" opacity="0.6"/><path d="M3 2L3 18L7.5 14L10.5 20L13 19L10 13L15.5 13Z" fill="#48e5c2" stroke="#1c1433" stroke-width="1.4"/>`)
  },
  'aero-glass': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(`<path d="M3 2L3 18.5L7.6 14.3L10.8 21L13.3 19.9L10.2 13.3L16 13.3Z" fill="#7dd3fc" stroke="#0c2340" stroke-width="1.5" stroke-linejoin="round"/><path d="M4.5 4.2L4.5 13.5L9.5 11.2Z" fill="#ffffff" opacity="0.75"/>`)
  },
  'pixel-sword': {
    hotX: 2,
    hotY: 2,
    svg: wrapSvg(`<path d="M2 2H6V6H10V10H14V14H17V16H14V19H12V16H10V14H8V10H4V6H2Z" fill="#00ffcc" stroke="#0c051a" stroke-width="1.2"/><rect x="13" y="13" width="6" height="6" fill="#ff007f" stroke="#0c051a" stroke-width="1.1"/>`)
  },
  'fluent-arrow': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(makeArrowInner('#f8fafc', '#0f172a', '#38bdf8'))
  },
  'cat-paw': {
    hotX: 12,
    hotY: 8,
    svg: wrapSvg(`<ellipse cx="12" cy="14.5" rx="5.5" ry="4.5" fill="#fbcfe8" stroke="#831843" stroke-width="1.4"/><circle cx="6.5" cy="9" r="2.1" fill="#fbcfe8" stroke="#831843" stroke-width="1.3"/><circle cx="10.2" cy="6.2" r="2.1" fill="#fbcfe8" stroke="#831843" stroke-width="1.3"/><circle cx="14.2" cy="6.2" r="2.1" fill="#fbcfe8" stroke="#831843" stroke-width="1.3"/><circle cx="17.8" cy="9.2" r="2.1" fill="#fbcfe8" stroke="#831843" stroke-width="1.3"/>`)
  },
  'leaf-quill': {
    hotX: 3,
    hotY: 3,
    svg: wrapSvg(`<path d="M3 3C11 3 18 7.5 19.5 15.5C12.5 17 6.5 13 3 3Z" fill="#6ee7b7" stroke="#064e3b" stroke-width="1.4" stroke-linejoin="round"/><path d="M3.5 3.5L16.5 14" stroke="#ecfdf5" stroke-width="1.2" stroke-linecap="round"/>`)
  },
  'strawberry-pip': {
    hotX: 4,
    hotY: 3,
    svg: wrapSvg(`<path d="M5 4C11 3.5 17 8 15.5 15.5C10.5 19.5 5 14 5 4Z" fill="#fb7185" stroke="#4a2511" stroke-width="1.4"/><path d="M4 4.5L9.5 3.2L8.2 7.5Z" fill="#4ade80" stroke="#14532d" stroke-width="1"/><circle cx="10.2" cy="10.5" r="0.9" fill="#fef3c7"/><circle cx="12.4" cy="13.5" r="0.9" fill="#fef3c7"/>`)
  },
  'cloud-sparkle': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(makeArrowInner('#ffffff', '#0284c7', '#bae6fd'))
  },
  'star-wand': {
    hotX: 6,
    hotY: 6,
    svg: wrapSvg(`<line x1="8" y1="8" x2="20" y2="20" stroke="#f472b6" stroke-width="2.6" stroke-linecap="round"/><path d="M7 1L8.7 5.2L13 6.5L8.7 8L7 12.2L5.3 8L1 6.5L5.3 5.2Z" fill="#facc15" stroke="#831843" stroke-width="1.2"/>`)
  },
  'pastel-heart': {
    hotX: 4,
    hotY: 3,
    svg: wrapSvg(makeArrowInner('#f9a8d4', '#831843', '#fef08a'))
  },
  'coffee-bean': {
    hotX: 4,
    hotY: 3,
    svg: wrapSvg(makeArrowInner('#f59e0b', '#292524', '#fde68a'))
  },
  'moon-crescent': {
    hotX: 4,
    hotY: 3,
    svg: wrapSvg(`<path d="M5 3C11 3.5 15 8.5 14 15C10 13.5 9 8.5 12 5C9.5 4.2 7 4.2 5 3Z" fill="#e9d5ff" stroke="#1e1b4b" stroke-width="1.3"/><path d="M5 3L17 9L11 12L8.5 18Z" fill="#c084fc" stroke="#09090b" stroke-width="1.3" opacity="0.9"/>`)
  },
  'neon-crosshair': {
    hotX: 12,
    hotY: 12,
    svg: wrapSvg(`<circle cx="12" cy="12" r="6.5" fill="none" stroke="#00f3ff" stroke-width="1.6"/><circle cx="12" cy="12" r="2" fill="#ffe600"/><line x1="12" y1="2" x2="12" y2="7" stroke="#ff007f" stroke-width="1.6"/><line x1="12" y1="17" x2="12" y2="22" stroke="#ff007f" stroke-width="1.6"/><line x1="2" y1="12" x2="7" y2="12" stroke="#00f3ff" stroke-width="1.6"/><line x1="17" y1="12" x2="22" y2="12" stroke="#00f3ff" stroke-width="1.6"/>`)
  },
  'synth-triangle': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(`<path d="M3 2L19 10L11 12.5L8 19.5Z" fill="#ff2a85" stroke="#00f5d4" stroke-width="1.4" stroke-linejoin="round"/>`)
  },
  'orbital-reticle': {
    hotX: 12,
    hotY: 12,
    svg: wrapSvg(`<circle cx="12" cy="12" r="7" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="2.2" fill="#ffffff" stroke="#6366f1" stroke-width="1.2"/><path d="M12 2V5M12 19V22M2 12H5M19 12H22" stroke="#a5b4fc" stroke-width="1.4"/>`)
  },
  'abyss-jelly': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(`<path d="M4 2L17 9.5L10.5 12L7.5 18.5Z" fill="#00f5d4" stroke="#02101c" stroke-width="1.5"/><circle cx="16.5" cy="17" r="2" fill="#a855f7" stroke="#00f5d4" stroke-width="0.9"/>`)
  },
  'snowflake-gem': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(makeArrowInner('#e0f2fe', '#0f172a', '#38bdf8'))
  },
  'holly-star': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(`<path d="M4 2L17.5 9.5L11 12.2L8 19Z" fill="#fde68a" stroke="#14532d" stroke-width="1.5"/><circle cx="17" cy="16.5" r="2.1" fill="#dc2626" stroke="#14532d" stroke-width="0.9"/>`)
  },
  'dreidel-star': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(makeArrowInner('#93c5fd', '#0f172a', '#facc15'))
  },
  'cupid-arrow': {
    hotX: 3,
    hotY: 2,
    svg: wrapSvg(`<path d="M3 2L18 9L11.5 12L8.5 19Z" fill="#fb7185" stroke="#4c0519" stroke-width="1.4"/><path d="M15.5 15.5C15.5 14 17.2 13.5 18 14.7C18.8 13.5 20.5 14 20.5 15.5C20.5 17.2 18 19 18 19C18 19 15.5 17.2 15.5 15.5Z" fill="#fda4af" stroke="#4c0519" stroke-width="0.9"/>`)
  },
  'gold-brush': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(`<path d="M4 2L18 9.2L11.4 12.2L8.2 19.2Z" fill="#fbbf24" stroke="#450a0a" stroke-width="1.5"/><circle cx="17" cy="16.5" r="2.2" fill="#dc2626" stroke="#fbbf24" stroke-width="1"/>`)
  },
  'sparkler-tip': {
    hotX: 5,
    hotY: 4,
    svg: wrapSvg(`<line x1="8" y1="8" x2="20" y2="20" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/><path d="M7 1L8.5 5L12.5 6.5L8.5 8L7 12L5.5 8L1.5 6.5L5.5 5Z" fill="#facc15" stroke="#070b1e" stroke-width="1"/>`)
  },
  'bat-pointer': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(makeArrowInner('#f97316', '#0f051d', '#a855f7'))
  },
  'sakura-petal': {
    hotX: 3,
    hotY: 3,
    svg: wrapSvg(`<path d="M3 3C9.5 3.5 16 7 17.5 14C11 16.5 5 11.5 3 3Z" fill="#f9a8d4" stroke="#831843" stroke-width="1.3"/><path d="M4.5 4.5L13 11.5" stroke="#fdf2f8" stroke-width="1.1"/>`)
  },
  'sun-shell': {
    hotX: 4,
    hotY: 2,
    svg: wrapSvg(makeArrowInner('#fde047', '#082f49', '#38bdf8'))
  },
  'maple-leaf': {
    hotX: 3,
    hotY: 3,
    svg: wrapSvg(makeArrowInner('#fb923c', '#431407', '#dc2626'))
  }
};

export function getThemeCursorCss(preset: CursorPresetId): string {
  if (!preset || preset === 'default') return 'auto';
  const entry = CURSOR_PRESETS[preset];
  if (!entry) return 'auto';
  return `url("data:image/svg+xml,${encodeURIComponent(entry.svg)}") ${entry.hotX} ${entry.hotY}, auto`;
}

export function getThemePointerCursorCss(preset: CursorPresetId): string {
  if (!preset || preset === 'default') return 'pointer';
  const entry = CURSOR_PRESETS[preset];
  if (!entry) return 'pointer';
  if (entry.pointerSvg) {
    return `url("data:image/svg+xml,${encodeURIComponent(entry.pointerSvg)}") ${entry.pointerHotX ?? 6} ${entry.pointerHotY ?? 2}, pointer`;
  }
  return `url("data:image/svg+xml,${encodeURIComponent(entry.svg)}") ${entry.hotX} ${entry.hotY}, pointer`;
}

/**
 * Draws a crisp classic Windows 95/98 cursor ghost onto a 2D canvas
 * for the stepped retro cursor trail effect.
 */
export function drawWin9xArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(Math.round(x), Math.round(y));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 16);
  ctx.lineTo(4, 12.5);
  ctx.lineTo(7, 18.5);
  ctx.lineTo(9.2, 17.4);
  ctx.lineTo(6.3, 11.4);
  ctx.lineTo(11.5, 11.4);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#000000';
  ctx.stroke();
  ctx.restore();
}
