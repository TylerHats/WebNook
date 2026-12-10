import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { dataDir, uploadsDir } from '../db/connection';
import { resolveWithinRoots, scratchAndDataRoots } from '../utils/fsGuard';

const FFMPEG_PATH = process.env.FFMPEG_PATH || (fs.existsSync('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : 'ffmpeg');
const MAX_CONCURRENT_FFMPEG = 3;
let activeFfmpegJobs = 0;
const ffmpegWaiters: Array<() => void> = [];

export class InvalidMediaError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMediaError';
  }
}

export interface ProcessedMediaResult {
  filename: string;
  sizeBytes: number;
  mimeType: string;
  posterFilename?: string;
  posterSizeBytes?: number;
  posterMimeType?: string;
}

function withFfmpegSlot<T>(fn: () => Promise<T>): Promise<T> {
  const start = async () => {
    activeFfmpegJobs++;
    try {
      return await fn();
    } finally {
      activeFfmpegJobs = Math.max(0, activeFfmpegJobs - 1);
      const next = ffmpegWaiters.shift();
      if (next) next();
    }
  };

  if (activeFfmpegJobs >= MAX_CONCURRENT_FFMPEG) {
    return new Promise<T>((resolve, reject) => {
      ffmpegWaiters.push(() => {
        start().then(resolve, reject);
      });
    });
  }
  return start();
}

// Media processing only ever touches multer temp files and the app's upload/data directories.
const MEDIA_FILE_ROOTS = scratchAndDataRoots(uploadsDir, dataDir);

function containedPath(filePath: string, what: string, allowRoot = false): string {
  const safePath = resolveWithinRoots(filePath, MEDIA_FILE_ROOTS, { allowRoot });
  if (!safePath) {
    throw new InvalidMediaError(`Refusing to process ${what} outside the upload directories.`);
  }
  return safePath;
}

function readMagicHeader(filePath: string, length = 16): Buffer | null {
  const safePath = resolveWithinRoots(filePath, MEDIA_FILE_ROOTS);
  if (!safePath) return null;
  try {
    const fd = fs.openSync(safePath, 'r');
    try {
      const buf = Buffer.alloc(length);
      const bytesRead = fs.readSync(fd, buf, 0, length, 0);
      return buf.subarray(0, bytesRead);
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

function detectImageFormat(filePath: string): { ext: '.png' | '.jpg' | '.gif' | '.webp'; mime: string } | null {
  const buf = readMagicHeader(filePath, 16);
  if (!buf || buf.length < 3) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }

  // GIF: GIF87a or GIF89a
  if (buf.length >= 6) {
    const sig6 = buf.subarray(0, 6).toString('ascii');
    if (sig6 === 'GIF87a' || sig6 === 'GIF89a') {
      return { ext: '.gif', mime: 'image/gif' };
    }
  }

  // WebP: RIFF....WEBP
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: '.webp', mime: 'image/webp' };
  }

  return null;
}

function detectAudioFormat(filePath: string): { ext: '.mp3' | '.wav' | '.ogg' | '.flac' | '.m4a' | '.webm' | '.aac'; mime: string } | null {
  const buf = readMagicHeader(filePath, 16);
  if (!buf || buf.length < 4) return null;

  // MP3 ID3 tag
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    return { ext: '.mp3', mime: 'audio/mpeg' };
  }

  // ADTS AAC frame sync (FF F1 / FF F9)
  if (buf[0] === 0xff && (buf[1] & 0xf6) === 0xf0) {
    return { ext: '.aac', mime: 'audio/aac' };
  }

  // MP3 MPEG audio frame sync (FF E0..FF FB)
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) {
    return { ext: '.mp3', mime: 'audio/mpeg' };
  }

  // WAV: RIFF....WAVE
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE') {
    return { ext: '.wav', mime: 'audio/wav' };
  }

  // Ogg: OggS
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { ext: '.ogg', mime: 'audio/ogg' };
  }

  // FLAC: fLaC
  if (buf.subarray(0, 4).toString('ascii') === 'fLaC') {
    return { ext: '.flac', mime: 'audio/flac' };
  }

  // MP4/M4A: ....ftyp
  if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { ext: '.m4a', mime: 'audio/mp4' };
  }

  // WebM / EBML: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { ext: '.webm', mime: 'audio/webm' };
  }

  return null;
}

function detectVideoFormat(filePath: string): { ext: '.mp4' | '.mov' | '.webm' | '.ogv'; mime: string } | null {
  const buf = readMagicHeader(filePath, 16);
  if (!buf || buf.length < 4) return null;

  // ISO Base Media / MP4 / MOV: ....ftyp<brand>
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'M4A ') return null;
    if (brand === 'qt  ') {
      return { ext: '.mov', mime: 'video/quicktime' };
    }
    return { ext: '.mp4', mime: 'video/mp4' };
  }

  // WebM / Matroska EBML: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { ext: '.webm', mime: 'video/webm' };
  }

  // Ogg Video: OggS
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { ext: '.ogv', mime: 'video/ogg' };
  }

  return null;
}

function runFfmpeg(args: string[], timeoutMs = 45000): Promise<NodeJS.ErrnoException | null> {
  return withFfmpegSlot(
    () =>
      new Promise((resolve) => {
        execFile(
          FFMPEG_PATH,
          args,
          { maxBuffer: 5 * 1024 * 1024, timeout: timeoutMs, killSignal: 'SIGKILL' },
          (err) => {
            resolve((err as NodeJS.ErrnoException) || null);
          }
        );
      })
  );
}

function safeUnlink(filePath: string) {
  const safePath = resolveWithinRoots(filePath, MEDIA_FILE_ROOTS);
  if (!safePath) return;
  try {
    if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
  } catch {}
}

/**
 * Validates image magic bytes, transcodes to bounded lossy WebP (preserving GIF animation up to 30s),
 * and deletes the original temporary upload. Only falls back to the verified-magic original format
 * if the FFmpeg binary itself is missing (ENOENT).
 */
export async function processImageUpload(
  rawInputPath: string,
  rawTargetDir: string,
  filenamePrefix: string
): Promise<ProcessedMediaResult> {
  const inputPath = containedPath(rawInputPath, 'an upload');
  const targetDir = containedPath(rawTargetDir, 'a destination', true);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const detected = detectImageFormat(inputPath);
  if (!detected) {
    safeUnlink(inputPath);
    throw new InvalidMediaError('Invalid or unsupported image file. Uploaded bytes do not match PNG, JPEG, GIF, or WebP.');
  }

  const suffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const outputFilename = `${filenamePrefix}_${suffix}.webp`;
  const outputPath = path.join(targetDir, outputFilename);

  const isGif = detected.ext === '.gif';
  let error: NodeJS.ErrnoException | null = null;

  if (isGif) {
    error = await runFfmpeg([
      '-i', inputPath,
      '-t', '30',
      '-vf', "scale='min(1200,iw)':'min(1200,ih)':force_original_aspect_ratio=decrease",
      '-c:v', 'libwebp_anim',
      '-lossless', '0',
      '-quality', '80',
      '-loop', '0',
      '-y', outputPath
    ]);
    if (error && error.code !== 'ENOENT') {
      safeUnlink(outputPath);
      error = await runFfmpeg([
        '-i', inputPath,
        '-frames:v', '1',
        '-vf', "scale='min(2400,iw)':'min(2400,ih)':force_original_aspect_ratio=decrease",
        '-c:v', 'libwebp',
        '-lossless', '0',
        '-quality', '82',
        '-compression_level', '4',
        '-y', outputPath
      ]);
    }
  } else {
    error = await runFfmpeg([
      '-i', inputPath,
      '-frames:v', '1',
      '-vf', "scale='min(2400,iw)':'min(2400,ih)':force_original_aspect_ratio=decrease",
      '-c:v', 'libwebp',
      '-lossless', '0',
      '-quality', '82',
      '-compression_level', '4',
      '-y', outputPath
    ]);
  }

  if (!error && fs.existsSync(outputPath)) {
    const stat = fs.statSync(outputPath);
    if (stat.size > 0) {
      safeUnlink(inputPath);
      return {
        filename: outputFilename,
        sizeBytes: stat.size,
        mimeType: 'image/webp'
      };
    }
  }

  safeUnlink(outputPath);

  if (error?.code !== 'ENOENT') {
    safeUnlink(inputPath);
    throw new InvalidMediaError('Image processing failed. Please upload a valid PNG, JPEG, GIF, or WebP file.');
  }

  console.warn('[MediaService Warning] FFmpeg binary not found, falling back to verified image copy.');
  const fallbackFilename = `${filenamePrefix}_${suffix}${detected.ext}`;
  const fallbackPath = path.join(targetDir, fallbackFilename);

  try {
    fs.copyFileSync(inputPath, fallbackPath);
    const stat = fs.statSync(fallbackPath);
    safeUnlink(inputPath);
    return {
      filename: fallbackFilename,
      sizeBytes: stat.size,
      mimeType: detected.mime
    };
  } catch (copyErr) {
    safeUnlink(fallbackPath);
    safeUnlink(inputPath);
    console.error('[MediaService Error] Fallback image copy failed:', copyErr);
    throw new InvalidMediaError('Failed to save uploaded image.');
  }
}

/**
 * Validates audio magic bytes, converts uploaded audio to 44.1kHz stereo MP3 (capped at 15 min, audio-only),
 * and deletes the original temporary upload. Only falls back to the verified-magic original format
 * if the FFmpeg binary itself is missing (ENOENT).
 */
export async function processAudioUpload(
  rawInputPath: string,
  rawTargetDir: string,
  filenamePrefix: string
): Promise<ProcessedMediaResult> {
  const inputPath = containedPath(rawInputPath, 'an upload');
  const targetDir = containedPath(rawTargetDir, 'a destination', true);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const detected = detectAudioFormat(inputPath);
  if (!detected) {
    safeUnlink(inputPath);
    throw new InvalidMediaError('Invalid or unsupported audio file. Uploaded bytes do not match MP3, WAV, OGG, FLAC, M4A, AAC, or WebM.');
  }

  const suffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const outputFilename = `${filenamePrefix}_${suffix}.mp3`;
  const outputPath = path.join(targetDir, outputFilename);

  const error = await runFfmpeg([
    '-i', inputPath,
    '-vn',
    '-t', '900',
    '-ar', '44100',
    '-ac', '2',
    '-b:a', '190k',
    '-y', outputPath
  ]);

  if (!error && fs.existsSync(outputPath)) {
    const stat = fs.statSync(outputPath);
    if (stat.size > 0) {
      safeUnlink(inputPath);
      return {
        filename: outputFilename,
        sizeBytes: stat.size,
        mimeType: 'audio/mpeg'
      };
    }
  }

  safeUnlink(outputPath);

  if (error?.code !== 'ENOENT') {
    safeUnlink(inputPath);
    throw new InvalidMediaError('Audio processing failed. Please upload a valid audio file.');
  }

  console.warn('[MediaService Warning] FFmpeg binary not found, falling back to verified audio copy.');
  const fallbackFilename = `${filenamePrefix}_${suffix}${detected.ext}`;
  const fallbackPath = path.join(targetDir, fallbackFilename);

  try {
    fs.copyFileSync(inputPath, fallbackPath);
    const stat = fs.statSync(fallbackPath);
    safeUnlink(inputPath);
    return {
      filename: fallbackFilename,
      sizeBytes: stat.size,
      mimeType: detected.mime
    };
  } catch (copyErr) {
    safeUnlink(fallbackPath);
    safeUnlink(inputPath);
    console.error('[MediaService Error] Fallback audio copy failed:', copyErr);
    throw new InvalidMediaError('Failed to save uploaded audio file.');
  }
}

/**
 * Validates video magic bytes, transcodes to web-safe H.264/AAC MP4 (capped at 90s & 1280px max dimension, even dims, faststart),
 * and deletes the original temporary upload. Falls back to the verified-magic original only when FFmpeg is absent (ENOENT).
 */
export async function processVideoUpload(
  rawInputPath: string,
  rawTargetDir: string,
  filenamePrefix: string
): Promise<ProcessedMediaResult> {
  const inputPath = containedPath(rawInputPath, 'an upload');
  const targetDir = containedPath(rawTargetDir, 'a destination', true);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const detected = detectVideoFormat(inputPath);
  if (!detected) {
    safeUnlink(inputPath);
    throw new InvalidMediaError('Invalid or unsupported video file. Uploaded bytes do not match MP4, WebM, MOV, or Ogg video.');
  }

  const suffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const outputFilename = `${filenamePrefix}_${suffix}.mp4`;
  const outputPath = path.join(targetDir, outputFilename);

  const error = await runFfmpeg(
    [
      '-i', inputPath,
      '-t', '90',
      '-vf', "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '26',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      '-y', outputPath
    ],
    90000
  );

  if (!error && fs.existsSync(outputPath)) {
    const stat = fs.statSync(outputPath);
    if (stat.size > 0) {
      safeUnlink(inputPath);

      // Best-effort lightweight WebP poster frame for crisp iOS/Safari & card previews
      const posterFilename = `${filenamePrefix}_poster_${suffix}.webp`;
      const posterPath = path.join(targetDir, posterFilename);
      const extractPoster = async (seekSec: string): Promise<number> => {
        const pErr = await runFfmpeg(
          [
            '-ss', seekSec,
            '-i', outputPath,
            '-frames:v', '1',
            '-vf', "scale='min(960,iw)':'min(960,ih)':force_original_aspect_ratio=decrease",
            '-c:v', 'libwebp',
            '-lossless', '0',
            '-quality', '78',
            '-y', posterPath
          ],
          20000
        );
        if (!pErr && fs.existsSync(posterPath)) {
          const pStat = fs.statSync(posterPath);
          if (pStat.size > 0) return pStat.size;
        }
        safeUnlink(posterPath);
        return 0;
      };

      let posterSize = await extractPoster('00:00:00.1');
      if (posterSize <= 0) {
        posterSize = await extractPoster('00:00:00');
      }

      return {
        filename: outputFilename,
        sizeBytes: stat.size,
        mimeType: 'video/mp4',
        ...(posterSize > 0
          ? {
              posterFilename,
              posterSizeBytes: posterSize,
              posterMimeType: 'image/webp'
            }
          : {})
      };
    }
  }

  safeUnlink(outputPath);

  if (error?.code !== 'ENOENT') {
    safeUnlink(inputPath);
    throw new InvalidMediaError('Video processing failed. Please upload a valid MP4, WebM, MOV, or Ogg video file.');
  }

  console.warn('[MediaService Warning] FFmpeg binary not found, falling back to verified video copy.');
  const fallbackFilename = `${filenamePrefix}_${suffix}${detected.ext}`;
  const fallbackPath = path.join(targetDir, fallbackFilename);

  try {
    fs.copyFileSync(inputPath, fallbackPath);
    const stat = fs.statSync(fallbackPath);
    safeUnlink(inputPath);
    return {
      filename: fallbackFilename,
      sizeBytes: stat.size,
      mimeType: detected.mime
    };
  } catch (copyErr) {
    safeUnlink(fallbackPath);
    safeUnlink(inputPath);
    console.error('[MediaService Error] Fallback video copy failed:', copyErr);
    throw new InvalidMediaError('Failed to save uploaded video file.');
  }
}
