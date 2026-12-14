import { Router, Response } from 'express';
import os from 'os';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import https from 'https';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { execFile } from 'child_process';
import * as tar from 'tar';
import { dataDir, execute, query, queryOne, replaceDatabaseFile, uploadsDir } from '../db/connection';
import { authenticateToken, requireAdmin, AuthenticatedRequest } from '../middleware/authMiddleware';
import { runMigrations } from '../db/migrations';
import { sendIntegrationErrorEmail, sendAccountDisabledEmail, sendPasswordResetEmail, sendStyledEmail } from '../services/emailService';
import { validatePasswordComplexity } from './authRoutes';
import { createRateLimiter, getEffectiveBaseUrl, getEmailLinkBaseUrl, safePathInside } from '../utils/security';
import { resolveWithinRoots, scratchAndDataRoots } from '../utils/fsGuard';
import { validateAndExtractTarSafe } from '../utils/backupArchive';
import { InvalidMediaError, processImageUpload } from '../services/mediaService';
import { invalidateLegalCache } from '../services/legalService';
import { clearEnsuredUsersCache } from './messageRoutes';
import { createNotification } from './notificationRoutes';
import { disconnectAllClients } from '../services/realtimeService';
import { clearLastSeenCache, clearSessionCookie, revokeAllUserSessions } from '../services/sessionService';
import { getCachedSettingsSync, invalidateSettingsCache, refreshSettingsCache } from '../services/settingsCache';
import { computeReferencedFilenames, deleteUploadRecordAndFile } from '../services/uploadRegistry';
import { isSafeUrl } from '../utils/security';
import { applyTrustProxy, isTrustProxyEnvLocked, validateTrustProxyInput } from '../utils/proxyConfig';
import { inspectProxyRequest } from '../services/proxyCheckService';

const router = Router();
// Admin endpoints include expensive operations (backups, restores, orphan scans, updates), so they
// get their own per-IP ceiling on top of the global API flood limiter.
const adminLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 600,
  message: 'Too many admin requests. Please wait a moment and try again.'
});

router.use(adminLimiter, authenticateToken as any, requireAdmin as any);

const REPO_OWNER = 'TylerHats';
const REPO_NAME = 'WebNook';

function isInDocker(): boolean {
  return process.env.WEBNOOK_IN_DOCKER === '1' || fs.existsSync('/.dockerenv');
}

const customBrandingDir = path.join(dataDir, 'branding');
if (!fs.existsSync(customBrandingDir)) {
  fs.mkdirSync(customBrandingDir, { recursive: true });
}

const BRANDING_STAGE_DIR = path.join(os.tmpdir(), 'webnook-uploads-stage');
const BRANDING_FILE_ROOTS = scratchAndDataRoots(uploadsDir, dataDir);

function safeUnlinkBrandingFile(filePath?: string) {
  const safePath = resolveWithinRoots(filePath, BRANDING_FILE_ROOTS);
  if (!safePath) return;
  try {
    if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
  } catch {}
}

const BRANDING_MIME_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif'
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(BRANDING_STAGE_DIR)) {
      fs.mkdirSync(BRANDING_STAGE_DIR, { recursive: true });
    }
    cb(null, BRANDING_STAGE_DIR);
  },
  filename: (req, file, cb) => {
    const ext = BRANDING_MIME_EXT[file.mimetype] || '.png';
    cb(null, `logo-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (BRANDING_MIME_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WebP, or GIF logo images are allowed'));
    }
  }
});

function execFilePromise(
  file: string,
  args: string[],
  cwd?: string,
  timeoutMs = 45000,
  env?: NodeJS.ProcessEnv
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { cwd, timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024, env: env || process.env },
      (error, stdout, stderr) => {
        if (error) {
          const msg = stderr?.trim() || error.message;
          reject(new Error(msg));
        } else {
          resolve({ stdout, stderr });
        }
      }
    );
  });
}

function getGitHubApi(apiPath: string): Promise<any> {
  return new Promise((resolve) => {
    const options = {
      hostname: 'api.github.com',
      path: apiPath,
      headers: { 'User-Agent': 'WebNook-Self-Updater' }
    };
    const req = https.get(options, (res) => {
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve(null);
        }
      });
    });
    req.setTimeout(8000, () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
  });
}

function getDirectorySize(dirPath: string): number {
  let totalSize = 0;
  if (!fs.existsSync(dirPath)) return 0;
  try {
    const files = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const file of files) {
      const filePath = path.join(dirPath, file.name);
      if (file.isDirectory()) {
        totalSize += getDirectorySize(filePath);
      } else if (file.isFile()) {
        try {
          const stats = fs.statSync(filePath);
          totalSize += stats.size;
        } catch {}
      }
    }
  } catch {}
  return totalSize;
}

// 1. System Performance & Statistics (excludes pre-seeded system bot accounts)
router.get('/metrics', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userCount = await queryOne<{ count: number }>("SELECT COUNT(*) as count FROM users WHERE role != 'system'");
    const nookCount = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM nooks n JOIN users u ON u.id = n.user_id WHERE u.role != 'system'"
    );
    const dbVersionRow = await queryOne<{ max_version: number }>('SELECT MAX(version) as max_version FROM schema_migrations');

    let dbSizeBytes = 0;
    try {
      const dbPath = path.join(dataDir, 'webnook.db');
      if (fs.existsSync(dbPath)) {
        const stats = fs.statSync(dbPath);
        dbSizeBytes = stats.size;
      }
    } catch {}

    const uploadsSizeBytes = getDirectorySize(uploadsDir) + getDirectorySize(customBrandingDir);

    return res.json({
      stats: {
        totalUsers: userCount?.count || 0,
        totalNooks: nookCount?.count || 0,
        dbVersion: dbVersionRow?.max_version || 1,
        dbSizeBytes,
        uploadsSizeBytes
      }
    });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch system metrics' });
  }
});

const backupsDir = path.join(dataDir, 'backups');
if (!fs.existsSync(backupsDir)) {
  fs.mkdirSync(backupsDir, { recursive: true });
}

// 2. User Management Suite (excludes pre-seeded system bot accounts)
router.get('/users', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const users = await query<any>(
      "SELECT id, username, email, display_name, role, is_totp_enabled, is_disabled, disabled_reason, terms_accepted_version, terms_accepted_at, created_at FROM users WHERE role != 'system' ORDER BY id ASC"
    );
    return res.json({ users });
  } catch {
    return res.status(500).json({ error: 'Failed to list users' });
  }
});

router.put('/users/:id/role', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { role } = req.body;
    if (!['admin', 'user'].includes(role)) return res.status(400).json({ error: 'Invalid role' });

    const target = await queryOne<{ id: number; role: string }>('SELECT id, role FROM users WHERE id = ?', [req.params.id]);
    if (!target || target.role === 'system') {
      return res.status(404).json({ error: 'User not found' });
    }

    if (target.role === 'admin' && role !== 'admin') {
      const otherAdminCount = await queryOne<{ count: number }>(
        "SELECT COUNT(*) as count FROM users WHERE role = 'admin' AND is_disabled = 0 AND id != ?",
        [target.id]
      );
      if ((otherAdminCount?.count || 0) === 0) {
        return res.status(400).json({ error: 'Cannot demote the sole active administrator account.' });
      }
    }

    await execute('UPDATE users SET role = ? WHERE id = ?', [role, req.params.id]);
    await revokeAllUserSessions(Number(req.params.id));
    return res.json({ message: 'User role updated' });
  } catch {
    return res.status(500).json({ error: 'Failed to update user role' });
  }
});

// Disable / Enable User Account with Reason, Email Notice & Session Revocation
router.put('/users/:id/disable', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { disabled, reason } = req.body;
    const userId = req.params.id;

    if (req.user!.id === Number(userId) && disabled) {
      return res.status(400).json({ error: 'You cannot disable your own admin account' });
    }

    const targetUser = await queryOne<any>("SELECT id, username, email, role FROM users WHERE id = ? AND role != 'system'", [userId]);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const isDisabledVal = disabled ? 1 : 0;
    const reasonText = reason || '';

    await execute('UPDATE users SET is_disabled = ?, disabled_reason = ? WHERE id = ?', [isDisabledVal, reasonText, userId]);

    if (disabled) {
      await revokeAllUserSessions(Number(userId));
      sendAccountDisabledEmail(targetUser.email, targetUser.username, reasonText);
    }

    return res.json({
      message: disabled ? `User @${targetUser.username} disabled.` : `User @${targetUser.username} re-enabled.`
    });
  } catch {
    return res.status(500).json({ error: 'Failed to update user disable status' });
  }
});

// Force-revoke all sessions for a specific user
router.post('/users/:id/revoke-sessions', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetId = Number(req.params.id);
    const targetUser = await queryOne<any>("SELECT id, username FROM users WHERE id = ? AND role != 'system'", [targetId]);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    await revokeAllUserSessions(targetId);
    return res.json({ message: `All active sessions for @${targetUser.username} have been revoked.` });
  } catch {
    return res.status(500).json({ error: 'Failed to revoke user sessions' });
  }
});

// Reset User Password (Manual Password or Email Reset Link + Session Revocation)
router.put('/users/:id/password', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { new_password, send_reset_email } = req.body;
    const userId = req.params.id;

    const targetUser = await queryOne<any>("SELECT id, username, email FROM users WHERE id = ? AND role != 'system'", [userId]);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    if (send_reset_email) {
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 3600000).toISOString();

      await execute('DELETE FROM password_resets WHERE user_id = ?', [targetUser.id]);
      await execute('INSERT INTO password_resets (token, user_id, expires_at) VALUES (?, ?, ?)', [
        resetToken,
        targetUser.id,
        expiresAt
      ]);

      // Emailed links only ever use the configured Public Site URL / ORIGIN. The manual
      // link shown back to the (authenticated) admin may fall back to the admin's own origin.
      const emailBaseUrl = await getEmailLinkBaseUrl();
      const displayBaseUrl = emailBaseUrl || (await getEffectiveBaseUrl(req));
      const resetUrl = `${displayBaseUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
      const sent = emailBaseUrl
        ? await sendPasswordResetEmail(targetUser.email, targetUser.username, resetToken, emailBaseUrl)
        : false;
      return res.json({
        message: sent
          ? `Password reset email sent to ${targetUser.email}`
          : emailBaseUrl
            ? `SMTP not configured. Share this reset link manually: ${resetUrl}`
            : `Public Site URL is not configured, so no email was sent. Share this reset link manually: ${resetUrl}`,
        reset_url: resetUrl,
        reset_token: resetToken
      });
    }

    if (!new_password) {
      return res.status(400).json({ error: 'New password is required' });
    }
    const pwdError = await validatePasswordComplexity(String(new_password));
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const password_hash = await bcrypt.hash(String(new_password), 10);
    await execute('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [password_hash, userId]);
    await revokeAllUserSessions(Number(userId));

    return res.json({ message: `Password for @${targetUser.username} updated successfully` });
  } catch {
    return res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Delete User Account & Associated Files Entirely
router.delete('/users/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = Number(req.params.id);

    if (req.user!.id === userId) {
      return res.status(400).json({ error: 'You cannot delete your own admin account' });
    }

    const targetUser = await queryOne<any>("SELECT * FROM users WHERE id = ? AND role != 'system'", [userId]);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const activeGroupConvs = await query<{ avatar_url: string }>(
      "SELECT avatar_url FROM conversations WHERE type = 'group' AND avatar_url LIKE '%/uploads/%'"
    );
    const activeGroupFilenames = new Set<string>();
    for (const c of activeGroupConvs) {
      const m = String(c.avatar_url || '').match(/\/uploads\/([A-Za-z0-9._-]+)/);
      if (m) activeGroupFilenames.add(path.basename(m[1]));
    }

    const userUploads = await query<{ id: number; filename: string; kind: string }>('SELECT id, filename, kind FROM uploads WHERE user_id = ?', [userId]);
    for (const up of userUploads) {
      if (up.kind === 'group_avatar' || activeGroupFilenames.has(up.filename)) {
        continue;
      }
      await deleteUploadRecordAndFile(up);
    }

    await revokeAllUserSessions(userId);
    await execute('DELETE FROM friends WHERE user_id = ? OR friend_id = ?', [userId, userId]);
    await execute('DELETE FROM conversation_members WHERE user_id = ?', [userId]);
    await execute('DELETE FROM notifications WHERE user_id = ? OR sender_id = ?', [userId, userId]);
    await execute('DELETE FROM users WHERE id = ?', [userId]);

    return res.json({ message: `User @${targetUser.username} and associated profile deleted entirely.` });
  } catch {
    return res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Invite-Only Registration Code Management
router.get('/invites', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const invites = await query<any>(`
      SELECT ic.*, u.username as creator_username,
        (
          SELECT GROUP_CONCAT(ru.username, ', ')
          FROM invite_code_redemptions icr
          JOIN users ru ON ru.id = icr.user_id
          WHERE icr.invite_code_id = ic.id
        ) as redeemed_by
      FROM invite_codes ic
      LEFT JOIN users u ON ic.created_by = u.id
      ORDER BY ic.created_at DESC, ic.id DESC
    `);
    return res.json({ invites });
  } catch {
    return res.status(500).json({ error: 'Failed to list invite codes' });
  }
});

router.post('/invites', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { code, label, max_uses, expires_in_days } = req.body || {};

    let finalCode = '';
    if (code && String(code).trim()) {
      finalCode = String(code).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (finalCode.length < 4 || finalCode.length > 32) {
        return res.status(400).json({ error: 'Custom invite code must be 4-32 alphanumeric/hyphen characters' });
      }
    } else {
      const a = crypto.randomBytes(2).toString('hex').toUpperCase();
      const b = crypto.randomBytes(2).toString('hex').toUpperCase();
      finalCode = `NOOK-${a}-${b}`;
    }

    const parsedMaxUses = max_uses !== undefined ? parseInt(String(max_uses), 10) : 1;
    const maxUses = Number.isFinite(parsedMaxUses) && parsedMaxUses >= 0 ? parsedMaxUses : 1;

    let expiresAt: string | null = null;
    if (expires_in_days !== undefined && expires_in_days !== null && String(expires_in_days).trim() !== '') {
      const days = parseFloat(String(expires_in_days));
      if (Number.isFinite(days) && days > 0) {
        expiresAt = new Date(Date.now() + days * 86400 * 1000).toISOString();
      }
    }

    const resInsert = await execute(
      'INSERT INTO invite_codes (code, created_by, label, max_uses, expires_at) VALUES (?, ?, ?, ?, ?)',
      [finalCode, req.user!.id, String(label || '').trim().slice(0, 80), maxUses, expiresAt]
    );

    const invite = await queryOne<any>('SELECT * FROM invite_codes WHERE id = ?', [resInsert.lastID]);
    return res.json({ message: `Invite code ${finalCode} created!`, invite });
  } catch (err: any) {
    if (err?.message?.includes('UNIQUE')) {
      return res.status(400).json({ error: 'That invite code already exists' });
    }
    return res.status(500).json({ error: 'Failed to create invite code' });
  }
});

router.delete('/invites/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const inviteId = Number(req.params.id);
    if (req.query.hard === 'true') {
      await execute('DELETE FROM invite_codes WHERE id = ?', [inviteId]);
    } else {
      await execute('UPDATE invite_codes SET is_revoked = 1 WHERE id = ?', [inviteId]);
    }
    return res.json({ message: 'Invite code revoked' });
  } catch {
    return res.status(500).json({ error: 'Failed to revoke invite code' });
  }
});

// Admin Orphaned Media Scanning & Cleanup
router.get('/media/orphans', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const referenced = await computeReferencedFilenames();
    const dbUploads = await query<any>(
      `SELECT up.*, u.username as owner_username
       FROM uploads up
       LEFT JOIN users u ON u.id = up.user_id
       ORDER BY up.created_at DESC`
    );

    const indexedSet = new Set(dbUploads.map(u => u.filename));
    const unreferencedDbUploads = dbUploads.filter(u => !referenced.has(u.filename));

    const unindexedDiskFiles: { filename: string; sizeBytes: number }[] = [];
    if (fs.existsSync(uploadsDir)) {
      const entries = fs.readdirSync(uploadsDir, { withFileTypes: true });
      for (const e of entries) {
        if (!e.isFile()) continue;
        if (!indexedSet.has(e.name) && !referenced.has(e.name)) {
          try {
            const st = fs.statSync(path.join(uploadsDir, e.name));
            unindexedDiskFiles.push({ filename: e.name, sizeBytes: st.size });
          } catch {}
        }
      }
    }

    const totalOrphanBytes =
      unreferencedDbUploads.reduce((sum, u) => sum + (u.size_bytes || 0), 0) +
      unindexedDiskFiles.reduce((sum, f) => sum + f.sizeBytes, 0);

    return res.json({
      unreferencedDbUploads,
      unindexedDiskFiles,
      totalOrphanBytes
    });
  } catch {
    return res.status(500).json({ error: 'Failed to scan orphaned media files' });
  }
});

router.post('/media/cleanup-orphans', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const referenced = await computeReferencedFilenames();
    const dbUploads = await query<{ id: number; filename: string; size_bytes: number }>(
      'SELECT id, filename, size_bytes FROM uploads'
    );

    const indexedSet = new Set(dbUploads.map(u => u.filename));
    let deletedDbCount = 0;
    let deletedDiskCount = 0;
    let freedBytes = 0;

    for (const u of dbUploads) {
      if (!referenced.has(u.filename)) {
        const unlinked = await deleteUploadRecordAndFile(u);
        deletedDbCount++;
        if (unlinked) freedBytes += u.size_bytes || 0;
      }
    }

    if (fs.existsSync(uploadsDir)) {
      const entries = fs.readdirSync(uploadsDir, { withFileTypes: true });
      for (const e of entries) {
        if (!e.isFile()) continue;
        if (!indexedSet.has(e.name) && !referenced.has(e.name)) {
          const safeTarget = safePathInside(uploadsDir, e.name);
          if (safeTarget && fs.existsSync(safeTarget)) {
            try {
              const sz = fs.statSync(safeTarget).size;
              fs.unlinkSync(safeTarget);
              deletedDiskCount++;
              freedBytes += sz;
            } catch {}
          }
        }
      }
    }

    return res.json({
      message: `Cleaned up ${deletedDbCount} unreferenced upload(s) and ${deletedDiskCount} stray file(s).`,
      deletedDbCount,
      deletedDiskCount,
      freedBytes
    });
  } catch {
    return res.status(500).json({ error: 'Failed to clean up orphaned media' });
  }
});

// Send Admin System Announcement / Direct Notification
router.post('/send-notification', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { target_type, target_user_id, title, message, link_title, link_url } = req.body;

    if (!title || !String(title).trim() || !message || !String(message).trim()) {
      return res.status(400).json({ error: 'Title and Message are required' });
    }

    const cleanTitle = String(title).trim();
    const cleanMessage = String(message).trim();
    const cleanLinkTitle = (link_title || '').trim();
    const cleanLinkUrl = (link_url || '').trim();

    if (target_type === 'user') {
      if (!target_user_id) {
        return res.status(400).json({ error: 'Target user ID is required for direct notifications' });
      }

      const targetUser = await queryOne<any>("SELECT id, username FROM users WHERE id = ? AND role != 'system'", [target_user_id]);
      if (!targetUser) {
        return res.status(404).json({ error: 'Target user not found' });
      }

      await createNotification(
        targetUser.id,
        'system',
        req.user!.id,
        cleanTitle,
        cleanMessage,
        cleanLinkUrl,
        cleanLinkTitle
      );

      return res.json({ message: `Notification sent successfully to @${targetUser.username}!` });
    } else {
      const users = await query<any>("SELECT id FROM users WHERE is_disabled = 0 AND role != 'system'");
      let count = 0;
      for (const u of users) {
        await createNotification(
          u.id,
          'system',
          req.user!.id,
          cleanTitle,
          cleanMessage,
          cleanLinkUrl,
          cleanLinkTitle
        );
        count++;
      }

      return res.json({ message: `Global notification broadcast successfully sent to ${count} users!` });
    }
  } catch (err) {
    console.error('Send notification error:', err);
    return res.status(500).json({ error: 'Failed to send notification' });
  }
});

// 3. Self-Updater & Release Channels (Non-blocking, Channel-Aware, Auto-Rollback)
interface UpdateJobState {
  status: 'idle' | 'running' | 'succeeded' | 'failed';
  step: string;
  channel: string;
  targetVersion: string;
  logs: string[];
  error?: string;
  startedAt?: string;
  finishedAt?: string;
}

// npm install/build can take several minutes on small ARM hosts, especially on the first
// in-container update (the runtime image ships production dependencies only, so dev tooling
// such as TypeScript and Vite is installed on demand by `npm run setup`).
const UPDATE_NPM_TIMEOUT_MS = 15 * 60 * 1000;

let updateState: UpdateJobState = {
  status: 'idle',
  step: 'idle',
  channel: 'stable',
  targetVersion: '',
  logs: []
};

function appendUpdateLog(line: string) {
  const stamped = `[${new Date().toISOString()}] ${line}`;
  updateState.logs = [...updateState.logs.slice(-99), stamped];
}

router.get('/update/status', (req: AuthenticatedRequest, res: Response) => {
  return res.json(updateState);
});

router.get('/update/check', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const channelRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "update_channel"');
    const channel = channelRow?.value || 'stable';

    const installedVersionRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "installed_version"');
    const installedVersion = installedVersionRow?.value;

    const installedCommitRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "installed_commit_sha"');
    const installedCommit = installedCommitRow?.value;

    let currentPkgVersion = '3.8.0';
    try {
      const rootPkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../package.json'), 'utf8'));
      if (rootPkg && rootPkg.version) currentPkgVersion = rootPkg.version;
    } catch {}

    let localCommitHash = process.env.GIT_COMMIT_HASH || '';
    if (!localCommitHash) {
      try {
        const { stdout } = await execFilePromise(
          'git',
          ['rev-parse', '--short', 'HEAD'],
          path.join(__dirname, '../../..'),
          5000
        );
        const gitOutput = stdout.trim();
        if (gitOutput && gitOutput !== 'HEAD') localCommitHash = gitOutput;
      } catch {}
    }

    const pickNewerTag = (a?: string | null, b?: string | null): string => {
      const cleanA = (a || '').trim();
      const cleanB = (b || '').trim();
      if (!cleanA) return cleanB;
      if (!cleanB) return cleanA;
      const partsA = cleanA.replace(/^v/i, '').split('.').map(n => parseInt(n, 10));
      const partsB = cleanB.replace(/^v/i, '').split('.').map(n => parseInt(n, 10));
      if (partsA.some(Number.isNaN) || partsB.some(Number.isNaN)) return cleanA;
      for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
        const va = partsA[i] || 0;
        const vb = partsB[i] || 0;
        if (va > vb) return cleanA;
        if (vb > va) return cleanB;
      }
      return cleanA;
    };

    const pkgTag = currentPkgVersion.startsWith('v') ? currentPkgVersion : `v${currentPkgVersion}`;
    let currentVersion = pkgTag;
    let latestReleaseInfo: any = null;
    let targetVersion = pkgTag;

    if (channel === 'alpha') {
      const commits = await getGitHubApi(`/repos/${REPO_OWNER}/${REPO_NAME}/commits/main`);
      if (commits && commits.sha) {
        targetVersion = commits.sha.substring(0, 7);
        currentVersion = localCommitHash || installedCommit || (installedVersion && /^[0-9a-f]{7}$/i.test(installedVersion) ? installedVersion : targetVersion);

        latestReleaseInfo = {
          tag: targetVersion,
          name: `Alpha Commit: ${commits.commit.message.split('\n')[0]}`,
          notes: commits.commit.message,
          published_at: commits.commit.committer.date
        };
      }
    } else if (channel === 'beta') {
      const tags = await getGitHubApi(`/repos/${REPO_OWNER}/${REPO_NAME}/tags`);
      if (Array.isArray(tags) && tags.length > 0) {
        const latestTag = tags[0];
        targetVersion = latestTag.name;
        currentVersion = pickNewerTag(pkgTag, installedVersion);

        let commitNotes = '';
        const tagCommits = await getGitHubApi(`/repos/${REPO_OWNER}/${REPO_NAME}/commits?sha=${encodeURIComponent(latestTag.name)}`);
        if (Array.isArray(tagCommits) && tagCommits.length > 0) {
          commitNotes = tagCommits.slice(0, 5).map((c: any) => `• ${c.commit.message.split('\n')[0]}`).join('\n');
        }

        latestReleaseInfo = {
          tag: latestTag.name,
          name: `Beta Release Tag: ${latestTag.name}`,
          notes: commitNotes || `Beta channel update based on tag ${latestTag.name}`,
          published_at: new Date().toISOString()
        };
      }
    } else {
      const releases = await getGitHubApi(`/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`);
      if (releases && releases.tag_name) {
        targetVersion = releases.tag_name;
        currentVersion = pickNewerTag(pkgTag, installedVersion);

        latestReleaseInfo = {
          tag: releases.tag_name,
          name: releases.name || releases.tag_name,
          notes: releases.body || 'Latest stable release',
          published_at: releases.published_at
        };
      }
    }

    const normalize = (v: string) => (v ? v.replace(/^v/i, '').trim().toLowerCase() : '');
    const updateAvailable = normalize(targetVersion) !== '' && normalize(currentVersion) !== normalize(targetVersion);
    const inDocker = isInDocker();

    return res.json({
      currentVersion,
      targetVersion,
      channel,
      updateAvailable,
      inDocker,
      selfUpdateSupported: !inDocker,
      updateInstructions: inDocker
        ? 'Docker deployments update by pulling the latest container image (docker compose pull && docker compose up -d).'
        : undefined,
      latestRelease: latestReleaseInfo || { tag: targetVersion, name: `WebNook ${targetVersion}`, notes: 'You are running the latest version.' }
    });
  } catch {
    return res.status(500).json({ error: 'Failed to check for updates' });
  }
});

router.post('/update/channel', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { channel } = req.body;
    if (!['stable', 'beta', 'alpha'].includes(channel)) {
      return res.status(400).json({ error: 'Invalid update channel' });
    }

    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['update_channel', channel]);
    return res.json({ message: `Update channel updated to ${channel}` });
  } catch {
    return res.status(500).json({ error: 'Failed to update channel' });
  }
});

router.post('/update/apply', (req: AuthenticatedRequest, res: Response) => {
  if (isInDocker()) {
    return res.status(400).json({
      error: 'In-app self-updates are disabled inside Docker containers. Pull the latest container image and recreate the container (docker compose pull && docker compose up -d).'
    });
  }

  if (updateState.status === 'running') {
    return res.status(409).json({ error: 'An update is already in progress.', status: updateState });
  }

  const repoPath = path.join(__dirname, '../../..');
  const requestedTarget = req.body?.targetVersion ? String(req.body.targetVersion).trim() : '';
  if (requestedTarget && !/^[a-zA-Z0-9._-]{1,64}$/.test(requestedTarget)) {
    return res.status(400).json({ error: 'Invalid targetVersion format' });
  }

  updateState = {
    status: 'running',
    step: 'precheck',
    channel: 'stable',
    targetVersion: requestedTarget,
    logs: [],
    startedAt: new Date().toISOString()
  };
  appendUpdateLog(`Update initiated${requestedTarget ? ` for target "${requestedTarget}"` : ''}.`);

  void (async () => {
    let previousSha = '';
    let resetPerformed = false;
    let channel = 'stable';

    try {
      const channelRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "update_channel"');
      channel = ['stable', 'beta', 'alpha'].includes(channelRow?.value) ? channelRow!.value : 'stable';
      updateState.channel = channel;
      appendUpdateLog(`Configured release channel: ${channel}`);

      if (!fs.existsSync(path.join(repoPath, '.git'))) {
        throw new Error('Git repository metadata (.git) not found in runtime directory.');
      }

      const revRes = await execFilePromise('git', ['rev-parse', 'HEAD'], repoPath, 10000);
      previousSha = revRes.stdout.trim();
      appendUpdateLog(`Current commit SHA: ${previousSha.slice(0, 7)}`);

      updateState.step = 'git_fetch';
      appendUpdateLog('Fetching tags and remote references...');
      await execFilePromise('git', ['fetch', '--all', '--tags', '--prune'], repoPath, 45000);

      updateState.step = 'resolve_target';
      let targetRef = '';
      let resolvedLabel = requestedTarget;

      if (channel === 'alpha') {
        if (requestedTarget) {
          if (!/^[0-9a-f]{7,40}$/i.test(requestedTarget)) {
            throw new Error('Alpha channel targets must be a valid commit SHA (7-40 hex chars).');
          }
          await execFilePromise('git', ['merge-base', '--is-ancestor', requestedTarget, 'origin/main'], repoPath, 10000);
          targetRef = requestedTarget;
        } else {
          targetRef = 'origin/main';
        }
      } else if (channel === 'beta') {
        let tagName = requestedTarget;
        if (!tagName) {
          const tagsApi = await getGitHubApi(`/repos/${REPO_OWNER}/${REPO_NAME}/tags`);
          if (Array.isArray(tagsApi) && tagsApi[0]?.name) {
            tagName = String(tagsApi[0].name).trim();
          } else {
            const localTagRes = await execFilePromise('git', ['tag', '--sort=-creatordate'], repoPath, 10000);
            tagName = localTagRes.stdout.split('\n').map(s => s.trim()).filter(Boolean)[0] || '';
          }
        }
        if (!tagName || !/^[a-zA-Z0-9._-]{1,64}$/.test(tagName)) {
          throw new Error('Could not resolve a valid beta release tag.');
        }
        const tagCheck = await execFilePromise('git', ['tag', '-l', tagName], repoPath, 10000);
        if (!tagCheck.stdout.trim()) {
          throw new Error(`Tag "${tagName}" was not found for beta channel.`);
        }
        targetRef = `refs/tags/${tagName}^{commit}`;
        resolvedLabel = tagName;
      } else {
        let tagName = requestedTarget;
        if (!tagName) {
          const rel = await getGitHubApi(`/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`);
          if (rel?.tag_name) {
            tagName = String(rel.tag_name).trim();
          }
        }
        if (!tagName || !/^[a-zA-Z0-9._-]{1,64}$/.test(tagName)) {
          throw new Error('Could not resolve a valid stable release tag.');
        }
        const tagCheck = await execFilePromise('git', ['tag', '-l', tagName], repoPath, 10000);
        if (!tagCheck.stdout.trim()) {
          throw new Error(`Tag "${tagName}" was not found for stable channel.`);
        }
        targetRef = `refs/tags/${tagName}^{commit}`;
        resolvedLabel = tagName;
      }

      const resolvedRes = await execFilePromise('git', ['rev-parse', '--verify', targetRef], repoPath, 10000);
      const resolvedSha = resolvedRes.stdout.trim();
      const resolvedShortSha = resolvedSha.slice(0, 7);
      appendUpdateLog(`Resolved target "${resolvedLabel || resolvedShortSha}" -> ${resolvedShortSha}`);

      updateState.step = 'git_reset';
      appendUpdateLog(`Checking out ${resolvedShortSha}...`);
      await execFilePromise('git', ['reset', '--hard', resolvedSha], repoPath, 30000);
      resetPerformed = true;

      updateState.step = 'npm_setup';
      appendUpdateLog('Installing dependencies (npm run setup)...');
      const buildEnv = { ...process.env, NODE_ENV: 'development' };
      await execFilePromise('npm', ['run', 'setup'], repoPath, UPDATE_NPM_TIMEOUT_MS, buildEnv);

      updateState.step = 'npm_build';
      appendUpdateLog('Rebuilding frontend and backend (npm run build)...');
      await execFilePromise('npm', ['run', 'build'], repoPath, UPDATE_NPM_TIMEOUT_MS, buildEnv);

      updateState.step = 'migrations';
      appendUpdateLog('Running database migrations...');
      await runMigrations();
      await refreshSettingsCache();

      const finalVersion = channel === 'alpha' ? resolvedShortSha : (resolvedLabel || resolvedShortSha);
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['installed_version', finalVersion]);
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['installed_commit_sha', resolvedShortSha]);

      appendUpdateLog(`Update to ${finalVersion} completed cleanly. Restarting server...`);
      updateState = {
        status: 'succeeded',
        step: 'completed',
        channel,
        targetVersion: finalVersion,
        logs: updateState.logs,
        startedAt: updateState.startedAt,
        finishedAt: new Date().toISOString()
      };

      setTimeout(() => {
        console.log('[Self-Updater] Restarting container process to apply update...');
        process.exit(0);
      }, 1200);
    } catch (err: any) {
      const failedStep = updateState.step;
      appendUpdateLog(`ERROR during "${failedStep}": ${err?.message || 'Unknown failure'}`);
      if (resetPerformed && previousSha) {
        try {
          appendUpdateLog(`Rolling back git checkout to ${previousSha.slice(0, 7)}...`);
          await execFilePromise('git', ['reset', '--hard', previousSha], repoPath, 30000);
          appendUpdateLog('Reinstalling dependencies and rebuilding previous commit after rollback...');
          const buildEnv = { ...process.env, NODE_ENV: 'development' };
          await execFilePromise('npm', ['run', 'setup'], repoPath, UPDATE_NPM_TIMEOUT_MS, buildEnv);
          await execFilePromise('npm', ['run', 'build'], repoPath, UPDATE_NPM_TIMEOUT_MS, buildEnv);
          appendUpdateLog('Rollback rebuild completed.');
        } catch (rollbackErr: any) {
          appendUpdateLog(`CRITICAL rollback failure: ${rollbackErr?.message || rollbackErr}`);
          console.error('[Self-Updater Rollback Failed]:', rollbackErr?.message || rollbackErr);
        }
      }

      updateState = {
        status: 'failed',
        step: failedStep,
        channel,
        targetVersion: requestedTarget,
        logs: updateState.logs,
        error: err?.message || 'Unknown update failure',
        startedAt: updateState.startedAt,
        finishedAt: new Date().toISOString()
      };
    }
  })();

  return res.status(202).json({
    status: 'running',
    message: 'Update job started in background. Polling status...',
    update: updateState
  });
});

// 4. Compressed Backup & Schema-Aware Restore Suite (Node `tar` + Atomic DB Replacement)
router.get('/backups', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const files = fs.readdirSync(backupsDir);
    const backups = files.filter(f => f.endsWith('.tar.gz') || f.endsWith('.db')).map(f => {
      const filePath = path.join(backupsDir, f);
      const stat = fs.statSync(filePath);
      return {
        filename: f,
        sizeBytes: stat.size,
        created_at: stat.mtime
      };
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return res.json({ backups });
  } catch {
    return res.status(500).json({ error: 'Failed to list backups' });
  }
});

export function purgeExcessBackups(retentionCount: number) {
  if (retentionCount <= 0) return;
  try {
    if (!fs.existsSync(backupsDir)) return;
    const files = fs.readdirSync(backupsDir);
    const backups = files.filter(f => f.endsWith('.tar.gz') || f.endsWith('.db')).map(f => {
      const filePath = path.join(backupsDir, f);
      const stat = fs.statSync(filePath);
      return {
        filename: f,
        filePath,
        created_at: stat.mtime
      };
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    if (backups.length > retentionCount) {
      const toDelete = backups.slice(retentionCount);
      for (const b of toDelete) {
        if (fs.existsSync(b.filePath)) {
          fs.unlinkSync(b.filePath);
          console.log(`[Backup Retention] Purged old backup archive: ${b.filename}`);
        }
      }
    }
  } catch (err) {
    console.error('[Backup Retention Error] Failed to purge old backups:', err);
  }
}

let backupInProgress = false;

export async function createBackupArchiveInternal(): Promise<{ filename: string; sizeBytes: number; created_at: Date }> {
  if (backupInProgress) {
    throw new Error('Another backup operation is already in progress.');
  }
  backupInProgress = true;
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `webnook-backup-${timestamp}.tar.gz`;
  const archivePath = path.join(backupsDir, filename);

  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'webnook-backup-stage-'));

  try {
    const stagedDbPath = path.join(stageDir, 'webnook.db');
    try {
      await execute('VACUUM INTO ?', [stagedDbPath]);
    } catch {
      try { await execute('PRAGMA wal_checkpoint(TRUNCATE)'); } catch {}
      const dbPath = path.join(dataDir, 'webnook.db');
      if (fs.existsSync(dbPath)) {
        await fs.promises.copyFile(dbPath, stagedDbPath);
      }
    }

    await fs.promises.writeFile(path.join(stageDir, 'backup_metadata.json'), JSON.stringify({
      created_at: new Date().toISOString(),
      version: '3.8.0',
      type: 'full_compressed'
    }, null, 2));

    if (fs.existsSync(customBrandingDir)) {
      await fs.promises.cp(customBrandingDir, path.join(stageDir, 'branding'), { recursive: true });
    } else {
      await fs.promises.mkdir(path.join(stageDir, 'branding'), { recursive: true });
    }

    if (fs.existsSync(uploadsDir)) {
      await fs.promises.cp(uploadsDir, path.join(stageDir, 'uploads'), { recursive: true });
    } else {
      await fs.promises.mkdir(path.join(stageDir, 'uploads'), { recursive: true });
    }

    await tar.create(
      {
        gzip: true,
        file: archivePath,
        cwd: stageDir,
        portable: true
      },
      ['.']
    );

    const stat = fs.statSync(archivePath);

    const retentionRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "backup_retention_count"');
    const retentionCount = parseInt(retentionRow?.value || '10', 10);
    purgeExcessBackups(retentionCount);

    return {
      filename,
      sizeBytes: stat.size,
      created_at: stat.mtime
    };
  } finally {
    backupInProgress = false;
    try {
      await fs.promises.rm(stageDir, { recursive: true, force: true });
    } catch {}
  }
}

router.post('/backups/create', async (req: AuthenticatedRequest, res: Response) => {
  if (backupInProgress) {
    return res.status(409).json({ error: 'Another backup archive is currently being created.' });
  }
  try {
    const backup = await createBackupArchiveInternal();
    return res.json({
      message: 'Compressed backup archive created successfully!',
      backup
    });
  } catch (err: any) {
    if (String(err?.message || '').includes('in progress')) {
      return res.status(409).json({ error: err.message });
    }
    console.error('Backup creation error:', err);
    return res.status(500).json({ error: 'Failed to create backup archive' });
  }
});

router.get('/backups/download/:filename', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const filename = path.basename(req.params.filename);
    const lower = filename.toLowerCase();
    if (!lower.endsWith('.tar.gz') && !lower.endsWith('.db')) {
      return res.status(400).json({ error: 'Invalid backup file type' });
    }
    const filePath = safePathInside(backupsDir, filename);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Backup file not found' });
    }

    return res.download(filePath, filename);
  } catch {
    return res.status(500).json({ error: 'Failed to download backup' });
  }
});

const RESTORE_UPLOAD_DIR = path.join(os.tmpdir(), 'webnook-restore');
const restoreUpload = multer({
  dest: RESTORE_UPLOAD_DIR,
  limits: { fileSize: 512 * 1024 * 1024 }
});

function copySafeTree(srcDir: string, destDir: string) {
  if (!fs.existsSync(srcDir)) return;
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const e of entries) {
    const srcPath = path.join(srcDir, e.name);
    const rel = e.name;
    const safeDest = safePathInside(destDir, rel);
    if (!safeDest) continue;

    const lstat = fs.lstatSync(srcPath);
    if (lstat.isSymbolicLink()) continue;

    if (lstat.isDirectory()) {
      copySafeTree(srcPath, safeDest);
    } else if (lstat.isFile()) {
      fs.copyFileSync(srcPath, safeDest);
    }
  }
}

router.post('/backups/restore', restoreUpload.single('backup_file'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    let sourcePath = '';
    const filenameParam = req.body.filename;

    if (req.file) {
      sourcePath = resolveWithinRoots(req.file.path, [RESTORE_UPLOAD_DIR]) || '';
    } else if (filenameParam) {
      const safeBackup = safePathInside(backupsDir, path.basename(String(filenameParam)));
      if (safeBackup) sourcePath = safeBackup;
    }

    if (!sourcePath || !fs.existsSync(sourcePath)) {
      return res.status(400).json({ error: 'No valid backup file provided' });
    }

    const lowerPath = sourcePath.toLowerCase();
    const lowerOrig = (req.file?.originalname || '').toLowerCase();
    const isTarGz = lowerPath.endsWith('.tar.gz') || lowerOrig.endsWith('.tar.gz');
    const isDb = lowerPath.endsWith('.db') || lowerOrig.endsWith('.db');

    if (isTarGz) {
      const unpackDir = fs.mkdtempSync(path.join(os.tmpdir(), 'webnook-restore-unpack-'));
      try {
        await validateAndExtractTarSafe(sourcePath, unpackDir);

        const restoredDbPath = path.join(unpackDir, 'webnook.db');
        if (!fs.existsSync(restoredDbPath)) {
          throw new Error('Invalid backup archive: missing webnook.db');
        }
        await replaceDatabaseFile(restoredDbPath);

        const restoredBrandingDir = path.join(unpackDir, 'branding');
        if (fs.existsSync(restoredBrandingDir)) {
          copySafeTree(restoredBrandingDir, customBrandingDir);
        }

        const restoredUploadsDir = path.join(unpackDir, 'uploads');
        if (fs.existsSync(restoredUploadsDir)) {
          copySafeTree(restoredUploadsDir, uploadsDir);
        }

        const restoredMetaPath = path.join(unpackDir, 'backup_metadata.json');
        if (fs.existsSync(restoredMetaPath) && fs.lstatSync(restoredMetaPath).isFile()) {
          fs.copyFileSync(restoredMetaPath, path.join(dataDir, 'backup_metadata.json'));
        }
      } finally {
        try {
          fs.rmSync(unpackDir, { recursive: true, force: true });
        } catch {}
      }
    } else if (isDb) {
      await replaceDatabaseFile(sourcePath);
    } else {
      return res.status(400).json({ error: 'Backup must be a .tar.gz archive or .db file' });
    }

    await runMigrations();
    invalidateLegalCache();
    await refreshSettingsCache();
    applyTrustProxy(req.app, getCachedSettingsSync().trust_proxy);
    clearEnsuredUsersCache();
    disconnectAllClients();
    clearLastSeenCache();

    return res.json({
      success: true,
      message: 'System backup restored successfully! Database, custom branding, and all uploaded media files have been safely restored.'
    });
  } catch (err: any) {
    console.error('Restore error:', err);
    const isValidationErr = /disallowed|unsafe|traversal|outside backup scope|missing webnook\.db|sqlite|header|integrity|size|count/i.test(err?.message || '');
    return res.status(isValidationErr ? 400 : 500).json({ error: `Restore failed: ${err.message}` });
  } finally {
    const uploadedPath = req.file ? resolveWithinRoots(req.file.path, [RESTORE_UPLOAD_DIR]) : null;
    if (uploadedPath && fs.existsSync(uploadedPath)) {
      try { fs.unlinkSync(uploadedPath); } catch {}
    }
  }
});

router.get('/proxy-check', (req: AuthenticatedRequest, res: Response) => {
  const trustParam = typeof req.query.trust === 'string' ? req.query.trust : undefined;
  const spoofProbe = req.query.spoofProbe === '1';
  return res.json(inspectProxyRequest(req, trustParam, spoofProbe, getCachedSettingsSync().trust_proxy));
});

// 5. System Settings, SMTP Config, Legal Policy Config, Feature Modules & Whitelabel Branding Upload
router.get('/settings', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rows = await query<any>('SELECT key, value FROM system_settings');
    const settings: Record<string, string> = {
      app_name: 'WebNook',
      logo_url: '/branding/logo.png',
      site_url: '',
      trust_proxy: 'false',
      smtp_host: '',
      smtp_port: '587',
      smtp_user: '',
      smtp_pass: '',
      smtp_from: '',
      smtp_footer_text: 'Powered by WebNook',
      smtp_secure: 'false',
      smtp_allow_self_signed: 'false',
      auto_backup_enabled: 'false',
      auto_backup_interval: 'daily',
      backup_retention_count: '10',
      last_auto_backup_at: '',
      legal_version: '1.0',
      legal_effective_date: new Date().toISOString().slice(0, 10),
      legal_operator_name: '',
      legal_contact_email: '',
      legal_jurisdiction: '',
      legal_min_age: '13',
      legal_custom_terms_addendum: '',
      legal_custom_privacy_addendum: '',
      invite_only_registration: 'false',
      module_bulletins_enabled: 'true',
      module_activity_feed_enabled: 'true',
      module_media_library_enabled: 'true',
      media_quota_mb: '100',
      media_overprovision_pct: '10'
    };
    rows.forEach(r => (settings[r.key] = r.value));
    return res.json({ settings, trust_proxy_env_locked: isTrustProxyEnvLocked() });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

const PROTECTED_SETTING_KEYS = new Set([
  'setup_lock',
  'setup_completed',
  'installed_version',
  'installed_commit_sha'
]);

router.post('/settings', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { settings } = req.body;
    if (!settings || typeof settings !== 'object') {
      return res.status(400).json({ error: 'Settings object required' });
    }

    if (settings.logo_url !== undefined && settings.logo_url !== null && String(settings.logo_url).trim() !== '') {
      if (!isSafeUrl(String(settings.logo_url), true, false)) {
        return res.status(400).json({ error: 'Invalid logo_url scheme' });
      }
    }

    let validatedTrustProxy: string | null = null;
    if (settings.trust_proxy !== undefined) {
      const check = validateTrustProxyInput(settings.trust_proxy);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      validatedTrustProxy = check.value;
    }

    for (const [key, value] of Object.entries(settings)) {
      if (PROTECTED_SETTING_KEYS.has(key)) continue;
      let storedVal = key === 'trust_proxy' && validatedTrustProxy !== null ? validatedTrustProxy : String(value);
      if (key === 'media_overprovision_pct') {
        const parsed = parseInt(storedVal, 10);
        storedVal = String(Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 10);
      } else if (key === 'smtp_footer_text') {
        storedVal = storedVal.slice(0, 240);
      }
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', [key, storedVal]);
    }

    invalidateLegalCache();
    await refreshSettingsCache();
    applyTrustProxy(req.app, getCachedSettingsSync().trust_proxy);

    return res.json({ message: 'Settings saved successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to save settings' });
  }
});

// Bump Legal Policy Version & Trigger Re-Acceptance on Next Visit/Login
router.post('/legal/bump-version', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const currentRow = await queryOne<{ value: string }>('SELECT value FROM system_settings WHERE key = "legal_version"');
    const current = (currentRow?.value || '1.0').trim();

    let nextVersion = String(req.body?.version || '').trim();
    if (nextVersion) {
      if (!/^[a-zA-Z0-9._-]{1,20}$/.test(nextVersion)) {
        return res.status(400).json({ error: 'Policy version may only contain letters, numbers, dots, hyphens, and underscores (max 20 chars).' });
      }
    } else {
      const parts = current.split('.');
      const last = parseInt(parts[parts.length - 1], 10);
      if (!Number.isNaN(last)) {
        parts[parts.length - 1] = String(last + 1);
        nextVersion = parts.join('.');
      } else {
        nextVersion = `${current}.1`;
      }
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['legal_version', nextVersion]);
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['legal_effective_date', todayIso]);

    if (req.user?.id) {
      await execute(
        'UPDATE users SET terms_accepted_version = ?, terms_accepted_at = CURRENT_TIMESTAMP WHERE id = ?',
        [nextVersion, req.user.id]
      );
    }

    invalidateLegalCache();

    return res.json({
      version: nextVersion,
      effective_date: todayIso,
      message: `Published policy version v${nextVersion}. All users will be prompted to accept the updated Terms & Privacy Policy.`
    });
  } catch {
    return res.status(500).json({ error: 'Failed to bump legal policy version' });
  }
});

// Test Steam API Integration
const MAX_TEST_RESPONSE_BYTES = 1024 * 1024;
const TEST_REQUEST_TIMEOUT_MS = 10000;

function httpsGetWithCap(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (resp) => {
      let body = '';
      let bytes = 0;
      resp.on('data', (chunk: Buffer | string) => {
        bytes += Buffer.byteLength(chunk);
        if (bytes > MAX_TEST_RESPONSE_BYTES) {
          req.destroy(new Error('Response exceeded size limit'));
          return;
        }
        body += chunk;
      });
      resp.on('end', () => resolve(body));
    });
    req.setTimeout(TEST_REQUEST_TIMEOUT_MS, () => {
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', reject);
  });
}

router.post('/integrations/test/steam', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const keyRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "steam_api_key"');
    const apiKey = req.body.steam_api_key || keyRow?.value;

    if (!apiKey) {
      return res.status(400).json({ status: 'not_configured', error: 'No Steam API Key configured' });
    }

    const testUrl = `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(apiKey)}&steamids=76561198000000000`;
    const textData = await httpsGetWithCap(testUrl);

    const parsed = JSON.parse(textData);
    if (parsed.response && parsed.response.players) {
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_api_status', 'connected']);
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_consecutive_errors', '0']);
      return res.json({ status: 'connected', message: 'Steam Web API key is valid and connected!' });
    } else {
      throw new Error('Invalid response format from Steam Web API');
    }
  } catch (err: any) {
    const errCountRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "steam_consecutive_errors"');
    const newCount = parseInt(errCountRow?.value || '0', 10) + 1;
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_consecutive_errors', String(newCount)]);
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_api_status', 'broken']);

    if (newCount >= 3) {
      sendIntegrationErrorEmail('Steam Web API', err.message || 'Authentication or API query failed');
    }

    return res.status(400).json({ status: 'broken', error: `Steam API validation failed: ${err.message}` });
  }
});

// Test Spotify API Integration
router.post('/integrations/test/spotify', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const idRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "spotify_client_id"');
    const secretRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "spotify_client_secret"');

    const clientId = req.body.spotify_client_id || idRow?.value;
    const clientSecret = req.body.spotify_client_secret || secretRow?.value;

    if (!clientId || !clientSecret) {
      return res.status(400).json({ status: 'not_configured', error: 'Spotify Client ID & Secret required' });
    }

    const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const postData = 'grant_type=client_credentials';

    const tokenResText = await new Promise<string>((resolve, reject) => {
      const request = https.request('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData)
        }
      }, (resp) => {
        let body = '';
        let bytes = 0;
        resp.on('data', (chunk: Buffer | string) => {
          bytes += Buffer.byteLength(chunk);
          if (bytes > MAX_TEST_RESPONSE_BYTES) {
            request.destroy(new Error('Response exceeded size limit'));
            return;
          }
          body += chunk;
        });
        resp.on('end', () => resolve(body));
      });
      request.setTimeout(TEST_REQUEST_TIMEOUT_MS, () => {
        request.destroy(new Error('Request timed out'));
      });
      request.on('error', reject);
      request.write(postData);
      request.end();
    });

    const tokenJson = JSON.parse(tokenResText);
    if (tokenJson.access_token) {
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['spotify_api_status', 'connected']);
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['spotify_consecutive_errors', '0']);
      return res.json({ status: 'connected', message: 'Spotify Developer Credentials valid & access token granted!' });
    } else {
      throw new Error(tokenJson.error_description || tokenJson.error || 'Failed Spotify authentication');
    }
  } catch (err: any) {
    const errCountRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "spotify_consecutive_errors"');
    const newCount = parseInt(errCountRow?.value || '0', 10) + 1;
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['spotify_consecutive_errors', String(newCount)]);
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['spotify_api_status', 'broken']);

    if (newCount >= 3) {
      sendIntegrationErrorEmail('Spotify Developer API', err.message || 'Authentication or client credential exchange failed');
    }

    return res.status(400).json({ status: 'broken', error: `Spotify credentials validation failed: ${err.message}` });
  }
});

// Test Apple Music API Integration
router.post('/integrations/test/apple', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tokenRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "apple_music_token"');
    const tokenVal = req.body.apple_music_token || tokenRow?.value;

    if (!tokenVal) {
      return res.status(400).json({ status: 'not_configured', error: 'No Apple Music Developer Token configured' });
    }

    if (tokenVal.length < 20) {
      throw new Error('Apple Music developer token is invalid or too short');
    }

    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['apple_api_status', 'connected']);
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['apple_consecutive_errors', '0']);
    return res.json({ status: 'connected', message: 'Apple Music Developer Token saved & validated!' });
  } catch (err: any) {
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['apple_api_status', 'broken']);
    return res.status(400).json({ status: 'broken', error: `Apple Music token error: ${err.message}` });
  }
});

// Test TMDB API Integration
router.post('/integrations/test/tmdb', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const keyRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "tmdb_api_key"');
    const apiKey = req.body.tmdb_api_key || keyRow?.value;

    if (!apiKey) {
      return res.status(400).json({ status: 'not_configured', error: 'No TMDB API Key configured' });
    }

    const testUrl = `https://api.themoviedb.org/3/authentication?api_key=${encodeURIComponent(apiKey)}`;
    const textData = await httpsGetWithCap(testUrl);

    const parsed = JSON.parse(textData);
    if (parsed.success) {
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['tmdb_api_status', 'connected']);
      return res.json({ status: 'connected', message: 'TMDB API key is valid and connected!' });
    } else {
      throw new Error(parsed.status_message || 'TMDB API authentication failed');
    }
  } catch (err: any) {
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['tmdb_api_status', 'broken']);
    return res.status(400).json({ status: 'broken', error: `TMDB API validation failed: ${err.message}` });
  }
});

// Test SMTP Configuration Email Endpoint
router.post('/settings/test-email', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetEmail = req.body.to_email || req.user!.email;
    const sent = await sendStyledEmail({
      to: targetEmail,
      subject: 'WebNook SMTP Integration Test',
      title: 'SMTP Mail Engine Working! 🚀',
      bodyHtml: `
        <p>Congratulations! Your WebNook SMTP email credentials have been successfully verified.</p>
        <p>System automated notices (like password reset requests and account notifications) are now operational.</p>
      `
    });

    if (sent) {
      return res.json({ message: `Test email sent successfully to ${targetEmail}` });
    } else {
      return res.status(400).json({ error: `Failed to send test email. Please check your SMTP host, port, and credentials.` });
    }
  } catch (err: any) {
    return res.status(500).json({ error: `SMTP error: ${err.message}` });
  }
});

// Upload Whitelabel Branding Logo
router.post('/branding/logo', upload.single('logo'), async (req: AuthenticatedRequest, res: Response) => {
  let createdLogoPath: string | null = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No logo image file uploaded' });
    }

    const processed = await processImageUpload(req.file.path, customBrandingDir, 'logo');
    createdLogoPath = path.join(customBrandingDir, processed.filename);

    const logoUrl = `/branding/${processed.filename}?v=${Date.now()}`;
    await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['logo_url', logoUrl]);
    invalidateLegalCache();
    await refreshSettingsCache();
    createdLogoPath = null;

    // Best-effort cleanup of previous custom logo files
    try {
      if (fs.existsSync(customBrandingDir)) {
        const entries = fs.readdirSync(customBrandingDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isFile() && entry.name.startsWith('logo') && entry.name !== processed.filename) {
            safeUnlinkBrandingFile(path.join(customBrandingDir, entry.name));
          }
        }
      }
    } catch {}

    return res.json({
      message: 'Branding logo uploaded successfully!',
      logo_url: logoUrl
    });
  } catch (err: any) {
    safeUnlinkBrandingFile(req.file?.path);
    safeUnlinkBrandingFile(createdLogoPath || undefined);
    if (err instanceof InvalidMediaError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Branding upload error:', err);
    return res.status(500).json({ error: 'Failed to upload branding logo' });
  }
});

// 6. Factory Reset / OOBE Application Wipe
router.post('/system/wipe', async (req: AuthenticatedRequest, res: Response) => {
  try {
    console.log('EXECUTING WEBNOOK SYSTEM FACTORY RESET...');

    const existingUsers = await query<{ id: number }>('SELECT id FROM users');
    for (const u of existingUsers) {
      await revokeAllUserSessions(u.id).catch(() => {});
    }

    const tablesToClear = [
      'bulletin_replies',
      'bulletins',
      'activity_events',
      'uploads',
      'invite_code_redemptions',
      'invite_codes',
      'user_sessions',
      'message_reactions',
      'messages',
      'conversation_members',
      'conversations',
      'notifications',
      'guestbook_reactions',
      'guestbook_entries',
      'friends',
      'nook_stickers',
      'nook_widgets',
      'nooks',
      'passkey_credentials',
      'password_resets',
      'email_verifications',
      'spotify_user_tokens',
      'users',
      'system_settings',
      'schema_migrations'
    ];
    for (const table of tablesToClear) {
      try { await execute(`DELETE FROM ${table}`); } catch {}
    }

    if (fs.existsSync(uploadsDir)) {
      try {
        const files = fs.readdirSync(uploadsDir);
        for (const file of files) {
          fs.rmSync(path.join(uploadsDir, file), { recursive: true, force: true });
        }
      } catch {}
    }

    if (fs.existsSync(customBrandingDir)) {
      try {
        const files = fs.readdirSync(customBrandingDir);
        for (const file of files) {
          fs.rmSync(path.join(customBrandingDir, file), { recursive: true, force: true });
        }
      } catch {}
    }

    const metaPath = path.join(dataDir, 'backup_metadata.json');
    if (fs.existsSync(metaPath)) {
      try { fs.unlinkSync(metaPath); } catch {}
    }

    await runMigrations();

    try {
      const rootPkgPath = path.join(__dirname, '../../package.json');
      if (fs.existsSync(rootPkgPath)) {
        const rootPkg = JSON.parse(fs.readFileSync(rootPkgPath, 'utf8'));
        if (rootPkg && rootPkg.version) {
          await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['installed_version', `v${rootPkg.version}`]);
        }
      }
    } catch {}

    invalidateLegalCache();
    invalidateSettingsCache();
    await refreshSettingsCache();
    applyTrustProxy(req.app, getCachedSettingsSync().trust_proxy);
    clearEnsuredUsersCache();
    disconnectAllClients();
    clearLastSeenCache();
    clearSessionCookie(req, res);

    return res.json({
      success: true,
      message: 'Application wiped successfully! Restarting initial setup wizard...'
    });
  } catch (err: any) {
    console.error('Wipe error:', err);
    return res.status(500).json({ error: `System wipe failed: ${err.message}` });
  }
});

export default router;
