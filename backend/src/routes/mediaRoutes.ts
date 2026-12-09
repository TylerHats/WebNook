import fs from 'fs';
import os from 'os';
import path from 'path';
import { Router, Response } from 'express';
import multer from 'multer';
import { query, queryOne, uploadsDir } from '../db/connection';
import { authenticateToken, AuthenticatedRequest } from '../middleware/authMiddleware';
import { getCachedSettingsSync } from '../services/settingsCache';
import { InvalidMediaError, processAudioUpload, processImageUpload } from '../services/mediaService';
import {
  assertFinalSizeWithinQuota,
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

const libraryStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(STAGE_DIR)) {
      fs.mkdirSync(STAGE_DIR, { recursive: true });
    }
    cb(null, STAGE_DIR);
  },
  filename: (req, file, cb) => {
    const rawExt = (path.extname(file.originalname) || '').toLowerCase();
    const safeExt = IMAGE_MIME_MAP[file.mimetype] || AUDIO_MIME_MAP[file.mimetype] || (AUDIO_EXTS.has(rawExt) ? rawExt : '.bin');
    cb(null, `lib-${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
  }
});

const uploadLibraryMedia = multer({
  storage: libraryStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (IMAGE_MIME_MAP[file.mimetype] || AUDIO_MIME_MAP[file.mimetype] || AUDIO_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WebP, GIF images or MP3, WAV, OGG, M4A, AAC, FLAC, WebM audio files are allowed'));
    }
  }
});

function safeUnlink(filePath?: string) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {}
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

    const files = rows.map(r => ({
      ...r,
      url: `/uploads/${r.filename}`,
      in_use: referenced.has(r.filename)
    }));

    return res.json({ files, quota });
  } catch (err) {
    console.error('Media library list error:', err);
    return res.status(500).json({ error: 'Failed to list personal media library' });
  }
});

// Upload image or audio directly into Personal Media Library
router.post('/upload', uploadLibraryMedia.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  let releaseReservation: (() => void) | null = null;
  let createdOutputPath: string | null = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file uploaded' });
    }

    releaseReservation = await reserveQuotaBytes(req.user!.id, req.file.size);

    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const isAudio = Boolean(AUDIO_MIME_MAP[req.file.mimetype]) || (!IMAGE_MIME_MAP[req.file.mimetype] && AUDIO_EXTS.has(ext));

    const processed = isAudio
      ? await processAudioUpload(req.file.path, uploadsDir, 'media_audio')
      : await processImageUpload(req.file.path, uploadsDir, 'media');
    createdOutputPath = path.join(uploadsDir, processed.filename);

    releaseReservation();
    releaseReservation = null;
    await assertFinalSizeWithinQuota(req.user!.id, processed.sizeBytes);

    const kind = isAudio ? 'music' : 'media';
    await registerUpload({
      filename: processed.filename,
      userId: req.user!.id,
      kind,
      mimeType: processed.mimeType,
      sizeBytes: processed.sizeBytes,
      originalName: req.file.originalname
    });
    createdOutputPath = null;

    const uploadRow = await queryOne<any>('SELECT * FROM uploads WHERE filename = ?', [processed.filename]);
    const quota = await getUserQuotaStatus(req.user!.id);

    return res.json({
      message: 'Media uploaded to your Personal Library!',
      file: {
        ...uploadRow,
        url: `/uploads/${processed.filename}`,
        in_use: false
      },
      quota
    });
  } catch (err: any) {
    safeUnlink(req.file?.path);
    safeUnlink(createdOutputPath || undefined);
    if (err instanceof QuotaExceededError) {
      return res.status(413).json({ error: err.message, code: 'QUOTA_EXCEEDED' });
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
    const quota = await getUserQuotaStatus(row.user_id);
    return res.json({ message: 'Media file deleted', quota });
  } catch {
    return res.status(500).json({ error: 'Failed to delete media file' });
  }
});

export default router;
