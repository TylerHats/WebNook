import fs from 'fs';
import os from 'os';
import path from 'path';
import { Router, Response } from 'express';
import multer from 'multer';
import { dataDir, query, queryOne, uploadsDir } from '../db/connection';
import { resolveWithinRoots, scratchAndDataRoots } from '../utils/fsGuard';
import { authenticateToken, AuthenticatedRequest } from '../middleware/authMiddleware';
import { getCachedSettingsSync } from '../services/settingsCache';
import { InvalidMediaError, processAudioUpload, processImageUpload, processVideoUpload } from '../services/mediaService';
import {
  assertFinalSizeWithinQuota,
  buildUploadQuotaMeta,
  computeReferencedFilenames,
  deleteUploadRecordAndFile,
  getUserQuotaStatus,
  QuotaExceededError,
  registerUpload,
  reserveQuotaBytes
} from '../services/uploadRegistry';

const router = Router();

router.use(authenticateToken as any, (req, res, next) => {
  if (!getCachedSettingsSync().module_media_library_enabled) {
    return res.status(403).json({ error: 'Personal Media Library module is disabled by the site administrator.' });
  }
  return next();
});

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
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.webm']);
const VIDEO_MIME_MAP: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
  'video/webm': '.webm',
  'video/ogg': '.ogv'
};
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.ogv']);

const libraryStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(STAGE_DIR)) {
      fs.mkdirSync(STAGE_DIR, { recursive: true });
    }
    cb(null, STAGE_DIR);
  },
  filename: (req, file, cb) => {
    const rawExt = (path.extname(file.originalname) || '').toLowerCase();
    const safeExt =
      IMAGE_MIME_MAP[file.mimetype] ||
      VIDEO_MIME_MAP[file.mimetype] ||
      AUDIO_MIME_MAP[file.mimetype] ||
      (VIDEO_EXTS.has(rawExt) ? rawExt : AUDIO_EXTS.has(rawExt) ? rawExt : '.bin');
    cb(null, `lib-${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
  }
});

const uploadLibraryMedia = multer({
  storage: libraryStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (
      IMAGE_MIME_MAP[file.mimetype] ||
      VIDEO_MIME_MAP[file.mimetype] ||
      AUDIO_MIME_MAP[file.mimetype] ||
      VIDEO_EXTS.has(ext) ||
      AUDIO_EXTS.has(ext)
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WebP, GIF images, MP4/WebM/MOV videos, or MP3/WAV/OGG/M4A/AAC/FLAC audio files are allowed'));
    }
  }
});

const FILE_ROOTS = scratchAndDataRoots(uploadsDir, dataDir);

function safeUnlink(filePath?: string) {
  const safePath = resolveWithinRoots(filePath, FILE_ROOTS);
  if (!safePath) return;
  try {
    if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
  } catch {}
}

function findCompanionPosterFilename(videoFilename: string): string | null {
  const m = path.basename(videoFilename).match(/^(.+)_(\d+_[a-f0-9]+)\.[a-z0-9]+$/i);
  if (!m) return null;
  return `${m[1]}_poster_${m[2]}.webp`;
}

// List personal media files + quota status
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const rows = await query<any>(
      'SELECT * FROM uploads WHERE user_id = ? ORDER BY created_at DESC, id DESC',
      [userId]
    );
    const referenced = await computeReferencedFilenames(userId);
    const quota = await getUserQuotaStatus(userId);
    const posterSet = new Set<string>(
      rows.filter(r => r.kind === 'media_poster').map(r => r.filename)
    );

    const files = rows.map(r => {
      const candidatePoster = r.mime_type?.startsWith('video/')
        ? findCompanionPosterFilename(r.filename)
        : null;
      return {
        ...r,
        url: `/uploads/${r.filename}`,
        ...(candidatePoster && posterSet.has(candidatePoster) ? { poster_url: `/uploads/${candidatePoster}` } : {}),
        in_use: referenced.has(r.filename)
      };
    });

    return res.json({ files, quota });
  } catch (err) {
    console.error('Media library list error:', err);
    return res.status(500).json({ error: 'Failed to list personal media library' });
  }
});

// Upload image, video, or audio directly into Personal Media Library
router.post('/upload', uploadLibraryMedia.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  let releaseReservation: (() => void) | null = null;
  const createdFiles: string[] = [];
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file uploaded' });
    }

    releaseReservation = await reserveQuotaBytes(req.user!.id, req.file.size);

    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const isVideo =
      Boolean(VIDEO_MIME_MAP[req.file.mimetype]) ||
      (!IMAGE_MIME_MAP[req.file.mimetype] && !req.file.mimetype?.startsWith('audio/') && VIDEO_EXTS.has(ext));
    const isAudio =
      !isVideo &&
      (Boolean(AUDIO_MIME_MAP[req.file.mimetype]) || (!IMAGE_MIME_MAP[req.file.mimetype] && AUDIO_EXTS.has(ext)));

    const processed = isVideo
      ? await processVideoUpload(req.file.path, uploadsDir, 'media_video')
      : isAudio
        ? await processAudioUpload(req.file.path, uploadsDir, 'media_audio')
        : await processImageUpload(req.file.path, uploadsDir, 'media');
    createdFiles.push(path.join(uploadsDir, processed.filename));
    if (processed.posterFilename) {
      createdFiles.push(path.join(uploadsDir, processed.posterFilename));
    }

    releaseReservation();
    releaseReservation = null;
    await assertFinalSizeWithinQuota(
      req.user!.id,
      processed.sizeBytes + (processed.posterSizeBytes || 0)
    );

    const kind = isAudio ? 'music' : 'media';
    await registerUpload({
      filename: processed.filename,
      userId: req.user!.id,
      kind,
      mimeType: processed.mimeType,
      sizeBytes: processed.sizeBytes,
      originalName: req.file.originalname
    });

    let posterUrl: string | undefined;
    if (processed.posterFilename) {
      posterUrl = `/uploads/${processed.posterFilename}`;
      await registerUpload({
        filename: processed.posterFilename,
        userId: req.user!.id,
        kind: 'media_poster',
        mimeType: processed.posterMimeType || 'image/webp',
        sizeBytes: processed.posterSizeBytes || 0,
        originalName: `${req.file.originalname}.poster.webp`
      });
    }
    createdFiles.length = 0;

    const uploadRow = await queryOne<any>('SELECT * FROM uploads WHERE filename = ?', [processed.filename]);
    const quotaMeta = await buildUploadQuotaMeta(req.user!.id);

    return res.json({
      message: 'Media uploaded to your Personal Library!',
      file: {
        ...uploadRow,
        url: `/uploads/${processed.filename}`,
        ...(posterUrl ? { poster_url: posterUrl } : {}),
        in_use: false
      },
      ...quotaMeta
    });
  } catch (err: any) {
    safeUnlink(req.file?.path);
    createdFiles.forEach((f) => safeUnlink(f));
    if (err instanceof QuotaExceededError) {
      const quota = await getUserQuotaStatus(req.user!.id).catch(() => undefined);
      return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED', quota });
    }
    if (err instanceof InvalidMediaError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Media library upload error:', err);
    return res.status(500).json({ error: 'Failed to upload media file' });
  } finally {
    if (releaseReservation) releaseReservation();
  }
});

// Clean up all unused personal uploads (not referenced in Nook, stickers, or group avatars)
router.post('/cleanup-orphans', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const rows = await query<{ id: number; filename: string; size_bytes: number }>(
      'SELECT id, filename, size_bytes FROM uploads WHERE user_id = ?',
      [userId]
    );
    const referenced = await computeReferencedFilenames(userId);

    let deletedCount = 0;
    let freedBytes = 0;

    for (const row of rows) {
      if (!referenced.has(row.filename)) {
        await deleteUploadRecordAndFile(row);
        deletedCount++;
        freedBytes += row.size_bytes || 0;
      }
    }

    const quota = await getUserQuotaStatus(userId);
    return res.json({
      message: deletedCount > 0
        ? `Removed ${deletedCount} unused file(s) and freed ${Math.round(freedBytes / 1024)} KB.`
        : 'No unused media files found.',
      deletedCount,
      freedBytes,
      quota
    });
  } catch {
    return res.status(500).json({ error: 'Failed to clean up unused media' });
  }
});

// Delete a single media upload
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uploadId = Number(req.params.id);
    const row = await queryOne<any>('SELECT * FROM uploads WHERE id = ?', [uploadId]);
    if (!row) {
      return res.status(404).json({ error: 'Media file not found' });
    }

    if (row.user_id !== req.user!.id && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this media file' });
    }

    const referenced = await computeReferencedFilenames(row.user_id);
    const inUse = referenced.has(row.filename);
    if (inUse && req.query.force !== 'true') {
      return res.status(409).json({
        error: 'This file is currently used on your Nook or in a group chat. Confirm deletion to remove it anyway.',
        in_use: true
      });
    }

    await deleteUploadRecordAndFile(row);

    if (row.mime_type?.startsWith('video/')) {
      const companionPoster = findCompanionPosterFilename(row.filename);
      if (companionPoster && !referenced.has(companionPoster)) {
        const posterRow = await queryOne<any>(
          `SELECT id, filename FROM uploads WHERE filename = ? AND user_id = ? AND kind = 'media_poster'`,
          [companionPoster, row.user_id]
        );
        if (posterRow) {
          await deleteUploadRecordAndFile(posterRow);
        }
      }
    }

    const quota = await getUserQuotaStatus(row.user_id);
    return res.json({ message: 'Media file deleted', quota });
  } catch {
    return res.status(500).json({ error: 'Failed to delete media file' });
  }
});

export default router;
