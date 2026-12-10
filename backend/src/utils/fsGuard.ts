import os from 'os';
import path from 'path';

/**
 * Filesystem containment guard for paths the server works with on behalf of a request (multer
 * temp files, staged uploads, restore archives, media transcodes). Every such path must resolve
 * strictly inside one of the given root directories; anything else is refused, so a crafted
 * value can never make the server read, copy or delete files elsewhere on disk.
 * `allowRoot` also accepts a root directory itself (for destination directories).
 */
export function resolveWithinRoots(
  candidate: unknown,
  roots: readonly string[],
  opts: { allowRoot?: boolean } = {}
): string | null {
  if (typeof candidate !== 'string' || !candidate || candidate.includes('\0')) return null;
  const resolved = path.resolve(candidate);
  for (const root of roots) {
    const base = path.resolve(root);
    if (resolved.startsWith(base + path.sep)) {
      return resolved;
    }
    if (opts.allowRoot && resolved === base) {
      return base;
    }
  }
  return null;
}

/** Roots used for request-scoped scratch and media files: the OS temp dir plus app data dirs. */
export function scratchAndDataRoots(...appDirs: string[]): string[] {
  return [os.tmpdir(), ...appDirs];
}
