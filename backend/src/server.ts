import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import https from 'https';
import http from 'http';
import { runMigrations } from './db/migrations';
import { dataDir, execute, isRestoreInProgress, queryOne, uploadsDir } from './db/connection';
import { authenticateToken, AuthenticatedRequest, resolveOptionalAuthUser } from './middleware/authMiddleware';
import { createRateLimiter, isHttpsRequest, parseCookies, resolveTrustedBaseUrl, safePathInside } from './utils/security';
import { InvalidMediaError } from './services/mediaService';
import { initBackupScheduler } from './services/backupScheduler';
import { getCachedSettingsSync, getCachedSiteOrigin, getCachedSiteUrl, loadSettingsCache } from './services/settingsCache';
import { registerSseClient } from './services/realtimeService';
import { resolveWithinRoots, scratchAndDataRoots } from './utils/fsGuard';

import authRoutes from './routes/authRoutes';
import mfaRoutes from './routes/mfaRoutes';
import nookRoutes from './routes/nookRoutes';
import socialRoutes from './routes/socialRoutes';
import integrationRoutes from './routes/integrationRoutes';
import adminRoutes from './routes/adminRoutes';
import { applyTrustProxy, describeTrustProxy, parseTrustProxy } from './utils/proxyConfig';
import setupRoutes from './routes/setupRoutes';
import notificationRoutes from './routes/notificationRoutes';
import friendRoutes from './routes/friendRoutes';
import messageRoutes from './routes/messageRoutes';
import themeRoutes from './routes/themeRoutes';
import legalRoutes from './routes/legalRoutes';
import bulletinRoutes from './routes/bulletinRoutes';
import activityRoutes from './routes/activityRoutes';
import mediaRoutes from './routes/mediaRoutes';

const app = express();
const PORT = process.env.PORT || 4000;

// Reverse proxy trust can be overridden via TRUST_PROXY env var or configured in OOBE / Admin Settings.
// Trusting X-Forwarded-For unconditionally would let anyone reaching the published port
// spoof their client IP and bypass per-IP rate limits.
const startupTrustProxySetting = parseTrustProxy(process.env.TRUST_PROXY);
app.set('trust proxy', startupTrustProxySetting);

let warnedForwardedHeader = false;
app.use((req, _res, next) => {
  if (!warnedForwardedHeader && req.app.get('trust proxy') === false && req.headers['x-forwarded-for']) {
    warnedForwardedHeader = true;
    console.warn(
      '[WebNook] Received an X-Forwarded-For header but TRUST_PROXY is not set, so it is ignored. ' +
        'If WebNook runs behind a reverse proxy, configure Trusted Proxies in Setup/Admin or set TRUST_PROXY.'
    );
  }
  next();
});

function getEnvOrigin(): string {
  if (!process.env.ORIGIN) return '';
  try {
    return new URL(process.env.ORIGIN).origin;
  } catch {
    return '';
  }
}

function isOriginAllowedForRequest(origin: string, req: express.Request): boolean {
  const reqHost = String(req.get('host') || req.headers.host || '').split(',')[0].trim();
  const reqProto = isHttpsRequest(req) ? 'https' : 'http';
  let sameOrigin = '';
  if (reqHost) {
    try {
      sameOrigin = new URL(`${reqProto}://${reqHost}`).origin;
    } catch {
      sameOrigin = '';
    }
  }
  const configuredSiteOrigin = getCachedSiteOrigin();
  const envOrigin = getEnvOrigin();

  let normalizedOrigin = '';
  try {
    normalizedOrigin = new URL(origin).origin;
  } catch {
    return false;
  }

  const isLocalDevAllowed =
    (process.env.NODE_ENV !== 'production' || /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqHost)) &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin);

  return (
    (Boolean(sameOrigin) && normalizedOrigin === sameOrigin) ||
    (Boolean(configuredSiteOrigin) && normalizedOrigin === configuredSiteOrigin) ||
    (Boolean(envOrigin) && normalizedOrigin === envOrigin) ||
    isLocalDevAllowed
  );
}

// In-memory cached Origin-aware CORS middleware (zero per-request DB queries)
app.use(
  cors(((req: express.Request, callback: (err: Error | null, options?: cors.CorsOptions) => void) => {
    callback(null, {
      origin: (origin, originCb) => {
        if (!origin) return originCb(null, true);
        if (isOriginAllowedForRequest(origin, req)) {
          return originCb(null, true);
        }
        return originCb(null, false);
      },
      credentials: true
    });
  }) as any)
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const APP_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "frame-src https://open.spotify.com https://embed.music.apple.com",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');

// Global Security Headers, App CSP, & Route-Appropriate Cache Policies
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (!req.path.startsWith('/uploads')) {
    res.setHeader('Content-Security-Policy', APP_CSP);
  }

  if (req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  }
  next();
});

// Coarse per-IP flood protection for every API, upload, branding and page request. The ceilings
// are deliberately generous (stricter per-route limiters still guard login, MFA, uploads...), so
// normal use never hits them, even when several users share one proxy IP because TRUST_PROXY is unset.
const apiFloodLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 3000,
  message: 'Too many requests from this address. Please slow down and try again in a minute.'
});
const staticFloodLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 6000 });
app.use('/api', apiFloodLimiter);
app.use(['/uploads', '/branding'], staticFloodLimiter);

// Return 503 during live database restore swaps to avoid contention
app.use('/api', (req, res, next) => {
  if (isRestoreInProgress() && req.path !== '/health') {
    return res.status(503).json({ error: 'Database restore in progress. Please retry in a moment.' });
  }
  return next();
});

// Origin / Referer CSRF enforcement for state-changing API requests (supports HttpOnly SameSite=Lax cookies)
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
app.use('/api', (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();

  const originHeader = req.headers.origin ? String(req.headers.origin) : '';
  if (originHeader) {
    if (!isOriginAllowedForRequest(originHeader, req)) {
      return res.status(403).json({ error: 'Cross-site request blocked by origin policy' });
    }
    return next();
  }

  const refererHeader = req.headers.referer ? String(req.headers.referer) : '';
  if (refererHeader) {
    try {
      const refOrigin = new URL(refererHeader).origin;
      if (!isOriginAllowedForRequest(refOrigin, req)) {
        return res.status(403).json({ error: 'Cross-site request blocked by referer policy' });
      }
      return next();
    } catch {
      return res.status(403).json({ error: 'Invalid request referer header' });
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const authHeader = String(req.headers.authorization || '');
  if (cookies.token && !authHeader.startsWith('Bearer ')) {
    return res.status(403).json({ error: 'Cross-site request blocked: Origin or Referer header required' });
  }

  return next();
});

const MEDIA_CONTENT_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.webm': 'audio/webm',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg'
};

// Static Asset Directories
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Indexed, Fail-Closed Privacy-Aware Media Handler (/uploads/:filename)
app.get('/uploads/:filename', async (req, res) => {
  try {
    const rawFilename = path.basename(req.params.filename || '').split('?')[0];
    const filePath = safePathInside(uploadsDir, rawFilename);
    if (!rawFilename || !filePath) {
      return res.status(404).send('File not found');
    }

    const requestingUser = await resolveOptionalAuthUser(req);

    // Indexed lookup against uploads table joined with user & nook settings (runs BEFORE existsSync to prevent existence oracle)
    const uploadRow = await queryOne<{
      id: number;
      filename: string;
      user_id: number;
      kind: string;
      mime_type: string;
      conversation_id: number | null;
      is_disabled: number;
      visibility_nook: string;
    }>(
      `SELECT up.id, up.filename, up.user_id, up.kind, up.mime_type, up.conversation_id,
              u.is_disabled, COALESCE(n.visibility_nook, 'private') as visibility_nook
       FROM uploads up
       JOIN users u ON u.id = up.user_id
       LEFT JOIN nooks n ON n.user_id = up.user_id
       WHERE up.filename = ?`,
      [rawFilename]
    );

    let isPrivateUpload = false;

    // Fail closed: unindexed/unregistered disk files are only accessible to admins
    if (!uploadRow) {
      isPrivateUpload = true;
      if (!requestingUser || requestingUser.role !== 'admin') {
        return res.status(403).send('Access denied: Media file is not authorized');
      }
    } else if (uploadRow.kind === 'group_avatar' || rawFilename.startsWith('group_')) {
      isPrivateUpload = true;
      if (!requestingUser) {
        return res.status(403).send('Access denied: Group chat media requires authentication');
      }
      if (requestingUser.role !== 'admin') {
        let convId = uploadRow.conversation_id;
        if (!convId) {
          const escapedFilename = rawFilename.replace(/([\\%_])/g, '\\$1');
          const groupConv = await queryOne<{ id: number }>(
            `SELECT id FROM conversations WHERE type = 'group' AND avatar_url LIKE ? ESCAPE '\\'`,
            [`%${escapedFilename}%`]
          );
          convId = groupConv?.id || null;
        }
        if (convId) {
          const member = await queryOne(
            `SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?`,
            [convId, requestingUser.id]
          );
          if (!member) {
            return res.status(403).send('Access denied: You are not a member of this group chat');
          }
        } else if (uploadRow.user_id !== requestingUser.id) {
          return res.status(403).send('Access denied: You do not own this group avatar');
        }
      }
    } else if (uploadRow.kind === 'avatar') {
      if (uploadRow.is_disabled && (!requestingUser || requestingUser.role !== 'admin')) {
        return res.status(403).send('Access denied: Account is disabled');
      }
    } else {
      if (uploadRow.is_disabled && (!requestingUser || requestingUser.role !== 'admin')) {
        return res.status(403).send('Access denied: Account is disabled');
      }

      if (uploadRow.visibility_nook !== 'public') {
        isPrivateUpload = true;
        if (!requestingUser) {
          return res.status(403).send('Access denied: This file belongs to a private Nook');
        }

        const isOwner = requestingUser.id === uploadRow.user_id;
        const isAdmin = requestingUser.role === 'admin';

        if (!isOwner && !isAdmin) {
          // STRICTLY accepted friends only — pending friend requests NEVER grant media access
          const friendRow = await queryOne(
            `SELECT id FROM friends
             WHERE status = 'accepted'
               AND ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))`,
            [requestingUser.id, uploadRow.user_id, uploadRow.user_id, requestingUser.id]
          );

          if (!friendRow) {
            return res.status(403).send('Access denied: This file belongs to a private Nook');
          }
        }
      }
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return res.status(404).send('File not found');
    }

    // Safe headers + private cache enabling reliable HTML5 <audio> and <video> Range streaming
    const ext = path.extname(rawFilename).toLowerCase();
    if (uploadRow?.mime_type && (uploadRow.mime_type.startsWith('video/') || uploadRow.mime_type.startsWith('audio/'))) {
      res.setHeader('Content-Type', uploadRow.mime_type);
    } else if (MEDIA_CONTENT_TYPES[ext]) {
      res.setHeader('Content-Type', MEDIA_CONTENT_TYPES[ext]);
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; media-src 'self'; img-src 'self'; style-src 'none'; script-src 'none'; object-src 'none'; frame-ancestors 'self'"
    );
    if (isPrivateUpload) {
      res.setHeader('Cache-Control', 'private, no-cache');
      res.setHeader('Vary', 'Cookie');
    } else {
      res.setHeader('Cache-Control', 'private, max-age=3600');
    }

    return res.sendFile(filePath);
  } catch {
    return res.status(500).send('Error serving media file');
  }
});

// Whitelabel Branding Directory (Check persistent user data dir first, fallback to shipped default)
const customBrandingDir = path.join(dataDir, 'branding');
const defaultBrandingDir = path.join(__dirname, '../branding');

if (!fs.existsSync(customBrandingDir)) {
  fs.mkdirSync(customBrandingDir, { recursive: true });
}
if (!fs.existsSync(defaultBrandingDir)) {
  fs.mkdirSync(defaultBrandingDir, { recursive: true });
}

app.use('/branding', (req, res, next) => {
  const fileInCustom = safePathInside(customBrandingDir, req.path);
  if (fileInCustom && fs.existsSync(fileInCustom) && fs.statSync(fileInCustom).isFile()) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(fileInCustom);
  }
  const fileInDefault = safePathInside(defaultBrandingDir, req.path);
  if (fileInDefault && fs.existsSync(fileInDefault) && fs.statSync(fileInDefault).isFile()) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(fileInDefault);
  }
  next();
});

// Real-Time Server-Sent Events Stream (replaces aggressive polling)
app.get('/api/events', authenticateToken as any, (req: AuthenticatedRequest, res: express.Response) => {
  const expiresAtMs = req.user?.session_expires_at ? new Date(req.user.session_expires_at).getTime() : 0;
  registerSseClient(req.user!.id, req.user!.jti, Number.isFinite(expiresAtMs) ? expiresAtMs : 0, res);
});

// API Routes
app.use('/api/setup', setupRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/mfa', mfaRoutes);
app.use('/api/nook', nookRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/integrations', integrationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/themes', themeRoutes);
app.use('/api/legal', legalRoutes);
app.use('/api/bulletins', bulletinRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/media', mediaRoutes);

// Public Branding & Feature Flags Configuration Endpoint (uses in-memory settings cache)
app.get('/api/branding/public', async (req, res) => {
  try {
    let cached = getCachedSettingsSync();
    if (!cached.loaded) {
      cached = await loadSettingsCache();
    }
    return res.json({
      app_name: cached.app_name,
      logo_url: cached.logo_url,
      features: {
        bulletins_enabled: cached.module_bulletins_enabled,
        activity_feed_enabled: cached.module_activity_feed_enabled,
        media_library_enabled: cached.module_media_library_enabled,
        invite_only_registration: cached.invite_only_registration
      }
    });
  } catch {
    return res.json({
      app_name: 'WebNook',
      logo_url: '/branding/logo.png',
      features: {
        bulletins_enabled: true,
        activity_feed_enabled: true,
        media_library_enabled: true,
        invite_only_registration: false
      }
    });
  }
});

// Dynamic Whitelabeled Web App Manifest for Mobile PWA Installation
app.get(['/manifest.json', '/api/manifest.json'], async (req, res) => {
  try {
    let cached = getCachedSettingsSync();
    if (!cached.loaded) {
      cached = await loadSettingsCache();
    }
    const appName = cached.app_name || 'WebNook';
    const logoUrl = cached.logo_url || '/branding/logo.png';
    const logoExt = path.extname(logoUrl.split('?')[0]).toLowerCase();
    const logoMimeType =
      logoExt === '.webp'
        ? 'image/webp'
        : logoExt === '.jpg' || logoExt === '.jpeg'
          ? 'image/jpeg'
          : logoExt === '.gif'
            ? 'image/gif'
            : 'image/png';

    res.setHeader('Content-Type', 'application/json');
    return res.json({
      short_name: appName,
      name: `${appName} Social Platform`,
      icons: [
        {
          src: logoUrl,
          type: logoMimeType,
          sizes: '192x192',
          purpose: 'any maskable'
        },
        {
          src: logoUrl,
          type: logoMimeType,
          sizes: '512x512',
          purpose: 'any maskable'
        }
      ],
      start_url: '/',
      background_color: '#12131C',
      theme_color: '#6366f1',
      display: 'standalone',
      orientation: 'portrait'
    });
  } catch {
    return res.json({
      short_name: 'WebNook',
      name: 'WebNook Social',
      icons: [
        { src: '/branding/logo.png', type: 'image/png', sizes: '192x192', purpose: 'any maskable' },
        { src: '/branding/logo.png', type: 'image/png', sizes: '512x512', purpose: 'any maskable' }
      ],
      start_url: '/',
      display: 'standalone'
    });
  }
});

// Health Check with Reverse Proxy & Protocol Diagnostic Info
app.get('/api/health', (req, res) => {
  const protocol = req.headers['x-forwarded-proto'] || req.protocol;
  const host = req.headers['x-forwarded-host'] || req.headers.host;

  res.json({
    status: 'ok',
    service: 'WebNook Backend API',
    detectedProtocol: protocol,
    detectedHost: host,
    isBehindProxy: req.headers['x-forwarded-proto'] ? true : false,
    timestamp: new Date()
  });
});

// Serve Frontend Static Files in production if built
const frontendDist = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use('/assets', express.static(path.join(frontendDist, 'assets'), {
    etag: true,
    lastModified: true,
    maxAge: '365d',
    immutable: true
  }));
  app.use(express.static(frontendDist, {
    etag: true,
    lastModified: true,
    setHeaders: (res, servedPath) => {
      if (servedPath.endsWith('.html') || servedPath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    }
  }));
  app.get('*', staticFloodLimiter, (req, res) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/uploads') && !req.path.startsWith('/branding') && !req.path.startsWith('/assets')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Surrogate-Control', 'no-store');
      res.sendFile(path.join(frontendDist, 'index.html'));
    } else {
      res.status(404).send('Asset not found');
    }
  });
}

// Structured JSON error handler (handles Multer upload limit & fileFilter errors cleanly)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!err) return next();

  const cleanupFile = (f?: any) => {
    const safePath = resolveWithinRoots(f?.path, scratchAndDataRoots(uploadsDir, dataDir));
    if (safePath) {
      try {
        if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
      } catch {}
    }
  };
  cleanupFile((req as any).file);
  const files = (req as any).files;
  if (Array.isArray(files)) {
    files.forEach(cleanupFile);
  } else if (files && typeof files === 'object') {
    Object.values(files).flat().forEach(cleanupFile);
  }

  if (err.code === 'LIMIT_FILE_SIZE' || err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Uploaded file or payload exceeds the maximum allowed size limit.' });
  }
  if (
    err.name === 'MulterError' ||
    err instanceof InvalidMediaError ||
    err.type === 'entity.parse.failed' ||
    err instanceof SyntaxError ||
    err.status === 400
  ) {
    return res.status(400).json({ error: err.message || 'Invalid upload request' });
  }
  console.error('[Express Unhandled Error]', err);
  return res.status(500).json({ error: 'Internal server error' });
});

// Start Server
async function startServer() {
  try {
    console.log('Initializing WebNook database migrations...');
    await runMigrations();
    const cachedAtStartup = await loadSettingsCache();
    const effectiveTrustProxy = applyTrustProxy(app, cachedAtStartup.trust_proxy);
    if (!resolveTrustedBaseUrl(getCachedSiteUrl())) {
      console.warn(
        '[WebNook] No Public Site URL or ORIGIN configured. ' +
          (process.env.NODE_ENV === 'production'
            ? 'Password-reset and verification emails are disabled until you set one '
            : 'Email links will point at http://localhost (development mode). Set one ') +
          '(Admin Dashboard → Settings → Public Site URL, or ORIGIN=https://your.domain).'
      );
    }
    await execute("DELETE FROM system_settings WHERE key = 'setup_lock'").catch(() => {});

    initBackupScheduler();

    try {
      const rootPkgPath = path.join(__dirname, '../../package.json');
      if (fs.existsSync(rootPkgPath)) {
        const rootPkg = JSON.parse(fs.readFileSync(rootPkgPath, 'utf8'));
        if (rootPkg && rootPkg.version) {
          await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['installed_version', `v${rootPkg.version}`]);
        }
      }
    } catch {}

    const certPath = process.env.SSL_CERT || path.join(dataDir, 'cert.pem');
    const keyPath = process.env.SSL_KEY || path.join(dataDir, 'key.pem');

    if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
      const httpsOptions = {
        cert: fs.readFileSync(certPath),
        key: fs.readFileSync(keyPath)
      };
      https.createServer(httpsOptions, app).listen(PORT, () => {
        console.log(`====================================================`);
        console.log(` 🔒 WebNook Native HTTPS Server running on port ${PORT}`);
        console.log(`====================================================`);
      });
    } else {
      http.createServer(app).listen(PORT, () => {
        console.log(`====================================================`);
        console.log(` 🚀 WebNook HTTP Server running on port ${PORT}`);
        console.log(` Reverse proxy trust (TRUST_PROXY): ${describeTrustProxy(effectiveTrustProxy)}`);
        console.log(` API Endpoint: http://localhost:${PORT}/api`);
        console.log(`====================================================`);
      });
    }
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
