/**
 * Pure URL and media-embed validators (kept separate from DOMPurify so non-HTML routes
 * never eagerly pull DOMPurify into the entry chunk preload graph).
 */

export function isSafeUrl(url: string | undefined | null, allowRelative = true, allowMailto = true): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  const normalized = trimmed.replace(/[\u0000-\u0020]+/g, '');
  if (!normalized) return false;

  if (allowRelative) {
    if (
      normalized.startsWith('#') ||
      normalized.startsWith('?') ||
      normalized.startsWith('./') ||
      normalized.startsWith('../') ||
      (normalized.startsWith('/') && !normalized.startsWith('//') && !normalized.startsWith('/\\'))
    ) {
      return true;
    }
  }

  const schemeMatch = normalized.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!schemeMatch) {
    return allowRelative && !normalized.startsWith('//');
  }

  const scheme = schemeMatch[1].toLowerCase();
  if (scheme === 'http' || scheme === 'https') return true;
  if (allowMailto && scheme === 'mailto') return true;
  return false;
}

const SPOTIFY_ALLOWED_HOSTS = new Set(['open.spotify.com', 'play.spotify.com']);
const SPOTIFY_PATH_RE = /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]{10,40})\/?$/;

export function normalizeSpotifyEmbedUrl(raw: string | undefined | null): string | null {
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

export function normalizeAppleMusicEmbedUrl(raw: string | undefined | null): string | null {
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

export function isSafeAudioUrl(raw: string | undefined | null): boolean {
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
