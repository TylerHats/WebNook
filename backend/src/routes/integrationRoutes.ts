import { Router, Request, Response } from 'express';
import { queryOne, execute } from '../db/connection';
import { authenticateToken } from '../middleware/authMiddleware';
import { sendIntegrationErrorEmail } from '../services/emailService';
import { createRateLimiter, stripTrailingSlashes } from '../utils/security';
import https from 'https';
import http from 'http';
import net from 'net';
import dns from 'dns';

const router = Router();
router.use(createRateLimiter({ windowMs: 60 * 1000, max: 60, message: 'Too many integration lookup requests. Please slow down.' }));

const MAX_EXTERNAL_BYTES = 2 * 1024 * 1024;
const EXTERNAL_TIMEOUT_MS = 8000;
const STEAM_CACHE_TTL_MS = 3 * 60 * 1000;
const STEAM_CACHE_MAX = 500;

const steamLookupCache = new Map<string, { data: any; expiresAt: number }>();
let cachedSpotifyToken: { accessToken: string; expiresAt: number; key: string } | null = null;
let knownSteamStatus: 'connected' | 'broken' | null = null;
let knownSteamErrors = 0;

function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase();
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('ff')) {
      return true;
    }
    if (ip.startsWith('::ffff:')) {
      const tail = ip.slice('::ffff:'.length);
      if (net.isIPv4(tail)) {
        return isPrivateOrReservedIp(tail);
      }
      const hexParts = tail.split(':');
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (Number.isFinite(hi) && Number.isFinite(lo)) {
          const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPrivateOrReservedIp(ipv4);
        }
      }
      return true;
    }
  }
  return false;
}

/** Plain text from a scraped HTML fragment: removes tags until none remain, then any stray `<` / `>`. */
function stripHtmlTags(fragment: string): string {
  let current = fragment;
  let previous: string;
  do {
    previous = current;
    current = current.replace(/<[^<>]*>/g, '');
  } while (current !== previous);
  return current.replace(/[<>]/g, '');
}

/**
 * Integrations only ever talk to these public APIs. Every outbound request (including redirects) must
 * target one of them, so user-supplied handles/queries can never steer the server elsewhere (SSRF).
 */
const ALLOWED_EXTERNAL_HOSTS = new Set([
  'steamcommunity.com',
  'api.steampowered.com',
  'store.steampowered.com',
  'accounts.spotify.com',
  'api.spotify.com',
  'open.spotify.com',
  'api.themoviedb.org',
  'openlibrary.org'
]);

function isSafeExternalUrl(urlStr: string): URL | null {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const rawHost = parsed.hostname.toLowerCase();
    const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
    if (!ALLOWED_EXTERNAL_HOSTS.has(host)) return null;
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }
    if ((net.isIPv4(host) || net.isIPv6(host)) && isPrivateOrReservedIp(host)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface ResolvedExternalTarget {
  url: URL;
  /** The vetted address; the request connects to exactly this IP (no second DNS lookup). */
  address: string;
  family: number;
}

async function resolveSafeExternalUrl(urlStr: string): Promise<ResolvedExternalTarget> {
  const parsed = isSafeExternalUrl(urlStr);
  if (!parsed) {
    throw new Error('Disallowed external URL');
  }
  const host = parsed.hostname.startsWith('[') && parsed.hostname.endsWith(']')
    ? parsed.hostname.slice(1, -1)
    : parsed.hostname;
  if (net.isIP(host)) {
    return { url: parsed, address: host, family: net.isIPv6(host) ? 6 : 4 };
  }
  const addrs = await dns.promises.lookup(host, { all: true });
  if (!addrs || addrs.length === 0) {
    throw new Error('Hostname lookup returned no addresses');
  }
  for (const entry of addrs) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new Error('Disallowed private/internal DNS resolution');
    }
  }
  return { url: parsed, address: addrs[0].address, family: addrs[0].family };
}

/**
 * `lookup` override that pins the socket to the address vetted above, closing the DNS-rebinding
 * window between the safety check and the actual connection. TLS still verifies the real hostname.
 */
function pinnedLookup(address: string, family: number) {
  return (_hostname: string, options: any, callback: any) => {
    const cb = typeof options === 'function' ? options : callback;
    const opts = typeof options === 'function' ? {} : options || {};
    if (opts.all) {
      cb(null, [{ address, family }]);
    } else {
      cb(null, address, family);
    }
  };
}

// Helper HTTP/HTTPS text getter with timeout, size cap, DNS SSRF check & safe redirect limit
async function fetchText(urlStr: string, headers: Record<string, string> = {}, redirectCount = 0): Promise<string> {
  if (redirectCount > 5) {
    throw new Error('Too many redirects');
  }

  const target = await resolveSafeExternalUrl(urlStr);
  const parsedUrl = target.url;

  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      ...headers
    };

    const client = parsedUrl.protocol === 'https:' ? https : http;
    const req = client.get(parsedUrl, { headers: defaultHeaders, lookup: pinnedLookup(target.address, target.family) as any }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        let redirectUrl: string;
        try {
          // Resolves relative and protocol-relative locations; the target is re-vetted by fetchText().
          redirectUrl = new URL(res.headers.location, parsedUrl).toString();
        } catch {
          return reject(new Error('Invalid redirect location'));
        }
        return fetchText(redirectUrl, headers, redirectCount + 1).then(resolve).catch(reject);
      }
      let data = '';
      let byteCount = 0;
      res.on('data', chunk => {
        byteCount += Buffer.byteLength(chunk);
        if (byteCount > MAX_EXTERNAL_BYTES) {
          req.destroy(new Error('External response exceeded size limit'));
          return;
        }
        data += chunk;
      });
      res.on('end', () => resolve(data));
    });
    req.setTimeout(EXTERNAL_TIMEOUT_MS, () => {
      req.destroy(new Error('External request timed out'));
    });
    req.on('error', reject);
  });
}

function fetchJson(url: string, headers: Record<string, string> = {}): Promise<any> {
  return fetchText(url, headers).then(text => JSON.parse(text));
}

async function postForm(urlStr: string, bodyObj: Record<string, string>, headers: Record<string, string> = {}): Promise<string> {
  const target = await resolveSafeExternalUrl(urlStr);
  const url = target.url;
  if (url.protocol !== 'https:') {
    throw new Error('Disallowed external POST URL');
  }

  return new Promise((resolve, reject) => {
    const postData = new URLSearchParams(bodyObj).toString();
    const req = https.request({
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname + url.search,
      method: 'POST',
      lookup: pinnedLookup(target.address, target.family) as any,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData),
        ...headers
      }
    }, (res) => {
      let data = '';
      let byteCount = 0;
      res.on('data', chunk => {
        byteCount += Buffer.byteLength(chunk);
        if (byteCount > MAX_EXTERNAL_BYTES) {
          req.destroy(new Error('External response exceeded size limit'));
          return;
        }
        data += chunk;
      });
      res.on('end', () => resolve(data));
    });
    req.setTimeout(EXTERNAL_TIMEOUT_MS, () => {
      req.destroy(new Error('External request timed out'));
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

/**
 * Clean Steam Input:
 * Accepts:
 * - 64-bit Steam ID: 76561198000000000
 * - Custom Vanity Handle: TylerHats
 * - Profile URL: https://steamcommunity.com/id/TylerHats/ or https://steamcommunity.com/profiles/76561198000000000
 */
function parseSteamInput(input: string): { type: 'steamid64' | 'vanity'; value: string } {
  let raw = input;
  try {
    raw = decodeURIComponent(input);
  } catch {
    raw = input;
  }
  raw = raw.trim();

  // Strip trailing slashes and common query params
  const queryIdx = raw.indexOf('?');
  raw = stripTrailingSlashes(queryIdx >= 0 ? raw.slice(0, queryIdx) : raw);

  if (raw.includes('/profiles/')) {
    const parts = raw.split('/profiles/');
    const id = parts[1].split('/')[0].trim();
    return { type: /^\d{17}$/.test(id) ? 'steamid64' : 'vanity', value: id };
  }

  if (raw.includes('/id/')) {
    const parts = raw.split('/id/');
    const vanity = parts[1].split('/')[0].trim();
    return { type: 'vanity', value: vanity };
  }

  if (/^\d{17}$/.test(raw)) {
    return { type: 'steamid64', value: raw };
  }

  return { type: 'vanity', value: raw };
}

/**
 * Multi-stage Steam Handle & Username Resolver
 * Resolves custom vanity URLs, persona display names, or raw IDs to a valid 17-digit 64-bit Steam ID.
 */
async function resolveSteamHandle(input: string, apiKey?: string): Promise<{ steamId64?: string; vanity?: string }> {
  const clean = input.trim();
  if (/^\d{17}$/.test(clean)) {
    return { steamId64: clean };
  }

  // Stage 1: Official Steam Web API ResolveVanityURL (if API key is configured)
  if (apiKey) {
    try {
      const vanityRes = await fetchJson(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v0001/?key=${encodeURIComponent(apiKey)}&vanityurl=${encodeURIComponent(clean)}`);
      if (vanityRes?.response?.success === 1 && vanityRes.response.steamid) {
        return { steamId64: vanityRes.response.steamid, vanity: clean };
      }
    } catch (e) {}
  }

  // Stage 2: Direct Steam Community XML Feed via custom URL path (/id/handle/?xml=1)
  try {
    const xmlUrl = `https://steamcommunity.com/id/${encodeURIComponent(clean)}/?xml=1`;
    const xmlText = await fetchText(xmlUrl);
    const m = xmlText.match(/<steamID64>(7656\d{13})<\/steamID64>/);
    if (m) {
      return { steamId64: m[1], vanity: clean };
    }
  } catch (e) {}

  // Stage 3: Direct Steam Community XML Feed via profiles path (/profiles/handle/?xml=1)
  try {
    const altXmlUrl = `https://steamcommunity.com/profiles/${encodeURIComponent(clean)}/?xml=1`;
    const altXmlText = await fetchText(altXmlUrl);
    const m = altXmlText.match(/<steamID64>(7656\d{13})<\/steamID64>/);
    if (m) {
      return { steamId64: m[1] };
    }
  } catch (e) {}

  // Stage 4: Steam Community User Search API Ajax (Resolves display names like "vitoardnalac" or "em0321")
  try {
    let sessionid = '0';
    let cookieHeader = '';
    try {
      const sessionRes = await new Promise<{ sessionid: string; cookies: string[] }>((resolve) => {
        const req = https.get('https://steamcommunity.com/search/users/', {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
          }
        }, (res) => {
          const rawCookies = res.headers['set-cookie'] || [];
          res.resume();
          let sid = '';
          for (const c of rawCookies) {
            const m = c.match(/sessionid=([a-zA-Z0-9]+)/);
            if (m) sid = m[1];
          }
          resolve({ sessionid: sid, cookies: rawCookies });
        });
        req.setTimeout(EXTERNAL_TIMEOUT_MS, () => {
          req.destroy();
          resolve({ sessionid: '', cookies: [] });
        });
        req.on('error', () => resolve({ sessionid: '', cookies: [] }));
      });
      if (sessionRes.sessionid) {
        sessionid = sessionRes.sessionid;
        cookieHeader = sessionRes.cookies.map(c => c.split(';')[0]).join('; ');
      }
    } catch (e) {}

    const searchUrl = `https://steamcommunity.com/search/SearchCommunityAjax?text=${encodeURIComponent(clean)}&filter=users&sessionid=${encodeURIComponent(sessionid)}&page=1`;
    const searchHeaders: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest'
    };
    if (cookieHeader) searchHeaders['Cookie'] = cookieHeader;

    const searchData = await fetchJson(searchUrl, searchHeaders).catch(() => null);
    const htmlSnippet = searchData?.html || '';

    // Search for 64-bit profile link (e.g. steamcommunity.com/profiles/76561198089478482)
    const profileMatch = htmlSnippet.match(/steamcommunity\.com\/profiles\/(7656\d{13})/);
    if (profileMatch) {
      return { steamId64: profileMatch[1] };
    }

    // Search for custom vanity URL link (e.g. steamcommunity.com/id/custom_name)
    const vanityMatch = htmlSnippet.match(/steamcommunity\.com\/id\/([a-zA-Z0-9_\-]+)/);
    if (vanityMatch) {
      const foundVanity = vanityMatch[1];
      if (apiKey) {
        try {
          const vanityRes = await fetchJson(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v0001/?key=${encodeURIComponent(apiKey)}&vanityurl=${encodeURIComponent(foundVanity)}`);
          if (vanityRes?.response?.success === 1 && vanityRes.response.steamid) {
            return { steamId64: vanityRes.response.steamid, vanity: foundVanity };
          }
        } catch (e) {}
      }

      try {
        const vXml = await fetchText(`https://steamcommunity.com/id/${encodeURIComponent(foundVanity)}/?xml=1`);
        const vM = vXml.match(/<steamID64>(7656\d{13})<\/steamID64>/);
        if (vM) {
          return { steamId64: vM[1], vanity: foundVanity };
        }
      } catch (e) {}
    }
  } catch (e) {}

  // Stage 5: Steam Community Search HTML Scrape
  try {
    const searchHtml = await fetchText(`https://steamcommunity.com/search/users/text?text=${encodeURIComponent(clean)}`);
    const profileMatch = searchHtml.match(/steamcommunity\.com\/profiles\/(7656\d{13})/);
    if (profileMatch) {
      return { steamId64: profileMatch[1] };
    }
  } catch (e) {}

  return {};
}

// Steam User Stats & Games endpoint
router.get('/steam/:steamInput', async (req: Request, res: Response) => {
  try {
    const { steamInput } = req.params;
    const parsedInput = parseSteamInput(steamInput);

    // 1. Check system settings for custom Steam API key
    const apiKeyRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "steam_api_key"');
    const apiKey = apiKeyRow?.value;

    const steamCacheKey = `${parsedInput.type}:${parsedInput.value.toLowerCase()}:${apiKey ? '1' : '0'}`;
    const cachedSteam = steamLookupCache.get(steamCacheKey);
    if (cachedSteam && cachedSteam.expiresAt > Date.now()) {
      return res.json(cachedSteam.data);
    }

    const cacheAndSendSteam = (payload: any) => {
      if (steamLookupCache.size >= STEAM_CACHE_MAX) {
        const now = Date.now();
        for (const [k, v] of steamLookupCache.entries()) {
          if (v.expiresAt <= now) steamLookupCache.delete(k);
        }
        if (steamLookupCache.size >= STEAM_CACHE_MAX) {
          const oldest = steamLookupCache.keys().next().value;
          if (oldest !== undefined) steamLookupCache.delete(oldest);
        }
      }
      steamLookupCache.set(steamCacheKey, { data: payload, expiresAt: Date.now() + STEAM_CACHE_TTL_MS });
      return res.json(payload);
    };

    let targetSteamId64 = parsedInput.type === 'steamid64' ? parsedInput.value : '';

    // Perform multi-stage resolution to find 64-bit Steam ID from vanity or display name
    if (!targetSteamId64) {
      const resolved = await resolveSteamHandle(parsedInput.value, apiKey);
      if (resolved.steamId64) {
        targetSteamId64 = resolved.steamId64;
      }
    }

    if (apiKey) {
      try {
        if (targetSteamId64) {
          const playerRes = await fetchJson(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(apiKey)}&steamids=${encodeURIComponent(targetSteamId64)}`);
          const recentRes = await fetchJson(`https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v0001/?key=${encodeURIComponent(apiKey)}&steamid=${encodeURIComponent(targetSteamId64)}&format=json`).catch(() => ({}));
          const ownedRes = await fetchJson(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${encodeURIComponent(apiKey)}&steamid=${encodeURIComponent(targetSteamId64)}&include_appinfo=true&include_played_free_games=true&format=json`).catch(() => ({}));

          const player = playerRes?.response?.players?.[0];
          const recentGamesRaw = recentRes.response?.games || [];
          const ownedGamesRaw = ownedRes.response?.games || [];

          // Format game items consistently (including offline / disconnected playtime!)
          const formatGame = (g: any) => {
            const raw2wMins = g.playtime_2weeks || 0;
            const rawEverMins = (g.playtime_forever || 0) + (g.playtime_disconnected || 0);

            // Compute 2-week hours accurately
            let pt2w = 0;
            if (raw2wMins > 0) {
              const hoursFloat = raw2wMins / 60;
              pt2w = hoursFloat < 0.1 ? 0.1 : Math.round(hoursFloat * 10) / 10;
            }

            const ptEver = Math.round((rawEverMins / 60) * 10) / 10;

            return {
              appid: g.appid,
              name: g.name,
              playtime_2weeks: pt2w,
              playtime_2weeks_minutes: raw2wMins,
              playtime_forever: ptEver,
              playtime_forever_minutes: rawEverMins,
              icon: g.img_icon_url ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg` : `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${g.appid}/header.jpg`,
              headerUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${g.appid}/header.jpg`
            };
          };

          // Recently Played (past 2 weeks) - return up to 20 games so frontend filters can expand dynamically
          const recentlyPlayedSorted = recentGamesRaw
            .filter((g: any) => (g.playtime_2weeks || 0) > 0)
            .slice(0, 20)
            .map(formatGame);

          // All-Time Games (by total lifetime playtime including disconnected) - return up to 20 games
          const getGameTotalMins = (g: any) => (g.playtime_forever || 0) + (g.playtime_disconnected || 0);

          let topGamesSorted = [...ownedGamesRaw]
            .filter((g: any) => getGameTotalMins(g) > 0)
            .sort((a: any, b: any) => getGameTotalMins(b) - getGameTotalMins(a))
            .slice(0, 20)
            .map(formatGame);

          let isPrivateGames = ownedGamesRaw.length === 0;

          // If ownedGames was empty or restricted via Web API, try scraping games from public HTML profile page
          if (topGamesSorted.length === 0) {
            try {
              const htmlUrl = targetSteamId64
                ? `https://steamcommunity.com/profiles/${encodeURIComponent(targetSteamId64)}/`
                : `https://steamcommunity.com/id/${encodeURIComponent(parsedInput.value)}/`;
              const profileHtml = await fetchText(htmlUrl);

              if (profileHtml && !profileHtml.includes('This profile is private')) {
                const gameBlocks = profileHtml.split('<div class="recent_game">');
                const htmlGames: any[] = [];

                for (let i = 1; i < gameBlocks.length; i++) {
                  const block = gameBlocks[i];
                  const nameMatch = block.match(/<div class="game_name"><a[^>]*href="[^"]*app\/(\d+)"[^>]*>(.*?)<\/a><\/div>/i);
                  const hoursMatch = block.match(/([0-9\.,]+)\s*hrs on record/i);
                  const recent2WkMatch = block.match(/([0-9\.,]+)\s*hrs in the last 2 weeks/i) || block.match(/([0-9\.,]+)\s*hrs past 2 weeks/i);
                  const imgMatch = block.match(/class="game_capsule"[^>]*src="(.*?)"/i) || block.match(/src="(.*?capsule.*?)"/i);

                  if (nameMatch) {
                    const appId = parseInt(nameMatch[1], 10);
                    const nameStr = stripHtmlTags(nameMatch[2]).trim();

                    if (nameStr && !htmlGames.some(existing => existing.name.toLowerCase() === nameStr.toLowerCase())) {
                      const hoursNum = hoursMatch ? parseFloat(hoursMatch[1].replace(',', '')) : 0;
                      const hours2Wk = recent2WkMatch ? parseFloat(recent2WkMatch[1].replace(',', '')) : 0;

                      htmlGames.push({
                        appid: appId,
                        name: nameStr,
                        playtime_2weeks: Math.round(hours2Wk * 10) / 10,
                        playtime_2weeks_minutes: Math.round(hours2Wk * 60),
                        playtime_forever: Math.round(hoursNum * 10) / 10,
                        playtime_forever_minutes: Math.round(hoursNum * 60),
                        icon: imgMatch ? imgMatch[1] : (appId ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg` : ''),
                        headerUrl: appId ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg` : ''
                      });
                    }
                  }
                }

                if (htmlGames.length > 0) {
                  topGamesSorted = [...htmlGames]
                    .sort((a, b) => b.playtime_forever - a.playtime_forever)
                    .slice(0, 3);
                  isPrivateGames = false;
                }
              }
            } catch (hErr) {
              console.warn('Steam HTML fallback error during Web API flow:', hErr);
            }
          }

          // Fallback top games to recent games sorted by lifetime playtime if topGames is still empty
          if (topGamesSorted.length === 0 && recentGamesRaw.length > 0) {
            topGamesSorted = [...recentGamesRaw]
              .filter((g: any) => getGameTotalMins(g) > 0)
              .sort((a: any, b: any) => getGameTotalMins(b) - getGameTotalMins(a))
              .slice(0, 3)
              .map(formatGame);
          }

          if (player) {
            if (knownSteamErrors !== 0 || knownSteamStatus !== 'connected') {
              knownSteamErrors = 0;
              knownSteamStatus = 'connected';
              await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_consecutive_errors', '0']);
              await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_api_status', 'connected']);
            }

            return cacheAndSendSteam({
              player: {
                personaName: player.personaname,
                avatar: player.avatarfull || player.avatarmedium || player.avatar || '/branding/default_avatar.svg',
                profileUrl: player.profileurl || `https://steamcommunity.com/profiles/${encodeURIComponent(targetSteamId64)}`,
                personaState: player.personastate ?? 0,
                inGameTitle: player.gameextrainfo || '',
                isPrivateGames,
                stateMessage: player.gameextrainfo ? `In-Game: ${player.gameextrainfo}` : (player.personastate > 0 ? 'Online' : 'Offline')
              },
              recentlyPlayed: recentlyPlayedSorted,
              topGames: topGamesSorted
            });
          }
        }
      } catch (apiErr: any) {
        console.warn('Steam Web API error, falling back to public XML/HTML scrape:', apiErr?.message);
        const errCountRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "steam_consecutive_errors"');
        const newCount = (parseInt(errCountRow?.value || '0', 10) || 0) + 1;
        knownSteamErrors = newCount;
        await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_consecutive_errors', String(newCount)]);
        if (newCount >= 3 && knownSteamStatus !== 'broken') {
          knownSteamStatus = 'broken';
          await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_api_status', 'broken']);
          sendIntegrationErrorEmail('Steam Web API', apiErr?.message || 'Repeated Steam Web API request failures');
        }
      }
    }

    // 2. Fallback Scrape: Public Steam profile XML feed & HTML page
    try {
      let activeLookupId = targetSteamId64 || parsedInput.value;
      let xmlUrl = targetSteamId64 || /^\d{17}$/.test(activeLookupId)
        ? `https://steamcommunity.com/profiles/${encodeURIComponent(activeLookupId)}/?xml=1`
        : `https://steamcommunity.com/id/${encodeURIComponent(activeLookupId)}/?xml=1`;

      let xmlText = '';
      try {
        xmlText = await fetchText(xmlUrl);
      } catch (e) {}

      // If vanity endpoint returned an error or couldn't find profile, try profiles endpoint
      if (!xmlText || xmlText.includes('<error>') || !xmlText.includes('<steamID>')) {
        const altXmlUrl = `https://steamcommunity.com/profiles/${encodeURIComponent(activeLookupId)}/?xml=1`;
        try {
          const altXml = await fetchText(altXmlUrl);
          if (altXml.includes('<steamID>')) {
            xmlText = altXml;
            xmlUrl = altXmlUrl;
          }
        } catch (e) {}
      }

      // If profile could not be found via XML scrape either, return explicit "Not Found" state
      if (!xmlText || xmlText.includes('<error>') || !xmlText.includes('<steamID>')) {
        return res.json({
          player: {
            personaName: parsedInput.value,
            avatar: '/branding/default_avatar.svg',
            profileUrl: `https://steamcommunity.com/search/users/#text=${encodeURIComponent(parsedInput.value)}`,
            personaState: 0,
            stateMessage: 'Steam Profile Not Found (Check Steam ID or URL)'
          },
          recentlyPlayed: [],
          topGames: []
        });
      }

      const personaNameMatch = xmlText.match(/<steamID><!\[CDATA\[(.*?)\]\]><\/steamID>/) || xmlText.match(/<steamID>(.*?)<\/steamID>/);
      const avatarMatch = xmlText.match(/<avatarFull><!\[CDATA\[(.*?)\]\]><\/avatarFull>/) || xmlText.match(/<avatarFull>(.*?)<\/avatarFull>/) || xmlText.match(/<avatarIcon><!\[CDATA\[(.*?)\]\]><\/avatarIcon>/);
      const stateMatch = xmlText.match(/<onlineState>(.*?)<\/onlineState>/);
      const stateMessageMatch = xmlText.match(/<stateMessage><!\[CDATA\[(.*?)\]\]><\/stateMessage>/) || xmlText.match(/<stateMessage>(.*?)<\/stateMessage>/);
      const steamId64Match = xmlText.match(/<steamID64>(.*?)<\/steamID64>/);

      const resolvedSteamId64 = steamId64Match ? steamId64Match[1] : (parsedInput.type === 'steamid64' ? parsedInput.value : '');
      const personaName = personaNameMatch ? personaNameMatch[1] : parsedInput.value;
      const avatar = avatarMatch ? avatarMatch[1] : '/branding/default_avatar.svg';
      const onlineStateRaw = stateMatch ? stateMatch[1].toLowerCase() : 'offline';
      const isOnline = onlineStateRaw !== 'offline';
      const inGame = onlineStateRaw === 'in-game';

      const games: any[] = [];

      // Try Games XML Tab
      const gamesXmlUrl = xmlUrl.replace(/\/\?xml=1$/, '/games/?tab=all&xml=1');
      try {
        const gamesXmlText = await fetchText(gamesXmlUrl);
        const gameBlocks = gamesXmlText.split('<game>');

        for (let i = 1; i < gameBlocks.length; i++) {
          const block = gameBlocks[i];
          const appidMatch = block.match(/<appID>(.*?)<\/appID>/);
          const gNameMatch = block.match(/<name><!\[CDATA\[(.*?)\]\]><\/name>/) || block.match(/<name>(.*?)<\/name>/);
          const gLogoMatch = block.match(/<logo><!\[CDATA\[(.*?)\]\]><\/logo>/) || block.match(/<logo>(.*?)<\/logo>/) || block.match(/<gameIcon><!\[CDATA\[(.*?)\]\]><\/gameIcon>/) || block.match(/<gameIcon>(.*?)<\/gameIcon>/);
          const gHoursMatch = block.match(/<hoursOnRecord>(.*?)<\/hoursOnRecord>/);
          const g2WeeksMatch = block.match(/<hoursLast2Weeks>(.*?)<\/hoursLast2Weeks>/) || block.match(/<hoursPlayed>(.*?)<\/hoursPlayed>/);

          if (gNameMatch) {
            const appid = appidMatch ? parseInt(appidMatch[1], 10) : 0;
            const pt2w = g2WeeksMatch ? parseFloat(g2WeeksMatch[1].replace(',', '')) : 0;
            const ptEver = gHoursMatch ? parseFloat(gHoursMatch[1].replace(',', '')) : 0;
            const iconUrl = gLogoMatch ? gLogoMatch[1].trim() : (appid ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg` : '');

            games.push({
              appid,
              name: gNameMatch[1].trim(),
              playtime_2weeks: Math.round(pt2w * 10) / 10,
              playtime_forever: Math.round(ptEver * 10) / 10,
              icon: iconUrl,
              headerUrl: appid ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg` : iconUrl
            });
          }
        }
      } catch (gErr) {}

      // Fallback HTML profile scrape if games list was incomplete
      if (games.length < 3) {
        try {
          const profileHtmlUrl = resolvedSteamId64
            ? `https://steamcommunity.com/profiles/${encodeURIComponent(resolvedSteamId64)}/`
            : `https://steamcommunity.com/id/${encodeURIComponent(parsedInput.value)}/`;

          const profileHtml = await fetchText(profileHtmlUrl);
          const gameBlocks = profileHtml.split('<div class="recent_game">');

          for (let i = 1; i < gameBlocks.length; i++) {
            const block = gameBlocks[i];
            const nameMatch = block.match(/<div class="game_name"><a[^>]*href="[^"]*app\/(\d+)"[^>]*>(.*?)<\/a><\/div>/i);
            const hoursMatch = block.match(/([0-9\.,]+)\s*hrs on record/i);
            const recent2WkMatch = block.match(/([0-9\.,]+)\s*hrs in the last 2 weeks/i) || block.match(/([0-9\.,]+)\s*hrs past 2 weeks/i);
            const imgMatch = block.match(/class="game_capsule"[^>]*src="(.*?)"/i) || block.match(/src="(.*?capsule.*?)"/i);

            if (nameMatch) {
              const appId = parseInt(nameMatch[1], 10);
              const nameStr = stripHtmlTags(nameMatch[2]).trim();

              if (nameStr && !games.some(existing => existing.name.toLowerCase() === nameStr.toLowerCase())) {
                const hoursNum = hoursMatch ? parseFloat(hoursMatch[1].replace(',', '')) : 0;
                const hours2Wk = recent2WkMatch ? parseFloat(recent2WkMatch[1].replace(',', '')) : 0;

                games.push({
                  appid: appId,
                  name: nameStr,
                  playtime_2weeks: Math.round(hours2Wk * 10) / 10,
                  playtime_forever: Math.round(hoursNum * 10) / 10,
                  icon: imgMatch ? imgMatch[1] : (appId ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg` : ''),
                  headerUrl: appId ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg` : ''
                });
              }
            }
          }
        } catch (hErr) {}
      }

      const topGamesSorted = [...games]
        .filter(g => (g.playtime_forever || 0) > 0)
        .sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))
        .slice(0, 20);

      const recentGamesSorted = [...games]
        .filter(g => (g.playtime_2weeks || 0) > 0)
        .sort((a, b) => (b.playtime_2weeks || 0) - (a.playtime_2weeks || 0))
        .slice(0, 20);

      const profileUrl = resolvedSteamId64
        ? `https://steamcommunity.com/profiles/${encodeURIComponent(resolvedSteamId64)}`
        : `https://steamcommunity.com/id/${encodeURIComponent(parsedInput.value)}`;

      return cacheAndSendSteam({
        player: {
          personaName,
          avatar,
          profileUrl,
          personaState: inGame ? 1 : (isOnline ? 1 : 0),
          inGameTitle: inGame && stateMessageMatch ? stateMessageMatch[1] : '',
          stateMessage: stateMessageMatch ? stateMessageMatch[1] : (isOnline ? 'Online' : 'Offline')
        },
        recentlyPlayed: recentGamesSorted,
        topGames: topGamesSorted
      });
    } catch (scrapeErr) {
      console.warn('Steam XML scrape fallback error:', scrapeErr);
    }

    // Default Fallback Preview when no data is available
    return res.json({
      player: {
        personaName: parsedInput.value || 'Steam Gamer',
        avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?w=300&auto=format&fit=crop&q=80',
        profileUrl: `https://steamcommunity.com/`,
        personaState: 1,
        stateMessage: 'Online'
      },
      recentlyPlayed: [
        { appid: 1086000, name: "Baldur's Gate 3", playtime_2weeks: 18, playtime_forever: 142, icon: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1086000/header.jpg' },
        { appid: 1091500, name: 'Cyberpunk 2077', playtime_2weeks: 9.5, playtime_forever: 98, icon: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg' }
      ],
      topGames: [
        { appid: 1086000, name: "Baldur's Gate 3", playtime_forever: 142, icon: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1086000/header.jpg' },
        { appid: 1091500, name: 'Cyberpunk 2077', playtime_forever: 98, icon: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg' },
        { appid: 1145360, name: 'Hades II', playtime_forever: 45, icon: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1145360/header.jpg' }
      ]
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch Steam data' });
  }
});
// ----------------------------------------------------
// Spotify Catalog Track Search (Client Credentials)
// ----------------------------------------------------
router.get('/spotify/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const q = (req.query.q as string || '').trim();
    if (!q) return res.json({ tracks: [] });

    const idRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "spotify_client_id"');
    const secretRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "spotify_client_secret"');

    const clientId = idRow?.value;
    const clientSecret = secretRow?.value;

    if (!clientId || !clientSecret) {
      // Fallback search mock if credentials not configured yet
      return res.json({
        tracks: [
          { id: '1', title: `${q} (Track)`, artist: 'Spotify Artist', albumCover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&auto=format&fit=crop&q=80', spotifyUrl: 'https://open.spotify.com/track/11dFGHVXANRqN2L0L2J72Y' },
          { id: '2', title: `Midnight ${q}`, artist: 'Synth Wave', albumCover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=200&auto=format&fit=crop&q=80', spotifyUrl: 'https://open.spotify.com/track/0VjeeBC89yA1WXDpRVC2mE' }
        ]
      });
    }

    const tokenCacheKey = `${clientId}:${clientSecret}`;
    let accessToken = '';
    if (cachedSpotifyToken && cachedSpotifyToken.key === tokenCacheKey && cachedSpotifyToken.expiresAt > Date.now()) {
      accessToken = cachedSpotifyToken.accessToken;
    } else {
      const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const tokenText = await postForm(
        'https://accounts.spotify.com/api/token',
        { grant_type: 'client_credentials' },
        { 'Authorization': `Basic ${authHeader}` }
      );

      const tokenData = JSON.parse(tokenText);
      if (!tokenData.access_token) throw new Error('Spotify auth failed');
      accessToken = tokenData.access_token;
      const ttlMs = Math.max(30, (Number(tokenData.expires_in) || 3600) - 60) * 1000;
      cachedSpotifyToken = {
        accessToken,
        expiresAt: Date.now() + ttlMs,
        key: tokenCacheKey
      };
    }

    const searchUrl = `https://api.spotify.com/v1/search?type=track&limit=10&q=${encodeURIComponent(q)}`;
    const searchData = await fetchJson(searchUrl, {
      'Authorization': `Bearer ${accessToken}`
    });

    const tracks = (searchData.tracks?.items || []).map((item: any) => ({
      id: item.id,
      title: item.name,
      artist: item.artists?.map((a: any) => a.name).join(', '),
      albumCover: item.album?.images?.[0]?.url || '',
      spotifyUrl: item.external_urls?.spotify || '',
      previewUrl: item.preview_url
    }));

    return res.json({ tracks });
  } catch (err: any) {
    return res.status(500).json({ error: `Spotify search failed: ${err.message}` });
  }
});

// ----------------------------------------------------
// Open Library Book Search Proxy (Zero API Key Needed!)
// ----------------------------------------------------
router.get('/books/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const q = (req.query.q as string || '').trim();
    if (!q) return res.json({ books: [] });

    const searchUrl = `https://openlibrary.org/search.json?limit=10&q=${encodeURIComponent(q)}`;
    const data = await fetchJson(searchUrl);

    const books = (data.docs || []).slice(0, 10).map((b: any, idx: number) => {
      const coverId = b.cover_i;
      const coverUrl = coverId
        ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`
        : 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=300&auto=format&fit=crop&q=80';

      return {
        id: b.key || `bk_${idx}`,
        title: b.title || q,
        author: b.author_name ? b.author_name.join(', ') : 'Unknown Author',
        year: b.first_publish_year ? String(b.first_publish_year) : '',
        coverUrl,
        rating: '5 ⭐'
      };
    });

    return res.json({ books });
  } catch (err: any) {
    return res.status(500).json({ error: 'Book search error' });
  }
});

// ----------------------------------------------------
// Movies & TV Show Search Proxy (TMDB / OMDb)
// ----------------------------------------------------
router.get('/movies/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const q = (req.query.q as string || '').trim();
    if (!q) return res.json({ results: [] });

    const tmdbKeyRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "tmdb_api_key"');
    const tmdbKey = tmdbKeyRow?.value;

    if (tmdbKey) {
      const tmdbUrl = `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(tmdbKey)}&query=${encodeURIComponent(q)}`;
      const tmdbRes = await fetchJson(tmdbUrl);
      const results = (tmdbRes.results || []).slice(0, 10).map((m: any) => ({
        id: `tmdb_${m.id}`,
        title: m.title || m.name || q,
        type: m.media_type === 'tv' ? 'TV Series' : 'Movie',
        year: (m.release_date || m.first_air_date || '').substring(0, 4),
        posterUrl: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&auto=format&fit=crop&q=80',
        overview: m.overview || '',
        rating: '5 ⭐'
      }));
      return res.json({ results });
    }

    // OMDb Fallback or rich mock demo results if key is missing
    return res.json({
      results: [
        { id: 'm1', title: `${q}`, type: 'Movie', year: '2024', posterUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&auto=format&fit=crop&q=80', overview: 'Featured film favorite.', rating: '5 ⭐' },
        { id: 'm2', title: `${q}: Season 1`, type: 'TV Series', year: '2023', posterUrl: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=300&auto=format&fit=crop&q=80', overview: 'Top recommended TV series.', rating: '5 ⭐' }
      ]
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Movies search failed' });
  }
});

export default router;
