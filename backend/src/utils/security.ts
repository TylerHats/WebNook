import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction, RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import sanitizeHtmlLib from 'sanitize-html';
import { dataDir, queryOne } from '../db/connection';
import { getCachedSiteUrl, isSettingsCacheLoaded } from '../services/settingsCache';
import { sandboxCustomCss, sanitizeInlineStyleDeclarations } from './cssSandbox';

const jwtSecretFilePath = path.join(dataDir, '.jwt_secret');
let cachedJwtSecret: string | null = null;

/**
 * Returns the active JWT signing secret.
 * Uses process.env.JWT_SECRET when provided, otherwise loads or generates a
 * persistent cryptographically random 64-byte hex secret in DATA_DIR/.jwt_secret.
 */
export function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length > 0) {
    return envSecret;
  }

  if (cachedJwtSecret) {
    return cachedJwtSecret;
  }

  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (fs.existsSync(jwtSecretFilePath)) {
      const stored = fs.readFileSync(jwtSecretFilePath, 'utf8').trim();
      if (stored.length >= 32) {
        cachedJwtSecret = stored;
        return stored;
      }
    }
    const generated = crypto.randomBytes(64).toString('hex');
    fs.writeFileSync(jwtSecretFilePath, generated, { encoding: 'utf8', mode: 0o600 });
    cachedJwtSecret = generated;
    return generated;
  } catch {
    if (!cachedJwtSecret) {
      cachedJwtSecret = crypto.randomBytes(64).toString('hex');
    }
    return cachedJwtSecret;
  }
}

export function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || proto === 'https';
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(cookie => {
    const idx = cookie.indexOf('=');
    if (idx > 0) {
      const key = cookie.slice(0, idx).trim();
      const rawVal = cookie.slice(idx + 1).trim();
      try {
        cookies[key] = decodeURIComponent(rawVal);
      } catch {
        cookies[key] = rawVal;
      }
    }
  });
  return cookies;
}

export function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Removes trailing "/" characters in linear time (a `/\/+$/` regex backtracks polynomially on
 * long runs of slashes in untrusted input).
 */
export function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47 /* '/' */) end--;
  return end === value.length ? value : value.slice(0, end);
}

/** Linear-time e-mail shape check used for sign-up and setup (local@domain.tld, max 254 chars). */
export function isPlausibleEmail(value: string): boolean {
  if (!value || value.length > 254) return false;
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@')) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (/\s/.test(local) || /\s/.test(domain)) return false;
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1;
}

export function normalizeConfiguredUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = stripTrailingSlashes(raw.trim());
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return stripTrailingSlashes(`${parsed.protocol}//${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`);
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves the external base URL from an explicit site_url setting first, then the
 * ORIGIN environment variable, and finally (display-only) the request's Host header.
 *
 * SECURITY: the Host-header fallback is attacker-controllable. Only use this for
 * non-sensitive, display-only purposes (legal pages, WebAuthn RP ID hints that the
 * browser re-validates). Never use it to build links that carry secrets such as
 * password-reset or email-verification tokens; use getEmailLinkBaseUrl() instead.
 */
export function getBaseUrl(req?: Request, configuredSiteUrl?: string): string {
  const configured = normalizeConfiguredUrl(configuredSiteUrl) || normalizeConfiguredUrl(process.env.ORIGIN);
  if (configured) {
    return configured;
  }

  if (req) {
    const proto = isHttpsRequest(req) ? 'https' : 'http';

    const rawHost = String(req.get('host') || req.headers.host || '')
      .split(',')[0]
      .trim();
    if (rawHost && /^[a-zA-Z0-9._:-]+$/.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
  }

  return `http://localhost:${process.env.PORT || 4000}`;
}

async function loadConfiguredSiteUrl(): Promise<string | undefined> {
  if (isSettingsCacheLoaded()) {
    return getCachedSiteUrl();
  }
  const cached = getCachedSiteUrl();
  if (cached) {
    return cached;
  }
  try {
    const row = await queryOne<{ value: string }>('SELECT value FROM system_settings WHERE key = "site_url"');
    return row?.value;
  } catch {
    return undefined;
  }
}

export async function getEffectiveBaseUrl(req?: Request): Promise<string> {
  return getBaseUrl(req, await loadConfiguredSiteUrl());
}

/**
 * Returns the administrator-configured public URL (Admin → Settings → Public Site URL,
 * falling back to the ORIGIN environment variable), or null when neither is set.
 * Never consults request headers.
 */
export function resolveTrustedBaseUrl(configuredSiteUrl?: string): string | null {
  return normalizeConfiguredUrl(configuredSiteUrl) || normalizeConfiguredUrl(process.env.ORIGIN);
}

let warnedMissingEmailBaseUrl = false;

/**
 * Base URL for links embedded in outgoing emails (password reset, email verification,
 * notification buttons). Only trusted, administrator-configured values are used:
 *   1. the Public Site URL setting (site_url), then
 *   2. the ORIGIN environment variable.
 * Outside production, http://localhost:PORT is used as a developer convenience.
 * In production with neither configured, this returns null and callers must refuse to
 * send token-bearing links. The request Host header is never trusted here, because an
 * attacker could otherwise get password-reset tokens delivered to a domain they control.
 */
export async function getEmailLinkBaseUrl(): Promise<string | null> {
  const trusted = resolveTrustedBaseUrl(await loadConfiguredSiteUrl());
  if (trusted) {
    return trusted;
  }
  if (process.env.NODE_ENV !== 'production') {
    return `http://localhost:${process.env.PORT || 4000}`;
  }
  if (!warnedMissingEmailBaseUrl) {
    warnedMissingEmailBaseUrl = true;
    console.warn(
      '[WebNook] WARNING: No public site URL is configured. Password-reset and email-verification ' +
        'links will NOT be sent. Set "Public Site URL" in Admin Dashboard → Settings, or set the ' +
        'ORIGIN environment variable (e.g. ORIGIN=https://nook.example.com).'
    );
  }
  return null;
}

/** Test-only helper to reset the one-time warning flag. */
export function __resetEmailBaseUrlWarningForTests(): void {
  warnedMissingEmailBaseUrl = false;
}

/**
 * Verifies that relativePath resolves strictly inside baseDir (including symlink targets).
 */
export function safePathInside(baseDir: string, relativePath: string): string | null {
  if (!relativePath || relativePath.includes('\0')) return null;
  const cleanRel = relativePath.replace(/^[/\\]+/, '');
  if (!cleanRel) return null;

  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleanRel);

  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }

  if (fs.existsSync(resolvedTarget)) {
    try {
      const realBase = fs.realpathSync(resolvedBase);
      const realTarget = fs.realpathSync(resolvedTarget);
      if (!realTarget.startsWith(realBase + path.sep)) {
        return null;
      }
      return realTarget;
    } catch {
      return null;
    }
  }

  return resolvedTarget;
}

/**
 * Per-client-IP fixed-window rate limiter (in-memory), backed by express-rate-limit.
 * Responds with HTTP 429 `{ error }` once `max` requests are exceeded within `windowMs`.
 * Client IPs come from `req.ip`, so X-Forwarded-For is only honoured when TRUST_PROXY is set.
 */
export function createRateLimiter(opts: { windowMs: number; max: number; message?: string }): RequestHandler {
  const errorMessage = opts.message || 'Too many requests, please try again later.';
  return rateLimit({
    windowMs: opts.windowMs,
    limit: opts.max,
    legacyHeaders: true, // X-RateLimit-Limit / X-RateLimit-Remaining (unchanged for clients)
    standardHeaders: false,
    // WebNook logs its own TRUST_PROXY guidance when X-Forwarded-For arrives untrusted.
    validate: { xForwardedForHeader: false },
    handler: (_req: Request, res: Response) => {
      res.status(429).json({ error: errorMessage });
    }
  });
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  tab: '\t',
  newline: '\n'
};

/** Decodes one level of numeric and common named HTML entities in a single left-to-right pass. */
function decodeHtmlEntitiesOnce(str: string): string {
  return str.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,7}));?/gi, (match, dec, hex, name) => {
    if (dec || hex) {
      const code = dec ? Number(dec) : parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    const named = NAMED_HTML_ENTITIES[String(name).toLowerCase()];
    return named !== undefined ? named : match;
  });
}

/**
 * Fully decodes (possibly nested) HTML entities for URL safety checks. Decoding is repeated until
 * the value stops changing (bounded), so `&amp;#106;avascript:` is seen as `javascript:`.
 */
function decodeHtmlEntities(str: string): string {
  let current = str;
  for (let i = 0; i < 5; i++) {
    const next = decodeHtmlEntitiesOnce(current);
    if (next === current) break;
    current = next;
  }
  return current;
}

export function isSafeUrl(url: string, allowRelative = false, allowMailto = true): boolean {
  if (!url) return false;
  const decoded = decodeHtmlEntities(String(url)).trim();
  const compact = decoded.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  if (!compact) return false;

  if (compact.startsWith('#')) return true;

  if (allowRelative && decoded.startsWith('/') && !compact.startsWith('//') && !compact.startsWith('/\\')) {
    return true;
  }

  if (compact.startsWith('https://') || compact.startsWith('http://')) {
    return true;
  }

  if (allowMailto && compact.startsWith('mailto:')) {
    return true;
  }

  return false;
}

const SPOTIFY_ALLOWED_HOSTS = new Set(['open.spotify.com', 'play.spotify.com']);
const SPOTIFY_PATH_RE = /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]{10,40})\/?$/;

export function normalizeSpotifyEmbedUrl(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u0020]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    if (!SPOTIFY_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    const match = parsed.pathname.match(SPOTIFY_PATH_RE);
    if (!match) return null;
    const [, kind, id] = match;
    return `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`;
  } catch {
    return null;
  }
}

const APPLE_ALLOWED_HOSTS = new Set(['music.apple.com', 'embed.music.apple.com']);
const APPLE_PATH_RE = /^\/[a-z]{2}\/(album|song|playlist|music-video|station)\/[^<>'"\s\\]+$/i;

export function normalizeAppleMusicEmbedUrl(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u0020]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    if (!APPLE_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (parsed.pathname.includes('..') || !APPLE_PATH_RE.test(parsed.pathname)) return null;

    const cleanParams = new URLSearchParams();
    const itemId = parsed.searchParams.get('i');
    if (itemId && /^[0-9]+$/.test(itemId)) {
      cleanParams.set('i', itemId);
    }
    cleanParams.set('theme', 'dark');
    return `https://embed.music.apple.com${parsed.pathname}?${cleanParams.toString()}`;
  } catch {
    return null;
  }
}

export function isSafeAudioUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false;

  if (trimmed.startsWith('/uploads/')) {
    const rest = trimmed.slice('/uploads/'.length).split('?')[0];
    return /^[A-Za-z0-9._-]+$/.test(rest) && !rest.includes('..');
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function sanitizeCss(css: string): string {
  return sandboxCustomCss(css).css;
}

const ALLOWED_HTML_TAGS = [
  'div', 'span', 'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins', 'mark', 'small', 'sub', 'sup',
  'blockquote', 'pre', 'code', 'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
  'a', 'img', 'figure', 'figcaption', 'details', 'summary', 'center',
  'section', 'article', 'header', 'footer', 'aside', 'main', 'nav'
];

const GLOBAL_SAFE_ATTRS = [
  'class', 'title', 'dir', 'lang', 'aria-label', 'role',
  'align', 'valign', 'colspan', 'rowspan', 'width', 'height', 'style'
];

/**
 * Strict parser-backed HTML sanitizer for Custom HTML Nook cards using sanitize-html + css-tree.
 * Prevents tag/attribute parser differentials, DOM clobbering (`id`/`name` stripped),
 * scripts, iframes, SVGs, forms, event handlers, and unsafe URLs.
 */
export function sanitizeHtml(html: string): string {
  if (!html || typeof html !== 'string') return '';

  return sanitizeHtmlLib(html, {
    allowedTags: ALLOWED_HTML_TAGS,
    allowedAttributes: {
      '*': GLOBAL_SAFE_ATTRS,
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['http', 'https']
    },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    parseStyleAttributes: false,
    transformTags: {
      '*': (tagName, attribs) => {
        const nextAttribs = { ...attribs };
        if (typeof nextAttribs.style === 'string') {
          const safeStyle = sanitizeInlineStyleDeclarations(nextAttribs.style);
          if (safeStyle) {
            nextAttribs.style = safeStyle;
          } else {
            delete nextAttribs.style;
          }
        }
        return { tagName, attribs: nextAttribs };
      },
      a: (tagName, attribs) => {
        const nextAttribs = { ...attribs };
        if (nextAttribs.href && !isSafeUrl(nextAttribs.href, true, true)) {
          delete nextAttribs.href;
        }
        if (nextAttribs.target && nextAttribs.target.toLowerCase() === '_blank') {
          nextAttribs.target = '_blank';
          nextAttribs.rel = 'noopener noreferrer';
        } else {
          delete nextAttribs.target;
          nextAttribs.rel = 'noopener noreferrer';
        }
        return { tagName, attribs: nextAttribs };
      },
      img: (tagName, attribs) => {
        const nextAttribs = { ...attribs };
        if (nextAttribs.src && !isSafeUrl(nextAttribs.src, true, false)) {
          delete nextAttribs.src;
        }
        return { tagName, attribs: nextAttribs };
      }
    }
  });
}
