import DOMPurify from 'dompurify';
import {
  isSafeUrl,
  normalizeSpotifyEmbedUrl,
  normalizeAppleMusicEmbedUrl,
  isSafeAudioUrl
} from './urlValidation';

export {
  isSafeUrl,
  normalizeSpotifyEmbedUrl,
  normalizeAppleMusicEmbedUrl,
  isSafeAudioUrl
};

const ALLOWED_HTML_TAGS = [
  'a', 'b', 'blockquote', 'br', 'caption', 'center', 'code', 'dd', 'del', 'details',
  'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'hr', 'i', 'img', 'ins', 'li', 'mark', 'ol', 'p', 'pre', 's', 'small', 'span',
  'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead',
  'tr', 'u', 'ul', 'section', 'article', 'header', 'footer', 'aside', 'main', 'nav'
];

const ALLOWED_ATTRS = [
  'align', 'alt', 'aria-label', 'class', 'colspan', 'dir', 'height', 'href', 'lang',
  'open', 'rel', 'role', 'rowspan', 'src', 'start', 'style', 'target', 'title', 'valign', 'width'
];

function decodeCssEscapes(value: string): string {
  return value.replace(/\\([0-9a-fA-F]{1,6})\s?|\\([^\r\n\f0-9a-fA-F])/g, (_, hex, ch) => {
    if (ch) return ch;
    const cp = parseInt(hex, 16);
    if (!Number.isFinite(cp) || cp === 0 || cp > 0x10ffff) return '';
    return String.fromCodePoint(cp);
  });
}

function sanitizeInlineStyle(styleValue: string): string {
  const decoded = decodeCssEscapes(styleValue);
  const declarations = decoded.split(';');
  const safeParts: string[] = [];

  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!/^[a-z-]+$/.test(prop) || !val) continue;

    const compact = val.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
    if (
      compact.includes('expression(') ||
      compact.includes('javascript:') ||
      compact.includes('vbscript:') ||
      compact.includes('behavior:') ||
      compact.includes('-moz-binding') ||
      compact.includes('@import') ||
      compact.includes('data:') ||
      compact.includes('url(') ||
      (prop === 'position' && compact === 'fixed')
    ) {
      continue;
    }
    safeParts.push(`${prop}: ${val}`);
  }

  return safeParts.join('; ');
}

/**
 * Removes `<style ...>`, `</script>` etc. until none remain (a single pass can leave e.g.
 * `<sty<style>le>` behind), then escapes any remaining `<` so the CSS can never close the
 * surrounding <style> element. `\3c ` is the CSS escape for `<`.
 */
function stripHtmlTagBreakouts(value: string): string {
  let current = value;
  let previous: string;
  do {
    previous = current;
    current = current.replace(/<\s*(?:\/\s*)?(?:style|script)[^>]*(?:>|$)/gi, '');
  } while (current !== previous);
  return current.replace(/</g, '\\3c ');
}

/**
 * Defense-in-depth client-side CSS sanitizer (backend already AST-sandboxes CSS via css-tree).
 */
export function sanitizeCss(css: string | undefined | null): string {
  if (!css || typeof css !== 'string') return '';
  let out = stripHtmlTagBreakouts(decodeCssEscapes(css))
    .replace(/@import\b[^;]*(;|$)/gi, '')
    .replace(/@charset\b[^;]*(;|$)/gi, '')
    .replace(/expression\s*\(/gi, '/* blocked */(')
    .replace(/-moz-binding\s*:/gi, '/* blocked */:')
    .replace(/behavior\s*:/gi, '/* blocked */:')
    .replace(/javascript\s*:/gi, '/* blocked */:')
    .replace(/vbscript\s*:/gi, '/* blocked */:')
    .replace(/position\s*:\s*fixed/gi, 'position: relative');

  out = out.replace(/url\(\s*(['"]?)([^)'"]*)\1\s*\)/gi, (_match, _quote, rawTarget: string) => {
    const target = rawTarget.trim();
    if (isSafeUrl(target, true, false) || /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(target)) {
      return `url("${target.replace(/"/g, '%22')}")`;
    }
    return 'none';
  });

  return out;
}

let purifyHookInstalled = false;

function ensurePurifyHook(): void {
  if (purifyHookInstalled || typeof window === 'undefined') return;
  purifyHookInstalled = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (!(node instanceof Element)) return;
    const tag = node.tagName.toLowerCase();

    if (tag === 'a') {
      const href = node.getAttribute('href');
      if (href && !isSafeUrl(href, true, true)) {
        node.removeAttribute('href');
      }
      const target = (node.getAttribute('target') || '').trim().toLowerCase();
      if (target === '_blank') {
        node.setAttribute('target', '_blank');
      } else {
        node.removeAttribute('target');
      }
      node.setAttribute('rel', 'noopener noreferrer');
    }

    if (tag === 'img') {
      const src = node.getAttribute('src');
      if (!src || !isSafeUrl(src, true, false)) {
        node.removeAttribute('src');
        node.remove();
        return;
      }
    }

    if (node.hasAttribute('style')) {
      const safeStyle = sanitizeInlineStyle(node.getAttribute('style') || '');
      if (safeStyle) {
        node.setAttribute('style', safeStyle);
      } else {
        node.removeAttribute('style');
      }
    }
  });
}

/**
 * Strictly sanitizes custom HTML card content using DOMPurify.
 * Strips scripts, iframes, SVGs, forms, DOM-clobbering id/name attrs, event handlers, and unsafe URLs.
 */
export function sanitizeHtml(html: string | undefined | null): string {
  if (!html || typeof html !== 'string') return '';
  if (typeof window === 'undefined') return '';
  ensurePurifyHook();

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ALLOWED_HTML_TAGS,
    ALLOWED_ATTR: ALLOWED_ATTRS,
    ALLOW_DATA_ATTR: false,
    FORBID_ATTR: ['id', 'name'],
    ALLOW_UNKNOWN_PROTOCOLS: false
  });
}
