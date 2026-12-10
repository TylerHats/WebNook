import fs from 'fs';
import path from 'path';
import * as tar from 'tar';
import { safePathInside, stripTrailingSlashes } from './security';

/**
 * Hardened helpers for validating and extracting WebNook backup archives (.tar.gz).
 * Extracted from adminRoutes.ts so they can be unit tested in isolation.
 */
export const ALLOWED_BACKUP_ENTRY_RE = /^(webnook\.db|backup_metadata\.json|branding(\/.*)?|uploads(\/.*)?)$/;
export const MAX_TAR_ENTRIES = 50000;
export const MAX_TAR_TOTAL_BYTES = 2 * 1024 * 1024 * 1024;

export function isSafeTarEntry(entryPath: string, entryType: string): { ok: boolean; cleaned: string; reason?: string } {
  if (entryType !== 'File' && entryType !== 'OldFile' && entryType !== 'Directory') {
    return { ok: false, cleaned: '', reason: `Disallowed entry type '${entryType}' (${entryPath})` };
  }
  if (!entryPath || entryPath.includes('\0') || entryPath.startsWith('/') || entryPath.startsWith('\\') || /^[A-Za-z]:/.test(entryPath)) {
    return { ok: false, cleaned: '', reason: `Unsafe path entry: ${entryPath}` };
  }
  const normalizedSlashes = entryPath.replace(/\\/g, '/');
  const segments = normalizedSlashes.split('/');
  if (segments.includes('..')) {
    return { ok: false, cleaned: '', reason: `Path traversal entry rejected: ${entryPath}` };
  }
  const cleaned = stripTrailingSlashes(normalizedSlashes.replace(/^\.\//, ''));
  if (!cleaned || cleaned === '.') {
    return { ok: true, cleaned: '' };
  }
  if (!ALLOWED_BACKUP_ENTRY_RE.test(cleaned)) {
    return { ok: false, cleaned: '', reason: `Unexpected entry outside backup scope: ${entryPath}` };
  }
  return { ok: true, cleaned };
}

export function assertNoSymlinksRecursive(dir: string, rootDir: string) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    const lstat = fs.lstatSync(full);
    if (lstat.isSymbolicLink()) {
      throw new Error(`Extracted archive contained disallowed symlink: ${e.name}`);
    }
    const rel = path.relative(rootDir, full);
    if (!safePathInside(rootDir, rel)) {
      throw new Error(`Extracted entry escaped staging root: ${rel}`);
    }
    if (lstat.isDirectory()) {
      assertNoSymlinksRecursive(full, rootDir);
    }
  }
}

export async function validateAndExtractTarSafe(archivePath: string, unpackDir: string): Promise<void> {
  // Pre-flight pass: list every entry (tar v8 `list()` awaits onEntry and stops at the
  // first thrown error) and reject the archive before anything touches disk.
  let entryCount = 0;
  let totalBytes = 0;
  await tar.list({
    file: archivePath,
    strict: true,
    onEntry: (entry: any) => {
      entryCount++;
      if (entryCount > MAX_TAR_ENTRIES) {
        throw new Error('Backup archive exceeds maximum allowed file count');
      }
      totalBytes += entry.size || 0;
      if (totalBytes > MAX_TAR_TOTAL_BYTES) {
        throw new Error('Backup archive exceeds maximum uncompressed size limit');
      }
      const check = isSafeTarEntry(entry.path, String(entry.type || ''));
      if (!check.ok) {
        throw new Error(check.reason || 'Unsafe tar archive entry');
      }
    }
  });

  await tar.extract({
    file: archivePath,
    cwd: unpackDir,
    preserveOwner: false,
    preservePaths: false,
    unlink: true,
    strict: true,
    filter: (entryPath, entry) => {
      if (entry && 'type' in entry && entry.type) {
        return isSafeTarEntry(entryPath, String(entry.type)).ok;
      }
      return true;
    }
  });

  assertNoSymlinksRecursive(unpackDir, unpackDir);
}
