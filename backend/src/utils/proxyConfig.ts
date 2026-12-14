import net from 'net';

/**
 * Parses and validates reverse proxy trust configuration for Express's `app.set('trust proxy', ...)`.
 *
 * Precedence:
 *   1. Explicit `process.env.TRUST_PROXY` (locked override when defined)
 *   2. DB `system_settings.trust_proxy` configured during OOBE / Admin Settings
 *   3. Default disabled (`false`): `req.ip` is the TCP peer and `X-Forwarded-*` is ignored.
 */
export type TrustProxySetting = boolean | number | string;

const DISABLED_VALUES = new Set(['', 'false', '0', 'off', 'no', 'none']);

export const TRUST_PROXY_PRESETS: Record<string, string[]> = {
  loopback: ['127.0.0.1/8', '::1/128'],
  uniquelocal: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7'],
  linklocal: ['169.254.0.0/16', 'fe80::/10'],
};

export function isTrustProxyEnvLocked(): boolean {
  return process.env.TRUST_PROXY !== undefined;
}

export function normalizeIp(raw: string | undefined | null): string {
  const ip = String(raw || '').trim();
  if (!ip) return '';
  if (ip.toLowerCase().startsWith('::ffff:')) {
    const v4 = ip.slice(7);
    if (net.isIP(v4) === 4) return v4;
  }
  const zoneIdx = ip.indexOf('%');
  return zoneIdx > 0 ? ip.slice(0, zoneIdx) : ip;
}

function parseIpv4Int(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let val = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    val = ((val << 8) | n) >>> 0;
  }
  return val;
}

function parseIpv6BigInt(ip: string): bigint | null {
  if (!net.isIPv6(ip)) return null;
  let norm = ip.toLowerCase();
  const lastColon = norm.lastIndexOf(':');
  const tail = norm.slice(lastColon + 1);
  if (tail.includes('.')) {
    const v4 = parseIpv4Int(tail);
    if (v4 === null) return null;
    const hi = ((v4 >>> 16) & 0xffff).toString(16);
    const lo = (v4 & 0xffff).toString(16);
    norm = `${norm.slice(0, lastColon + 1)}${hi}:${lo}`;
  }
  const halves = norm.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return null;
  const groups = [...left, ...Array(Math.max(0, missing)).fill('0'), ...right];
  let out = 0n;
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    out = (out << 16n) | BigInt(parseInt(g, 16));
  }
  return out;
}

function isValidCidrOrIp(token: string): boolean {
  const slash = token.indexOf('/');
  if (slash === -1) {
    return net.isIP(token) !== 0;
  }
  const ip = token.slice(0, slash);
  const bitsStr = token.slice(slash + 1);
  if (!/^\d+$/.test(bitsStr)) return false;
  const bits = Number(bitsStr);
  const family = net.isIP(ip);
  if (family === 4) return bits >= 0 && bits <= 32;
  if (family === 6) return bits >= 0 && bits <= 128;
  return false;
}

function matchCidr(ipNorm: string, cidrOrIp: string): boolean {
  const target = cidrOrIp.includes('/') ? cidrOrIp : null;
  const targetIp = normalizeIp(target ? cidrOrIp.slice(0, cidrOrIp.indexOf('/')) : cidrOrIp);
  const family = net.isIP(ipNorm);
  const targetFamily = net.isIP(targetIp);
  if (family === 0 || targetFamily === 0 || family !== targetFamily) {
    return false;
  }
  if (!target) {
    return family === 4
      ? parseIpv4Int(ipNorm) === parseIpv4Int(targetIp)
      : parseIpv6BigInt(ipNorm) === parseIpv6BigInt(targetIp);
  }
  const bits = Number(cidrOrIp.slice(cidrOrIp.indexOf('/') + 1));
  if (family === 4) {
    const a = parseIpv4Int(ipNorm);
    const b = parseIpv4Int(targetIp);
    if (a === null || b === null) return false;
    if (bits === 0) return true;
    const mask = (0xffffffff << (32 - bits)) >>> 0;
    return (a & mask) === (b & mask);
  }
  const a6 = parseIpv6BigInt(ipNorm);
  const b6 = parseIpv6BigInt(targetIp);
  if (a6 === null || b6 === null) return false;
  if (bits === 0) return true;
  const shift = BigInt(128 - bits);
  return (a6 >> shift) === (b6 >> shift);
}

export function expandTrustEntries(csvSetting: string): string[] {
  const rawTokens = String(csvSetting || '')
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const tok of rawTokens) {
    const preset = TRUST_PROXY_PRESETS[tok.toLowerCase()];
    if (preset) {
      out.push(...preset);
    } else {
      out.push(tok);
    }
  }
  return out;
}

export function isIpTrustedByList(ip: string, setting: TrustProxySetting): boolean {
  if (setting === false) return false;
  if (setting === true) return true;
  if (typeof setting === 'number') return false;
  const norm = normalizeIp(ip);
  if (!norm) return false;
  for (const entry of expandTrustEntries(setting)) {
    if (matchCidr(norm, entry)) return true;
  }
  return false;
}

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
  return value
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .join(',');
}

export function validateTrustProxyInput(
  raw: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  const value = String(raw ?? '').trim();
  const lower = value.toLowerCase();
  if (DISABLED_VALUES.has(lower)) {
    return { ok: true, value: 'false' };
  }
  if (lower === 'true' || lower === 'yes' || lower === 'on' || lower === '*') {
    return {
      ok: false,
      error: "Trusting all hops ('true' or '*') allows X-Forwarded-For spoofing. Specify proxy IPs/CIDRs or 'uniquelocal'."
    };
  }
  if (/^\d+$/.test(value)) {
    return {
      ok: false,
      error: `Hop count '${value}' is not permitted in settings because direct clients can spoof headers. Specify proxy IPs/CIDRs (e.g. '172.16.0.0/12') or preset 'uniquelocal'.`
    };
  }
  const tokens = value
    .split(/[\s,]+/)
    .map(t => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) {
    return { ok: true, value: 'false' };
  }
  const normalized: string[] = [];
  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(TRUST_PROXY_PRESETS, low)) {
      normalized.push(low);
      continue;
    }
    if (!isValidCidrOrIp(tok)) {
      return {
        ok: false,
        error: `Invalid trusted proxy entry '${tok}'. Expected IP, CIDR range, or preset (loopback, uniquelocal, linklocal).`
      };
    }
    normalized.push(tok);
  }
  return { ok: true, value: normalized.join(',') };
}

export function resolveTrustProxyForApp(dbSetting?: string | null): TrustProxySetting {
  if (isTrustProxyEnvLocked()) {
    return parseTrustProxy(process.env.TRUST_PROXY);
  }
  return parseTrustProxy(dbSetting);
}

export function applyTrustProxy(app: { set: (k: string, v: any) => any }, dbSetting?: string | null): TrustProxySetting {
  const resolved = resolveTrustProxyForApp(dbSetting);
  app.set('trust proxy', resolved);
  return resolved;
}

export function suggestSubnetForPeer(peerIp: string): string {
  const norm = normalizeIp(peerIp);
  if (!norm) return 'loopback';
  const family = net.isIP(norm);
  if (family === 4) {
    if (norm.startsWith('127.')) return 'loopback';
    const octets = norm.split('.').map(Number);
    if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) {
      return `${octets[0]}.${octets[1]}.0.0/16`;
    }
    return `${octets[0]}.${octets[1]}.${octets[2]}.0/24`;
  }
  if (family === 6) {
    if (norm === '::1') return 'loopback';
    return 'uniquelocal';
  }
  return 'loopback';
}

export function describeTrustProxy(setting: TrustProxySetting): string {
  if (setting === false) return 'disabled (X-Forwarded-For ignored; set TRUST_PROXY or OOBE proxy config when behind a proxy)';
  if (setting === true) return 'trust ALL hops (WARNING: client IPs can be spoofed; prefer proxy IP/CIDR)';
  if (typeof setting === 'number') return `trust ${setting} proxy hop(s)`;
  return `trust proxies: ${setting}`;
}
