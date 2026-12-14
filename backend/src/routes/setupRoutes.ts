import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { execute, queryOne, runTransaction } from '../db/connection';
import { validatePasswordComplexity } from './authRoutes';
import { getCurrentLegalVersion, invalidateLegalCache } from '../services/legalService';
import { createRateLimiter, isPlausibleEmail, normalizeConfiguredUrl } from '../utils/security';
import { issueSessionCookie } from '../services/sessionService';
import { getCachedSettingsSync, refreshSettingsCache } from '../services/settingsCache';
import { applyTrustProxy, validateTrustProxyInput } from '../utils/proxyConfig';
import { inspectProxyRequest } from '../services/proxyCheckService';

const router = Router();
const RESERVED_USERNAMES = new Set(['system', 'bug_reports']);

const setupLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many setup attempts. Please wait a few minutes.'
});

let setupInProgress = false;

// Check if OOBE setup is required (excludes pre-seeded system bot accounts)
router.get('/status', async (req: Request, res: Response) => {
  try {
    const humanCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM users WHERE role != 'system'"
    );
    const adminCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM users WHERE role = 'admin'"
    );
    const setupCompletedRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "setup_completed"');

    const humanCount = humanCountRow?.count || 0;
    const adminCount = adminCountRow?.count || 0;
    const setupCompleted = setupCompletedRow?.value === 'true' && adminCount > 0;

    return res.json({
      setup_completed: setupCompleted,
      user_count: humanCount
    });
  } catch {
    return res.status(500).json({ error: 'Failed to check setup status' });
  }
});

// Live reverse proxy diagnostic probe during OOBE (disabled once setup completes)
router.get('/proxy-check', async (req: Request, res: Response) => {
  try {
    const humanCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM users WHERE role != 'system'"
    );
    const adminCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM users WHERE role = 'admin'"
    );
    const setupCompletedRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "setup_completed"');

    if (setupCompletedRow?.value === 'true' || (humanCountRow?.count || 0) > 0 || (adminCountRow?.count || 0) > 0) {
      return res.status(403).json({ error: 'Setup wizard has already been completed.' });
    }

    const trustParam = typeof req.query.trust === 'string' ? req.query.trust : undefined;
    const spoofProbe = req.query.spoofProbe === '1';
    return res.json(inspectProxyRequest(req, trustParam, spoofProbe));
  } catch {
    return res.status(500).json({ error: 'Failed to inspect reverse proxy configuration' });
  }
});

// Run Initial OOBE Setup Wizard (atomically locked against concurrent races)
router.post('/initialize', setupLimiter, async (req: Request, res: Response) => {
  if (setupInProgress) {
    return res.status(409).json({ error: 'Initial setup is already in progress.' });
  }

  setupInProgress = true;
  let acquiredDbLock = false;

  try {
    const lockPayload = JSON.stringify({ startedAt: Date.now() });
    let lockRes = await execute(
      "INSERT OR IGNORE INTO system_settings (key, value) VALUES ('setup_lock', ?)",
      [lockPayload]
    );
    if (lockRes.changes !== 1) {
      const existingLock = await queryOne<{ value: string }>("SELECT value FROM system_settings WHERE key = 'setup_lock'");
      let stale = true;
      if (existingLock?.value) {
        try {
          const parsed = JSON.parse(existingLock.value);
          if (parsed && typeof parsed.startedAt === 'number' && Date.now() - parsed.startedAt < 5 * 60 * 1000) {
            stale = false;
          }
        } catch {
          stale = true;
        }
      }
      if (!stale) {
        return res.status(409).json({ error: 'Initial setup is already in progress.' });
      }
      await execute("DELETE FROM system_settings WHERE key = 'setup_lock'");
      lockRes = await execute(
        "INSERT OR IGNORE INTO system_settings (key, value) VALUES ('setup_lock', ?)",
        [lockPayload]
      );
      if (lockRes.changes !== 1) {
        return res.status(409).json({ error: 'Initial setup is already in progress.' });
      }
    }
    acquiredDbLock = true;

    const humanCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM users WHERE role != 'system'"
    );
    const adminCountRow = await queryOne<{ count: number }>(
      "SELECT COUNT(*) as count FROM users WHERE role = 'admin'"
    );
    const setupCompletedRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "setup_completed"');

    if (setupCompletedRow?.value === 'true' || (humanCountRow?.count || 0) > 0 || (adminCountRow?.count || 0) > 0) {
      return res.status(403).json({ error: 'Setup wizard has already been completed.' });
    }

    const {
      app_name,
      admin_username,
      admin_email,
      admin_password,
      admin_display_name,
      steam_api_key,
      site_url,
      trust_proxy,
      legal_operator_name,
      legal_contact_email
    } = req.body;

    let validatedTrustProxy: string | null = null;
    if (trust_proxy !== undefined && String(trust_proxy).trim() !== '') {
      const check = validateTrustProxyInput(trust_proxy);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      validatedTrustProxy = check.value;
    }

    if (!admin_username || !admin_email || !admin_password) {
      return res.status(400).json({ error: 'Admin username, email, and password are required' });
    }

    const cleanUsername = String(admin_username).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: 'Admin username must be at least 3 characters long' });
    }
    if (RESERVED_USERNAMES.has(cleanUsername)) {
      return res.status(400).json({ error: 'That username is reserved by the system' });
    }

    const cleanEmail = String(admin_email).trim().toLowerCase();
    if (!isPlausibleEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid admin email address' });
    }

    const pwdError = await validatePasswordComplexity(String(admin_password));
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const password_hash = await bcrypt.hash(String(admin_password), 10);
    const currentLegalVersion = await getCurrentLegalVersion();

    const userId = await runTransaction(async () => {
      // Create Admin User (auto-verified, onboarding completed, current terms accepted)
      const result = await execute(
        'INSERT INTO users (username, email, password_hash, display_name, role, is_email_verified, onboarding_completed, terms_accepted_version, terms_accepted_at, token_version) VALUES (?, ?, ?, ?, ?, 1, 1, ?, CURRENT_TIMESTAMP, 1)',
        [cleanUsername, cleanEmail, password_hash, admin_display_name || cleanUsername, 'admin', currentLegalVersion]
      );

      const newUserId = result.lastID;

      // Create Default Nook & Widgets for Admin
      await execute('INSERT INTO nooks (user_id, theme) VALUES (?, ?)', [newUserId, 'glassmorphism']);
      const defaultWidgets = [
        { type: 'bio', title: 'About Me', col: 'left', pos: 1 },
        { type: 'music_player', title: 'Nook Playlist', col: 'left', pos: 2 },
        { type: 'top_friends', title: 'Top Friends Grid', col: 'right', pos: 1 },
        { type: 'spotify', title: 'Spotify Showcase', col: 'right', pos: 2 },
        { type: 'steam', title: 'Steam Gaming', col: 'right', pos: 3 },
        { type: 'guestbook', title: 'Nook Guestbook', col: 'full', pos: 4 }
      ];
      for (const w of defaultWidgets) {
        await execute(
          'INSERT INTO nook_widgets (user_id, widget_type, title, column_name, position_order) VALUES (?, ?, ?, ?, ?)',
          [newUserId, w.type, w.title, w.col, w.pos]
        );
      }

      // Save System Settings & Whitelabel Config
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['app_name', app_name || 'WebNook']);
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['setup_completed', 'true']);
      if (steam_api_key) {
        await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['steam_api_key', steam_api_key]);
      }
      // The wizard seeds site_url from the admin's browser origin. An explicit ORIGIN env var
      // takes precedence so a setup done over a LAN address doesn't override the public domain.
      const normalizedSiteUrl = normalizeConfiguredUrl(site_url ? String(site_url) : undefined);
      if (normalizedSiteUrl && !normalizeConfiguredUrl(process.env.ORIGIN)) {
        await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['site_url', normalizedSiteUrl]);
      }
      if (validatedTrustProxy !== null) {
        await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['trust_proxy', validatedTrustProxy]);
      }
      if (legal_operator_name) {
        await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['legal_operator_name', String(legal_operator_name).trim()]);
      }
      if (legal_contact_email) {
        await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['legal_contact_email', String(legal_contact_email).trim()]);
      }

      return newUserId;
    });

    invalidateLegalCache();
    await refreshSettingsCache();
    applyTrustProxy(req.app, getCachedSettingsSync().trust_proxy);

    await issueSessionCookie(req, res, {
      id: userId,
      username: cleanUsername,
      email: cleanEmail,
      role: 'admin',
      token_version: 1
    });

    return res.json({
      message: 'OOBE Setup completed successfully!',
      user: {
        id: userId,
        username: cleanUsername,
        email: cleanEmail,
        display_name: admin_display_name || cleanUsername,
        role: 'admin',
        is_email_verified: true,
        onboarding_completed: true,
        terms_accepted_version: currentLegalVersion,
        required_terms_version: currentLegalVersion,
        requires_terms_acceptance: false
      }
    });
  } catch (err: any) {
    console.error('OOBE setup error:', err);
    return res.status(500).json({ error: 'Failed to complete setup wizard' });
  } finally {
    if (acquiredDbLock) {
      await execute("DELETE FROM system_settings WHERE key = 'setup_lock'").catch(() => {});
    }
    setupInProgress = false;
  }
});

export default router;
