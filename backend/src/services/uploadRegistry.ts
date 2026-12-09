import fs from 'fs';
import path from 'path';
import { execute, query, queryOne, uploadsDir } from '../db/connection';
import { getCachedSettingsSync } from './settingsCache';
import { safePathInside } from '../utils/security';

export type UploadKind =
  | 'avatar'
  | 'avatar_orig'
  | 'banner'
  | 'banner_orig'
  | 'sticker'
  | 'music'
  | 'group_avatar'
  | 'media'
  | 'other';

export class QuotaExceededError extends Error {
  status = 413;
  usedBytes: number;
  quotaBytes: number;
  constructor(usedBytes: number, quotaBytes: number) {
    const quotaMb = Math.round(quotaBytes / (1024 * 1024));
    super(`Media storage quota exceeded (${quotaMb} MB limit). Please free up unused media in your Media Library.`);
    this.usedBytes = usedBytes;
    this.quotaBytes = quotaBytes;
  }
}

export interface QuotaStatus {
  usedBytes: number;
  quotaBytes: number;
  quotaMb: number;
  percentUsed: number;
  fileCount: number;
}

export async function getUserQuotaStatus(userId: number): Promise<QuotaStatus> {
  const row = await queryOne<{ total_bytes: number; file_count: number }>(
    'SELECT COALESCE(SUM(size_bytes), 0) as total_bytes, COUNT(*) as file_count FROM uploads WHERE user_id = ?',
    [userId]
  );
  const usedBytes = row?.total_bytes || 0;
  const fileCount = row?.file_count || 0;
  const quotaMb = getCachedSettingsSync().media_quota_mb;
  const quotaBytes = quotaMb > 0 ? quotaMb * 1024 * 1024 : 0;
  const percentUsed = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10) : 0;
  return {
    usedBytes,
    quotaBytes,
    quotaMb,
    percentUsed,
    fileCount
  };
}

const reservedBytesByUser = new Map<number, number>();
const quotaChains = new Map<number, Promise<any>>();

function runSerializedForUser<T>(userId: number, fn: () => Promise<T>): Promise<T> {
  const prev = quotaChains.get(userId) || Promise.resolve();
  const next = prev.then(fn);
  const cleanup = next.catch(() => {}).finally(() => {
    if (quotaChains.get(userId) === cleanup) {
      quotaChains.delete(userId);
    }
  });
  quotaChains.set(userId, cleanup);
  return next;
}

export async function assertWithinQuota(userId: number, additionalBytes: number): Promise<void> {
  const status = await getUserQuotaStatus(userId);
  const reserved = reservedBytesByUser.get(userId) || 0;
  if (status.quotaBytes > 0 && status.usedBytes + reserved + additionalBytes > status.quotaBytes) {
    throw new QuotaExceededError(status.usedBytes + reserved, status.quotaBytes);
  }
}

export async function reserveQuotaBytes(userId: number, estimatedBytes: number): Promise<() => void> {
  const est = Math.max(0, Math.round(estimatedBytes || 0));
  return runSerializedForUser(userId, async () => {
    const status = await getUserQuotaStatus(userId);
    const currentReserved = reservedBytesByUser.get(userId) || 0;
    if (status.quotaBytes > 0 && status.usedBytes + currentReserved + est > status.quotaBytes) {
      throw new QuotaExceededError(status.usedBytes + currentReserved, status.quotaBytes);
    }
    reservedBytesByUser.set(userId, currentReserved + est);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const cur = reservedBytesByUser.get(userId) || 0;
      const remaining = Math.max(0, cur - est);
      if (remaining === 0) reservedBytesByUser.delete(userId);
      else reservedBytesByUser.set(userId, remaining);
    };
  });
}

export async function assertFinalSizeWithinQuota(userId: number, finalBytes: number): Promise<void> {
  const finalSize = Math.max(0, Math.round(finalBytes || 0));
  await runSerializedForUser(userId, async () => {
    const status = await getUserQuotaStatus(userId);
    if (status.quotaBytes > 0 && status.usedBytes + finalSize > status.quotaBytes) {
      throw new QuotaExceededError(status.usedBytes, status.quotaBytes);
    }
  });
}

export async function registerUpload(opts: {
  filename: string;
  userId: number;
  kind: UploadKind;
  mimeType: string;
  sizeBytes: number;
  originalName?: string;
  conversationId?: number | null;
}): Promise<void> {
  const cleanFilename = path.basename(opts.filename);
  await execute(
    `INSERT OR REPLACE INTO uploads (filename, user_id, kind, mime_type, size_bytes, original_name, conversation_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      cleanFilename,
      opts.userId,
      opts.kind,
      opts.mimeType || '',
      Math.max(0, Math.round(opts.sizeBytes || 0)),
      (opts.originalName || '').slice(0, 255),
      opts.conversationId ?? null
    ]
  );
}

export function extractFilenameFromUploadUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/\/uploads\/([A-Za-z0-9._-]+)/);
  return match ? path.basename(match[1]) : null;
}

export async function attachGroupAvatarToConversation(
  avatarUrl: string | null | undefined,
  userId: number,
  conversationId: number
): Promise<void> {
  const filename = extractFilenameFromUploadUrl(avatarUrl);
  if (!filename) return;
  await execute(
    `UPDATE uploads SET conversation_id = ? WHERE filename = ? AND user_id = ? AND kind IN ('group_avatar', 'media')`,
    [conversationId, filename, userId]
  );
}

function addMatchesFromText(target: Set<string>, text?: string | null) {
  if (!text) return;
  const matches = text.match(/\/uploads\/([A-Za-z0-9._-]+)/g);
  if (!matches) return;
  for (const m of matches) {
    const base = path.basename(m.split('?')[0]);
    if (base) target.add(base);
  }
}

export async function computeReferencedFilenames(userId?: number): Promise<Set<string>> {
  const refs = new Set<string>();

  const usersRows = userId !== undefined
    ? await query<any>(
        'SELECT avatar_url, avatar_original_url, banner_url, banner_original_url FROM users WHERE id = ?',
        [userId]
      )
    : await query<any>('SELECT avatar_url, avatar_original_url, banner_url, banner_original_url FROM users');

  for (const u of usersRows) {
    addMatchesFromText(refs, u.avatar_url);
    addMatchesFromText(refs, u.avatar_original_url);
    addMatchesFromText(refs, u.banner_url);
    addMatchesFromText(refs, u.banner_original_url);
  }

  const nookRows = userId !== undefined
    ? await query<any>('SELECT bg_music_url, music_tracks_json, card_layout_json, custom_css FROM nooks WHERE user_id = ?', [userId])
    : await query<any>('SELECT bg_music_url, music_tracks_json, card_layout_json, custom_css FROM nooks');

  for (const n of nookRows) {
    addMatchesFromText(refs, n.bg_music_url);
    addMatchesFromText(refs, n.music_tracks_json);
    addMatchesFromText(refs, n.card_layout_json);
    addMatchesFromText(refs, n.custom_css);
  }

  const widgetRows = userId !== undefined
    ? await query<any>('SELECT config_json FROM nook_widgets WHERE user_id = ?', [userId])
    : await query<any>('SELECT config_json FROM nook_widgets');

  for (const w of widgetRows) {
    addMatchesFromText(refs, w.config_json);
  }

  const stickerRows = userId !== undefined
    ? await query<any>('SELECT sticker_url FROM nook_stickers WHERE user_id = ?', [userId])
    : await query<any>('SELECT sticker_url FROM nook_stickers');

  for (const s of stickerRows) {
    addMatchesFromText(refs, s.sticker_url);
  }

  const convRows = await query<any>(`SELECT avatar_url FROM conversations WHERE type = 'group' AND avatar_url LIKE '%/uploads/%'`);
  for (const c of convRows) {
    addMatchesFromText(refs, c.avatar_url);
  }

  return refs;
}

export async function deleteUploadRecordAndFile(upload: { id?: number; filename: string }): Promise<boolean> {
  const cleanName = path.basename(upload.filename || '');
  if (!cleanName) return false;
  if (upload.id !== undefined) {
    await execute('DELETE FROM uploads WHERE id = ?', [upload.id]);
  } else {
    await execute('DELETE FROM uploads WHERE filename = ?', [cleanName]);
  }
  const safePath = safePathInside(uploadsDir, cleanName);
  if (safePath && fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
    try {
      fs.unlinkSync(safePath);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
