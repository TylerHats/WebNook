import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import os from 'os';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import { dataDir, execute, query, queryOne, runTransaction, uploadsDir } from '../db/connection';
import { resolveWithinRoots, scratchAndDataRoots } from '../utils/fsGuard';
import { authenticateToken, AuthenticatedRequest, resolveOptionalAuthUser } from '../middleware/authMiddleware';
import { InvalidMediaError, processImageUpload, processAudioUpload, processVideoUpload } from '../services/mediaService';
import {
  isSafeAudioUrl,
  isSafeUrl,
  normalizeAppleMusicEmbedUrl,
  normalizeSpotifyEmbedUrl,
  sanitizeHtml
} from '../utils/security';
import { sandboxCustomCss } from '../utils/cssSandbox';
import { clearSessionCookie, revokeAllUserSessions } from '../services/sessionService';
import {
  assertFinalSizeWithinQuota,
  buildUploadQuotaMeta,
  deleteUploadRecordAndFile,
  getUserQuotaStatus,
  QuotaExceededError,
  registerUpload,
  reserveQuotaBytes
} from '../services/uploadRegistry';
import { recordActivityEvent } from '../services/activityService';

const router = Router();

const FILE_ROOTS = scratchAndDataRoots(uploadsDir, dataDir);

function safeUnlink(filePath?: string) {
  const safePath = resolveWithinRoots(filePath, FILE_ROOTS);
  if (!safePath) return;
  try {
    if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
  } catch {}
}

function validateAndNormalizeMusicTrack(track: any): { valid: boolean; track?: any; error?: string } {
  if (!track || typeof track !== 'object') {
    return { valid: false, error: 'Invalid track object in playlist' };
  }
  const url = String(track.url || '').trim();
  const type = track.type;
  if (type === 'spotify') {
    const normalized = normalizeSpotifyEmbedUrl(url);
    if (!normalized) {
      return {
        valid: false,
        error: 'Invalid Spotify URL. Only https://open.spotify.com track, album, playlist, episode, or show links are allowed.'
      };
    }
    return { valid: true, track: { ...track, url: normalized } };
  }
  if (type === 'apple') {
    const normalized = normalizeAppleMusicEmbedUrl(url);
    if (!normalized) {
      return {
        valid: false,
        error: 'Invalid Apple Music URL. Only https://music.apple.com links are allowed.'
      };
    }
    return { valid: true, track: { ...track, url: normalized } };
  }
  if (type === 'audio') {
    if (!isSafeAudioUrl(url)) {
      return {
        valid: false,
        error: 'Invalid audio track URL. Only uploaded /uploads/ audio files or https:// links are allowed.'
      };
    }
    return { valid: true, track: { ...track, url } };
  }
  return { valid: false, error: 'Unsupported music track type' };
}

function sanitizeTracksOnRead(rawTracks: any): any[] {
  if (!Array.isArray(rawTracks)) return [];
  const safe: any[] = [];
  for (const t of rawTracks) {
    const res = validateAndNormalizeMusicTrack(t);
    if (res.valid && res.track) {
      safe.push(res.track);
    }
  }
  return safe;
}

const VALID_UPLOAD_URL_RE = /^\/uploads\/[A-Za-z0-9._-]+$/;
const MEDIA_FRAME_STYLES = new Set(['none', 'theme', 'polaroid', 'filmstrip', 'glass-glow', 'scrapbook-tape', 'minimal']);
const MEDIA_FILTER_PRESETS = new Set(['none', 'warm', 'vintage', 'bw', 'cool', 'dreamy', 'vivid']);
const MEDIA_GALLERY_LAYOUTS = new Set([
  'single-square',
  'single-wide',
  'single-portrait',
  'duo-side-by-side',
  'duo-stacked',
  'duo-feature-split',
  'trio-hero-top',
  'trio-hero-left',
  'trio-strip',
  'quad-grid',
  'quad-hero-top',
  'quad-mosaic',
  'penta-2-3',
  'penta-hero-grid',
  'penta-filmstrip'
]);

function sanitizeMediaGalleryCard(card: any, strictMode: boolean): { valid: boolean; card?: any; error?: string } {
  const next: any = { ...card };
  const rawItems = card.media_items;
  if (rawItems !== undefined && rawItems !== null && !Array.isArray(rawItems)) {
    if (strictMode) return { valid: false, error: 'Invalid media_items format on Media Gallery card' };
    next.media_items = [];
  } else {
    const list = Array.isArray(rawItems) ? rawItems : [];
    if (strictMode && list.length > 5) {
      return { valid: false, error: 'Media Gallery cards can hold a maximum of 5 items' };
    }
    const cleanedItems: any[] = [];
    for (const item of list.slice(0, 5)) {
      if (!item || typeof item !== 'object') {
        if (strictMode) return { valid: false, error: 'Invalid item inside Media Gallery card' };
        continue;
      }
      const url = String(item.url || '').trim();
      if (!VALID_UPLOAD_URL_RE.test(url)) {
        if (strictMode) {
          return { valid: false, error: 'Invalid media URL inside Media Gallery card. Only uploaded /uploads/ files are allowed.' };
        }
        continue;
      }
      const mediaType = item.media_type === 'video' ? 'video' : 'image';
      const origRaw = item.original_url ? String(item.original_url).trim() : '';
      let originalUrl: string | undefined;
      if (origRaw) {
        if (!VALID_UPLOAD_URL_RE.test(origRaw)) {
          if (strictMode) {
            return { valid: false, error: 'Invalid original_url inside Media Gallery card' };
          }
        } else {
          originalUrl = origRaw;
        }
      }
      const posterRaw = item.poster_url ? String(item.poster_url).trim() : '';
      let posterUrl: string | undefined;
      if (posterRaw) {
        if (!VALID_UPLOAD_URL_RE.test(posterRaw)) {
          if (strictMode) {
            return { valid: false, error: 'Invalid poster_url inside Media Gallery card' };
          }
        } else {
          posterUrl = posterRaw;
        }
      }
      const itemFilterRaw = item.filter ? String(item.filter) : '';
      const itemFilter = itemFilterRaw === 'inherit' || MEDIA_FILTER_PRESETS.has(itemFilterRaw) ? itemFilterRaw : undefined;
      cleanedItems.push({
        id: String(item.id || `mg_${Date.now()}_${cleanedItems.length}`).slice(0, 64),
        media_type: mediaType,
        url,
        ...(mediaType === 'image' ? { original_url: originalUrl || url } : {}),
        ...(mediaType === 'video' && posterUrl ? { poster_url: posterUrl } : {}),
        ...(item.caption ? { caption: String(item.caption).slice(0, 180) } : {}),
        ...(itemFilter ? { filter: itemFilter } : {}),
        ...(typeof item.aspect_ratio === 'number' && Number.isFinite(item.aspect_ratio) && item.aspect_ratio > 0
          ? { aspect_ratio: item.aspect_ratio }
          : {})
      });
    }
    next.media_items = cleanedItems;
  }

  next.frame_style = MEDIA_FRAME_STYLES.has(next.frame_style) ? next.frame_style : 'theme';
  next.filter_preset = MEDIA_FILTER_PRESETS.has(next.filter_preset) ? next.filter_preset : 'none';
  if (next.gallery_layout && !MEDIA_GALLERY_LAYOUTS.has(next.gallery_layout)) {
    delete next.gallery_layout;
  }
  return { valid: true, card: next };
}

function sanitizeNookSettingsForRead(nookSettings: any): any {
  if (!nookSettings) return nookSettings;
  const copy = { ...nookSettings };

  if (copy.custom_css) {
    copy.custom_css = sandboxCustomCss(String(copy.custom_css)).css;
  }

  if (copy.spotify_track_url) {
    copy.spotify_track_url = normalizeSpotifyEmbedUrl(String(copy.spotify_track_url)) || '';
  }

  if (copy.apple_music_url) {
    copy.apple_music_url = normalizeAppleMusicEmbedUrl(String(copy.apple_music_url)) || '';
  }

  if (copy.bg_music_url && !isSafeAudioUrl(String(copy.bg_music_url))) {
    copy.bg_music_url = '';
  }

  if (copy.music_tracks_json) {
    try {
      const parsed = typeof copy.music_tracks_json === 'string'
        ? JSON.parse(copy.music_tracks_json)
        : copy.music_tracks_json;
      if (Array.isArray(parsed)) {
        copy.music_tracks_json = JSON.stringify(sanitizeTracksOnRead(parsed));
      } else if (parsed && typeof parsed === 'object') {
        copy.music_tracks_json = JSON.stringify({
          ...parsed,
          tracks: sanitizeTracksOnRead(parsed.tracks || [])
        });
      }
    } catch {
      copy.music_tracks_json = '[]';
    }
  }

  if (copy.card_layout_json) {
    try {
      const parsedLayout = typeof copy.card_layout_json === 'string'
        ? JSON.parse(copy.card_layout_json)
        : copy.card_layout_json;
      if (Array.isArray(parsedLayout)) {
        const cleanedLayout = parsedLayout.map((card: any) => {
          if (!card || typeof card !== 'object') return card;
          const next = { ...card };
          if (next.type === 'html' && typeof next.content_html === 'string') {
            next.content_html = sanitizeHtml(next.content_html);
          }
          if (Array.isArray(next.music_tracks)) {
            next.music_tracks = sanitizeTracksOnRead(next.music_tracks);
          }
          if (next.type === 'media_gallery') {
            return sanitizeMediaGalleryCard(next, false).card || next;
          }
          return next;
        });
        copy.card_layout_json = JSON.stringify(cleanedLayout);
      }
    } catch {
      copy.card_layout_json = '[]';
    }
  }

  return copy;
}

// Helper to determine visitor relationship with Nook owner
async function getRelationship(visitorId: number | null, ownerId: number): Promise<'owner' | 'friend' | 'pending_outgoing' | 'pending_incoming' | 'public'> {
  if (!visitorId) return 'public';
  if (visitorId === ownerId) return 'owner';

  const friendRow = await queryOne<any>(
    'SELECT user_id, friend_id, status FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
    [visitorId, ownerId, ownerId, visitorId]
  );

  if (!friendRow) return 'public';
  if (friendRow.status === 'accepted') return 'friend';
  if (friendRow.status === 'pending') {
    if (friendRow.user_id === visitorId) return 'pending_outgoing';
    return 'pending_incoming';
  }

  return 'public';
}

// Public / Authenticated System About Endpoint
router.get('/about', async (req: Request, res: Response) => {
  try {
    const channelRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "update_channel"');
    const channel = channelRow?.value || 'stable';

    const installedVersionRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "installed_version"');
    let currentPkgVersion = '3.7.3';
    try {
      const rootPkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../package.json'), 'utf8'));
      if (rootPkg && rootPkg.version) currentPkgVersion = rootPkg.version;
    } catch {}

    const version = currentPkgVersion || installedVersionRow?.value || '3.7.3';

    const latestRelease = {
      tag: version.startsWith('v') ? version : `v${version}`,
      name: `WebNook ${version.startsWith('v') ? version : `v${version}`}`,
      notes: `WebNook Release ${version.startsWith('v') ? version : `v${version}`} — Security & supply-chain release: upgrades passkeys to SimpleWebAuthn 14 (existing passkeys keep working) and routing to React Router 7, fixes a Custom CSS sandbox hang, hardens integration lookups against SSRF, adds path containment and flood rate limits, and ships a slimmer multi-stage Docker image published to Docker Hub and GHCR with provenance, SBOM and attestations.`,
      published_at: new Date().toISOString()
    };

    return res.json({
      currentVersion: version.startsWith('v') ? version : `v${version}`,
      channel,
      githubUrl: 'https://github.com/TylerHats/WebNook',
      latestRelease
    });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch system about info' });
  }
});

// Validate / Preview AST CSS Sandboxing
router.post('/css/validate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rawCss = typeof req.body?.css === 'string' ? req.body.css : '';
    const { css, warnings } = sandboxCustomCss(rawCss);
    return res.json({ scopedCss: css, warnings });
  } catch {
    return res.status(500).json({ error: 'Failed to validate CSS' });
  }
});

// Get Logged-In User Nook Settings
router.get('/settings/mine', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    let nookSettings = await queryOne<any>('SELECT * FROM nooks WHERE user_id = ?', [userId]);
    if (!nookSettings) {
      await execute('INSERT OR IGNORE INTO nooks (user_id) VALUES (?)', [userId]);
      nookSettings = await queryOne<any>('SELECT * FROM nooks WHERE user_id = ?', [userId]);
    }
    return res.json({ nookSettings: sanitizeNookSettingsForRead(nookSettings) });
  } catch (err) {
    console.error('Error fetching nook settings:', err);
    return res.status(500).json({ error: 'Failed to fetch nook settings' });
  }
});

// Get Nook Profile by username
router.get('/profile/:username', async (req: Request, res: Response) => {
  try {
    const { username } = req.params;
    const cleanUsername = username.trim().toLowerCase();

    const authUser = await resolveOptionalAuthUser(req);
    const visitorId = authUser ? authUser.id : null;

    const owner = await queryOne<any>(
      'SELECT id, username, display_name, bio, avatar_url, banner_url, avatar_original_url, banner_original_url, status_message, status_emoji, role, privacy_default, is_disabled, disabled_reason, created_at FROM users WHERE username = ?',
      [cleanUsername]
    );

    if (!owner || owner.role === 'system') {
      return res.status(404).json({ error: 'Nook not found' });
    }

    const relationship = await getRelationship(visitorId, owner.id);

    let nookSettings = await queryOne<any>('SELECT * FROM nooks WHERE user_id = ?', [owner.id]);
    if (!nookSettings && !owner.is_disabled) {
      await execute('INSERT OR IGNORE INTO nooks (user_id) VALUES (?)', [owner.id]);
      nookSettings = await queryOne<any>('SELECT * FROM nooks WHERE user_id = ?', [owner.id]);
    }

    const previewSettings = {
      theme: nookSettings?.theme || 'glassmorphism',
      bg_color: nookSettings?.bg_color || '#12131c',
      accent_color: nookSettings?.accent_color || '#6366f1',
      text_color: nookSettings?.text_color || '#ffffff'
    };

    if (owner.is_disabled) {
      return res.status(403).json({
        is_disabled: true,
        disabled_reason: owner.disabled_reason || 'This user account has been disabled by site administrators.',
        relationship,
        owner: {
          id: owner.id,
          username: owner.username,
          display_name: owner.display_name,
          avatar_url: owner.avatar_url
        },
        nookSettings: previewSettings
      });
    }

    const visibility = nookSettings?.visibility_nook || 'private';
    const canAccess =
      relationship === 'owner' ||
      visibility === 'public' ||
      ((visibility === 'private' || visibility === 'friends') && relationship === 'friend');

    if (!canAccess) {
      return res.status(403).json({
        is_private: true,
        relationship,
        owner: {
          id: owner.id,
          username: owner.username,
          display_name: owner.display_name,
          avatar_url: owner.avatar_url
        },
        nookSettings: previewSettings,
        message: `Shh... @${owner.username}'s Nook is currently private & cozy! 🔒✨ Sign in and send a friend request to step inside and explore their space!`
      });
    }

    const widgets = await query<any>(
      'SELECT * FROM nook_widgets WHERE user_id = ? AND is_enabled = 1 ORDER BY column_name, position_order ASC',
      [owner.id]
    );

    const stickers = await query<any>('SELECT * FROM nook_stickers WHERE user_id = ?', [owner.id]);

    const topFriends = await query<any>(
      `SELECT (CASE WHEN f.user_id = ? THEN COALESCE(f.user_top_position, 0) ELSE COALESCE(f.friend_top_position, 0) END) as top_position,
              u.id, u.username, u.display_name, u.avatar_url, u.status_message, u.status_emoji
       FROM friends f
       JOIN users u ON (CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END) = u.id
       WHERE f.status = 'accepted'
         AND u.is_disabled = 0
         AND u.role != 'system'
         AND (
           (f.user_id = ? AND COALESCE(f.user_is_favorite, f.is_favorite, 0) = 1 AND COALESCE(f.user_top_position, 0) > 0) OR
           (f.friend_id = ? AND COALESCE(f.friend_is_favorite, 0) = 1 AND COALESCE(f.friend_top_position, 0) > 0)
         )
       ORDER BY top_position ASC, u.display_name ASC`,
      [owner.id, owner.id, owner.id, owner.id]
    );

    const safeNookSettings = sanitizeNookSettingsForRead(nookSettings);

    return res.json({
      is_private: false,
      relationship,
      owner,
      nookSettings: safeNookSettings,
      widgets,
      stickers,
      topFriends
    });
  } catch (err) {
    console.error('Nook fetch error:', err);
    return res.status(500).json({ error: 'Failed to fetch Nook profile' });
  }
});

// Configure Multer Storage for Media Uploads (Images vs Audio strictly validated)
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const STAGE_DIR = path.join(os.tmpdir(), 'webnook-uploads-stage');
if (!fs.existsSync(STAGE_DIR)) {
  fs.mkdirSync(STAGE_DIR, { recursive: true });
}

const IMAGE_MIME_MAP: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif'
};

const AUDIO_MIME_MAP: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'audio/x-flac': '.flac',
  'audio/webm': '.webm'
};
const AUDIO_MIME_SET = new Set(Object.keys(AUDIO_MIME_MAP));
const AUDIO_EXT_SET = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.webm']);
const VIDEO_MIME_MAP: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
  'video/webm': '.webm',
  'video/ogg': '.ogv'
};
const VIDEO_EXT_SET = new Set(['.mp4', '.mov', '.m4v', '.webm', '.ogv']);

const mediaStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(STAGE_DIR)) {
      fs.mkdirSync(STAGE_DIR, { recursive: true });
    }
    cb(null, STAGE_DIR);
  },
  filename: (req, file, cb) => {
    const rawExt = (path.extname(file.originalname || '') || '').toLowerCase();
    const safeExt =
      IMAGE_MIME_MAP[file.mimetype] ||
      VIDEO_MIME_MAP[file.mimetype] ||
      AUDIO_MIME_MAP[file.mimetype] ||
      (VIDEO_EXT_SET.has(rawExt) ? rawExt : AUDIO_EXT_SET.has(rawExt) ? rawExt : '.bin');
    const safeField = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, '');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${safeField}-${uniqueSuffix}${safeExt}`);
  }
});

export const uploadImage = multer({
  storage: mediaStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_MIME_MAP[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WebP, and GIF images are allowed'));
    }
  }
});

export const uploadAudio = multer({
  storage: mediaStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (AUDIO_MIME_SET.has(file.mimetype) || AUDIO_EXT_SET.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only MP3, WAV, OGG, M4A, AAC, FLAC, or WebM audio files are allowed'));
    }
  }
});

export const uploadMediaGallery = multer({
  storage: mediaStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (IMAGE_MIME_MAP[file.mimetype] || VIDEO_MIME_MAP[file.mimetype] || VIDEO_EXT_SET.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WebP, GIF images or MP4, WebM, MOV, M4V, Ogg videos are allowed'));
    }
  }
});

// Get Current User Media Storage Quota Status (works cleanly even if Media Library tab is disabled)
router.get('/quota', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const quota = await getUserQuotaStatus(req.user!.id);
    return res.json({ quota });
  } catch {
    return res.status(500).json({ error: 'Failed to load quota status' });
  }
});

// Upload User Avatar Image File
router.post('/upload/avatar', authenticateToken, uploadImage.fields([{ name: 'avatar', maxCount: 1 }, { name: 'avatar_original', maxCount: 1 }]), async (req: AuthenticatedRequest, res: Response) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
  const avatarFile = files?.['avatar']?.[0] || req.file;
  const originalFile = files?.['avatar_original']?.[0];
  let releaseReservation: (() => void) | null = null;
  const createdFiles: string[] = [];

  try {
    if (!avatarFile) {
      return res.status(400).json({ error: 'No avatar image file uploaded' });
    }

    const totalIncoming = avatarFile.size + (originalFile ? originalFile.size : 0);
    releaseReservation = await reserveQuotaBytes(req.user!.id, totalIncoming);

    const processedAvatar = await processImageUpload(avatarFile.path, uploadsDir, 'avatar');
    createdFiles.push(path.join(uploadsDir, processedAvatar.filename));
    const avatarUrl = `/uploads/${processedAvatar.filename}`;

    let processedOrig: { filename: string; sizeBytes: number; mimeType: string } | null = null;
    if (originalFile) {
      processedOrig = await processImageUpload(originalFile.path, uploadsDir, 'avatar_orig');
      createdFiles.push(path.join(uploadsDir, processedOrig.filename));
    }

    releaseReservation();
    releaseReservation = null;
    await assertFinalSizeWithinQuota(
      req.user!.id,
      processedAvatar.sizeBytes + (processedOrig ? processedOrig.sizeBytes : 0)
    );

    await registerUpload({
      filename: processedAvatar.filename,
      userId: req.user!.id,
      kind: 'avatar',
      mimeType: processedAvatar.mimeType,
      sizeBytes: processedAvatar.sizeBytes,
      originalName: avatarFile.originalname
    });

    let avatarOriginalUrl = avatarUrl;
    if (processedOrig && originalFile) {
      avatarOriginalUrl = `/uploads/${processedOrig.filename}`;
      await registerUpload({
        filename: processedOrig.filename,
        userId: req.user!.id,
        kind: 'avatar_orig',
        mimeType: processedOrig.mimeType,
        sizeBytes: processedOrig.sizeBytes,
        originalName: originalFile.originalname
      });
    }
    createdFiles.length = 0;

    if (originalFile) {
      await execute('UPDATE users SET avatar_url = ?, avatar_original_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        avatarUrl,
        avatarOriginalUrl,
        req.user!.id
      ]);
    } else {
      const existingUser = await queryOne<any>('SELECT avatar_original_url FROM users WHERE id = ?', [req.user!.id]);
      const finalOrig = existingUser?.avatar_original_url || avatarUrl;
      await execute('UPDATE users SET avatar_url = ?, avatar_original_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        avatarUrl,
        finalOrig,
        req.user!.id
      ]);
    }

    const updatedUser = await queryOne<any>('SELECT avatar_url, avatar_original_url FROM users WHERE id = ?', [req.user!.id]);
    const quotaMeta = await buildUploadQuotaMeta(req.user!.id);

    return res.json({
      message: 'Avatar image uploaded & processed successfully',
      avatar_url: updatedUser.avatar_url,
      avatar_original_url: updatedUser.avatar_original_url || updatedUser.avatar_url,
      ...quotaMeta
    });
  } catch (err: any) {
    safeUnlink(avatarFile?.path);
    safeUnlink(originalFile?.path);
    createdFiles.forEach((f) => safeUnlink(f));
    if (err instanceof QuotaExceededError) {
      const quota = await getUserQuotaStatus(req.user!.id).catch(() => undefined);
      return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED', quota });
    }
    if (err instanceof InvalidMediaError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Avatar upload error:', err);
    return res.status(500).json({ error: 'Failed to upload avatar image' });
  } finally {
    if (releaseReservation) releaseReservation();
  }
});

// Upload User Banner Image File
router.post('/upload/banner', authenticateToken, uploadImage.fields([{ name: 'banner', maxCount: 1 }, { name: 'banner_original', maxCount: 1 }]), async (req: AuthenticatedRequest, res: Response) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
  const bannerFile = files?.['banner']?.[0] || req.file;
  const originalFile = files?.['banner_original']?.[0];
  let releaseReservation: (() => void) | null = null;
  const createdFiles: string[] = [];

  try {
    if (!bannerFile) {
      return res.status(400).json({ error: 'No banner image file uploaded' });
    }

    const totalIncoming = bannerFile.size + (originalFile ? originalFile.size : 0);
    releaseReservation = await reserveQuotaBytes(req.user!.id, totalIncoming);

    const processedBanner = await processImageUpload(bannerFile.path, uploadsDir, 'banner');
    createdFiles.push(path.join(uploadsDir, processedBanner.filename));
    const bannerUrl = `/uploads/${processedBanner.filename}`;

    let processedOrig: { filename: string; sizeBytes: number; mimeType: string } | null = null;
    if (originalFile) {
      processedOrig = await processImageUpload(originalFile.path, uploadsDir, 'banner_orig');
      createdFiles.push(path.join(uploadsDir, processedOrig.filename));
    }

    releaseReservation();
    releaseReservation = null;
    await assertFinalSizeWithinQuota(
      req.user!.id,
      processedBanner.sizeBytes + (processedOrig ? processedOrig.sizeBytes : 0)
    );

    await registerUpload({
      filename: processedBanner.filename,
      userId: req.user!.id,
      kind: 'banner',
      mimeType: processedBanner.mimeType,
      sizeBytes: processedBanner.sizeBytes,
      originalName: bannerFile.originalname
    });

    let bannerOriginalUrl = bannerUrl;
    if (processedOrig && originalFile) {
      bannerOriginalUrl = `/uploads/${processedOrig.filename}`;
      await registerUpload({
        filename: processedOrig.filename,
        userId: req.user!.id,
        kind: 'banner_orig',
        mimeType: processedOrig.mimeType,
        sizeBytes: processedOrig.sizeBytes,
        originalName: originalFile.originalname
      });
    }
    createdFiles.length = 0;

    if (originalFile) {
      await execute('UPDATE users SET banner_url = ?, banner_original_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        bannerUrl,
        bannerOriginalUrl,
        req.user!.id
      ]);
    } else {
      const existingUser = await queryOne<any>('SELECT banner_original_url FROM users WHERE id = ?', [req.user!.id]);
      const finalOrig = existingUser?.banner_original_url || bannerUrl;
      await execute('UPDATE users SET banner_url = ?, banner_original_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        bannerUrl,
        finalOrig,
        req.user!.id
      ]);
    }

    const updatedUser = await queryOne<any>('SELECT banner_url, banner_original_url FROM users WHERE id = ?', [req.user!.id]);
    const quotaMeta = await buildUploadQuotaMeta(req.user!.id);

    return res.json({
      message: 'Banner image uploaded & processed successfully',
      banner_url: updatedUser.banner_url,
      banner_original_url: updatedUser.banner_original_url || updatedUser.banner_url,
      ...quotaMeta
    });
  } catch (err: any) {
    safeUnlink(bannerFile?.path);
    safeUnlink(originalFile?.path);
    createdFiles.forEach((f) => safeUnlink(f));
    if (err instanceof QuotaExceededError) {
      const quota = await getUserQuotaStatus(req.user!.id).catch(() => undefined);
      return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED', quota });
    }
    if (err instanceof InvalidMediaError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Banner upload error:', err);
    return res.status(500).json({ error: 'Failed to upload banner image' });
  } finally {
    if (releaseReservation) releaseReservation();
  }
});

// Upload Group Chat Icon Image File
router.post('/upload/group-avatar', authenticateToken, uploadImage.single('avatar'), async (req: AuthenticatedRequest, res: Response) => {
  let releaseReservation: (() => void) | null = null;
  let createdOutputPath: string | null = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No group avatar image uploaded' });
    }

    releaseReservation = await reserveQuotaBytes(req.user!.id, req.file.size);

    const processed = await processImageUpload(req.file.path, uploadsDir, 'group');
    createdOutputPath = path.join(uploadsDir, processed.filename);

    releaseReservation();
    releaseReservation = null;
    await assertFinalSizeWithinQuota(req.user!.id, processed.sizeBytes);

    const avatarUrl = `/uploads/${processed.filename}`;
    await registerUpload({
      filename: processed.filename,
      userId: req.user!.id,
      kind: 'group_avatar',
      mimeType: processed.mimeType,
      sizeBytes: processed.sizeBytes,
      originalName: req.file.originalname
    });
    createdOutputPath = null;

    const quotaMeta = await buildUploadQuotaMeta(req.user!.id);
    return res.json({ message: 'Group avatar uploaded successfully', avatar_url: avatarUrl, ...quotaMeta });
  } catch (err: any) {
    safeUnlink(req.file?.path);
    safeUnlink(createdOutputPath || undefined);
    if (err instanceof QuotaExceededError) {
      const quota = await getUserQuotaStatus(req.user!.id).catch(() => undefined);
      return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED', quota });
    }
    if (err instanceof InvalidMediaError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Group avatar upload error:', err);
    return res.status(500).json({ error: 'Failed to upload group avatar' });
  } finally {
    if (releaseReservation) releaseReservation();
  }
});

// Upload Custom Sticker Image File
router.post('/upload/sticker', authenticateToken, uploadImage.single('sticker'), async (req: AuthenticatedRequest, res: Response) => {
  let releaseReservation: (() => void) | null = null;
  let createdOutputPath: string | null = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No sticker image file uploaded' });
    }

    releaseReservation = await reserveQuotaBytes(req.user!.id, req.file.size);

    const processed = await processImageUpload(req.file.path, uploadsDir, 'sticker');
    createdOutputPath = path.join(uploadsDir, processed.filename);

    releaseReservation();
    releaseReservation = null;
    await assertFinalSizeWithinQuota(req.user!.id, processed.sizeBytes);

    const stickerUrl = `/uploads/${processed.filename}`;
    await registerUpload({
      filename: processed.filename,
      userId: req.user!.id,
      kind: 'sticker',
      mimeType: processed.mimeType,
      sizeBytes: processed.sizeBytes,
      originalName: req.file.originalname
    });
    createdOutputPath = null;

    const quotaMeta = await buildUploadQuotaMeta(req.user!.id);
    return res.json({ message: 'Custom sticker uploaded successfully', sticker_url: stickerUrl, ...quotaMeta });
  } catch (err: any) {
    safeUnlink(req.file?.path);
    safeUnlink(createdOutputPath || undefined);
    if (err instanceof QuotaExceededError) {
      const quota = await getUserQuotaStatus(req.user!.id).catch(() => undefined);
      return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED', quota });
    }
    if (err instanceof InvalidMediaError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Sticker upload error:', err);
    return res.status(500).json({ error: 'Failed to upload custom sticker' });
  } finally {
    if (releaseReservation) releaseReservation();
  }
});

// Upload Background Anthem / Playlist Audio File (MP3 / WAV / OGG / M4A / FLAC)
router.post('/upload/music', authenticateToken, uploadAudio.single('music'), async (req: AuthenticatedRequest, res: Response) => {
  let releaseReservation: (() => void) | null = null;
  let createdOutputPath: string | null = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file uploaded' });
    }

    releaseReservation = await reserveQuotaBytes(req.user!.id, req.file.size);

    const processed = await processAudioUpload(req.file.path, uploadsDir, 'music');
    createdOutputPath = path.join(uploadsDir, processed.filename);

    releaseReservation();
    releaseReservation = null;
    await assertFinalSizeWithinQuota(req.user!.id, processed.sizeBytes);

    const musicUrl = `/uploads/${processed.filename}`;
    await registerUpload({
      filename: processed.filename,
      userId: req.user!.id,
      kind: 'music',
      mimeType: processed.mimeType,
      sizeBytes: processed.sizeBytes,
      originalName: req.file.originalname
    });
    createdOutputPath = null;

    if (req.query.card_only !== 'true') {
      await execute('INSERT OR IGNORE INTO nooks (user_id) VALUES (?)', [req.user!.id]);
      await execute('UPDATE nooks SET bg_music_url = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?', [
        musicUrl,
        req.user!.id
      ]);
    }

    recordActivityEvent(req.user!.id, 'media_upload', `uploaded an audio track to their Nook playlist`, {
      filename: processed.filename
    }).catch(() => {});

    const quotaMeta = await buildUploadQuotaMeta(req.user!.id);
    return res.json({
      message: 'Audio file uploaded & processed successfully',
      bg_music_url: musicUrl,
      music_url: musicUrl,
      ...quotaMeta
    });
  } catch (err: any) {
    safeUnlink(req.file?.path);
    safeUnlink(createdOutputPath || undefined);
    if (err instanceof QuotaExceededError) {
      const quota = await getUserQuotaStatus(req.user!.id).catch(() => undefined);
      return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED', quota });
    }
    if (err instanceof InvalidMediaError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Music upload error:', err);
    return res.status(500).json({ error: 'Failed to upload audio file' });
  } finally {
    if (releaseReservation) releaseReservation();
  }
});

// Upload Photo or Video for a Media Gallery Card (retaining image original when provided)
router.post(
  '/upload/media-gallery',
  authenticateToken,
  uploadMediaGallery.fields([{ name: 'media', maxCount: 1 }, { name: 'media_original', maxCount: 1 }]),
  async (req: AuthenticatedRequest, res: Response) => {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const mediaFile = files?.['media']?.[0] || req.file;
    const originalFile = files?.['media_original']?.[0];
    let releaseReservation: (() => void) | null = null;
    const createdFiles: string[] = [];

    try {
      if (!mediaFile) {
        return res.status(400).json({ error: 'No photo or video file uploaded' });
      }

      const ext = path.extname(mediaFile.originalname || '').toLowerCase();
      const isVideo =
        Boolean(VIDEO_MIME_MAP[mediaFile.mimetype]) ||
        (!IMAGE_MIME_MAP[mediaFile.mimetype] && VIDEO_EXT_SET.has(ext));
      const isImage = Boolean(IMAGE_MIME_MAP[mediaFile.mimetype]);

      if (!isVideo && !isImage) {
        safeUnlink(mediaFile.path);
        safeUnlink(originalFile?.path);
        return res.status(400).json({ error: 'Unsupported media file format' });
      }

      const totalIncoming = mediaFile.size + (!isVideo && originalFile ? originalFile.size : 0);
      releaseReservation = await reserveQuotaBytes(req.user!.id, totalIncoming);

      if (isVideo) {
        safeUnlink(originalFile?.path);
        const processedVideo = await processVideoUpload(mediaFile.path, uploadsDir, 'gallery_vid');
        createdFiles.push(path.join(uploadsDir, processedVideo.filename));
        if (processedVideo.posterFilename) {
          createdFiles.push(path.join(uploadsDir, processedVideo.posterFilename));
        }

        releaseReservation();
        releaseReservation = null;
        await assertFinalSizeWithinQuota(
          req.user!.id,
          processedVideo.sizeBytes + (processedVideo.posterSizeBytes || 0)
        );

        await registerUpload({
          filename: processedVideo.filename,
          userId: req.user!.id,
          kind: 'media',
          mimeType: processedVideo.mimeType,
          sizeBytes: processedVideo.sizeBytes,
          originalName: mediaFile.originalname
        });

        let posterUrl: string | undefined;
        if (processedVideo.posterFilename) {
          posterUrl = `/uploads/${processedVideo.posterFilename}`;
          await registerUpload({
            filename: processedVideo.posterFilename,
            userId: req.user!.id,
            kind: 'media_poster',
            mimeType: processedVideo.posterMimeType || 'image/webp',
            sizeBytes: processedVideo.posterSizeBytes || 0,
            originalName: `${mediaFile.originalname}.poster.webp`
          });
        }
        createdFiles.length = 0;

        const videoUrl = `/uploads/${processedVideo.filename}`;
        const quotaMeta = await buildUploadQuotaMeta(req.user!.id);
        return res.json({
          message: 'Video uploaded & processed successfully',
          media_type: 'video',
          url: videoUrl,
          original_url: videoUrl,
          ...(posterUrl ? { poster_url: posterUrl } : {}),
          mime_type: processedVideo.mimeType,
          size_bytes: processedVideo.sizeBytes,
          ...quotaMeta
        });
      }

      const processedImg = await processImageUpload(mediaFile.path, uploadsDir, 'gallery');
      createdFiles.push(path.join(uploadsDir, processedImg.filename));
      const mainUrl = `/uploads/${processedImg.filename}`;

      let processedOrig: { filename: string; sizeBytes: number; mimeType: string } | null = null;
      if (originalFile) {
        processedOrig = await processImageUpload(originalFile.path, uploadsDir, 'gallery_orig');
        createdFiles.push(path.join(uploadsDir, processedOrig.filename));
      }

      releaseReservation();
      releaseReservation = null;
      await assertFinalSizeWithinQuota(
        req.user!.id,
        processedImg.sizeBytes + (processedOrig ? processedOrig.sizeBytes : 0)
      );

      await registerUpload({
        filename: processedImg.filename,
        userId: req.user!.id,
        kind: 'media',
        mimeType: processedImg.mimeType,
        sizeBytes: processedImg.sizeBytes,
        originalName: mediaFile.originalname
      });

      let resolvedOrigUrl = mainUrl;
      if (processedOrig && originalFile) {
        resolvedOrigUrl = `/uploads/${processedOrig.filename}`;
        await registerUpload({
          filename: processedOrig.filename,
          userId: req.user!.id,
          kind: 'media_orig',
          mimeType: processedOrig.mimeType,
          sizeBytes: processedOrig.sizeBytes,
          originalName: originalFile.originalname
        });
      } else if (req.body?.existing_original_url) {
        const candidateOrig = String(req.body.existing_original_url).trim();
        if (VALID_UPLOAD_URL_RE.test(candidateOrig)) {
          const origName = path.basename(candidateOrig);
          const ownedOrig = await queryOne<any>(
            'SELECT filename FROM uploads WHERE filename = ? AND user_id = ?',
            [origName, req.user!.id]
          );
          if (ownedOrig) {
            resolvedOrigUrl = candidateOrig;
          }
        }
      }
      createdFiles.length = 0;

      const quotaMeta = await buildUploadQuotaMeta(req.user!.id);
      return res.json({
        message: 'Photo uploaded & processed successfully',
        media_type: 'image',
        url: mainUrl,
        original_url: resolvedOrigUrl,
        mime_type: processedImg.mimeType,
        size_bytes: processedImg.sizeBytes,
        ...quotaMeta
      });
    } catch (err: any) {
      safeUnlink(mediaFile?.path);
      safeUnlink(originalFile?.path);
      createdFiles.forEach((f) => safeUnlink(f));
      if (err instanceof QuotaExceededError) {
        const quota = await getUserQuotaStatus(req.user!.id).catch(() => undefined);
        return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED', quota });
      }
      if (err instanceof InvalidMediaError) {
        return res.status(400).json({ error: err.message });
      }
      console.error('Media gallery upload error:', err);
      return res.status(500).json({ error: 'Failed to upload media item' });
    } finally {
      if (releaseReservation) releaseReservation();
    }
  }
);

// Complete Initial User Nook Onboarding Wizard
router.post('/onboarding/complete', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { display_name, bio, status_message, status_emoji, bg_music_title } = req.body;

    await execute(
      `UPDATE users SET
        display_name = COALESCE(?, display_name),
        bio = COALESCE(?, bio),
        status_message = COALESCE(?, status_message),
        status_emoji = COALESCE(?, status_emoji),
        onboarding_completed = 1,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [display_name, bio, status_message, status_emoji, userId]
    );

    if (bg_music_title) {
      await execute('UPDATE nooks SET bg_music_title = ? WHERE user_id = ?', [bg_music_title, userId]);
    }

    const updatedUser = await queryOne<any>(
      'SELECT id, username, email, display_name, bio, avatar_url, banner_url, avatar_original_url, banner_original_url, status_message, status_emoji, role, is_email_verified, onboarding_completed FROM users WHERE id = ?',
      [userId]
    );

    return res.json({
      message: 'Onboarding wizard completed successfully!',
      user: {
        ...updatedUser,
        is_email_verified: !!updatedUser.is_email_verified,
        onboarding_completed: !!updatedUser.onboarding_completed
      }
    });
  } catch {
    return res.status(500).json({ error: 'Failed to complete onboarding' });
  }
});

// Update Profile Info (Avatar, Banner, Bio, Status, Notification Preferences)
router.put('/profile', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { display_name, bio, avatar_url, banner_url, status_message, status_emoji, privacy_default, notify_email_guestbook, notify_email_friends, notify_email_system, notify_email_messages } = req.body;

    if (display_name !== undefined && display_name !== null && String(display_name).length > 80) {
      return res.status(400).json({ error: 'Display name must be 80 characters or fewer' });
    }
    if (bio !== undefined && bio !== null && String(bio).length > 2000) {
      return res.status(400).json({ error: 'Bio must be 2000 characters or fewer' });
    }
    if (status_message !== undefined && status_message !== null && String(status_message).length > 160) {
      return res.status(400).json({ error: 'Status message must be 160 characters or fewer' });
    }
    if (status_emoji !== undefined && status_emoji !== null && String(status_emoji).length > 16) {
      return res.status(400).json({ error: 'Status emoji must be 16 characters or fewer' });
    }
    if (avatar_url !== undefined && avatar_url !== null && String(avatar_url).trim() !== '' && !isSafeUrl(String(avatar_url), true, false)) {
      return res.status(400).json({ error: 'Invalid avatar URL scheme' });
    }
    if (banner_url !== undefined && banner_url !== null && String(banner_url).trim() !== '' && !isSafeUrl(String(banner_url), true, false)) {
      return res.status(400).json({ error: 'Invalid banner URL scheme' });
    }

    const prior = await queryOne<{ status_message: string }>('SELECT status_message FROM users WHERE id = ?', [userId]);

    await execute(
      `UPDATE users SET
        display_name = COALESCE(?, display_name),
        bio = COALESCE(?, bio),
        avatar_url = COALESCE(?, avatar_url),
        banner_url = COALESCE(?, banner_url),
        status_message = COALESCE(?, status_message),
        status_emoji = COALESCE(?, status_emoji),
        privacy_default = COALESCE(?, privacy_default),
        notify_email_guestbook = COALESCE(?, notify_email_guestbook),
        notify_email_friends = COALESCE(?, notify_email_friends),
        notify_email_system = COALESCE(?, notify_email_system),
        notify_email_messages = COALESCE(?, notify_email_messages),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        display_name,
        bio,
        avatar_url,
        banner_url,
        status_message,
        status_emoji,
        privacy_default,
        notify_email_guestbook !== undefined ? (notify_email_guestbook ? 1 : 0) : null,
        notify_email_friends !== undefined ? (notify_email_friends ? 1 : 0) : null,
        notify_email_system !== undefined ? (notify_email_system ? 1 : 0) : null,
        notify_email_messages !== undefined ? (notify_email_messages ? 1 : 0) : null,
        userId
      ]
    );

    if (
      status_message !== undefined &&
      status_message !== null &&
      String(status_message).trim() !== '' &&
      String(status_message).trim() !== (prior?.status_message || '').trim()
    ) {
      recordActivityEvent(userId, 'status_update', `updated their status: "${String(status_message).trim().slice(0, 140)}"`, {
        status_message: String(status_message).trim().slice(0, 140)
      }).catch(() => {});
    }

    return res.json({ message: 'Profile updated successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Update Nook Customization (Theme, AST-Sandboxed CSS, Colors, Validated Music URLs, Steam, Card Visibility & Layout)
router.put('/customization', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    await execute('INSERT OR IGNORE INTO nooks (user_id) VALUES (?)', [userId]);

    const priorNook = await queryOne<{ theme: string }>('SELECT theme FROM nooks WHERE user_id = ?', [userId]);

    const {
      theme,
      custom_css,
      bg_color,
      text_color,
      accent_color,
      bg_music_url,
      bg_music_title,
      visibility_nook,
      visibility_widgets,
      visibility_guestbook,
      steam_id64,
      steam_display_mode,
      spotify_track_url,
      apple_music_url,
      card_visibility_json,
      card_colors_json,
      card_titles_json,
      music_tracks_json,
      top_songs_json,
      favorite_movies_json,
      favorite_books_json,
      hobbies_json,
      card_layout_json,
      storygraph_username,
      spotify_personal_mode,
      theme_sounds_enabled,
      theme_animations_enabled
    } = req.body;

    if (visibility_nook !== undefined && visibility_nook !== null) {
      if (!['public', 'private', 'friends'].includes(String(visibility_nook))) {
        return res.status(400).json({ error: 'Invalid Nook visibility value' });
      }
    }
    if (visibility_guestbook !== undefined && visibility_guestbook !== null) {
      if (!['public', 'friends', 'private', 'disabled', 'none'].includes(String(visibility_guestbook))) {
        return res.status(400).json({ error: 'Invalid guestbook visibility value' });
      }
    }

    // 1. Strict Music Embed & Audio URL validation
    let normalizedSpotifyUrl: string | null = null;
    if (spotify_track_url !== undefined && spotify_track_url !== null) {
      const raw = String(spotify_track_url).trim();
      if (raw === '') {
        normalizedSpotifyUrl = '';
      } else {
        const clean = normalizeSpotifyEmbedUrl(raw);
        if (!clean) {
          return res.status(400).json({
            error: 'Invalid Spotify URL. Only https://open.spotify.com track, album, playlist, episode, or show links are allowed.'
          });
        }
        normalizedSpotifyUrl = clean;
      }
    }

    let normalizedAppleUrl: string | null = null;
    if (apple_music_url !== undefined && apple_music_url !== null) {
      const raw = String(apple_music_url).trim();
      if (raw === '') {
        normalizedAppleUrl = '';
      } else {
        const clean = normalizeAppleMusicEmbedUrl(raw);
        if (!clean) {
          return res.status(400).json({
            error: 'Invalid Apple Music URL. Only https://music.apple.com links are allowed.'
          });
        }
        normalizedAppleUrl = clean;
      }
    }

    let validatedBgMusicUrl: string | null = null;
    if (bg_music_url !== undefined && bg_music_url !== null) {
      const raw = String(bg_music_url).trim();
      if (raw === '') {
        validatedBgMusicUrl = '';
      } else if (!isSafeAudioUrl(raw)) {
        return res.status(400).json({ error: 'Invalid background audio URL' });
      } else {
        validatedBgMusicUrl = raw;
      }
    }

    let normalizedMusicTracksString: any = null;
    if (music_tracks_json !== undefined && music_tracks_json !== null) {
      let parsedTracks = music_tracks_json;
      if (typeof music_tracks_json === 'string') {
        try {
          parsedTracks = JSON.parse(music_tracks_json);
        } catch {
          return res.status(400).json({ error: 'Invalid music_tracks_json format' });
        }
      }
      if (Array.isArray(parsedTracks)) {
        const validated: any[] = [];
        for (const t of parsedTracks) {
          const check = validateAndNormalizeMusicTrack(t);
          if (!check.valid) return res.status(400).json({ error: check.error });
          validated.push(check.track);
        }
        normalizedMusicTracksString = JSON.stringify(validated);
      } else if (parsedTracks && typeof parsedTracks === 'object') {
        const tracksArr = Array.isArray(parsedTracks.tracks) ? parsedTracks.tracks : [];
        const validated: any[] = [];
        for (const t of tracksArr) {
          const check = validateAndNormalizeMusicTrack(t);
          if (!check.valid) return res.status(400).json({ error: check.error });
          validated.push(check.track);
        }
        normalizedMusicTracksString = JSON.stringify({ ...parsedTracks, tracks: validated });
      }
    }

    // 2. AST-Scoped Custom CSS Sandbox
    let cleanCustomCss: string | null = null;
    let cssWarnings: string[] = [];
    if (custom_css !== undefined && custom_css !== null) {
      const sandboxed = sandboxCustomCss(String(custom_css));
      cleanCustomCss = sandboxed.css;
      cssWarnings = sandboxed.warnings;
    }

    // 3. Sanitize custom HTML & music cards inside card_layout_json
    let sanitizedLayoutValue: any = null;
    if (card_layout_json !== undefined && card_layout_json !== null) {
      let parsedLayout: any = card_layout_json;
      if (typeof card_layout_json === 'string') {
        try {
          parsedLayout = JSON.parse(card_layout_json);
        } catch {
          return res.status(400).json({ error: 'Invalid card_layout_json format' });
        }
      }
      if (Array.isArray(parsedLayout)) {
        const cleanedLayout: any[] = [];
        for (const card of parsedLayout) {
          if (!card || typeof card !== 'object') continue;
          const nextCard = { ...card };
          if (nextCard.type === 'html' && typeof nextCard.content_html === 'string') {
            nextCard.content_html = sanitizeHtml(nextCard.content_html);
          }
          if (Array.isArray(nextCard.music_tracks)) {
            const validatedCardTracks: any[] = [];
            for (const t of nextCard.music_tracks) {
              const check = validateAndNormalizeMusicTrack(t);
              if (!check.valid) return res.status(400).json({ error: check.error });
              validatedCardTracks.push(check.track);
            }
            nextCard.music_tracks = validatedCardTracks;
          }
          if (nextCard.type === 'media_gallery') {
            const galleryCheck = sanitizeMediaGalleryCard(nextCard, true);
            if (!galleryCheck.valid) return res.status(400).json({ error: galleryCheck.error });
            cleanedLayout.push(galleryCheck.card);
            continue;
          }
          cleanedLayout.push(nextCard);
        }
        sanitizedLayoutValue = JSON.stringify(cleanedLayout);
      } else if (typeof card_layout_json === 'object') {
        sanitizedLayoutValue = JSON.stringify(card_layout_json);
      }
    }

    const cardVisString = typeof card_visibility_json === 'object' && card_visibility_json !== null ? JSON.stringify(card_visibility_json) : card_visibility_json;
    const cardColorsString = typeof card_colors_json === 'object' && card_colors_json !== null ? JSON.stringify(card_colors_json) : card_colors_json;
    const cardTitlesString = typeof card_titles_json === 'object' && card_titles_json !== null ? JSON.stringify(card_titles_json) : card_titles_json;
    const topSongsString = typeof top_songs_json === 'object' && top_songs_json !== null ? JSON.stringify(top_songs_json) : top_songs_json;
    const favMoviesString = typeof favorite_movies_json === 'object' && favorite_movies_json !== null ? JSON.stringify(favorite_movies_json) : favorite_movies_json;
    const favBooksString = typeof favorite_books_json === 'object' && favorite_books_json !== null ? JSON.stringify(favorite_books_json) : favorite_books_json;
    const hobbiesString = typeof hobbies_json === 'object' && hobbies_json !== null ? JSON.stringify(hobbies_json) : hobbies_json;

    await execute(
      `UPDATE nooks SET
        theme = COALESCE(?, theme),
        custom_css = COALESCE(?, custom_css),
        bg_color = COALESCE(?, bg_color),
        text_color = COALESCE(?, text_color),
        accent_color = COALESCE(?, accent_color),
        bg_music_url = COALESCE(?, bg_music_url),
        bg_music_title = COALESCE(?, bg_music_title),
        visibility_nook = COALESCE(?, visibility_nook),
        visibility_widgets = COALESCE(?, visibility_widgets),
        visibility_guestbook = COALESCE(?, visibility_guestbook),
        steam_id64 = COALESCE(?, steam_id64),
        steam_display_mode = COALESCE(?, steam_display_mode),
        spotify_track_url = COALESCE(?, spotify_track_url),
        apple_music_url = COALESCE(?, apple_music_url),
        card_visibility_json = COALESCE(?, card_visibility_json),
        card_colors_json = COALESCE(?, card_colors_json),
        card_titles_json = COALESCE(?, card_titles_json),
        music_tracks_json = COALESCE(?, music_tracks_json),
        top_songs_json = COALESCE(?, top_songs_json),
        favorite_movies_json = COALESCE(?, favorite_movies_json),
        favorite_books_json = COALESCE(?, favorite_books_json),
        hobbies_json = COALESCE(?, hobbies_json),
        card_layout_json = COALESCE(?, card_layout_json),
        storygraph_username = COALESCE(?, storygraph_username),
        spotify_personal_mode = COALESCE(?, spotify_personal_mode),
        theme_sounds_enabled = COALESCE(?, theme_sounds_enabled),
        theme_animations_enabled = COALESCE(?, theme_animations_enabled),
        updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ?`,
      [
        theme,
        cleanCustomCss,
        bg_color,
        text_color,
        accent_color,
        validatedBgMusicUrl,
        bg_music_title,
        visibility_nook,
        visibility_widgets,
        visibility_guestbook,
        steam_id64,
        steam_display_mode,
        normalizedSpotifyUrl,
        normalizedAppleUrl,
        cardVisString,
        cardColorsString,
        cardTitlesString,
        normalizedMusicTracksString,
        topSongsString,
        favMoviesString,
        favBooksString,
        hobbiesString,
        sanitizedLayoutValue,
        storygraph_username,
        spotify_personal_mode,
        theme_sounds_enabled !== undefined ? (theme_sounds_enabled ? 1 : 0) : null,
        theme_animations_enabled !== undefined ? (theme_animations_enabled ? 1 : 0) : null,
        userId
      ]
    );

    if (theme && priorNook?.theme && theme !== priorNook.theme) {
      recordActivityEvent(userId, 'theme_change', `switched their Nook theme to "${String(theme)}"`, {
        theme: String(theme)
      }).catch(() => {});
    }

    return res.json({
      message: 'Nook customization updated successfully',
      css_warnings: cssWarnings
    });
  } catch (err) {
    console.error('Customization update error:', err);
    return res.status(500).json({ error: 'Failed to update Nook customization' });
  }
});

// StoryGraph CSV Import Endpoint
const csvUpload = multer({
  dest: path.join(os.tmpdir(), 'webnook-storygraph'),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const VALID_WIDGET_CAP = 50;
const VALID_STICKER_CAP = 100;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

router.post('/import/storygraph', authenticateToken, csvUpload.single('csv'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const csvPath = req.file ? resolveWithinRoots(req.file.path, FILE_ROOTS) : null;
    if (!csvPath || !fs.existsSync(csvPath)) {
      return res.status(400).json({ error: 'No StoryGraph CSV file uploaded' });
    }

    const fileContent = fs.readFileSync(csvPath, 'utf8');

    const lines = fileContent.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length < 2) {
      return res.status(400).json({ error: 'CSV file is empty or invalid' });
    }

    const headers = parseCsvLine(lines[0]).map(h => h.trim().toLowerCase());
    const titleIdx = headers.findIndex(h => h.includes('title'));
    const authorIdx = headers.findIndex(h => h.includes('authors') || h.includes('author'));
    const starIdx = headers.findIndex(h => h.includes('star rating') || h.includes('rating'));

    const importedBooks: any[] = [];
    for (let i = 1; i < lines.length && importedBooks.length < 15; i++) {
      const cleanCols = parseCsvLine(lines[i]);

      const title = titleIdx !== -1 && cleanCols[titleIdx] ? cleanCols[titleIdx] : '';
      const author = authorIdx !== -1 && cleanCols[authorIdx] ? cleanCols[authorIdx] : '';
      const rating = starIdx !== -1 && cleanCols[starIdx] ? cleanCols[starIdx] : '5';

      if (title && title.length > 1) {
        importedBooks.push({
          id: `sg_${Date.now()}_${i}`,
          title,
          author,
          year: '',
          rating: rating ? `${rating} ⭐` : '5 ⭐',
          coverUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=300&auto=format&fit=crop&q=80'
        });
      }
    }

    return res.json({
      message: `Successfully imported ${importedBooks.length} books from StoryGraph CSV!`,
      books: importedBooks
    });
  } catch (err: any) {
    return res.status(500).json({ error: `StoryGraph import failed: ${err.message}` });
  } finally {
    safeUnlink(req.file?.path);
  }
});

// Save Nook Widgets Configuration & Order
router.put('/widgets', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { widgets } = req.body;

    if (!Array.isArray(widgets)) {
      return res.status(400).json({ error: 'Widgets array expected' });
    }
    if (widgets.length > VALID_WIDGET_CAP) {
      return res.status(400).json({ error: `Maximum of ${VALID_WIDGET_CAP} widgets allowed` });
    }

    await runTransaction(async () => {
      await execute('DELETE FROM nook_widgets WHERE user_id = ?', [userId]);

      for (let i = 0; i < widgets.length; i++) {
        const w = widgets[i];
        await execute(
          'INSERT INTO nook_widgets (user_id, widget_type, title, column_name, position_order, config_json, is_enabled) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [
            userId,
            w.widget_type,
            w.title || '',
            w.column_name || 'left',
            i,
            typeof w.config_json === 'object' ? JSON.stringify(w.config_json) : w.config_json || '{}',
            w.is_enabled !== undefined ? (w.is_enabled ? 1 : 0) : 1
          ]
        );
      }
    });

    return res.json({ message: 'Widgets updated successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to update widgets' });
  }
});

// Update Stickers (Add, position, scale, rotate, layer, anchor, delete)
router.put('/stickers', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { stickers } = req.body;

    if (!Array.isArray(stickers)) {
      return res.status(400).json({ error: 'Stickers array expected' });
    }
    if (stickers.length > VALID_STICKER_CAP) {
      return res.status(400).json({ error: `Maximum of ${VALID_STICKER_CAP} stickers allowed` });
    }

    for (const s of stickers) {
      if (s && s.sticker_url && !isSafeUrl(String(s.sticker_url), true, false)) {
        return res.status(400).json({ error: 'Invalid sticker URL scheme' });
      }
    }

    await runTransaction(async () => {
      await execute('DELETE FROM nook_stickers WHERE user_id = ?', [userId]);

      for (let i = 0; i < stickers.length; i++) {
        const s = stickers[i];
        if (!s || !s.sticker_url) continue;

        const rawPosX = typeof s.pos_x === 'number' && Number.isFinite(s.pos_x) ? s.pos_x : 50;
        const rawPosY = typeof s.pos_y === 'number' && Number.isFinite(s.pos_y) ? s.pos_y : 50;
        const posX = Math.round(Math.max(0, Math.min(100, rawPosX)) * 100) / 100;
        const posY = Math.round(Math.max(0, Math.min(100, rawPosY)) * 100) / 100;

        const rawScale = typeof s.scale === 'number' && Number.isFinite(s.scale) ? s.scale : 1.0;
        const scale = Math.round(Math.max(0.2, Math.min(4.0, rawScale)) * 100) / 100;

        const rawRot = typeof s.rotation === 'number' && Number.isFinite(s.rotation) ? s.rotation : 0;
        const rotation = Math.max(-180, Math.min(180, Math.round(rawRot)));

        const zIndex = typeof s.z_index === 'number' && Number.isFinite(s.z_index) ? Math.round(s.z_index) : i + 1;
        const layer = s.layer === 'behind_cards' ? 'behind_cards' : 'above_cards';
        const anchorType = s.anchor_type === 'card' ? 'card' : 'container';
        const anchorId = anchorType === 'card' && typeof s.anchor_id === 'string'
          ? s.anchor_id.trim().slice(0, 64)
          : '';

        await execute(
          'INSERT INTO nook_stickers (user_id, sticker_url, pos_x, pos_y, scale, rotation, z_index, layer, anchor_type, anchor_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            userId,
            String(s.sticker_url),
            posX,
            posY,
            scale,
            rotation,
            zIndex,
            layer,
            anchorType,
            anchorId
          ]
        );
      }
    });

    return res.json({ message: 'Stickers updated successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to update stickers' });
  }
});

// Delete User Account & Anonymize Data
router.delete('/account', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { password, totp_code } = req.body || {};

    if (!password || !String(password)) {
      return res.status(400).json({ error: 'Current password is required to permanently delete your account' });
    }

    const dbUser = await queryOne<any>(
      'SELECT id, role, password_hash, is_totp_enabled, totp_secret FROM users WHERE id = ?',
      [userId]
    );
    if (!dbUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const validPassword = await bcrypt.compare(String(password), dbUser.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid account password' });
    }

    if (dbUser.is_totp_enabled && dbUser.totp_secret) {
      if (!totp_code || !authenticator.check(String(totp_code).trim(), dbUser.totp_secret)) {
        return res.status(401).json({ error: 'Current 6-digit 2FA authenticator code is required to delete your account' });
      }
    }

    if (dbUser.role === 'admin') {
      const otherAdminRow = await queryOne<{ count: number }>(
        "SELECT COUNT(*) as count FROM users WHERE role = 'admin' AND is_disabled = 0 AND id != ?",
        [userId]
      );
      if ((otherAdminRow?.count || 0) === 0) {
        return res.status(400).json({
          error: 'Cannot delete the sole active administrator account. Promote another user to administrator first.'
        });
      }
    }

    // Preserve any uploaded group_avatar files currently used by active group chats
    const activeGroupConvs = await query<{ avatar_url: string }>(
      `SELECT avatar_url FROM conversations WHERE type = 'group' AND avatar_url LIKE '%/uploads/%'`
    );
    const activeGroupFilenames = new Set<string>();
    for (const c of activeGroupConvs) {
      const m = String(c.avatar_url || '').match(/\/uploads\/([A-Za-z0-9._-]+)/);
      if (m) activeGroupFilenames.add(path.basename(m[1]));
    }

    const userUploads = await query<{ id: number; filename: string; kind: string }>(
      'SELECT id, filename, kind FROM uploads WHERE user_id = ?',
      [userId]
    );
    for (const up of userUploads) {
      if (up.kind === 'group_avatar' || activeGroupFilenames.has(up.filename)) {
        continue;
      }
      await deleteUploadRecordAndFile(up);
    }

    const deletedUsername = `deleted_user_${userId}`;
    const deletedEmail = `deleted_${userId}_${Date.now()}@webnook.local`;

    await execute(
      `UPDATE users SET
        username = ?,
        display_name = 'Deleted User',
        email = ?,
        password_hash = 'ACCOUNT_DELETED',
        role = 'user',
        avatar_url = '/branding/default_avatar.svg',
        avatar_original_url = '',
        banner_url = '',
        banner_original_url = '',
        bio = '',
        status_message = '',
        status_emoji = '',
        is_disabled = 1,
        disabled_reason = 'Account deleted by user',
        is_totp_enabled = 0,
        totp_secret = NULL,
        totp_pending_secret = NULL
       WHERE id = ?`,
      [deletedUsername, deletedEmail, userId]
    );

    await revokeAllUserSessions(userId);
    await execute('DELETE FROM friends WHERE user_id = ? OR friend_id = ?', [userId, userId]);
    await execute('DELETE FROM nooks WHERE user_id = ?', [userId]);
    await execute('DELETE FROM nook_widgets WHERE user_id = ?', [userId]);
    await execute('DELETE FROM nook_stickers WHERE user_id = ?', [userId]);
    await execute('DELETE FROM passkey_credentials WHERE user_id = ?', [userId]);
    await execute('DELETE FROM password_resets WHERE user_id = ?', [userId]);
    await execute('DELETE FROM email_verifications WHERE user_id = ?', [userId]);
    await execute('DELETE FROM notifications WHERE user_id = ? OR sender_id = ?', [userId, userId]);
    await execute('DELETE FROM conversation_members WHERE user_id = ?', [userId]);
    await execute('DELETE FROM bulletins WHERE user_id = ?', [userId]);
    await execute('DELETE FROM bulletin_replies WHERE user_id = ?', [userId]);
    await execute('DELETE FROM activity_events WHERE user_id = ?', [userId]);
    await execute('DELETE FROM guestbook_entries WHERE nook_user_id = ? OR author_user_id = ?', [userId, userId]);
    await execute('DELETE FROM guestbook_reactions WHERE user_id = ?', [userId]);
    await execute('DELETE FROM message_reactions WHERE user_id = ?', [userId]);
    await execute('DELETE FROM spotify_user_tokens WHERE user_id = ?', [userId]);

    clearSessionCookie(req, res);
    return res.json({ message: 'Account deleted successfully' });
  } catch (err) {
    console.error('Account deletion error:', err);
    return res.status(500).json({ error: 'Failed to delete account' });
  }
});

export default router;
