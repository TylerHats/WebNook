import { query } from '../db/connection';

export interface CachedSettings {
  site_url: string;
  site_origin: string;
  app_name: string;
  logo_url: string;
  trust_proxy: string;
  invite_only_registration: boolean;
  module_bulletins_enabled: boolean;
  module_activity_feed_enabled: boolean;
  module_media_library_enabled: boolean;
  media_quota_mb: number;
  media_overprovision_pct: number;
  loaded: boolean;
}

const DEFAULT_SETTINGS: CachedSettings = {
  site_url: '',
  site_origin: '',
  app_name: 'WebNook',
  logo_url: '/branding/logo.png',
  trust_proxy: 'false',
  invite_only_registration: false,
  module_bulletins_enabled: true,
  module_activity_feed_enabled: true,
  module_media_library_enabled: true,
  media_quota_mb: 100,
  media_overprovision_pct: 10,
  loaded: false
};

let cachedSettings: CachedSettings = { ...DEFAULT_SETTINGS };
let inflightLoad: Promise<CachedSettings> | null = null;
let loadGeneration = 0;

function parseOrigin(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {}
  return '';
}

export async function loadSettingsCache(): Promise<CachedSettings> {
  if (inflightLoad) {
    return inflightLoad;
  }

  const gen = ++loadGeneration;
  inflightLoad = (async () => {
    try {
      const keys = [
        'site_url',
        'app_name',
        'logo_url',
        'trust_proxy',
        'invite_only_registration',
        'module_bulletins_enabled',
        'module_activity_feed_enabled',
        'module_media_library_enabled',
        'media_quota_mb',
        'media_overprovision_pct'
      ];
      const placeholders = keys.map(() => '?').join(',');
      const rows = await query<{ key: string; value: string }>(
        `SELECT key, value FROM system_settings WHERE key IN (${placeholders})`,
        keys
      );

      if (gen !== loadGeneration) {
        return cachedSettings;
      }

      const map: Record<string, string> = {};
      for (const r of rows) {
        map[r.key] = r.value;
      }

      const rawSiteUrl = (map.site_url || '').trim();
      let siteUrlEnd = rawSiteUrl.length;
      while (siteUrlEnd > 0 && rawSiteUrl[siteUrlEnd - 1] === '/') siteUrlEnd--; // strip trailing slashes (linear time)
      const siteUrl = rawSiteUrl.slice(0, siteUrlEnd);
      const quotaParsed = parseInt(map.media_quota_mb ?? '100', 10);
      const overprovParsed = parseInt(map.media_overprovision_pct ?? '10', 10);

      cachedSettings = {
        site_url: siteUrl,
        site_origin: parseOrigin(siteUrl),
        app_name: (map.app_name || 'WebNook').trim() || 'WebNook',
        logo_url: (map.logo_url || '/branding/logo.png').trim() || '/branding/logo.png',
        trust_proxy: (map.trust_proxy || 'false').trim() || 'false',
        invite_only_registration: map.invite_only_registration === 'true',
        module_bulletins_enabled: map.module_bulletins_enabled !== 'false',
        module_activity_feed_enabled: map.module_activity_feed_enabled !== 'false',
        module_media_library_enabled: map.module_media_library_enabled !== 'false',
        media_quota_mb: Number.isFinite(quotaParsed) && quotaParsed >= 0 ? quotaParsed : 100,
        media_overprovision_pct:
          Number.isFinite(overprovParsed) ? Math.min(100, Math.max(0, overprovParsed)) : 10,
        loaded: true
      };
    } catch {
      // Keep prior cache or defaults if DB isn't ready yet
    } finally {
      if (gen === loadGeneration) {
        inflightLoad = null;
      }
    }
    return cachedSettings;
  })();

  return inflightLoad;
}

export function isSettingsCacheLoaded(): boolean {
  return cachedSettings.loaded;
}

export function getCachedSettingsSync(): CachedSettings {
  return cachedSettings;
}

export function getCachedSiteOrigin(): string {
  return cachedSettings.site_origin;
}

export function getCachedSiteUrl(): string {
  return cachedSettings.site_url;
}

export function invalidateSettingsCache(): void {
  loadGeneration++;
  inflightLoad = null;
  cachedSettings = { ...cachedSettings, loaded: false };
  loadSettingsCache().catch(() => {});
}

export async function refreshSettingsCache(): Promise<CachedSettings> {
  loadGeneration++;
  inflightLoad = null;
  return loadSettingsCache();
}
