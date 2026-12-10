/**
 * Parses the TRUST_PROXY environment variable into a value for Express's
 * `app.set('trust proxy', ...)`.
 *
 * Default (unset / empty / "false" / "0" / "off" / "no"): proxies are NOT trusted.
 * `req.ip` is then the real TCP peer address and X-Forwarded-For is ignored, so
 * clients connecting directly to the published port cannot spoof their IP to
 * bypass per-IP rate limits.
 *
 * Supported values when running behind a reverse proxy:
 *   - a positive integer N   → trust the N closest proxy hops (e.g. TRUST_PROXY=1)
 *   - "loopback", "linklocal", "uniquelocal", IPs or CIDRs, comma separated
 *                            → trust only those proxy addresses (recommended)
 *   - "true"                 → trust every hop (NOT recommended; spoofable)
 */
export type TrustProxySetting = boolean | number | string;

const DISABLED_VALUES = new Set(['', 'false', '0', 'off', 'no', 'none']);

export function parseTrustProxy(raw: string | undefined | null): TrustProxySetting {
  const value = String(raw ?? '').trim();
  const lower = value.toLowerCase();
  if (DISABLED_VALUES.has(lower)) {
    return false;
  }
  if (lower === 'true' || lower === 'yes' || lower === 'on') {
    return true;
  }
  if (/^\d+$/.test(value)) {
    const hops = parseInt(value, 10);
    return hops > 0 ? hops : false;
  }
  // Comma-separated list of IPs / CIDRs / named ranges; validated by Express (proxy-addr).
  return value
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .join(',');
}

export function describeTrustProxy(setting: TrustProxySetting): string {
  if (setting === false) return 'disabled (X-Forwarded-For ignored; set TRUST_PROXY when behind a reverse proxy)';
  if (setting === true) return 'trust ALL hops (WARNING: client IPs can be spoofed; prefer a hop count or proxy IP/CIDR)';
  if (typeof setting === 'number') return `trust ${setting} proxy hop(s)`;
  return `trust proxies: ${setting}`;
}
